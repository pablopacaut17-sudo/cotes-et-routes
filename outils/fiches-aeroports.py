#!/usr/bin/env python3
"""Fiche aéroport complète et gros porteurs d'après NOS archives (demande de Pablo du 25/12/2026, séance du 29/12).

Lit (sans jamais y écrire, jamais clonés) :
  * les journées de vols ADSB.lol (ODbL 1.0) des dépôts cotes-et-routes-vols-AAAA et cotes-et-routes-vols ;
  * les totaux annuels BTS (domaine public) des dépôts cotes-et-routes-usa-1 … -5 (lignes/AAAA.json, depuis 1987) ;
  * les trajectoires fines des 4 dépôts tournants cotes-et-routes-trajectoires(-2,-3,-4) (7 derniers jours) pour
    estimer l'utilisation des pistes (cap du premier point au décollage et du dernier point à l'atterrissage).
Aviation militaire et drones écartés (règles d'outils/cargo.py).

État gardé jour après jour dans la branche « aeroports-jours » (une seule version, réécrite) :
  j/AAAA-MM-JJ.json.gz = {jour, n, a: {IATA: [départs, arrivées, {type: [dép, arr]}, {compagnie: mouvements},
                          {autre aéroport: [vers, depuis, minutes, vols mesurés]}, {gros porteur: {compagnie: mouvements}}, sans_type]}}
  p/AAAA-MM-JJ.json.gz = pistes estimées du jour {IATA: {piste: [décollages, atterrissages]}}
  usa.json             = totaux BTS par aéroport et par an
Sorties (branche main) dans data/aeroports/ :
  ap/<IATA>.json           fiche d'un aéroport (mouvements, lignes, pays, compagnies, types, gros porteurs, pistes, BTS)
  gros-porteurs.json       classement mondial des aéroports et par modèle, évolution mois par mois
  index.json               liste des aéroports suivis (recherche universelle)
  historique/AAAA-MM-JJ.json   classement gros porteurs du jour (archivé jour après jour)
  cies/<OACI>.json, cies/index.json   statistiques de chaque compagnie (mouvements, évolution, aéroports, gros porteurs)
Usage : python3 outils/fiches-aeroports.py --etat /tmp/aj --sortie data/aeroports [--budget 2700]
"""
import argparse, collections, concurrent.futures as cf, datetime, glob, gzip, json, math, os, pathlib, re, sys, time

ICI = pathlib.Path(__file__).resolve().parent
import importlib.util
_s = importlib.util.spec_from_file_location('cargo', ICI / 'cargo.py'); cargo = importlib.util.module_from_spec(_s); _s.loader.exec_module(cargo)
militaire, get, lj, ecrire, U = cargo.militaire, cargo.get, cargo.lj, cargo.ecrire, cargo.U

# Tous les gros porteurs civils (catégorie de turbulence de sillage « H » ou « J » du document OACI 8643, data/types-all.json),
# aviation militaire exclue (KC-135, C-17, C-5, E-3, B-52, A400M…).
GROS = {
    'A388': 'Airbus A380', 'A359': 'Airbus A350-900', 'A35K': 'Airbus A350-1000', 'A332': 'Airbus A330-200', 'A333': 'Airbus A330-300',
    'A338': 'Airbus A330-800neo', 'A339': 'Airbus A330-900neo', 'A342': 'Airbus A340-200', 'A343': 'Airbus A340-300', 'A345': 'Airbus A340-500',
    'A346': 'Airbus A340-600', 'A306': 'Airbus A300-600', 'A30B': 'Airbus A300B', 'A310': 'Airbus A310', 'A3ST': 'Airbus Beluga',
    'A337': 'Airbus BelugaXL', 'B741': 'Boeing 747-100', 'B742': 'Boeing 747-200', 'B743': 'Boeing 747-300', 'B744': 'Boeing 747-400',
    'B748': 'Boeing 747-8', 'B74S': 'Boeing 747SP', 'B74R': 'Boeing 747SR', 'B74D': 'Boeing 747-400D', 'BLCF': 'Boeing 747 Dreamlifter',
    'B772': 'Boeing 777-200', 'B773': 'Boeing 777-300', 'B77L': 'Boeing 777-200LR / 777F', 'B77W': 'Boeing 777-300ER', 'B778': 'Boeing 777-8',
    'B779': 'Boeing 777-9', 'B788': 'Boeing 787-8', 'B789': 'Boeing 787-9', 'B78X': 'Boeing 787-10', 'B762': 'Boeing 767-200',
    'B763': 'Boeing 767-300', 'B764': 'Boeing 767-400', 'B703': 'Boeing 707', 'MD11': 'McDonnell Douglas MD-11', 'DC10': 'McDonnell Douglas DC-10 / MD-10',
    'DC85': 'Douglas DC-8-50', 'DC86': 'Douglas DC-8-60', 'DC87': 'Douglas DC-8-70', 'L101': 'Lockheed TriStar', 'A124': 'Antonov An-124',
    'A225': 'Antonov An-225', 'IL62': 'Iliouchine Il-62', 'IL76': 'Iliouchine Il-76', 'IL86': 'Iliouchine Il-86', 'IL96': 'Iliouchine Il-96',
}
FAMILLE = {'A388': 'A380', 'A359': 'A350', 'A35K': 'A350', 'A332': 'A330', 'A333': 'A330', 'A338': 'A330neo', 'A339': 'A330neo',
           'A342': 'A340', 'A343': 'A340', 'A345': 'A340', 'A346': 'A340', 'A306': 'A300 / A310', 'A30B': 'A300 / A310', 'A310': 'A300 / A310',
           'B741': '747', 'B742': '747', 'B743': '747', 'B744': '747', 'B748': '747', 'B74S': '747', 'B74R': '747', 'B74D': '747', 'BLCF': '747',
           'B772': '777', 'B773': '777', 'B77L': '777', 'B77W': '777', 'B778': '777X', 'B779': '777X', 'B788': '787', 'B789': '787', 'B78X': '787',
           'B762': '767', 'B763': '767', 'B764': '767', 'MD11': 'MD-11', 'DC10': 'DC-10'}
MILT = re.compile(r'^(C17|C5M?|C130|C30J|C160|C295|CN35|A400|K35R|K35E|KC10|KC46|MRTT|A3TT|E3TF|E3CF|E6|E8|P3|P8|F15|F16|F18|F22|F35|FA18|EUFI|RFAL|MIR2|M2KD|TOR|HAWK|T38|B1|B2|B52|U2|H47|CH47|H53|H60|UH60|NH90|EH10|TIGR|MI24|MI8|IL76|IL78|AN12|AN26|TU95|TU22|SU24|SU27|SU30|SU34|SU35|MG29|MG31|J10|JF17|GRIF|ALPJ|PC21|TEX2|T6|G2CA|L39|L159|M346|MB39|T45|T50|KT1|HURJ|SR71|E2|C2|V22|BE9T)$')  # types militaires (même liste que design/site-v9.js)
# 29/12 (séance 3) : types d'origine militaire souvent immatriculés civils (avions historiques, plastrons) : jamais montrés comme « rares »
MIL_ORIG = set('F104 F86 F100 SSAB T33 HUNT KFIR WB57 LCA AMX G222 AT3 CKUO MG15 MG17 MG19 MG21 MG23 MG25 MG29 L29 L39 A4 F4 F5 A37 T2 A7 JAGR '
               'HARR CANB VAMP METR J35 J37 J39 DRAK VIGG LIGT BUC MIR4 MRF1 ETAR SUPE G91 FOUG MS76 SU7 SU17 SU22 SU25 YK28 IL28 TU16 TU95 TU22 '
               'T160 S3 E2 AN72 AN74 C27J C160 A10 OV10 T37 T28 PC7 PC9 TUCA SF26 JPRO STRI IL38 BE12 A50 MYA4 F14 F111'.split())
