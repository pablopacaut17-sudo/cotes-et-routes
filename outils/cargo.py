#!/usr/bin/env python3
"""Vols cargo d'après NOS archives de vols (chantier « Cargo », demande de Pablo du 28/12/2026).

Lit (sans jamais y écrire) les journées de vols ADSB.lol (ODbL 1.0) des dépôts cotes-et-routes-vols-AAAA et
cotes-et-routes-vols par raw.githubusercontent.com, et les fiches d'appareils (branche « fiches-avions » :
modèle exact, date de construction, d'après OpenSky Network, FAA, Transports Canada, ANAC, IAA, Wikidata).

Un vol est « cargo » si (aviation militaire et drones toujours écartés) :
  1. son indicatif commence par le préfixe OACI d'une compagnie tout-cargo (liste ouverte TOUT_CARGO, complétée
     automatiquement : préfixe dont ≥ 70 % des vols d'avions identifiés sont faits par des versions cargo, ≥ 60 vols) ;
  2. ou l'avion est une version cargo (modèle de la fiche : 777F, 747-8F, 767-300F, A330-200F, P2F, BCF, SF, PCF…),
     ce qui couvre les vols cargo des compagnies mixtes (Qatar Airways, Emirates, Cathay, Korean, Turkish…) ;
  3. ou son type n'existe qu'en cargo dans l'aviation civile (MD-11, An-124…).

Entrées gardées jour après jour dans la branche « cargo » (une seule version, réécrite) : j/AAAA-MM-JJ.json.gz
(vols cargo de la journée + statistiques par préfixe pour la découverte). Sorties dans data/cargo/ (branche main) :
  reperes.json        préfixes cargo + adresses OACI des avions-cargos (carte en direct, radar spotting)
  resume.json         totaux par jour / mois / an, classement des aéroports et des compagnies, gros porteurs
  lignes.json         100 lignes cargo les plus fréquentées (12 derniers mois et année par année)
  ap/<IATA>.json      fiche cargo d'un aéroport ; cie/<OACI>.json fiche d'une compagnie cargo
Usage : python3 outils/cargo.py --etat /tmp/cg --fiches /tmp/fa/f --sortie data/cargo [--budget 2700]
"""
import argparse, collections, concurrent.futures as cf, datetime, glob, gzip, json, os, pathlib, re, sys, time, urllib.request

