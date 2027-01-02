#!/usr/bin/env python3
"""L'âge de la flotte qui vole vraiment (idée « Regard du passionné » du 02/01/2027).

Pour chaque semaine ISO complète des archives ADSB.lol (ODbL 1.0) des dépôts cotes-et-routes-vols-AAAA et
cotes-et-routes-vols (lues par raw.githubusercontent.com, jamais clonées ; mêmes règles que outils/voyageurs.py :
avions de ligne, aviation militaire écartée), on prend les avions de chaque compagnie (préfixe OACI le plus fréquent
de leurs indicatifs dans la semaine) qui ont réellement volé, et on calcule leur âge moyen à partir de l'année de
construction connue :
  - registres officiels ouverts déjà dans le site : FAA (États-Unis, domaine public, par code ICAO), ANAC Brésil (RAB),
    IAA Irlande (par immatriculation), annuaire data/immat (année quand elle est connue) ;
  - avions neufs détectés par outils/dormeurs.py (premier vol capté au départ d'une usine : année de ce vol).
L'âge n'est donné que pour les avions dont l'année est connue (champ « dates » = combien ; la couverture est indiquée).
Comparaison avec l'âge de la flotte inscrite (data/fleetage.json, registre FAA ; sinon data/fleetage-world.json).

Sorties (branche main, archivées par l'archiveur) dans data/age-flotte/ :
  AAAA/CIE.json          semaine par semaine : [en vol, dont datés, âge moyen, âge médian, année moyenne, plus vieux (âge, immat, type)]
  semaines/AAAA-Sww.json  les 40 plus vieux avions de ligne captés en vol cette semaine-là (figé)
  index.json             dernière semaine, compagnies (âge en vol, âge inscrit, été / hiver), plus vieux avions
Usage : python3 outils/age-flotte.py --sortie data/age-flotte [--semaines 400] [--budget 1500]
"""
import argparse, collections, concurrent.futures as cf, datetime, glob, importlib.util, json, pathlib, re, statistics, sys, time

ICI = pathlib.Path(__file__).resolve().parent
s = importlib.util.spec_from_file_location('voyageurs', ICI / 'voyageurs.py'); vy = importlib.util.module_from_spec(s); s.loader.exec_module(vy)
s = importlib.util.spec_from_file_location('dormeurs', ICI / 'dormeurs.py'); dm = importlib.util.module_from_spec(s); s.loader.exec_module(dm)

SOURCE = ('ADSB.lol (ODbL 1.0), archives Cotes & Routes ; années de construction : registres FAA (domaine public), '
          'ANAC Brésil, IAA Irlande, annuaire des immatriculations, avions neufs sortis d’usine (Cotes & Routes)')
REGLE = ("avions de ligne captés en vol dans la semaine (au moins une étape de 50 km), rangés par compagnie (préfixe OACI "
         "le plus fréquent de leurs indicatifs) ; âge = année de la semaine − année de construction, seulement pour les avions "
         "dont l'année est connue ; une compagnie n'est classée que si au moins 10 de ses avions en vol sont datés")