CH = ['icao24', 'immatriculation', 'type', 'indicatif', 'debut_utc', 'fin_utc', 'depart', 'arrivee', 'altitude_max_ft', 'distance_km']

def minutes(h):
    try: return int(h[:2]) * 60 + int(h[3:5])
    except Exception: return None

# ---------------------------------------------------------------- une journée de vols
def resumer_jour(j, d):
    c = d.get('champs'); ix = [c.index(n) if isinstance(c, list) and n in c else i for i, n in enumerate(CH)]
    A = {}
    def ap(code):
        x = A.get(code)
        if x is None: x = A[code] = [0, 0, {}, collections.Counter(), {}, {}, 0, [0] * 24, [0] * 24]
        return x
    for v in d.get('vols', []):
        g = lambda i: (v[ix[i]] if ix[i] is not None and ix[i] < len(v) else '')
        dep = str(g(6) or '').upper(); arr = str(g(7) or '').upper()
        if not dep and not arr: continue
        if dep == arr: continue  # tour de piste, vol local : pas un mouvement de ligne
        cs = str(g(3) or '').strip().upper(); hexa = str(g(0) or '').lower(); t = str(g(2) or '').upper()
        if militaire(hexa, t, cs): continue
        pref = cs[:3] if re.match(r'^[A-Z]{3}\d', cs) else ''
        m1, m2 = minutes(str(g(4) or '')), minutes(str(g(5) or ''))
        du = m2 - m1 if (m1 is not None and m2 is not None and m1 > 0 and m2 < 1435 and dep and arr) else None
        for sens, code, autre in ((0, dep, arr), (1, arr, dep)):
            if not code: continue
            x = ap(code); x[sens] += 1
            mh = m1 if sens == 0 else m2  # heure UTC du décollage (première position) ou de l'atterrissage (dernière)
            if mh is not None and 0 <= mh < 1440 and (mh > 0 if sens == 0 else mh < 1439): x[7 + sens][mh // 60] += 1
            tt = x[2].setdefault(t or '?', [0, 0]); tt[sens] += 1
            if not t: x[6] += 1
            if pref: x[3][pref] += 1
            if autre:
                y = x[4].setdefault(autre, [0, 0, 0, 0]); y[sens] += 1
                if du is not None and 15 <= du <= 1200: y[2] += du; y[3] += 1
            if t in GROS:
                z = x[5].setdefault(t, {}); k = pref or '—'; z[k] = z.get(k, 0) + 1
    out = {}
    for k, x in A.items():
        if not re.match(r'^[A-Z0-9]{3}$', k): continue
        tot = x[0] + x[1]
        dest = x[4] if tot >= 4 else {a: b for a, b in x[4].items()}
        out[k] = [x[0], x[1], x[2], dict(x[3].most_common(25)), dest, x[5], x[6], x[7], x[8]]
    return {'jour': j, 'n': len(d.get('vols', [])), 'a': out, 'h': 1}

def lire_jour(j, depot):
    b = get(f'{U}{depot}/main/jours/{j}.json.gz')
    if not b: return j, None
    try: d = json.loads(gzip.decompress(b))
    except Exception: return j, None
    return j, resumer_jour(j, d)

# ---------------------------------------------------------------- pistes (trajectoires fines)
def cap(la1, lo1, la2, lo2):
    f1, f2, dl = math.radians(la1), math.radians(la2), math.radians(lo2 - lo1)
    y = math.sin(dl) * math.cos(f2); x = math.cos(f1) * math.sin(f2) - math.sin(f1) * math.cos(f2) * math.cos(dl)
    return (math.degrees(math.atan2(y, x)) + 360) % 360

def dist_km(la1, lo1, la2, lo2):
    p = math.pi / 180
    h = math.sin((la2 - la1) * p / 2) ** 2 + math.cos(la1 * p) * math.cos(la2 * p) * math.sin((lo2 - lo1) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))

PISTES, GRILLE = {}, collections.defaultdict(list)
def charger_pistes():
    D = lj('data/airports.json', {})
    for x in D.get('airports', []):
        if x[7] is None or not x[11]: continue
        L = []
        for p in x[11]:
            try:
                ident, lg, _, rev, _, la1, lo1, la2, lo2 = p[:9]
                if la1 is None or la2 is None or (lg or 0) < 800 or rev in ('herbe', 'eau'): continue
                a, b = (ident.split('/') + [''])[:2]
                h = cap(la1, lo1, la2, lo2)
                L.append((a, h, la1, lo1, la2, lo2)); L.append((b or a, (h + 180) % 360, la2, lo2, la1, lo1))
            except Exception: continue
        if L:
            PISTES[x[0]] = (x[7], x[8], x[9] or 0, L)
            GRILLE[(round(x[7]), round(x[8]))].append(x[0])

def proche(la, lo):
    best = None
    for dla in (-1, 0, 1):
        for dlo in (-1, 0, 1):
            for c in GRILLE.get((round(la) + dla, round(lo) + dlo), []):
                p = PISTES[c]; dd = dist_km(la, lo, p[0], p[1])
                if dd < 9 and (best is None or dd < best[1]): best = (c, dd)
    return best

def piste(code, la, lo, trk):
    """Piste dont l'axe a le bon cap (± 25°) et passe le plus près du point."""
    best = None
    for (nom, h, la1, lo1, la2, lo2) in PISTES[code][3]:
        e = abs((trk - h + 540) % 360 - 180)
        if e > 25: continue
        # distance du point à l'axe de la piste (approximation plane)
        kx = math.cos(math.radians(la1)) * 111.32
        ax, ay, bx, by, px, py = lo1 * kx, la1 * 110.57, lo2 * kx, la2 * 110.57, lo * kx, la * 110.57
        vx, vy = bx - ax, by - ay; n = math.hypot(vx, vy) or 1
        dperp = abs((px - ax) * vy - (py - ay) * vx) / n
        sc = dperp + e * 0.05
        if best is None or sc < best[1]: best = (nom, sc)
    return best[0] if best else None