U = 'https://raw.githubusercontent.com/pablopacaut17-sudo/'
# Compagnies tout-cargo et express (préfixe OACI de l'indicatif radio) — liste ouverte, complétée par la découverte.
TOUT_CARGO = {
    'FDX': 'FedEx Express', 'UPS': 'UPS Airlines', 'GTI': 'Atlas Air', 'CLX': 'Cargolux', 'CKS': 'Kalitta Air',
    'ABW': 'AirBridgeCargo', 'BOX': 'AeroLogic', 'DHK': 'DHL Air UK', 'DHX': 'DHL International Aviation ME',
    'BCS': 'European Air Transport Leipzig (DHL)', 'DAE': 'DHL Aero Expreso', 'CAO': 'Air China Cargo', 'CSS': 'SF Airlines',
    'NCA': 'Nippon Cargo Airlines', 'GEC': 'Lufthansa Cargo', 'CKK': 'China Cargo Airlines', 'AHK': 'Air Hong Kong',
    'HKC': 'Hong Kong Air Cargo', 'AZG': 'Silk Way West Airlines', 'MNB': 'MNG Airlines', 'TAY': 'ASL Airlines Belgium',
    'ICV': 'Cargolux Italia', 'CJT': 'Cargojet', 'CYZ': 'China Postal Airlines', 'CTJ': 'Tianjin Air Cargo',
    'LCO': 'LATAM Cargo Chile', 'TPA': 'Avianca Cargo', 'BDA': 'Blue Dart Aviation', 'KYE': 'Sky Lease Cargo',
    'SRR': 'Star Air', 'MAA': 'MasAir', 'ABX': 'ABX Air', 'ATN': 'Air Transport International', 'WGN': 'Western Global Airlines',
    'PAC': 'Polar Air Cargo', 'MPH': 'Martinair Cargo', 'SWN': 'West Atlantic', 'NPT': 'West Atlantic UK', 'AJT': 'Amerijet International',
    'YZR': 'Suparna Airlines', 'GSS': 'Global Supply Systems', 'ABR': 'ASL Airlines Ireland', 'MTN': 'Mountain Air Cargo',
    'NCR': 'National Airlines', 'AIH': 'Air Incheon', 'RMY': 'Raya Airways', 'VTM': 'Aeronaves TSM', 'EIA': 'Evergreen International', 'CMB': 'U.S. Transglobal', 'RTM': 'Aero Union'
}
# Compagnies mixtes citées par Pablo : seuls leurs vols faits par des avions-cargos comptent (règle 2).
MIXTES = {'QTR': 'Qatar Airways', 'ABD': 'Air Atlanta Icelandic', 'KZR': 'Air Astana', 'UAE': 'Emirates', 'ETD': 'Etihad Airways',
          'CPA': 'Cathay Pacific', 'KAL': 'Korean Air', 'AAR': 'Asiana Airlines', 'CAL': 'China Airlines', 'EVA': 'EVA Air',
          'SIA': 'Singapore Airlines', 'ETH': 'Ethiopian Airlines', 'THY': 'Turkish Airlines', 'SVA': 'Saudia', 'ANA': 'All Nippon Airways',
          'AFR': 'Air France', 'KLM': 'KLM', 'CSN': 'China Southern', 'CES': 'China Eastern', 'ASA': 'Alaska Airlines', 'ACA': 'Air Canada',
          'MSR': 'EgyptAir', 'RAM': 'Royal Air Maroc', 'AIC': 'Air India', 'FPO': 'ASL Airlines France', 'MAS': 'Malaysia Airlines',
          'LAN': 'LATAM Airlines', 'TAM': 'LATAM Brasil', 'AZU': 'Azul', 'GLO': 'Gol', 'AXM': 'AirAsia', 'JAL': 'Japan Airlines'}
TYPES_CARGO = {'MD11', 'A124', 'A225', 'AN12', 'AN26', 'B74F'}  # types civils qui ne volent plus qu'en cargo
MIL_TYPES = {'C17', 'C5', 'C5M', 'C130', 'C30J', 'A400', 'K35R', 'K35E', 'KC10', 'DC10M', 'K46', 'KC2', 'E3TF', 'E3CF', 'E6', 'E8', 'P8', 'P3',
             'C2', 'C27J', 'C295', 'CN35', 'A332M', 'MRTT', 'R135', 'C135', 'C141', 'Y20', 'KJ2', 'IL78', 'TU95', 'B52', 'U2', 'Q4', 'Q9', 'MQ9',
             'H60', 'H47', 'V22', 'C160', 'KC39', 'E2', 'E7WW', 'GLEX'}
MIL_CS = re.compile(r'^(RCH|RRR|CFC|ASY|GAF|FAF|CTM|IAM|BAF|NAF|PLF|HKY|SPAR|SAM|VENUS|CNV|PAT|DUKE|REACH|NATO|MMF|SHF|SUI|HUAF|AME|LAF|RFR|IFC|TUAF|HRZ|CEF|AIO|ROF|RSF|KAF|QAF|UAF|SVF|NOW|DAF|BRK|ARMY|NAVY|EVAC|CASA|ESP|MOOSE|TARTN|ASCOT|RRF|KIWI|POLO|TOPCAT|LAGR|SNTRY)')
FREIGHTER = re.compile(r'(\dF\b|\dPF\b|\dRF\b|\dSF\b|\dCF\b|\dEF\b|F\(ER\)|\(F\)|\bBCF\b|BDSF|P2F|\(SF\)|\bSF\b|\bPCF\b|-F\b|\sF$|\dF\(|FREIGHTER|A300F|A300 F|A300-F|C-?F\b)', re.I)
AVION_DE_LIGNE = re.compile(r'^(B7\d|B[37]\d\w|A3\d|A2\d|MD[189]|DC[189]|AT[4-7]|ATP|A12|A22|AN[12]|IL[16]|B46|BA4|F27|F50|CRJ|E1\d|E2\d|E\d{3}|L10|B72|DH8|SW4|SF3|C208|C408|BE20)')

