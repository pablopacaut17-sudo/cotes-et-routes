#!/usr/bin/env python3
"""Les 300 lignes aériennes les plus fréquentées d'après NOS archives de vols (demande de Pablo du 28/12/2026, fait le 29/12).

Lit (sans jamais y écrire) les journées de vols ADSB.lol (ODbL 1.0) des dépôts d'archives cotes-et-routes-vols-AAAA et
cotes-et-routes-vols par raw.githubusercontent.com (jamais clonés). Ne garde que les vols de compagnies (indicatif OACI
« ABC123 ») faits par des avions de ligne, entre deux aéroports reconnus ; aviation militaire et drones écartés
(mêmes règles que outils/cargo.py, réutilisées).

État gardé jour après jour dans la branche « lignes-jours » (une seule version, réécrite) : j/AAAA-MM-JJ.json.gz =
pour chaque paire d'aéroports (A-B, A < B, les deux sens) ayant au moins 3 vols ce jour-là :
  [vols A→B, vols B→A, {compagnie: vols}, {type: vols}, minutes A→B, vols mesurés A→B, minutes B→A, vols mesurés B→A,
   passagers estimés, vols cargo]
Sorties (branche main) dans data/lignes/ :
  top300.json             les 300 lignes des 30 derniers jours (fichier lu en premier par le site)
  p/7j.json, p/30j.json, p/annee.json (année en cours), p/annee-prec.json (année précédente)
  historique/AAAA-MM-JJ.json   classement du jour (30 jours glissants), gardé jour après jour
  bts-t100.json           passagers RÉELS du BTS (T-100 Segment, domaine public) pour les lignes des États-Unis (outils/bts-t100.py)
Passagers : chiffres réels du BTS pour les lignes qui touchent les États-Unis (12 derniers mois publiés) ; ailleurs ESTIMATION =
vols × sièges typiques du type d'avion (table SIEGES ci-dessous, configurations usuelles des constructeurs) × 80 % de remplissage.
Usage : python3 outils/top-lignes.py --etat /tmp/lj --sortie data/lignes [--budget 2700]
"""
import argparse, collections, concurrent.futures as cf, datetime, glob, gzip, json, math, os, pathlib, re, sys, time, urllib.request

ICI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(ICI))
import importlib.util
_s = importlib.util.spec_from_file_location('cargo', ICI / 'cargo.py'); cargo = importlib.util.module_from_spec(_s); _s.loader.exec_module(cargo)
militaire, AVION_DE_LIGNE, get, lj, ecrire = cargo.militaire, cargo.AVION_DE_LIGNE, cargo.get, cargo.lj, cargo.ecrire
U = cargo.U
REMPLISSAGE = 0.80
# Sièges typiques (configuration usuelle à deux classes ou classe unique, d'après les fiches des constructeurs) — 0 = cargo.
SIEGES = {
    'A318': 120, 'A319': 140, 'A19N': 145, 'A320': 174, 'A20N': 180, 'A321': 200, 'A21N': 206, 'A306': 250, 'A30B': 250, 'A310': 220,
    'A332': 260, 'A333': 290, 'A338': 255, 'A339': 300, 'A342': 260, 'A343': 270, 'A345': 300, 'A346': 320, 'A359': 315, 'A35K': 360, 'A388': 500,
    'B712': 110, 'B721': 120, 'B722': 150, 'B732': 115, 'B733': 135, 'B734': 150, 'B735': 120, 'B736': 115, 'B737': 140, 'B738': 175, 'B739': 180,
    'B37M': 150, 'B38M': 175, 'B39M': 185, 'B3XM': 195, 'B752': 190, 'B753': 240, 'B762': 200, 'B763': 230, 'B764': 245, 'B772': 300, 'B77L': 300,
    'B77W': 360, 'B778': 350, 'B779': 400, 'B788': 240, 'B789': 290, 'B78X': 320, 'B742': 380, 'B744': 400, 'B748': 400, 'MD82': 150, 'MD83': 150,
    'MD87': 120, 'MD88': 150, 'MD90': 150, 'DC93': 110, 'DC95': 120, 'BCS1': 115, 'BCS3': 140, 'E170': 72, 'E175': 76, 'E75L': 76, 'E75S': 76, 'E190': 100,
    'E195': 120, 'E290': 106, 'E295': 132, 'E135': 37, 'E145': 50, 'E45X': 50, 'E120': 30, 'CRJ1': 50, 'CRJ2': 50, 'CRJ7': 70, 'CRJ9': 76, 'CRJX': 100,
    'AT43': 48, 'AT45': 48, 'AT46': 48, 'AT72': 70, 'AT73': 70, 'AT75': 70, 'AT76': 70, 'DH8A': 37, 'DH8B': 37, 'DH8C': 50, 'DH8D': 76, 'DHC6': 19,
    'SF34': 34, 'SB20': 50, 'JS31': 19, 'JS32': 19, 'JS41': 29, 'D328': 32, 'J328': 32, 'B190': 19, 'L410': 19, 'F50': 50, 'F70': 80, 'F100': 100,
    'B461': 85, 'B462': 95, 'B463': 100, 'RJ70': 70, 'RJ85': 85, 'RJ1H': 100, 'SU95': 98, 'A148': 75, 'A158': 95, 'C919': 164, 'AJ27': 90, 'MA60': 56,
    'T204': 210, 'IL96': 300, 'AN24': 48, 'AN26': 0, 'AN12': 0, 'IL76': 0, 'MD11': 0, 'A124': 0, 'C208': 9, 'PC12': 9, 'BN2P': 9, 'TRIS': 16,
}