def lire_traj_jour(j):
    """Pistes estimées d'une journée (dépôt tournant ; 6e valeur des points = cap réel)."""
    jd = (datetime.date.fromisoformat(j) - datetime.date(1970, 1, 1)).days % 4
    depot = ['cotes-et-routes-trajectoires', 'cotes-et-routes-trajectoires-2', 'cotes-et-routes-trajectoires-3', 'cotes-et-routes-trajectoires-4'][jd]
    R = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0])); lus = 0
    def un(pre):
        b = get(f'{U}{depot}/main/jours/{j}/{pre}.json.gz', essais=2, t=60)
        if not b: return None
        try: return json.loads(gzip.decompress(b))
        except Exception: return None
    pres = [f'{i:02x}' for i in range(256)]
    with cf.ThreadPoolExecutor(16) as ex:
        for d in ex.map(un, pres):
            if not d: continue
            lus += 1
            for hexa, av in d.items():
                t = str(av.get('t') or '').upper()
                for vol in av.get('v') or []:
                    try: cs, pts = vol[0], vol[1]
                    except Exception: continue
                    if not pts or militaire(hexa, t, str(cs or '')): continue
                    for sens, pt in ((0, pts[0]), (1, pts[-1])):
                        if len(pt) < 6 or pt[5] is None or pt[3] is None: continue
                        pr = proche(pt[1], pt[2])
                        if not pr: continue
                        elev = PISTES[pr[0]][2] / 0.3048
                        if pt[3] - elev > 2500 or (pt[4] or 0) < 60: continue
                        nom = piste(pr[0], pt[1], pt[2], pt[5])
                        if nom: R[pr[0]][nom][sens] += 1
    if lus < 128: return j, None
    return j, {k: dict(v) for k, v in R.items()}

# ---------------------------------------------------------------- États-Unis (BTS, depuis 1987)
def lire_usa():
    out = {}
    for y in range(1987, datetime.date.today().year + 1):
        depot = 'cotes-et-routes-usa-' + ('1' if y <= 1995 else '2' if y <= 2003 else '3' if y <= 2011 else '4' if y <= 2018 else '5')
        b = get(f'{U}{depot}/main/lignes/{y}.json', essais=2, t=90)
        if not b: continue
        try: d = json.loads(b)
        except Exception: continue
        arr = collections.Counter()
        for k, v in (d.get('lignes') or {}).items():
            try: arr[k.split('-')[1]] += v[0]
            except Exception: pass
        nm = len(d.get('mois_faits') or [])
        for a, v in (d.get('aeroports') or {}).items():
            # [départs, arrivées, % à l'heure (≤ 15 min), annulés, retard moyen (min), mois publiés]
            out.setdefault(a, {})[str(y)] = [v[0], arr.get(a, 0), round(100 * v[5] / v[2], 1) if v[2] else None, v[3],
                                            round(v[1] / v[2], 1) if v[2] else None, nm]
        print('  BTS', y, len(d.get('aeroports') or {}), 'aéroports', flush=True)
    return out

# ---------------------------------------------------------------- agrégation
def aeroports():
    A, O = {}, {}
    D = lj('data/airports.json', {})
    for x in D.get('airports', []):
        A[x[0]] = {'oaci': x[1], 'nom': x[2], 'ville': x[3], 'pays': x[4], 'cont': x[5], 'lat': x[7], 'lon': x[8]}
    R = lj('data/routes.json', {}).get('airports') or {}
    for k, v in R.items():
        if k not in A and isinstance(v, list) and len(v) >= 5:
            A[k] = {'oaci': '', 'nom': v[0], 'ville': v[1], 'pays': v[2], 'cont': '', 'lat': v[3], 'lon': v[4]}
    return A

def compagnies():
    d = lj('data/direct/compagnies.json', {})
    return d.get('c') or d.get('compagnies') or d