def famille(t, mod, fr=True):
    """Nom lisible de la version cargo (pour les gros porteurs)."""
    m = (mod or '').upper()
    if t in ('A359', 'A35K', 'A35F') and 'A350F' not in m: return 'A350 (passagers)'
    if t == 'B77W' and not fr: return '777-300ER'
    if t == 'B748': return '747-8F'
    if t == 'B744' or t == 'B74F' or t == 'B742': return '747-400F' if t != 'B742' else '747-200F'
    if t in ('B77L', 'B778', 'B77W') and re.search(r'777-?F|777F|7\w\wF\b', m): return '777F'
    if t == 'B77L': return '777F'
    if t == 'B77W': return '777-300ERSF'
    if 'A350F' in m or t == 'A35F': return 'A350F'
    if t == 'MD11': return 'MD-11F'
    if t in ('DC10', 'MD10'): return 'MD-10 / DC-10F'
    if t in ('B762', 'B763', 'B764'): return '767F'
    if t in ('A332', 'A333', 'A330'): return 'A330F / A330P2F'
    if t in ('A306', 'A30B', 'A310'): return 'A300-600F' if t != 'A310' else 'A310F'
    if t == 'A124': return 'An-124'
    if t == 'A225': return 'An-225'
    if t in ('B752', 'B753'): return '757F'
    if t.startswith('B73') or t.startswith('B38'): return '737F'
    if t in ('A321', 'A320', 'A21N'): return 'A321P2F' if t != 'A320' else 'A320P2F'
    if t.startswith('AT'): return 'ATR F'
    if t == 'IL76': return 'Il-76'
    if t == 'AN12': return 'An-12'
    if t == 'C208': return 'Cessna Caravan'
    return t or '?'
GROS = {'747-8F', '747-400F', '747-200F', '777F', '777-300ERSF', 'A350F', 'MD-11F', 'MD-10 / DC-10F', '767F', '767-200F', 'A330F / A330P2F',
        'A300-600F', 'A310F', 'An-124', 'An-225', 'Il-76'}

def get(u, essais=3, t=120):
    for i in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'cotes-et-routes (robot cargo)'}), timeout=t) as r: return r.read()
        except Exception as e:
            if '404' in str(e): return None
            time.sleep(4 * (i + 1))
    return None

def lj(p, d):
    try: return json.loads(pathlib.Path(p).read_text())
    except Exception: return d

def ecrire(p, d):
    p = pathlib.Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

# ---------------------------------------------------------------- fiches des appareils -> versions cargo
def charger_fiches(dossier):
    REG, HEX, NOMS = {}, {}, collections.defaultdict(collections.Counter)
    for f in glob.glob(os.path.join(dossier, '*.json.gz')):
        try: d = json.loads(gzip.decompress(open(f, 'rb').read()))
        except Exception: continue
        for k, v in d.items():
            if not isinstance(v, dict): continue
            t = str(v.get('t') or ''); mod = str(v.get('mod') or '')
            if v.get('oi') and v.get('op'): NOMS[v['oi']][v['op']] += 1
            if not AVION_DE_LIGNE.match(t): continue
            fr = bool(FREIGHTER.search(mod)) or t in TYPES_CARGO
            an = str(v.get('b') or '')[:4]
            x = (t, mod[:40], an if re.match(r'^(19|20)\d\d$', an) else '', fr)
            REG[k] = x
            if v.get('i'): HEX[str(v['i']).lower()] = (k,) + x
    noms = {oi: c.most_common(1)[0][0] for oi, c in NOMS.items()}
    return REG, HEX, noms