NOMS_TYPES = {
    'A318': 'Airbus A318', 'A319': 'Airbus A319', 'A19N': 'Airbus A319neo', 'A320': 'Airbus A320', 'A20N': 'Airbus A320neo', 'A321': 'Airbus A321',
    'A21N': 'Airbus A321neo', 'A306': 'Airbus A300-600', 'A310': 'Airbus A310', 'A332': 'Airbus A330-200', 'A333': 'Airbus A330-300', 'A338': 'Airbus A330-800neo',
    'A339': 'Airbus A330-900neo', 'A343': 'Airbus A340-300', 'A346': 'Airbus A340-600', 'A359': 'Airbus A350-900', 'A35K': 'Airbus A350-1000', 'A388': 'Airbus A380',
    'B712': 'Boeing 717', 'B733': 'Boeing 737-300', 'B734': 'Boeing 737-400', 'B735': 'Boeing 737-500', 'B736': 'Boeing 737-600', 'B737': 'Boeing 737-700',
    'B738': 'Boeing 737-800', 'B739': 'Boeing 737-900', 'B37M': 'Boeing 737 MAX 7', 'B38M': 'Boeing 737 MAX 8', 'B39M': 'Boeing 737 MAX 9', 'B3XM': 'Boeing 737 MAX 10',
    'B752': 'Boeing 757-200', 'B753': 'Boeing 757-300', 'B762': 'Boeing 767-200', 'B763': 'Boeing 767-300', 'B764': 'Boeing 767-400', 'B772': 'Boeing 777-200',
    'B77L': 'Boeing 777-200LR / 777F', 'B773': 'Boeing 777-300', 'B77W': 'Boeing 777-300ER', 'B778': 'Boeing 777-8', 'B779': 'Boeing 777-9', 'B788': 'Boeing 787-8',
    'B789': 'Boeing 787-9', 'B78X': 'Boeing 787-10', 'B744': 'Boeing 747-400', 'B748': 'Boeing 747-8', 'MD11': 'McDonnell Douglas MD-11', 'MD88': 'McDonnell Douglas MD-88',
    'MD90': 'McDonnell Douglas MD-90', 'BCS1': 'Airbus A220-100', 'BCS3': 'Airbus A220-300', 'E170': 'Embraer 170', 'E175': 'Embraer 175', 'E75L': 'Embraer 175',
    'E75S': 'Embraer 175', 'E190': 'Embraer 190', 'E195': 'Embraer 195', 'E290': 'Embraer 190-E2', 'E295': 'Embraer 195-E2', 'E135': 'Embraer ERJ 135',
    'E145': 'Embraer ERJ 145', 'CRJ2': 'Bombardier CRJ200', 'CRJ7': 'Bombardier CRJ700', 'CRJ9': 'Bombardier CRJ900', 'CRJX': 'Bombardier CRJ1000',
    'AT43': 'ATR 42-300', 'AT45': 'ATR 42-500', 'AT46': 'ATR 42-600', 'AT72': 'ATR 72', 'AT75': 'ATR 72-500', 'AT76': 'ATR 72-600', 'DH8A': 'Dash 8-100',
    'DH8C': 'Dash 8-300', 'DH8D': 'Dash 8-400', 'DHC6': 'Twin Otter', 'SF34': 'Saab 340', 'SB20': 'Saab 2000', 'SU95': 'Sukhoi Superjet 100', 'C919': 'COMAC C919',
    'AJ27': 'COMAC ARJ21 (C909)', 'A148': 'Antonov An-148', 'F100': 'Fokker 100', 'F70': 'Fokker 70', 'RJ85': 'Avro RJ85', 'RJ1H': 'Avro RJ100', 'D328': 'Dornier 328',
    'J328': 'Dornier 328JET', 'JS41': 'Jetstream 41', 'B190': 'Beechcraft 1900', 'L410': 'Let L-410', 'C208': 'Cessna Caravan', 'PC12': 'Pilatus PC-12', 'MA60': 'Xian MA60',
    'IL96': 'Iliouchine Il-96', 'T204': 'Tupolev Tu-204', '?': 'type non transmis',
}