def agreger(etat, sortie):
    jours = {}
    for f in sorted(glob.glob(os.path.join(etat, 'j', '*.json.gz'))):
        try: jours[os.path.basename(f)[:10]] = json.loads(gzip.decompress(open(f, 'rb').read()))['a']
        except Exception: pass
    if not jours: print('Aucune journée'); return
    pistes = {}
    for f in sorted(glob.glob(os.path.join(etat, 'p', '*.json.gz'))):
        try: pistes[os.path.basename(f)[:10]] = json.loads(gzip.decompress(open(f, 'rb').read()))
        except Exception: pass
    usa = lj(os.path.join(etat, 'usa.json'), {})
    A = aeroports(); CIE = compagnies()
    def ncie(p):
        z = CIE.get(p)
        if isinstance(z, list): return z[0]
        if isinstance(z, dict): return z.get('n') or z.get('nom') or p
        return z or p
    iso = lambda x: x.isoformat()
    dern = max(jours); D = datetime.date.fromisoformat(dern)
    J7 = [j for j in jours if j >= iso(D - datetime.timedelta(days=6))]
    J30 = [j for j in jours if j >= iso(D - datetime.timedelta(days=29))]
    J30p = [j for j in jours if iso(D - datetime.timedelta(days=29 + 364)) <= j <= iso(D - datetime.timedelta(days=364))]
    J60 = sorted(j for j in jours if j >= iso(D - datetime.timedelta(days=59)))
    maj = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M')
    SRC = ('Archives Cotes & Routes des vols ADS-B (ADSB.lol, ODbL 1.0) : vols observés (départ ou arrivée reconnus), aviation militaire écartée. '
           'Ce ne sont pas les horaires officiels : un vol sans ADS-B ou mal capté n’est pas compté.')
    out = pathlib.Path(sortie); (out / 'ap').mkdir(parents=True, exist_ok=True); (out / 'historique').mkdir(parents=True, exist_ok=True)
    # mouvements par aéroport et par jour
    codes = collections.Counter()
    for j in J30:
        for k, x in jours[j].items(): codes[k] += x[0] + x[1]
    suivis = [k for k, n in codes.items() if n / max(1, len(J30)) >= 2 and k in A]
    gp_monde = collections.defaultdict(lambda: collections.Counter())    # type -> mois -> vols
    jours_mois = collections.Counter(j[:7] for j in jours)
    classement = []; index = []; par_type = collections.defaultdict(list)
    par_type_an = collections.defaultdict(lambda: collections.defaultdict(list))
    for j, a in jours.items():
        for k, x in a.items():
            for t, z in x[5].items(): gp_monde[t][j[:7]] += sum(z.values())
    print('Aéroports suivis :', len(suivis), flush=True)
    # 29/12 (séance 3) : types rares (vus de 1 à 10 jours sur les 60 derniers) vus dans chaque aéroport ces 7 derniers jours
    TY = (lj('data/types-all.json', {}).get('types') or {}); vus60 = collections.Counter()
    for j in J60[:-1] if len(J60) > 1 else J60:
        ts = set()
        for x in jours[j].values(): ts.update(x[2].keys())
        vus60.update(ts)
    def civil_rare(t):
        z = TY.get(t)
        try:
            if not z or not any(y[3] in ('M', 'H', 'J') for y in z) or z[0][5] not in ('Jet', 'Turboprop/Tu'): return None
            if not str(z[0][2])[:1] in ('L', 'A') or MILT.match(t) or t in MIL_ORIG: return None
        except Exception: return None
        n = vus60.get(t, 0)
        return [GROS.get(t) or re.sub(r'\s+Prestige$', '', z[0][0].title() + ' ' + z[0][1]), n] if 1 <= n <= 10 else None
    RAR = {t: civil_rare(t) for t in vus60}; RAR = {t: v for t, v in RAR.items() if v}
    for code in suivis:
        info = A[code]
        jser = []
        for j in J60:
            x = jours[j].get(code)
            jser.append([j, x[0], x[1], sum(sum(z.values()) for z in x[5].values())] if x else [j, 0, 0, 0])
        mois = collections.defaultdict(lambda: [0, 0, 0, 0]); ans = collections.defaultdict(lambda: [0, 0, 0, 0])
        gpm = collections.defaultdict(lambda: collections.Counter()); gpa = collections.defaultdict(lambda: collections.Counter())
        for j, a in jours.items():
            x = a.get(code)
            if not x: continue
            g = sum(sum(z.values()) for z in x[5].values())
            for S, kk in ((mois, j[:7]), (ans, j[:4])):
                S[kk][0] += x[0]; S[kk][1] += x[1]; S[kk][2] += g; S[kk][3] += 1
            for t, z in x[5].items():
                gpm[t][j[:7]] += sum(z.values()); gpa[t][j[:4]] += sum(z.values())
        def somme(js):
            dep = arr = sans = 0; T = collections.Counter(); C = collections.Counter(); X = {}; G = collections.defaultdict(collections.Counter)
            for j in js:
                x = jours[j].get(code)
                if not x: continue
                dep += x[0]; arr += x[1]; sans += x[6]
                for t, v in x[2].items(): T[t] += v[0] + v[1]
                C.update(x[3])
                for o, v in x[4].items():
                    y = X.setdefault(o, [0, 0, 0, 0])
                    for i in range(4): y[i] += v[i]
                for t, z in x[5].items(): G[t].update(z)
            return dep, arr, sans, T, C, X, G
        d7, a7, s7, T7, C7, X7, G7 = somme(J7)
        d30, a30, s30, T30, C30, X30, G30 = somme(J30)
        n7, n30 = max(1, len(J7)), max(1, len(J30))
        tot30 = d30 + a30
        # comparaison d'une année sur l'autre (mêmes 30 jours il y a un an)
        yoy = None
        if len(J30p) >= 15:
            dp, ap_, _, _, _, _, Gp = somme(J30p)
            if dp + ap_ > 0:
                yoy = {'debut': J30p[0], 'fin': J30p[-1], 'par_jour': round((dp + ap_) / len(J30p), 1),
                       'evo': round(100 * ((tot30 / n30) / ((dp + ap_) / len(J30p)) - 1), 1),
                       'gp_par_jour': round(sum(sum(z.values()) for z in Gp.values()) / len(J30p), 1)}
        dest = []; dest_tout = []
        pays = collections.Counter()
        for o, v in sorted(X30.items(), key=lambda y: -(y[1][0] + y[1][1])):
            io = A.get(o) or {}
            if io.get('pays'): pays[io['pays']] += v[0] + v[1]
            # 30/12 (demande de Pablo : destinations par pays et par ville) : TOUTES les destinations, en plus des 80 premières
            dest_tout.append([o, io.get('ville', ''), io.get('pays', ''), v[0], v[1], round((v[0] + v[1]) / n30, 2),
                              round(v[2] / v[3]) if v[3] >= 3 else None])
            if len(dest) < 80:
                dest.append([o, io.get('ville', ''), io.get('pays', ''), v[0], v[1], round((v[0] + v[1]) / n30, 1),
                             round(v[2] / v[3]) if v[3] >= 3 else None])
        cies = [[p, ncie(p), n, round(100 * n / max(1, tot30), 1)] for p, n in C30.most_common(25)]
        types = [[t, n, round(100 * n / max(1, tot30), 1)] for t, n in T30.most_common(25)]
        gp = []
        for t in sorted(set(G30) | set(G7) | set(gpa), key=lambda t: -sum(G30.get(t, {}).values())):
            n30t = sum(G30.get(t, {}).values()); n7t = sum(G7.get(t, {}).values())
            an_cour = gpa[t].get(dern[:4], 0); nj_an = sum(1 for j in jours if j[:4] == dern[:4])
            if not (n30t or n7t or sum(gpa[t].values())): continue
            gp.append({'t': t, 'nom': GROS.get(t, t), 'fam': FAMILLE.get(t, ''), 'j7': round(n7t / n7, 2), 'j30': round(n30t / n30, 2),
                       'n30': n30t, 'an': round(an_cour / max(1, nj_an), 2),
                       'cies': [[p, ncie(p) if p != '—' else 'indicatif sans compagnie', n] for p, n in G30.get(t, collections.Counter()).most_common(6)],
                       'mois': {m: round(n / jours_mois[m], 2) for m, n in sorted(gpm[t].items())},
                       'annees': {y: round(n / sum(1 for j in jours if j[:4] == y), 2) for y, n in sorted(gpa[t].items())}})
        g30 = sum(x['n30'] for x in gp)
        rares7 = []
        for j in J7:
            x = jours[j].get(code)
            for t, v in ((x or [0, 0, {}])[2] or {}).items():
                if t in RAR: rares7.append([j, t, RAR[t][0], v[0], v[1], RAR[t][1]])
        rares7.sort(key=lambda y: (y[0], y[1]), reverse=True)
        # heures de pointe (UTC) : moyenne par heure sur les 30 derniers jours qui ont les heures
        HD, HA, nh = [0] * 24, [0] * 24, 0
        for j in J30:
            x = jours[j].get(code)
            if x and len(x) > 8:
                nh += 1
                for i in range(24): HD[i] += x[7][i]; HA[i] += x[8][i]
        heures = {'jours': nh, 'dep': [round(v / nh, 1) for v in HD], 'arr': [round(v / nh, 1) for v in HA]} if nh >= 3 else None
        # pistes (7 derniers jours de trajectoires)
        P = collections.defaultdict(lambda: [0, 0]); pj = sorted(pistes)[-7:]
        for j in pj:
            for nom, v in (pistes[j].get(code) or {}).items(): P[nom][0] += v[0]; P[nom][1] += v[1]
        pistes_l = sorted([[k, v[0], v[1]] for k, v in P.items()], key=lambda y: -(y[1] + y[2]))
        doc = {'maj': maj, 'source': SRC, 'code': code, 'oaci': info.get('oaci', ''), 'nom': info.get('nom', ''), 'ville': info.get('ville', ''),
               'pays': info.get('pays', ''), 'dernier_jour': dern, 'premier_jour': min(jours),
               'r7': {'jours': len(J7), 'dep': d7, 'arr': a7, 'par_jour': round((d7 + a7) / n7, 1), 'gp_par_jour': round(sum(sum(z.values()) for z in G7.values()) / n7, 1), 'sans_type': s7},
               'r30': {'jours': len(J30), 'dep': d30, 'arr': a30, 'par_jour': round(tot30 / n30, 1), 'gp_par_jour': round(g30 / n30, 1), 'sans_type': s30,
                       'destinations': len(X30), 'pays': len(pays)},
               'yoy': yoy, 'jours': jser,
               'mois': {m: [v[0], v[1], v[2], v[3]] for m, v in sorted(mois.items())},
               'annees': {y: [v[0], v[1], v[2], v[3]] for y, v in sorted(ans.items())},
               'destinations': dest, 'dest_tout': dest_tout, 'pays_desservis': pays.most_common(60), 'compagnies': cies, 'types': types,
               'gros_porteurs': gp, 'pistes': {'jours': pj, 'pistes': pistes_l} if pistes_l else None,
               'usa': usa.get(code), 'heures': heures, 'rares7': rares7[:30]}
        ecrire(out / 'ap' / f'{code}.json', doc)
        index.append([code, info.get('oaci', ''), info.get('ville', ''), info.get('pays', ''), round(tot30 / n30, 1), round(g30 / n30, 1)])
        if g30:
            classement.append([code, info.get('ville', ''), info.get('pays', ''), round(g30 / n30, 1), round(tot30 / n30, 1),
                               [[x['t'], x['j30']] for x in gp if x['j30']][:8], round(s30 / n30, 1)])
        for x in gp:
            if x['j30']: par_type[x['t']].append([code, info.get('ville', ''), info.get('pays', ''), x['j30'], x['j7']])
            for y, v in x['annees'].items(): par_type_an[x['t']][y].append([code, info.get('ville', ''), v])
    classement.sort(key=lambda y: -y[3])
    # mois du monde : vols de gros porteurs par jour (moyenne), par type
    mois_m = sorted(jours_mois)
    monde = {t: {m: round(gp_monde[t].get(m, 0) / jours_mois[m], 1) for m in mois_m} for t in GROS if sum(gp_monde[t].values())}
    doc = {'maj': maj, 'source': SRC, 'dernier_jour': dern, 'periode': [J30[0], J30[-1]], 'jours': len(J30), 'noms': GROS, 'familles': FAMILLE,
           'note': ('Mouvements (décollages + atterrissages) par jour, moyenne des 30 derniers jours. Gros porteurs = catégorie de sillage « H » ou « J » '
                    'de l’OACI (doc. 8643), aviation militaire exclue. « Au moins » : une partie des vols n’a pas de type transmis.'),
           'aeroports': classement[:300],
           'par_type': {t: sorted(L, key=lambda y: -y[3])[:40] for t, L in par_type.items()},
           'par_type_annees': {t: {y: sorted(L, key=lambda z: -z[2])[:10] for y, L in Y.items()} for t, Y in par_type_an.items()},
           'monde_mois': monde,
           'total_monde_j30': round(sum(c[3] for c in classement) / 2, 1)}
    ecrire(out / 'gros-porteurs.json', doc)
    ecrire(out / 'historique' / f'{dern}.json', {'jour': dern, 'aeroports': [[c[0], c[3], c[5]] for c in classement[:100]]})
    index.sort(key=lambda y: -y[4])
    ecrire(out / 'index.json', {'maj': maj, 'dernier_jour': dern, 'champs': ['iata', 'oaci', 'ville', 'pays', 'mouvements_jour', 'gros_porteurs_jour'], 'aeroports': index})
    print('Fiches :', len(index), '; 1er gros porteurs :', classement[:3])
    try: stats_compagnies(jours, out, A, ncie, J30, J30p, maj)
    except Exception as e: print('compagnies :', e)