def militaire(hexa, t, cs, mod=''):
    if t in MIL_TYPES or MIL_CS.match(cs or ''): return True
    if hexa[:2] in ('ae', 'af') or hexa[:3] in ('43c', '3b7', '3f4', '3f5', '3f6', '3f7'): return True  # US / GB / FR / DE militaires (blocs OACI)
    return bool(re.match(r'^(C-\d|KC-|E-\d|P-\d|CH-|UH-|MH-|HH-|RC-|EC-\d)', mod or ''))

# ---------------------------------------------------------------- une journée
CH = ['icao24', 'immatriculation', 'type', 'indicatif', 'debut_utc', 'fin_utc', 'depart', 'arrivee', 'altitude_max_ft', 'distance_km']
def lire_jour(j, depot, REG, HEX, prefs):
    b = get(f'{U}{depot}/main/jours/{j}.json.gz')
    if not b: return j, None
    try: d = json.loads(gzip.decompress(b))
    except Exception: return j, None
    c = d.get('champs'); ix = [c.index(n) if isinstance(c, list) and n in c else i for i, n in enumerate(CH)]
    P = collections.defaultdict(lambda: [0, 0, 0]); garde = []; parpref = collections.defaultdict(list)
    for v in d.get('vols', []):
        g = lambda i: (v[ix[i]] if ix[i] is not None and ix[i] < len(v) else '')
        hexa = str(g(0) or '').lower(); reg = str(g(1) or '').strip().upper(); t = str(g(2) or '').upper(); cs = str(g(3) or '').strip().upper()
        f = REG.get(reg) or (HEX.get(hexa) or (None,) * 5)[1:] if (reg in REG or hexa in HEX) else None
        if f and f[0] is None: f = None
        mod = f[1] if f else ''
        if not t and f: t = f[0]
        if militaire(hexa, t, cs, mod): continue
        pre = cs[:3] if re.match(r'^[A-Z]{3}\d', cs) else ''
        fr = bool(f and f[3]) or t in TYPES_CARGO
        if pre:
            P[pre][0] += 1
            if f: P[pre][1] += 1
            if fr: P[pre][2] += 1
        dist = g(9); dist = int(dist) if isinstance(dist, (int, float)) else 0
        ligne = [hexa, reg, t, cs, str(g(6) or ''), str(g(7) or ''), dist, 1 if fr else 0]
        if fr or pre in prefs: garde.append(ligne)
        elif pre: parpref[pre].append(ligne)
    # préfixe surtout cargo ce jour-là : on garde aussi ses autres vols (pour la découverte des compagnies cargo)
    for pre, L in parpref.items():
        a, b_, c_ = P[pre]
        if c_ >= 2 and b_ and c_ / b_ >= 0.5: garde.extend(L)
    stats = {p: x for p, x in P.items() if x[2] > 0}
    return j, {'jour': j, 'n': len(d.get('vols', [])), 'champs': ['icao24', 'immat', 'type', 'indicatif', 'depart', 'arrivee', 'km', 'avion_cargo'],
               'vols': garde, 'prefixes': stats}