# premières livraisons des types courants : une année de registre plus ancienne est une erreur de saisie, écartée
MIN_AN = {'SF34': 1984, 'SB20': 1994, 'A318': 2003, 'A319': 1996, 'A320': 1988, 'A321': 1994, 'A19N': 2019, 'A20N': 2016, 'A21N': 2017,
          'A332': 1998, 'A333': 1993, 'A339': 2018, 'A343': 1993, 'A346': 2002, 'A359': 2015, 'A35K': 2018, 'A388': 2007, 'BCS1': 2016,
          'BCS3': 2016, 'B712': 1999, 'B737': 1997, 'B738': 1998, 'B739': 2001, 'B37M': 2021, 'B38M': 2017, 'B39M': 2018, 'B3XM': 2024,
          'B752': 1983, 'B753': 2002, 'B762': 1982, 'B763': 1986, 'B764': 2000, 'B772': 1995, 'B77L': 2005, 'B77W': 2004, 'B788': 2011,
          'B789': 2014, 'B78X': 2018, 'B744': 1989, 'B748': 2011, 'E170': 2004, 'E75L': 2004, 'E75S': 2004, 'E190': 2005, 'E195': 2006,
          'E290': 2018, 'E295': 2019, 'CRJ2': 1992, 'CRJ7': 2001, 'CRJ9': 2002, 'CRJX': 2009, 'DH8D': 1999, 'AT75': 1997, 'AT76': 2011,
          'AT45': 1996, 'AT46': 2012, 'AT72': 1989, 'AT43': 1985, 'MD11': 1990, 'MD88': 1987, 'MD90': 1995, 'E145': 1996, 'E135': 1999,
          'C919': 2022, 'ARJ21': 2015, 'AJ27': 2015, 'SU95': 2011}
PETITS = re.compile(r'^(BE\d\d|B350|PC12|PC24|C208|C408|P180|PA\d\d|C25[A-C]|C5\d\w|C68A|C700|E5[45]\d|LJ\d\d|GL\w\w|CL[36]\d|F2TH|FA\w\w|G[2-7]\d\d|GLF\d|H25B)$')   # avions d'affaires et petits avions écartés des doyens
CHAMPS = ['en_vol', 'dates', 'age_moyen', 'age_median', 'annee_moyenne', 'plus_vieux_age', 'plus_vieux_immat', 'plus_vieux_type']


def annees():
    """{('h', hex) ou ('r', immat): (année, source)}"""
    Y = {}
    def met(k, y, src):
        try: y = int(str(y)[:4])
        except (TypeError, ValueError): return
        if 1950 < y <= datetime.date.today().year: Y.setdefault(k, (y, src))
    for f in sorted(glob.glob('data/dormeurs/semaines/*.json')):   # avions neufs : année exacte du premier vol
        try:
            for z in json.load(open(f, encoding='utf-8')).get('neufs') or []: met(('h', z[1]), z[4][:4], 'usine')
        except Exception as e: print('neufs', f, e)
    for f in glob.glob('data/registres/us/*.json'):
        try:
            for r, v in json.load(open(f, encoding='utf-8'))['avions'].items():
                if len(v) > 4 and v[4]: met(('h', v[4].lower()), v[1], 'FAA')
                met(('r', r.upper()), v[1], 'FAA')
        except Exception as e: print('FAA', f, e)
    for p, src in (('br', 'ANAC'), ('ie', 'IAA'), ('ca', 'Transports Canada')):
        try:
            for r, v in json.load(open(f'data/registres/{p}.json', encoding='utf-8'))['avions'].items(): met(('r', r.upper()), v[1] if len(v) > 1 else '', src)
        except Exception as e: print(p, e)
    for f in glob.glob('data/immat/*.json'):
        if f.endswith(('index.json', 'nouveaux.json')): continue
        try:
            for r, v in json.load(open(f, encoding='utf-8')).items():
                if isinstance(v, list) and len(v) > 4 and v[4]: met(('h', str(v[0]).lower()), v[4], 'annuaire'); met(('r', r.upper()), v[4], 'annuaire')
        except Exception as e: print('immat', f, e)
    return Y