# ---------------------------------------------------------------- statistiques des compagnies (chantier « Battre Flightradar », 29/12)
def stats_compagnies(jours, out, A, ncie, J30, J30p, maj):
    """Une fiche par compagnie (préfixe OACI de l'indicatif) d'après les résumés quotidiens des aéroports : mouvements observés
    (décollages + atterrissages reconnus) par jour, évolution mois par mois et sur un an, aéroports principaux, pays, gros porteurs
    par modèle. « Au moins » : chaque aéroport ne garde que ses 25 premières compagnies du jour."""
    s30, s30p = set(J30), set(J30p)
    M = collections.defaultdict(lambda: [0, 0, collections.Counter(), collections.Counter(), collections.Counter(), collections.Counter(), collections.Counter()])
    jm = collections.Counter(j[:7] for j in jours); ja = collections.Counter(j[:4] for j in jours)
    for j, a in jours.items():
        r30, rp = j in s30, j in s30p
        for code, x in a.items():
            for p, n in (x[3] or {}).items():
                c = M[p]; c[4][j[:7]] += n; c[5][j[:4]] += n
                if r30: c[0] += n; c[2][code] += n
                elif rp: c[1] += n
            if r30:
                for t, z in (x[5] or {}).items():
                    for p, n in z.items():
                        if p != '—': M[p][3][t] += n
    n30, np_ = max(1, len(J30)), max(1, len(J30p))
    L = sorted(((p, c) for p, c in M.items() if c[0] / n30 >= 4 and re.match(r'^[A-Z]{3}$', p)), key=lambda y: -y[1][0])
    (out / 'cies').mkdir(parents=True, exist_ok=True)
    for f in (out / 'cies').glob('*.json'):
        if f.stem != 'index' and f.stem not in {p for p, _ in L}: f.unlink()
    idx = []
    for rang, (p, c) in enumerate(L, 1):
        evo = round(100 * ((c[0] / n30) / (c[1] / np_) - 1), 1) if len(J30p) >= 15 and c[1] / np_ >= 2 else None
        pays = collections.Counter()
        for k, n in c[2].items():
            io = A.get(k) or {}
            if io.get('pays'): pays[io['pays']] += n
        gp = sorted(c[3].items(), key=lambda y: -y[1])
        doc = {'maj': maj, 'code': p, 'nom': ncie(p), 'rang': rang, 'sur': len(L), 'periode': [J30[0], J30[-1]],
               'r30': {'par_jour': round(c[0] / n30, 1), 'aeroports': len(c[2]), 'pays': len(pays), 'gp_par_jour': round(sum(c[3].values()) / n30, 1)},
               'yoy': {'par_jour': round(c[1] / np_, 1), 'evo': evo, 'debut': J30p[0], 'fin': J30p[-1]} if evo is not None else None,
               'aeroports': [[k, (A.get(k) or {}).get('ville', ''), (A.get(k) or {}).get('pays', ''), round(n / n30, 1)] for k, n in c[2].most_common(25)],
               'pays': [[k, round(n / n30, 1)] for k, n in pays.most_common(30)],
               'gros_porteurs': [[t, GROS.get(t, t), round(n / n30, 2)] for t, n in gp],
               'mois': {m: round(n / jm[m], 1) for m, n in sorted(c[4].items())},
               'annees': {y: round(n / ja[y], 1) for y, n in sorted(c[5].items())},
               'source': 'Archives Cotes & Routes des vols ADS-B (ADSB.lol, ODbL 1.0) : mouvements observés (décollages + atterrissages reconnus, un vol compte '
                         'donc deux fois quand ses deux aéroports sont reconnus), d’après l’indicatif. Ce ne sont ni les horaires ni la flotte officiels.'}
        ecrire(out / 'cies' / f'{p}.json', doc)
        idx.append([p, doc['nom'], doc['r30']['par_jour'], evo, doc['r30']['gp_par_jour'], len(c[2])])
    ecrire(out / 'cies' / 'index.json', {'maj': maj, 'periode': [J30[0], J30[-1]], 'champs': ['oaci', 'nom', 'mouvements_jour', 'evo_an', 'gros_porteurs_jour', 'aeroports'], 'compagnies': idx})
    print('Compagnies :', len(idx), idx[:3])