# ---------------------------------------------------------------- agrégation
def agreger(etat, REG, HEX, noms, aps, sortie):
    fichiers = sorted(glob.glob(os.path.join(etat, 'j', '*.json.gz')))
    jours = {}
    for f in fichiers:
        try: jours[os.path.basename(f)[:10]] = json.loads(gzip.decompress(open(f, 'rb').read()))
        except Exception: pass
    if not jours: print('Aucune journée'); return
    # découverte : préfixes dont ≥ 70 % des vols d'avions identifiés sont faits par des avions-cargos
    S = collections.defaultdict(lambda: [0, 0, 0])
    for d in jours.values():
        for p, x in d.get('prefixes', {}).items():
            for i in range(3): S[p][i] += x[i]
    decouverts = {p: noms.get(p, p) for p, (a, b, c) in S.items() if p not in TOUT_CARGO and p not in MIXTES and c >= 60 and b and c / b >= 0.7}
    CARGO = dict(TOUT_CARGO); CARGO.update(decouverts)
    def nom(p): return TOUT_CARGO.get(p) or MIXTES.get(p) or noms.get(p) or p
    dern = max(jours); d_dern = datetime.date.fromisoformat(dern); debut12 = (d_dern - datetime.timedelta(days=364)).isoformat()
    an_courant = datetime.date.today().year
    parjour, total_jour = {}, {}
    AP = collections.defaultdict(lambda: {'j': collections.Counter(), 'm': collections.Counter(), 'a': collections.Counter(), 'c': collections.Counter(),
                                          'c12': collections.Counter(), 't': collections.Counter(), 'g': collections.Counter(), 'dest': collections.Counter(), 'n12': 0})
    CI = collections.defaultdict(lambda: {'m': collections.Counter(), 'a': collections.Counter(), 'h': collections.Counter(), 'l': collections.Counter(),
                                          'g': collections.Counter(), 'flotte': {}, 'n12': 0})
    LI = collections.defaultdict(lambda: {'n12': 0, 'a': collections.Counter(), 'c': collections.Counter(), 't': collections.Counter(), 'km': 0})
    GPc = collections.defaultdict(collections.Counter); GP = collections.Counter(); GPa = collections.defaultdict(collections.Counter); HEXCARGO = set(); IMCARGO = set(); MOIS = collections.Counter(); ANS = collections.Counter()
    for j in sorted(jours):
        d = jours[j]; n = 0; m = j[:7]; a = j[:4]; r12 = j >= debut12
        for hexa, reg, t, cs, dep, arr, km, fr in d['vols']:
            pre = cs[:3] if re.match(r'^[A-Z]{3}\d', cs) else ''
            if not (fr or pre in CARGO): continue
            n += 1
            f = REG.get(reg) or (HEX.get(hexa) or (None,) * 5)[1:]
            mod = (f[1] if f and f[0] else '') or ''
            fam = famille(t, mod, bool(fr)) if t else '?'
            if r12 and hexa: HEXCARGO.add(hexa)
            if r12 and reg and AVION_DE_LIGNE.match(t or ''): IMCARGO.add(reg)
            op = pre or (f'immat:{reg}' if reg else '')
            if fam in GROS:
                GP[fam] += r12; GPa[a][fam] += 1
                if r12: GPc[fam][pre or '?'] += 1
            for code, autre, sens in ((dep, arr, 'd'), (arr, dep, 'a')):
                if not code: continue
                x = AP[code]; x['j'][j] += 1; x['m'][m] += 1; x['a'][a] += 1; x['c'][pre or '?'] += 1; x['t'][fam] += 1
                if r12: x['n12'] += 1; x['c12'][pre or '?'] += 1
                if fam in GROS: x['g'][fam] += 1
                if autre and r12: x['dest'][autre] += 1
            if pre:
                c = CI[pre]; c['m'][m] += 1; c['a'][a] += 1
                if r12:
                    c['n12'] += 1
                    for code in (dep, arr):
                        if code: c['h'][code] += 1
                    if dep and arr and dep != arr: c['l']['-'.join(sorted((dep, arr)))] += 1
                    if fam in GROS: c['g'][fam] += 1
                    k = reg or ('#' + hexa)
                    if k not in c['flotte']: c['flotte'][k] = [t, mod, (f[2] if f and f[0] else ''), 0, fam]
                    c['flotte'][k][3] += 1
            if dep and arr and dep != arr:
                k = '-'.join(sorted((dep, arr))); L = LI[k]; L['a'][a] += 1
                if r12: L['n12'] += 1; L['c'][pre or '?'] += 1; L['t'][fam] += 1; L['km'] = max(L['km'], km or 0)
        parjour[j] = n; total_jour[j] = d.get('n', 0); MOIS[m] += n; ANS[a] += n
    jours_par_an = collections.Counter(j[:4] for j in jours)
    def ap_info(c):
        x = aps.get(c) or {}
        return {'code': c, 'oaci': x.get('oaci', ''), 'nom': x.get('nom', ''), 'ville': x.get('ville', ''), 'pays': x.get('pays', '')}
    maj = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M')
    SRC = 'Archives Cotes & Routes des vols ADS-B (ADSB.lol, ODbL 1.0) + fiches des appareils (OpenSky Network, FAA…). Vols observés, pas les horaires officiels ; aviation militaire écartée.'
    # aéroports
    classement = sorted(((c, x['n12']) for c, x in AP.items() if len(c) in (3, 4) and x['n12']), key=lambda y: -y[1])
    rang = {c: i + 1 for i, (c, _) in enumerate(classement)}
    out = pathlib.Path(sortie); (out / 'ap').mkdir(parents=True, exist_ok=True); (out / 'cie').mkdir(parents=True, exist_ok=True)
    for f in (out / 'ap').glob('*.json'): f.unlink()
    for f in (out / 'cie').glob('*.json'): f.unlink()
    j60 = sorted(jours)[-60:]
    liste_ap = []
    for c, n12 in classement:
        x = AP[c]
        if sum(x['a'].values()) < 60: continue
        liste_ap.append(c)
        ecrire(out / 'ap' / f'{c}.json', dict(ap_info(c), maj=maj, source=SRC, rang=rang[c], sur=len(classement), vols_12_mois=n12,
            par_jour={j: x['j'].get(j, 0) for j in j60}, par_mois=dict(sorted(x['m'].items())), par_an=dict(sorted(x['a'].items())),
            jours_par_an=dict(jours_par_an),
            compagnies=[[p, nom(p) if p != '?' else 'indicatif inconnu', k] for p, k in x['c12'].most_common(20)],
            types=x['t'].most_common(15), gros_porteurs=x['g'].most_common(), destinations=[[d_, ap_info(d_)['ville'], k] for d_, k in x['dest'].most_common(15)]))
    # compagnies (tout-cargo, découvertes, et mixtes avec vols d'avions-cargos)
    an_ref = datetime.date.fromisoformat(dern).year
    liste_ci = []
    for p, c in sorted(CI.items(), key=lambda y: -y[1]['n12']):
        if c['n12'] < 50: continue
        fl = c['flotte']; parT = collections.defaultdict(lambda: [0, 0, 0, collections.Counter()])
        for k, (t, mod, an, nv, fam) in fl.items():
            if nv < 3 or fam == '?' or not AVION_DE_LIGNE.match(t or ''): continue  # avion de ligne vu au moins 3 fois en 12 mois
            z = parT[fam]; z[0] += 1
            if an: z[1] += an_ref - int(an); z[2] += 1
            if mod: z[3][mod] += 1
        flotte = sorted(([fam, z[0], round(z[1] / z[2], 1) if z[2] else None, [m_ for m_, _ in z[3].most_common(3)]] for fam, z in parT.items()), key=lambda y: -y[1])
        ages = [an_ref - int(an) for (t, mod, an, nv, fam) in fl.values() if an and nv >= 3 and AVION_DE_LIGNE.match(t or '')]
        genre = 'tout-cargo' if p in TOUT_CARGO else ('découverte' if p in decouverts else ('mixte' if p in MIXTES else 'avions-cargos'))
        liste_ci.append([p, nom(p), genre, c['n12']])
        avions = sorted(([k, t, mod, an, nv] for k, (t, mod, an, nv, fam) in fl.items() if nv >= 3), key=lambda y: -y[4])[:300]
        ecrire(out / 'cie' / f'{p}.json', {'code': p, 'nom': nom(p), 'genre': genre, 'maj': maj, 'source': SRC, 'vols_12_mois': c['n12'],
            'par_mois': dict(sorted(c['m'].items())), 'par_an': dict(sorted(c['a'].items())), 'jours_par_an': dict(jours_par_an),
            'flotte': flotte, 'nb_avions': sum(z[1] for z in flotte), 'age_moyen': round(sum(ages) / len(ages), 1) if ages else None,
            'hubs': [[h, ap_info(h)['ville'], k] for h, k in c['h'].most_common(10)],
            'lignes': [k.split('-') + [n] for k, n in c['l'].most_common(20)], 'gros_porteurs': c['g'].most_common(), 'avions': avions})
    # lignes
    top = sorted(LI.items(), key=lambda y: -y[1]['n12'])[:100]
    lignes = [{'a': k.split('-')[0], 'b': k.split('-')[1], 'va': ap_info(k.split('-')[0])['ville'], 'vb': ap_info(k.split('-')[1])['ville'],
               'n': L['n12'], 'km': L['km'], 'cies': [[p, nom(p) if p != '?' else '?', n] for p, n in L['c'].most_common(4)],
               'types': L['t'].most_common(4), 'par_an': dict(sorted(L['a'].items()))} for k, L in top]
    par_an_l = {}
    for a in sorted(jours_par_an):
        par_an_l[a] = [k.split('-') + [L['a'][a]] for k, L in sorted(LI.items(), key=lambda y: -y[1]['a'].get(a, 0))[:30] if L['a'].get(a)]
    ecrire(out / 'lignes.json', {'maj': maj, 'source': SRC, 'periode': [debut12, dern], 'lignes': lignes, 'par_an': par_an_l,
           'note': 'Aller et retour additionnés (A ↔ B). Lignes vues dans nos archives des vols ADS-B : un vol sans aéroport de départ ou d’arrivée reconnu n’est pas compté.'})
    # repères pour le direct
    for k, x in HEX.items():
        if x[4]: HEXCARGO.add(k)
    for k, x in REG.items():
        if x[3]: IMCARGO.add(k)
    ecrire(out / 'reperes.json', {'maj': maj, 'prefixes': CARGO, 'mixtes': MIXTES, 'types': sorted(TYPES_CARGO), 'hex': sorted(HEXCARGO), 'immat': sorted(IMCARGO),
           'note': 'Préfixes OACI des compagnies tout-cargo (liste ouverte + découverte automatique) et adresses OACI des avions-cargos (fiches des appareils, vols cargo des 12 derniers mois).'})
    # résumé
    flotte_mondiale = collections.Counter(famille(x[0], x[1]) for x in REG.values() if x[3])
    ecrire(out / 'resume.json', {'maj': maj, 'source': SRC, 'dernier_jour': dern, 'premier_jour': min(jours), 'jours': len(jours),
        'jours_par_an': dict(sorted(jours_par_an.items())), 'par_an': dict(sorted(ANS.items())), 'par_mois': dict(sorted(MOIS.items())),
        'par_jour': {j: parjour[j] for j in sorted(jours)[-90:]}, 'part_jour': {j: round(100 * parjour[j] / total_jour[j], 2) for j in sorted(jours)[-90:] if total_jour.get(j)},
        'vols_12_mois': sum(parjour[j] for j in jours if j >= debut12), 'periode_12_mois': [debut12, dern],
        'aeroports': [dict(ap_info(c), n=n, fiche=c in liste_ap) for c, n in classement[:50]],
        'nb_aeroports': len(classement), 'fiches_aeroports': liste_ap,
        'index_aeroports': [[c, ap_info(c)['ville'], ap_info(c)['nom'], ap_info(c)['oaci'], AP[c]['n12']] for c in liste_ap],
        'gros_porteurs_cies': {f_: [[p_, nom(p_) if p_ != '?' else '?', n_] for p_, n_ in c_.most_common(8)] for f_, c_ in GPc.items()},
        'compagnies': liste_ci, 'decouvertes': decouverts,
        'gros_porteurs': GP.most_common(), 'gros_porteurs_par_an': {a: GPa[a].most_common() for a in sorted(GPa)},
        'flotte_cargo_fiches': flotte_mondiale.most_common(25), 'nb_avions_cargo_fiches': sum(flotte_mondiale.values()),
        'note_classement': 'Classement par nombre de vols cargo vus dans nos archives (départs + arrivées, 12 derniers mois). Le classement en tonnes reste celui d’ACI, plus haut dans la rubrique.'})
    print('Agrégé :', len(jours), 'journées,', len(liste_ap), 'aéroports,', len(liste_ci), 'compagnies, découvertes :', ', '.join(sorted(decouverts)))
    print('Premiers aéroports :', classement[:10])

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--etat', default='/tmp/cg'); ap.add_argument('--fiches', default='/tmp/fa/f'); ap.add_argument('--sortie', default='data/cargo')
    ap.add_argument('--budget', type=int, default=2700); ap.add_argument('--max', type=int, default=100000); ap.add_argument('--jours', default='')
    ap.add_argument('--fichier-jour', default='', help='test local : une journée déjà téléchargée')
    a = ap.parse_args(); T0 = time.time()
    REG, HEX, noms = charger_fiches(a.fiches)
    print('Fiches :', len(REG), 'avions de ligne,', sum(1 for x in REG.values() if x[3]), 'versions cargo', round(time.time() - T0), 's')
    aps = {}
    try:
        D = json.load(open('data/airports.json')); F = D['fields']
        for x in D['airports']: aps[x[0]] = {'oaci': x[1], 'nom': x[2], 'ville': x[3], 'pays': x[4]}
    except Exception as e: print('aéroports :', e)
    J = pathlib.Path(a.etat) / 'j'; J.mkdir(parents=True, exist_ok=True)
    faits = {p.name[:10] for p in J.glob('*.json.gz')}
    prefs = set(TOUT_CARGO)
    a_faire = {}
    if a.fichier_jour:
        pass
    else:
        SOURCES = [f'cotes-et-routes-vols-{y}' for y in range(2023, datetime.date.today().year + 1)] + ['cotes-et-routes-vols']
        for depot in SOURCES:
            ix = get(U + depot + '/main/index.json')
            try: L = json.loads(ix).get('jours') or [] if ix else []
            except Exception: L = []
            for j in L:
                if re.match(r'^\d{4}-\d\d-\d\d$', j) and j not in faits: a_faire.setdefault(j, depot)
        if a.jours: a_faire = {j: d for j, d in a_faire.items() if j.startswith(a.jours)}
    nouveaux = sorted(a_faire, reverse=True)[:a.max]
    print('Journées à lire :', len(nouveaux))
    n = 0
    with cf.ThreadPoolExecutor(6) as ex:
        for i in range(0, len(nouveaux), 12):
            if time.time() - T0 > a.budget: break
            for j, d in ex.map(lambda j: lire_jour(j, a_faire[j], REG, HEX, prefs), nouveaux[i:i + 12]):
                if not d or d['n'] < 1000: continue
                (J / f'{j}.json.gz').write_bytes(gzip.compress(json.dumps(d, separators=(',', ':')).encode(), 6)); n += 1
            print(' ', i + 12, '/', len(nouveaux), round(time.time() - T0), 's')
    reste = len([j for j in a_faire if not (J / f'{j}.json.gz').exists()])
    print('Ajoutées :', n, '; reste :', reste)
    agreger(a.etat, REG, HEX, noms, aps, a.sortie)
    pathlib.Path(a.etat, 'etat.json').write_text(json.dumps({'maj': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M'),
        'journees': len(list(J.glob('*.json.gz'))), 'reste': reste, 'ajoutees': n}))
    pathlib.Path('/tmp/cargo-reste').write_text(str(reste)); pathlib.Path('/tmp/cargo-ajoutees').write_text(str(n))

if __name__ == '__main__':
    main()