def ortho(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return round(2 * 6371.0 * math.asin(math.sqrt(h)))

def minutes(h):
    try: return int(h[:2]) * 60 + int(h[3:5])
    except Exception: return None

POS, KM = {}, {}
def positions():
    try:
        D = json.load(open('data/airports.json'))
        for x in D['airports']:
            if x[7] is not None: POS[x[0]] = (x[7], x[8]); POS.setdefault(x[1], (x[7], x[8]))
    except Exception as e: print('positions :', e)

CH = ['icao24', 'immatriculation', 'type', 'indicatif', 'debut_utc', 'fin_utc', 'depart', 'arrivee', 'altitude_max_ft', 'distance_km']
def resumer_jour(j, d, cargo_pref, cargo_hex):
    """Une journée d'archives → paires d'aéroports (deux sens regroupés)."""
    c = d.get('champs'); ix = [c.index(n) if isinstance(c, list) and n in c else i for i, n in enumerate(CH)]
    R = {}; nv = 0
    for v in d.get('vols', []):
        g = lambda i: (v[ix[i]] if ix[i] is not None and ix[i] < len(v) else '')
        cs = str(g(3) or '').strip().upper(); dep = str(g(6) or '').upper(); arr = str(g(7) or '').upper()
        if not dep or not arr or dep == arr or not re.match(r'^[A-Z]{3}\d', cs): continue
        hexa = str(g(0) or '').lower(); t = str(g(2) or '').upper()
        if t and not AVION_DE_LIGNE.match(t) and t not in SIEGES: continue
        if militaire(hexa, t, cs): continue
        nv += 1
        a, b = sorted((dep, arr)); sens = 0 if dep == a else 1
        x = R.get(a + '-' + b)
        if x is None: x = R[a + '-' + b] = [0, 0, collections.Counter(), collections.Counter(), 0, 0, 0, 0, 0, 0, collections.Counter()]
        x[sens] += 1; x[2][cs[:3]] += 1; x[3][t or '?'] += 1; x[10][cs[:3] + '|' + (t or '?')] += 1  # 01/01/2027 : types par compagnie
        m1, m2 = minutes(str(g(4) or '')), minutes(str(g(5) or ''))
        km = KM.get(a + '-' + b)
        if km is None:
            pa, pb = POS.get(a), POS.get(b); km = KM[a + '-' + b] = ortho(pa, pb) if pa and pb else 0
        # temps de vol : durée observée (décollage → atterrissage), gardée seulement si elle est plausible pour la distance
        if km and m1 is not None and m2 is not None and m1 > 0 and m2 < 1435:
            du, att = m2 - m1, 20 + km / 780 * 60
            if 0.6 * att <= du <= 1.45 * att + 10: x[4 + 2 * sens] += du; x[5 + 2 * sens] += 1
        est_cargo = cs[:3] in cargo_pref or hexa in cargo_hex
        if est_cargo: x[9] += 1
        else: x[8] += SIEGES.get(t, 150 if not t else 120) * REMPLISSAGE
    out = {}
    for k, x in R.items():
        if x[0] + x[1] < 3: continue
        out[k] = [x[0], x[1], dict(x[2].most_common(8)), dict(x[3].most_common(8)), x[4], x[5], x[6], x[7], round(x[8]), x[9], dict(x[10].most_common(16))]
    return {'jour': j, 'n': len(d.get('vols', [])), 'n_cie': nv, 'r': out}

def lire_jour(j, depot, cargo_pref, cargo_hex):
    b = get(f'{U}{depot}/main/jours/{j}.json.gz')
    if not b: return j, None
    try: d = json.loads(gzip.decompress(b))
    except Exception: return j, None
    return j, resumer_jour(j, d, cargo_pref, cargo_hex)

# ---------------------------------------------------------------- noms
def compagnies_alx():
    """Table OACI → [nom, IATA, indicatif radio, pays] déjà présente dans index.html (const ALX)."""
    try:
        h = pathlib.Path('index.html').read_text(encoding='utf-8')
        m = re.search(r'const ALX=(\{.*?\});', h)
        d = json.loads(m.group(1)) if m else {}
    except Exception as e:
        print('ALX :', e); d = {}
    # 01/01/2027 : codes absents d'ALX (QLK, JSX, NOZ, HOP… affichés en code seul) : nom et code IATA pris dans
    # l'annuaire des exploitants data/registre/operateurs.json (robot des registres), sans écraser ALX ni SUPP.
    try:
        ops = json.load(open('data/registre/operateurs.json', encoding='utf-8')).get('operateurs') or {}
        for k, v in ops.items():
            if k not in d and isinstance(v, list) and v and v[0]: d[k] = [v[0], v[1] if len(v) > 1 else '']
    except Exception as e:
        print('exploitants :', e)
    for k, v in SUPP.items(): d[k] = v
    return d

SUPP = {  # compagnies absentes ou mal nommées dans la table ALX
    'EJU': ['easyJet Europe', 'EC'], 'EZS': ['easyJet Switzerland', 'DS'], 'EZY': ['easyJet', 'U2'], 'ITY': ['ITA Airways', 'AZ'], 'ASV': ['Air Seoul', 'RS'],
    'VOZ': ['Virgin Australia', 'VA'], 'RYR': ['Ryanair', 'FR'], 'RUK': ['Ryanair UK', 'RK'], 'LDM': ['Lauda Europe', 'OE'], 'MAY': ['Malta Air', 'AL'],
    'WZZ': ['Wizz Air', 'W6'], 'WMT': ['Wizz Air Malta', 'W4'], 'WUK': ['Wizz Air UK', 'W9'], 'TRA': ['Transavia', 'HV'], 'TVF': ['Transavia France', 'TO'],
    'VJC': ['VietJet Air', 'VJ'], 'HVN': ['Vietnam Airlines', 'VN'], 'IGO': ['IndiGo', '6E'], 'AXB': ['Air India Express', 'IX'], 'JAL': ['Japan Airlines', 'JL'],
}
def aeroports():
    A, O = {}, {}
    try:
        D = json.load(open('data/airports.json'))
        for x in D['airports']:
            A[x[0]] = {'oaci': x[1], 'nom': x[2], 'ville': x[3], 'pays': x[4], 'cont': x[5], 'lat': x[7], 'lon': x[8]}
            if x[1]: O[x[1]] = x[0]
    except Exception as e: print('aéroports :', e)
    try:
        R = json.load(open('data/routes.json'))['airports']
        for k, v in R.items():
            if k not in A and isinstance(v, list) and len(v) >= 5:
                A[k] = {'oaci': '', 'nom': v[0], 'ville': v[1], 'pays': v[2], 'cont': '', 'lat': v[3], 'lon': v[4]}
    except Exception: pass
    return A, O

# ---------------------------------------------------------------- agrégation
def agreger(etat, sortie):
    jours = {}
    for f in sorted(glob.glob(os.path.join(etat, 'j', '*.json.gz'))):
        try: jours[os.path.basename(f)[:10]] = json.loads(gzip.decompress(open(f, 'rb').read()))
        except Exception: pass
    if not jours: print('Aucune journée'); return
    A, O = aeroports(); ALX = compagnies_alx()
    TN = NOMS_TYPES
    bts = lj(os.path.join(sortie, 'bts-t100.json'), {})
    BR = bts.get('routes') or {}
    dern = max(jours); D = datetime.date.fromisoformat(dern); an = D.year
    iso = lambda x: x.isoformat()
    def fenetre(debut, fin): return [j for j in jours if debut <= j <= fin]
    P = {
        '7j': ('7 derniers jours', iso(D - datetime.timedelta(days=6)), dern, -364),
        '30j': ('30 derniers jours', iso(D - datetime.timedelta(days=29)), dern, -364),
        'annee': (f'année {an} (jusqu’au {D.day:02d}/{D.month:02d})', f'{an}-01-01', dern, 'an'),
        'annee-prec': (f'année {an - 1}', f'{an - 1}-01-01', f'{an - 1}-12-31', 'an'),
    }
    def info(c):
        if c not in A and c in O: c = O[c]
        x = A.get(c) or {}
        return x
    def somme(js):
        S = {}
        for j in js:
            for k, x in jours[j]['r'].items():
                s = S.get(k)
                if s is None: s = S[k] = [0, 0, collections.Counter(), collections.Counter(), 0, 0, 0, 0, 0, 0, collections.Counter(), collections.Counter()]
                s[0] += x[0]; s[1] += x[1]; s[2].update(x[2]); s[3].update(x[3])
                for i in range(4, 10): s[i] += x[i]
                s[10][j[:7]] += x[0] + x[1]
                if len(x) > 10 and isinstance(x[10], dict): s[11].update(x[10])  # types par compagnie (journées résumées depuis le 01/01/2027)
        return S
    maj = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M')
    SRC = 'Archives Cotes & Routes des vols ADS-B (ADSB.lol, ODbL 1.0) : vols de compagnies observés entre deux aéroports reconnus, aviation militaire écartée. Pas les horaires officiels.'
    out = pathlib.Path(sortie); (out / 'p').mkdir(parents=True, exist_ok=True); (out / 'historique').mkdir(parents=True, exist_ok=True)
    resume = {'maj': maj, 'source': SRC, 'dernier_jour': dern, 'premier_jour': min(jours), 'jours': len(jours), 'periodes': {},
              'remplissage': REMPLISSAGE, 'bts': {k: bts.get(k) for k in ('mois_premier', 'mois_dernier', 'maj', 'source', 'lignes') if bts.get(k)}}
    cies_tot = collections.Counter()
    for cle, (titre, debut, fin, comp) in P.items():
        js = fenetre(debut, fin)
        if not js: continue
        if comp == 'an':
            y = int(debut[:4]) - 1; d0 = datetime.date.fromisoformat(debut).replace(year=y); d1 = datetime.date.fromisoformat(fin).replace(year=y)
        else:
            d0 = datetime.date.fromisoformat(debut) + datetime.timedelta(days=comp); d1 = datetime.date.fromisoformat(fin) + datetime.timedelta(days=comp)
        jp = fenetre(iso(d0), iso(d1))
        S = somme(js); SP = somme(jp) if len(jp) >= max(3, len(js) // 2) else {}
        nj, njp = len(js), len(jp)
        top = sorted(S.items(), key=lambda y: -(y[1][0] + y[1][1]))[:300]
        L = []
        for rang, (k, s) in enumerate(top, 1):
            a, b = k.split('-'); ia, ib = info(a), info(b); n = s[0] + s[1]
            km = ortho((ia['lat'], ia['lon']), (ib['lat'], ib['lon'])) if ia.get('lat') is not None and ib.get('lat') is not None else None
            cies = []
            for p, v in s[2].most_common(6):
                z = ALX.get(p) or []
                cies.append([p, z[0] if z else p, z[1] if len(z) > 1 else '', round(100 * v / n, 1)])
            for p, v in s[2].items(): cies_tot[p] += v
            types = [[t, round(100 * v / n, 1), TN.get(t, ''), SIEGES.get(t)] for t, v in s[3].most_common(6)]
            dm = lambda sm, sn: round(sm / sn) if sn >= 3 else None
            evo = None
            if SP.get(k) and njp:
                avant = (SP[k][0] + SP[k][1]) / njp
                if avant >= 0.5: evo = round(100 * ((n / nj) / avant - 1), 1)
                if evo is not None and evo > 300: evo = None  # écart trop fort : aéroport mal reconnu dans les archives d'il y a un an
            # ligne absente il y a un an : souvent un aéroport non reconnu dans les archives de l'époque → pas de comparaison
            r = {'r': rang, 'a': a, 'b': b, 'va': ia.get('ville', ''), 'vb': ib.get('ville', ''), 'na': ia.get('nom', ''), 'nb': ib.get('nom', ''),
                 'pa': ia.get('pays', ''), 'pb': ib.get('pays', ''), 'ca': ia.get('cont', ''), 'cb': ib.get('cont', ''),
                 'g': [round(ia['lat'], 3), round(ia['lon'], 3), round(ib['lat'], 3), round(ib['lon'], 3)] if km is not None else None,
                 'n': n, 'ab': s[0], 'ba': s[1], 'j': round(n / nj, 1), 's': round(7 * n / nj), 'km': km,
                 'min': dm(s[4] + s[6], s[5] + s[7]), 'min_ab': dm(s[4], s[5]), 'min_ba': dm(s[6], s[7]),
                 'cies': cies, 'types': types, 'evo': evo, 'cargo': round(100 * s[9] / n, 1) if s[9] else 0,
                 'pax_est': round(s[8]), 'pax_est_j': round(s[8] / nj)}
            if s[11]:  # types d'avions de chaque grande compagnie de la ligne : {OACI: [[type, part % de SES vols, nom], …]}
                tc = {}
                for ct, v in s[11].items():
                    p_, t_ = ct.split('|', 1); tc.setdefault(p_, collections.Counter())[t_] += v
                r['types_cie'] = {c[0]: [[t_, round(100 * v / sum(tc[c[0]].values()), 1), TN.get(t_, '')] for t_, v in tc[c[0]].most_common(4)] for c in cies[:4] if c[0] in tc}
                r['types_cie_jours'] = sum(1 for j in js if jours[j]['r'].get(k) and len(jours[j]['r'][k]) > 10)
            if comp == 'an': r['mois'] = dict(sorted(s[10].items()))
            bk = BR.get(k)
            if bk and (r['pa'] == 'US' or r['pb'] == 'US'):
                r['bts'] = {'pax': bk[0], 'sieges': bk[1], 'vols': bk[2], 'pax_j': round(bk[0] / max(1, bts.get('jours', 365))),
                            'remplissage': round(100 * bk[0] / bk[1], 1) if bk[1] else None}
            L.append(r)
        doc = {'maj': maj, 'source': SRC, 'periode': cle, 'titre': titre, 'debut': js[0], 'fin': js[-1], 'jours': nj,
               'comparaison': [jp[0], jp[-1], njp] if SP else None, 'remplissage': REMPLISSAGE,
               'bts': resume['bts'], 'lignes': L,
               'note': 'Deux sens additionnés (A ↔ B). Vols de compagnies observés par ADS-B : un vol sans aéroport de départ ou d’arrivée reconnu n’est pas compté (océans, Afrique et Asie centrale moins bien couverts).'}
        ecrire(out / 'p' / f'{cle}.json', doc)
        if cle == '30j':
            ecrire(out / 'top300.json', doc)
            # index des 3 000 premières lignes (recherche « CDG NCE » même hors du top 300)
            idx = []
            for rang, (k, s) in enumerate(sorted(S.items(), key=lambda y: -(y[1][0] + y[1][1]))[:3000], 1):
                a, b = k.split('-'); n = s[0] + s[1]; c1 = s[2].most_common(2)
                idx.append([a, b, info(a).get('ville', ''), info(b).get('ville', ''), n, round(n / nj, 1),
                            ', '.join((ALX.get(p) or [p])[0] for p, _ in c1), (s[3].most_common(1) or [['?']])[0][0],
                            round((s[4] + s[6]) / (s[5] + s[7])) if s[5] + s[7] >= 3 else None])  # 29/12 : temps de vol moyen observé (fiche d'un avion en direct)
            ecrire(out / 'p' / 'index-30j.json', {'maj': maj, 'debut': js[0], 'fin': js[-1], 'jours': nj,
                   'champs': ['a', 'b', 'ville_a', 'ville_b', 'vols', 'vols_par_jour', 'compagnies', 'type', 'min'], 'lignes': idx})
            ecrire(out / 'historique' / f'{dern}.json', {'jour': dern, 'periode': [js[0], js[-1]], 'lignes': [[x['a'] + '-' + x['b'], x['n'], x['pax_est']] for x in L]})
        resume['periodes'][cle] = {'titre': titre, 'debut': js[0], 'fin': js[-1], 'jours': nj, 'premiere': (L[0]['a'] + '-' + L[0]['b']) if L else ''}
        print(cle, titre, nj, 'jours ; 1re :', L[0]['a'], L[0]['b'], L[0]['j'], '/j' if L else '')
    ecrire(out / 'resume.json', resume)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--etat', default='/tmp/lj'); ap.add_argument('--sortie', default='data/lignes')
    ap.add_argument('--budget', type=int, default=2700); ap.add_argument('--max', type=int, default=100000)
    ap.add_argument('--fichier-jour', default='', help='essai local : une journée déjà téléchargée')
    a = ap.parse_args(); T0 = time.time(); positions()
    rep = lj('data/cargo/reperes.json', {})
    cpref, chex = set(rep.get('prefixes') or {}), set(rep.get('hex') or [])
    J = pathlib.Path(a.etat) / 'j'; J.mkdir(parents=True, exist_ok=True)
    n = 0; reste = 0
    if a.fichier_jour:
        d = json.loads(gzip.decompress(open(a.fichier_jour, 'rb').read())); j = d.get('jour')
        r = resumer_jour(j, d, cpref, chex); (J / f'{j}.json.gz').write_bytes(gzip.compress(json.dumps(r, separators=(',', ':')).encode(), 6)); n = 1
    else:
        faits = {p.name[:10] for p in J.glob('*.json.gz')}
        # 01/01/2027 : les 35 derniers jours résumés avant l'ajout des types par compagnie sont relus une fois (champ 11)
        lim = (datetime.date.today() - datetime.timedelta(days=35)).isoformat()
        for p_ in J.glob('*.json.gz'):
            if p_.name[:10] < lim: continue
            try:
                r_ = json.loads(gzip.decompress(p_.read_bytes())).get('r') or {}
                if r_ and len(next(iter(r_.values()))) < 11: faits.discard(p_.name[:10])
            except Exception: faits.discard(p_.name[:10])
        a_faire = {}
        for depot in [f'cotes-et-routes-vols-{y}' for y in range(2023, datetime.date.today().year + 1)] + ['cotes-et-routes-vols']:
            ix = get(U + depot + '/main/index.json')
            try: Lj = json.loads(ix).get('jours') or [] if ix else []
            except Exception: Lj = []
            for j in Lj:
                if re.match(r'^\d{4}-\d\d-\d\d$', j) and j not in faits: a_faire.setdefault(j, depot)
        nouveaux = sorted(a_faire, reverse=True)[:a.max]
        print('Journées à lire :', len(nouveaux))
        with cf.ThreadPoolExecutor(6) as ex:
            for i in range(0, len(nouveaux), 12):
                if time.time() - T0 > a.budget: break
                for j, d in ex.map(lambda j: lire_jour(j, a_faire[j], cpref, chex), nouveaux[i:i + 12]):
                    if not d or d['n'] < 1000: continue
                    (J / f'{j}.json.gz').write_bytes(gzip.compress(json.dumps(d, separators=(',', ':')).encode(), 6)); n += 1
                print(' ', i + 12, '/', len(nouveaux), round(time.time() - T0), 's', flush=True)
        reste = len([j for j in a_faire if not (J / f'{j}.json.gz').exists()])
    print('Ajoutées :', n, '; reste :', reste)
    agreger(a.etat, a.sortie)
    pathlib.Path('/tmp/lignes-reste').write_text(str(reste)); pathlib.Path('/tmp/lignes-ajoutees').write_text(str(n))

if __name__ == '__main__':
    main()