# ---------------------------------------------------------------- records du jour (chantier « Battre Flightradar »)
def records(etat, sortie, OU, jour=None):
    """Records de la dernière journée complète : vols les plus longs, gros porteurs, A380, aéroport le plus fréquenté,
    types rares (vus au plus 5 jours sur les 60 précédents). Données : NOS archives ADS-B. Gardé jour après jour (archiveur)."""
    jours = sorted(OU)
    if not jours: return
    j = jour or jours[-1]  # 30/12 : un jour passé peut être recalculé (archives des records, branche aeroports-jours/records/)
    b = get(f'{U}{OU[j]}/main/jours/{j}.json.gz')
    if not b: return
    d = json.loads(gzip.decompress(b)); c = d.get('champs'); ix = [c.index(n) if isinstance(c, list) and n in c else i for i, n in enumerate(CH)]
    A = aeroports(); CIE = compagnies(); TY = (lj('data/types-all.json', {}).get('types') or {})
    def ncie(p):
        z = CIE.get(p); return z[0] if isinstance(z, list) else (z or '')
    def nty(t):
        z = TY.get(t); return GROS.get(t) or (re.sub(r'\s+Prestige$', '', z[0][0].title() + ' ' + z[0][1]) if z else t)
    longs, gpn, a380, tcount, apc = [], 0, [], collections.Counter(), collections.Counter()
    for v in d.get('vols', []):
        g = lambda i: (v[ix[i]] if ix[i] is not None and ix[i] < len(v) else '')
        cs = str(g(3) or '').strip().upper(); hexa = str(g(0) or '').lower(); t = str(g(2) or '').upper()
        if militaire(hexa, t, cs): continue
        dep, arr = str(g(6) or '').upper(), str(g(7) or '').upper()
        if dep: apc[dep] += 1
        if arr: apc[arr] += 1
        if t: tcount[t] += 1
        if t in GROS: gpn += 1
        if t == 'A388': a380.append([cs, str(g(1) or ''), dep, arr])
        pa, pb = A.get(dep) or {}, A.get(arr) or {}
        if dep and arr and dep != arr and re.match(r'^[A-Z]{3}\d', cs) and pa.get('lat') is not None and pb.get('lat') is not None:
            km = round(dist_km(pa['lat'], pa['lon'], pb['lat'], pb['lon']))  # distance orthodromique entre les deux aéroports
            m1, m2 = minutes(str(g(4) or '')), minutes(str(g(5) or ''))
            du = (m2 - m1) if (m1 is not None and m2 is not None and m2 > m1) else None
            if km < 5000 or (du is not None and du < km / 1000 * 60): continue  # durée impossible : départ ou arrivée mal reconnus
            longs.append([km, cs, ncie(cs[:3]), str(g(1) or ''), t, dep, (A.get(dep) or {}).get('ville', ''), arr, (A.get(arr) or {}).get('ville', ''),
                          du])
    longs.sort(key=lambda y: -y[0])
    # types rares : vus aujourd'hui, au plus 5 jours sur les 60 journées précédentes (résumés de la branche aeroports-jours)
    vus = collections.Counter()
    for f in [f for f in sorted(glob.glob(os.path.join(etat, 'j', '*.json.gz'))) if os.path.basename(f)[:10] < j][-60:]:
        try: a = json.loads(gzip.decompress(open(f, 'rb').read()))['a']
        except Exception: continue
        ts = set()
        for x in a.values(): ts.update(x[2].keys())
        vus.update(ts)
    rares = []
    for t, n in tcount.most_common():
        z = TY.get(t)
        if not z or not any(y[3] in ('M', 'H', 'J') for y in z) or z[0][5] not in ('Jet', 'Turboprop/Tu'): continue
        if not str(z[0][2])[:1] in ('L', 'A') or MILT.match(t) or t in MIL_ORIG: continue  # ni hélicoptère, ni avion militaire (Hawk, Mi-8, chasseurs…)
        if vus.get(t, 0) <= 5: rares.append([t, nty(t), n, vus.get(t, 0)])
    top_ap = [[k, (A.get(k) or {}).get('ville', ''), (A.get(k) or {}).get('pays', ''), n] for k, n in apc.most_common(10) if k in A]
    # 29/12 (séance 3) : tous les types rares (avions à réaction ou turbopropulseurs civils vus de 1 à 10 jours sur 60),
    # pour repérer en direct un avion rare sur la carte et dans le radar spotting
    peu_vus = {}
    for t, z in TY.items():
        try:
            if not z or not any(y[3] in ('M', 'H', 'J') for y in z) or z[0][5] not in ('Jet', 'Turboprop/Tu'): continue
            if not str(z[0][2])[:1] in ('L', 'A') or MILT.match(t) or t in MIL_ORIG: continue
        except Exception: continue
        if 1 <= vus.get(t, 0) <= 10: peu_vus[t] = [nty(t), vus[t]]  # au moins un jour : déjà vu dans nos archives civiles (militaires écartés)
    # 29/12 (séance 3) : affluence inhabituelle (mouvements du jour comparés à la moyenne des 30 jours précédents, mêmes résumés)
    affl = []
    try:
        fs = sorted(glob.glob(os.path.join(etat, 'j', '*.json.gz')))
        fj = [f for f in fs if os.path.basename(f)[:10] == j]
        avant = [f for f in fs if os.path.basename(f)[:10] < j][-30:]
        if fj and len(avant) >= 20:
            auj = json.loads(gzip.decompress(open(fj[0], 'rb').read()))['a']; moy = collections.Counter()
            for f in avant:
                for k, x in json.loads(gzip.decompress(open(f, 'rb').read()))['a'].items(): moy[k] += x[0] + x[1]
            for k, x in auj.items():
                n, m = x[0] + x[1], moy[k] / len(avant)
                if k in A and n >= 80 and m >= 40: affl.append([k, A[k].get('ville', ''), A[k].get('pays', ''), n, round(m, 1), round(100 * (n / m - 1), 1)])
            affl.sort(key=lambda y: -y[5])
    except Exception as e: print('affluence :', e)
    doc = {'jour': j, 'maj': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M'),
           'source': 'Archives Cotes & Routes (ADSB.lol, ODbL 1.0), aviation militaire écartée. Distance à vol d’oiseau entre les deux aéroports ; vol coupé à minuit UTC : durée du jour seulement.',
           'vols': len(d.get('vols', [])), 'gros_porteurs': gpn, 'a380': len(a380), 'a380_vols': a380[:400],
           'plus_longs': longs[:10], 'aeroports': top_ap, 'affluence': affl[:8], 'peu_vus': peu_vus, 'peu_vus_jours': min(60, len(sorted(glob.glob(os.path.join(etat, 'j', '*.json.gz')))[-61:-1])), 'types_rares': rares[:15], 'types_vus': len(tcount)}
    if not jour:  # 30/12 (séance 5) : dernière journée seulement (mémoire des avions déjà vus, tableau d'affichage)
        try: doc.update(nouveaux_et_vieux(etat, d, ix, j, CIE, nty, TY, OU))
        except Exception as e: print('vieux / nouveaux :', e)
        try: tableau_jour(etat, d, ix, CIE, nty)
        except Exception as e: print('tableau du jour :', e)
        ecrire(pathlib.Path(sortie) / 'records.json', doc)
    archiver_records(etat, doc)
    print('Records :', j, longs[:1], len(a380), 'A380', rares[:3])
    return True