def ecrire(p, d): dm.ecrire(p, d, True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sortie', default='data/age-flotte'); ap.add_argument('--semaines', type=int, default=400)
    ap.add_argument('--budget', type=int, default=1500)
    a = ap.parse_args(); T0 = time.time(); vy.aeroports(); noms = vy.tl.compagnies_alx()
    S = pathlib.Path(a.sortie); (S / 'semaines').mkdir(parents=True, exist_ok=True)
    Y = annees(); print('Années de construction connues :', len(Y))
    depot = {}
    for dp in [f'cotes-et-routes-vols-{y}' for y in range(2023, datetime.date.today().year + 1)] + ['cotes-et-routes-vols']:
        ix = vy.get(vy.U + dp + '/main/index.json')
        try: Lj = (json.loads(ix).get('jours') or []) if ix else []
        except Exception: Lj = []
        for j in Lj:
            if re.match(r'^\d{4}-\d\d-\d\d$', j): depot.setdefault(j, dp)
    tous = sorted(depot); print('Journées archivées :', len(tous))
    if not tous: sys.exit('aucune journée lue')
    sem = collections.defaultdict(list)
    for j in tous:
        y, w, _ = datetime.date.fromisoformat(j).isocalendar(); sem[f'{y}-S{w:02d}'].append(j)
    def finie(k):
        d0 = datetime.date.fromisoformat(sem[k][0]); return (d0 + datetime.timedelta(days=7 - d0.isoweekday())).isoformat() <= tous[-1]
    completes = [k for k in sorted(sem) if finie(k) and len(sem[k]) >= 6]
    FL = {}   # cie: {semaine: ligne}
    for f in S.glob('[0-9]*/*.json'):
        try:
            v = json.loads(f.read_text(encoding='utf-8')); FL.setdefault(f.stem, {}).update({k: r for k, r in zip(v['semaines'], v['l']) if r})
        except Exception: pass
    faites = {p.stem for p in (S / 'semaines').glob('*.json')}
    a_faire = [k for k in completes if k not in faites]
    print('Semaines à calculer :', len(a_faire))
    n = 0
    for k in a_faire[:a.semaines]:
        if time.time() - T0 > a.budget: break
        with cf.ThreadPoolExecutor(6) as ex:
            R = [r for _, r in ex.map(lambda j: vy.lire_jour(j, depot[j]), sem[k]) if r]
        if len(R) < 6: print('Semaine', k, 'incomplète'); continue
        V = dm.semaine_vue(R); an = int(k[:4]); par = collections.defaultdict(lambda: [0, []]); vieux = []
        for h, y in V.items():
            if PETITS.match(y[1] or ''): continue   # avions d'affaires : ni dans les flottes, ni dans les doyens
            yr = Y.get(('h', h)) or Y.get(('r', (y[0] or '').upper()))
            if yr and (yr[0] > an or yr[0] < MIN_AN.get(y[1] or '', 0)): yr = None
            if y[2]: par[y[2]][0] += 1
            if not yr: continue
            if y[2]: par[y[2]][1].append((an - yr[0], yr[0], y[0], y[1]))
            if y[2] and vy.AVION_DE_LIGNE.match(y[1] or ''): vieux.append([y[0], h, y[1], y[2], yr[0], an - yr[0], yr[1]])
        for c, (nv, L) in par.items():
            if len(L) < 5 or not re.match(r'^[A-Z]{3}$', c): continue
            ages = [z[0] for z in L]; o = max(L)
            FL.setdefault(c, {})[k] = [nv, len(L), round(sum(ages) / len(ages), 1), statistics.median(ages), round(sum(z[1] for z in L) / len(L), 1), o[0], o[2], o[3]]
        vieux.sort(key=lambda z: (-z[5], z[0])); vieux = vieux[:40]
        ecrire(S / 'semaines' / f'{k}.json', {'semaine': k, 'du': sem[k][0], 'au': sem[k][-1], 'avions_en_vol': len(V),
               'avions_dates': sum(1 for h, y in V.items() if Y.get(('h', h)) or Y.get(('r', (y[0] or '').upper()))),
               'plus_vieux': vieux, 'champs': ['immat', 'hex', 'type', 'compagnie', 'annee', 'age', 'source_annee'],
               'compagnies': {z[3]: noms[z[3]][0] for z in vieux if z[3] in noms and noms[z[3]]},
               'noms_types': {z[2]: vy.NOMS_TYPES[z[2]] for z in vieux if z[2] in vy.NOMS_TYPES}, 'regle': REGLE, 'source': SOURCE})
        faites.add(k); n += 1
        print('Semaine', k, ':', len(V), 'avions,', sum(1 for c in par.values() if len(c[1]) >= 10), 'compagnies datées', round(time.time() - T0), 's', flush=True)
    if not faites: return
    der = max(faites); ks = sorted(faites)
    reg_us = (json.load(open('data/fleetage.json')).get('operators') or {}) if pathlib.Path('data/fleetage.json').exists() else {}
    reg_w = (json.load(open('data/fleetage-world.json')).get('operators') or {}) if pathlib.Path('data/fleetage-world.json').exists() else {}
    ix = []; maj = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
    # dernière saison complète : été = semaines de juin à août, hiver = décembre à février qui suit (années de construction moyennes)
    def mois(w): return datetime.date.fromisocalendar(int(w[:4]), int(w[6:]), 4).month
    def annee_iso(w): return datetime.date.fromisocalendar(int(w[:4]), int(w[6:]), 4).year
    for c, D in FL.items():
        for yy in sorted({w[:4] for w in D}):
            W = [w for w in ks if w[:4] == yy and w in D]
            if W: ecrire(S / yy / f'{c}.json', {'cie': c, 'nom': (noms.get(c) or [''])[0], 'semaines': W, 'l': [D[w] for w in W], 'champs': CHAMPS, 'regle': REGLE, 'source': SOURCE})
        r = D.get(der)
        if not r or r[1] < 10: continue
        ete, hiv = [], []
        for w, x in D.items():
            if x[1] < 10: continue
            m, yy = mois(w), annee_iso(w)
            if m in (6, 7, 8): ete.append((yy, x[4]))
            if m in (12, 1, 2): hiv.append((yy if m == 12 else yy - 1, x[4]))
        saisons = None
        for yh in sorted({z[0] for z in hiv} & {e[0] for e in ete}, reverse=True):   # dernière saison complète (≥ 6 semaines l'été et l'hiver)
            he = [x for yy, x in ete if yy == yh]; hh = [x for yy, x in hiv if yy == yh]
            if len(he) >= 6 and len(hh) >= 6: saisons = [yh, round(sum(he) / len(he), 2), round(sum(hh) / len(hh), 2)]; break
        rg = reg_us.get(c) if (reg_us.get(c) or {}).get('n', 0) >= 10 else (reg_w.get(c) if (reg_w.get(c) or {}).get('n', 0) >= 10 else None)
        ix.append([c, re.sub(r'\s*\(\d{4}\s*-\s*\d{4}\)\s*$', '', (noms.get(c) or [''])[0]), r[0], r[1], r[2], r[3], rg['moy'] if rg else None, rg['n'] if rg else None, saisons, r[5], r[6], r[7]])
    ix.sort(key=lambda z: -z[3])
    dv = json.loads((S / 'semaines' / f'{der}.json').read_text(encoding='utf-8'))
    ecrire(S / 'index.json', {'semaine': der, 'semaines': ks[::-1], 'compagnies': ix,
           'champs': ['cie', 'nom', 'en_vol', 'dates', 'age_moyen_en_vol', 'age_median_en_vol', 'age_moyen_inscrit', 'inscrits_dates',
                      'saisons_annee_ete_hiver', 'plus_vieux_age', 'plus_vieux_immat', 'plus_vieux_type'],
           'plus_vieux': dv.get('plus_vieux', [])[:20], 'noms_types': dv.get('noms_types', {}), 'noms_cies': dv.get('compagnies', {}),
           'annees_connues': len(Y), 'regle': REGLE, 'source': SOURCE, 'maj': maj})
    reste = len([k for k in completes if k not in faites])
    pathlib.Path('/tmp/age-flotte-reste').write_text(str(reste))
    print(n, 'semaines calculées ; reste', reste, ';', len(ix), 'compagnies classées')


if __name__ == '__main__':
    main()