AFFAIRES = re.compile(r'^(FA\d|F2TH|F900|LJ|C25|C5\d|C6\d|C7\d|GLF|GL[5-7E]|GLEX|CL[36]|E5[05]P|E545|E550|H25|PRM|G150|G280|ASTR|WW24|BE40|HDJT|SBR|PC24|EA50|SF50|BE[0-9]|PAY|P180|PC12)')

def annees_immat():
    """30/12/2026 (séance 5) : année de construction connue par immatriculation (data/immat, base OpenSky + registres) ;
    seulement ≈ 11 % des avions l'ont : le record « plus vieux avions » le dit."""
    Y = {}
    for f in glob.glob('data/immat/*.json'):
        try: d = json.loads(open(f, encoding='utf-8').read())
        except Exception: continue
        for k, v in d.items():
            if isinstance(v, list) and len(v) > 4 and re.match(r'^(19[3-9]\d|20[0-2]\d)$', str(v[4] or '')[:4]): Y[k] = int(str(v[4])[:4])
    return Y

def tableau_jour(etat, d, ix, CIE, nty):
    """30/12/2026 (séance 5, chantier « Battre Flightradar ») : « tableau d'affichage » de la dernière journée complète pour chaque
    aéroport : départs et arrivées observés (heure UTC, indicatif, compagnie, immatriculation, type, provenance / destination).
    Branche aeroports-jours : vols/<IATA>.json (une seule journée, réécrite), vols/index.json. Lu par design/site-v80.js."""
    V = pathlib.Path(etat) / 'vols'
    if V.exists():
        for f in V.glob('*.json'): f.unlink()
    V.mkdir(parents=True, exist_ok=True)
    dep, arr = collections.defaultdict(list), collections.defaultdict(list)
    for v in d.get('vols', []):
        g = lambda i: (v[ix[i]] if ix[i] is not None and ix[i] < len(v) else '')
        cs = str(g(3) or '').strip().upper(); hexa = str(g(0) or '').lower(); t = str(g(2) or '').upper()
        if not cs or militaire(hexa, t, cs): continue
        a, b = str(g(6) or '').upper(), str(g(7) or '').upper()
        if not (re.match(r'^[A-Z0-9]{3}$', a) or re.match(r'^[A-Z0-9]{3}$', b)): continue
        im = str(g(1) or '')
        if a and a != b: dep[a].append([str(g(4) or '')[:5], cs, im, t, b])
        if b and a != b: arr[b].append([str(g(5) or '')[:5], cs, im, t, a])
    n = 0; I = {}
    for k in set(dep) | set(arr):
        D, A_ = sorted(dep.get(k, [])), sorted(arr.get(k, []))
        if len(D) + len(A_) < 10 or not re.match(r'^[A-Z0-9]{3}$', k): continue
        C = {}
        for x in D + A_:
            p = x[1][:3]
            if re.match(r'^[A-Z]{3}\d', x[1]) and p not in C: C[p] = CIE.get(p)[0] if isinstance(CIE.get(p), list) else (CIE.get(p) or '')
        (V / f'{k}.json').write_text(json.dumps({'jour': d.get('jour'), 'champs': ['heure_utc', 'indicatif', 'immatriculation', 'type', 'autre_aeroport'],
            'departs': D[:600], 'arrivees': A_[:600], 'n': [len(D), len(A_)], 'cies': {p: z for p, z in C.items() if z}},
            ensure_ascii=False, separators=(',', ':')))
        I[k] = [len(D), len(A_)]; n += 1
    (V / 'index.json').write_text(json.dumps({'jour': d.get('jour'), 'aeroports': I}, separators=(',', ':')))
    print('Tableaux du jour :', n, 'aéroports')
    return n

def nouveaux_et_vieux(etat, d, ix, j, CIE, nty, TY, OU=None):
    """30/12/2026 (séance 5) : records « plus vieux avions de ligne en vol » (année connue) et « avions jamais vus » (premier vol
    dans nos archives : souvent un avion neuf livré). Mémoire hex → premier jour vu : premiers-vus.json.gz (branche aeroports-jours)."""
    Y = annees_immat(); P = pathlib.Path(etat) / 'premiers-vus.json.gz'
    try: M = json.loads(gzip.decompress(P.read_bytes()))
    except Exception:
        M = {'depuis': j, 'h': {}}
        # première fois : mémoire amorcée avec les 30 journées précédentes (≈ 3 Mo chacune, lues sans clonage)
        for jj in [x for x in sorted(OU or {}) if x < j][-30:]:
            b = get(f'{U}{OU[jj]}/main/jours/{jj}.json.gz')
            if not b: continue
            try: dd = json.loads(gzip.decompress(b))
            except Exception: continue
            c2 = dd.get('champs'); i0 = c2.index('icao24') if isinstance(c2, list) and 'icao24' in c2 else 0
            for v in dd.get('vols', []):
                h = str(v[i0] if i0 < len(v) else '').lower()
                if h and h not in M['h']: M['h'][h] = jj
            M['depuis'] = min(M['depuis'], jj)
        print('Mémoire des avions amorcée :', len(M['h']), 'depuis', M['depuis'])
    H = M['h']; vieux, neufs, deja = [], [], set()
    for v in d.get('vols', []):
        g = lambda i: (v[ix[i]] if ix[i] is not None and ix[i] < len(v) else '')
        cs = str(g(3) or '').strip().upper(); hexa = str(g(0) or '').lower(); t = str(g(2) or '').upper(); im = str(g(1) or '')
        if not hexa or militaire(hexa, t, cs) or not re.match(r'^[A-Z]{3}\d', cs): continue
        z = TY.get(t)
        try:
            if not z or z[0][5] not in ('Jet', 'Turboprop/Tu') or MILT.match(t) or t in MIL_ORIG: continue
            if not any(y[3] in ('M', 'H', 'J') for y in z) or AFFAIRES.match(t): continue  # avions de ligne (sillage moyen ou lourd), pas les jets d'affaires
        except Exception: continue
        if hexa not in H: H[hexa] = j
        if hexa in deja: continue
        deja.add(hexa)
        ligne = [im, t, nty(t), cs, CIE.get(cs[:3])[0] if isinstance(CIE.get(cs[:3]), list) else (CIE.get(cs[:3]) or ''), str(g(6) or ''), str(g(7) or '')]
        if im and im in Y: vieux.append([Y[im]] + ligne)
        if H[hexa] == j and M['depuis'] < j and (im not in Y or Y[im] >= int(j[:4]) - 1): neufs.append(ligne)
    P.write_bytes(gzip.compress(json.dumps(M, separators=(',', ':')).encode(), 6))
    vieux.sort(key=lambda y: y[0])
    jm = (datetime.date.fromisoformat(j) - datetime.date.fromisoformat(M['depuis'])).days
    return {'plus_vieux': vieux[:15], 'avions_ligne': len(deja), 'annees_connues': len(vieux), 'nouveaux': neufs[:40] if jm >= 21 else [],
            'nouveaux_n': len(neufs) if jm >= 21 else None, 'memoire_depuis': M['depuis'], 'memoire_jours': jm}

def archiver_records(etat, doc):
    """30/12/2026 (règle de Pablo : archives de tout) : records de chaque jour gardés dans la branche aeroports-jours
    (records/AAAA-MM-JJ.json) + records/index.json (résumé jour par jour, lu par design/site-v78.js)."""
    R = pathlib.Path(etat) / 'records'; R.mkdir(parents=True, exist_ok=True)
    (R / f"{doc['jour']}.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')))
    I = []
    for f in sorted(R.glob('20*.json')):
        try: d = json.loads(f.read_text())
        except Exception: continue
        pl = (d.get('plus_longs') or [None])[0]
        I.append([d['jour'], d.get('vols'), d.get('gros_porteurs'), d.get('a380'), pl[1] if pl else '', pl[0] if pl else None, pl[5] if pl else '', pl[7] if pl else '',
                  (d.get('aeroports') or [[None]])[0][0], len(d.get('types_rares') or [])])
    (R / 'index.json').write_text(json.dumps({'maj': doc['maj'], 'champs': ['jour', 'vols', 'gros_porteurs', 'a380', 'plus_long_indicatif', 'plus_long_km', 'de', 'vers', 'aeroport_1', 'types_rares'], 'jours': I}, ensure_ascii=False, separators=(',', ':')))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--etat', default='/tmp/aj'); ap.add_argument('--sortie', default='data/aeroports')
    ap.add_argument('--budget', type=int, default=2700); ap.add_argument('--max', type=int, default=100000)
    ap.add_argument('--fichier-jour', default=''); ap.add_argument('--sans-pistes', action='store_true'); ap.add_argument('--sans-usa', action='store_true')
    a = ap.parse_args(); T0 = time.time()
    E = pathlib.Path(a.etat); J = E / 'j'; Pd = E / 'p'; J.mkdir(parents=True, exist_ok=True); Pd.mkdir(parents=True, exist_ok=True)
    n = 0; reste = 0; OU = {}
    if a.fichier_jour:
        d = json.loads(gzip.decompress(open(a.fichier_jour, 'rb').read())); j = d.get('jour')
        (J / f'{j}.json.gz').write_bytes(gzip.compress(json.dumps(resumer_jour(j, d), separators=(',', ':')).encode(), 6)); n = 1
    else:
        faits = {p.name[:10] for p in J.glob('*.json.gz')}
        # 29/12 (séance 3) : les 30 dernières journées sont relues une fois pour y ajouter les heures (heures de pointe)
        for f in sorted(J.glob('*.json.gz'))[-30:]:
            try:
                if 'h' not in json.loads(gzip.decompress(f.read_bytes())): faits.discard(f.name[:10])
            except Exception: faits.discard(f.name[:10])
        a_faire = {}
        for depot in [f'cotes-et-routes-vols-{y}' for y in range(2023, datetime.date.today().year + 1)] + ['cotes-et-routes-vols']:
            ix = get(U + depot + '/main/index.json')
            try: Lj = json.loads(ix).get('jours') or [] if ix else []
            except Exception: Lj = []
            for j in Lj:
                if re.match(r'^\d{4}-\d\d-\d\d$', j):
                    OU.setdefault(j, depot)
                    if j not in faits: a_faire.setdefault(j, depot)
        # la journée la plus récente est relue à chaque passage (elle a pu être complétée)
        nouveaux = sorted(a_faire, reverse=True)[:a.max]
        print('Journées à lire :', len(nouveaux), flush=True)
        with cf.ThreadPoolExecutor(6) as ex:
            for i in range(0, len(nouveaux), 12):
                if time.time() - T0 > a.budget * 0.7: break
                for j, d in ex.map(lambda j: lire_jour(j, a_faire[j]), nouveaux[i:i + 12]):
                    if not d or d['n'] < 1000: continue
                    (J / f'{j}.json.gz').write_bytes(gzip.compress(json.dumps(d, separators=(',', ':')).encode(), 6)); n += 1
                print(' ', i + 12, '/', len(nouveaux), round(time.time() - T0), 's', flush=True)
        reste = len([j for j in a_faire if not (J / f'{j}.json.gz').exists()])
        if not a.sans_pistes:
            charger_pistes(); print('Aéroports avec pistes :', len(PISTES), flush=True)
            dj = sorted(p.name[:10] for p in J.glob('*.json.gz'))[-8:]
            for j in dj:
                if (Pd / f'{j}.json.gz').exists() or time.time() - T0 > a.budget * 0.9: continue
                _, r = lire_traj_jour(j)
                if r: (Pd / f'{j}.json.gz').write_bytes(gzip.compress(json.dumps(r, separators=(',', ':')).encode(), 6)); n += 1
                print('  pistes', j, 'ok' if r else 'absent', round(time.time() - T0), 's', flush=True)
            for f in sorted(Pd.glob('*.json.gz'))[:-14]: f.unlink()
        uf = E / 'usa.json'
        if not a.sans_usa:  # 40 petits fichiers BTS relus à chaque passage
            u = lire_usa()
            if u: uf.write_text(json.dumps(u, separators=(',', ':'))); n += 1
    print('Ajoutées :', n, '; reste :', reste, flush=True)
    agreger(a.etat, a.sortie)
    if OU:
        try:
            if records(a.etat, a.sortie, OU): n += 1  # 30/12 (séance 5) : la branche garde aussi tableaux du jour et mémoire des avions
        except Exception as e: print('records :', e)
        # 30/12 : archives des records, 60 derniers jours recalculés peu à peu (au plus 30 par passage)
        faits_r = {p.name[:10] for p in (E / 'records').glob('20*.json')} if (E / 'records').exists() else set()
        resumes = {p.name[:10] for p in J.glob('*.json.gz')}
        for jj in [x for x in sorted(OU)[-61:-1] if x not in faits_r and x in resumes][::-1][:30]:
            if time.time() - T0 > a.budget * 0.95: break
            try:
                if records(a.etat, a.sortie, OU, jour=jj): n += 1
            except Exception as e: print('records', jj, ':', e)
    pathlib.Path('/tmp/aeroports-reste').write_text(str(reste)); pathlib.Path('/tmp/aeroports-ajoutees').write_text(str(n))

if __name__ == '__main__':
    main()
