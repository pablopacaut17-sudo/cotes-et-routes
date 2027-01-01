#!/usr/bin/env python3
"""Les avions de ligne les plus voyageurs de la semaine (idée « Regard du passionné » : « Le tour du monde d'un avion », 01/01/2027).

Lit (sans jamais y écrire) les journées de vols ADSB.lol (ODbL 1.0) des dépôts d'archives cotes-et-routes-vols-AAAA et
cotes-et-routes-vols par raw.githubusercontent.com (jamais clonés). Pour chaque avion de ligne (types civils de
outils/cargo.py, aviation militaire écartée avec les mêmes règles), additionne ses étapes entre deux aéroports reconnus :
kilomètres (distance orthodromique entre les aéroports), nombre de vols, heures de vol, aéroports et pays touchés.

Sorties (branche main, archivées par l'archiveur) dans data/voyageurs/ :
  semaine.json              les 7 dernières journées archivées (glissant, réécrit chaque jour)
  semaines/AAAA-Sww.json    chaque semaine complète (lundi → dimanche, semaines ISO), figée une fois calculée, depuis 2023
  index.json                liste des semaines calculées
Chaque fichier : classement par kilomètres (50), par nombre de vols (30) et l'avion le plus voyageur de chaque type.
Usage : python3 outils/voyageurs.py --sortie data/voyageurs [--semaines 8] [--budget 1500]
"""
import argparse, collections, concurrent.futures as cf, datetime, gzip, json, math, pathlib, re, sys, time

ICI = pathlib.Path(__file__).resolve().parent
import importlib.util
def _mod(nom, f):
    s = importlib.util.spec_from_file_location(nom, ICI / f); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
cargo = _mod('cargo', 'cargo.py')
tl = _mod('top_lignes', 'top-lignes.py')
militaire, AVION_DE_LIGNE, get, U = cargo.militaire, cargo.AVION_DE_LIGNE, cargo.get, cargo.U
SIEGES, NOMS_TYPES = tl.SIEGES, tl.NOMS_TYPES

AP = {}
def aeroports():
    try:
        for x in json.load(open('data/airports.json'))['airports']:
            if x[7] is not None and x[0]: AP[x[0]] = (x[7], x[8], x[4] or '')
    except Exception as e: print('aéroports :', e)

KM = {}
def km(a, b):
    k = a + b if a < b else b + a
    if k not in KM:
        pa, pb = AP.get(a), AP.get(b)
        if not pa or not pb: KM[k] = 0
        else:
            la1, lo1, la2, lo2 = map(math.radians, (pa[0], pa[1], pb[0], pb[1]))
            h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
            KM[k] = round(2 * 6371.0 * math.asin(math.sqrt(h)))
    return KM[k]

def mn(h):
    try: return int(h[:2]) * 60 + int(h[3:5])
    except Exception: return None

CH = ['icao24', 'immatriculation', 'type', 'indicatif', 'debut_utc', 'fin_utc', 'depart', 'arrivee']
def lire_jour(j, depot):
    """Une journée → {hex: [immat, type, Counter(préfixes), [(heure, dép, arr, km, minutes)]]}."""
    b = get(f'{U}{depot}/main/jours/{j}.json.gz')
    if not b: return j, None
    try: d = json.loads(gzip.decompress(b))
    except Exception: return j, None
    c = d.get('champs'); ix = [c.index(n) if isinstance(c, list) and n in c else i for i, n in enumerate(CH)]
    R = {}
    for v in d.get('vols', []):
        g = lambda i: (v[ix[i]] if ix[i] < len(v) else '') or ''
        dep, arr = str(g(6)).upper(), str(g(7)).upper()
        if not dep or not arr or dep == arr: continue
        hexa, t, cs = str(g(0)).lower(), str(g(2)).upper(), str(g(3)).strip().upper()
        if not t or (not AVION_DE_LIGNE.match(t) and t not in SIEGES) or militaire(hexa, t, cs): continue
        k = km(dep, arr)
        if k < 50: continue  # tours de piste, aéroports inconnus
        m1, m2 = mn(str(g(4))), mn(str(g(5)))
        du = m2 - m1 if m1 is not None and m2 is not None and m2 > m1 else 0
        if du and not (0.5 * (20 + k / 780 * 60) <= du <= 1.6 * (20 + k / 780 * 60) + 15): du = 0
        x = R.get(hexa)
        if x is None: x = R[hexa] = [str(g(1)).upper(), t, collections.Counter(), []]
        if not x[0] and g(1): x[0] = str(g(1)).upper()
        if re.match(r'^[A-Z]{3}\d', cs): x[2][cs[:3]] += 1
        x[3].append((j + ' ' + str(g(4))[:5], dep, arr, k, du))
    return j, R

def classer(jours, R_jours, noms):
    T = {}
    for R in R_jours:
        for h, x in R.items():
            y = T.get(h)
            if y is None: y = T[h] = [x[0], x[1], collections.Counter(), []]
            if not y[0]: y[0] = x[0]
            y[2].update(x[2]); y[3].extend(x[3])
    L = []
    for h, (im, t, cies, et) in T.items():
        et.sort()
        kms = sum(e[3] for e in et); mins = sum(e[4] for e in et)
        aps = []
        for e in et:
            for a in (e[1], e[2]):
                if not aps or aps[-1] != a: aps.append(a)
        dist = list(dict.fromkeys(aps)); pays = sorted({AP[a][2] for a in dist if a in AP and AP[a][2]})
        lg = max(et, key=lambda e: e[3])
        cie = cies.most_common(1)[0][0] if cies else ''
        # [immat, hex, type, compagnie, vols, km, heures, nb aéroports, nb pays, plus longue étape [dép, arr, km], trajet (25 escales), pays]
        L.append([im, h, t, cie, len(et), kms, round(mins / 60, 1), len(dist), len(pays), [lg[1], lg[2], lg[3]], aps[:25], pays[:20]])
    par_km = sorted(L, key=lambda x: -x[5])[:50]
    par_vols = sorted(L, key=lambda x: (-x[4], -x[5]))[:30]
    par_pays = sorted(L, key=lambda x: (-x[8], -x[5]))[:20]
    nb_type = collections.Counter(x[2] for x in L)
    meilleur = {}
    for x in L:
        if nb_type[x[2]] >= 15 and (x[2] not in meilleur or x[5] > meilleur[x[2]][5]): meilleur[x[2]] = x
    par_type = {t: [x[0], x[1], x[3], x[4], x[5], x[7], x[8], nb_type[t]] for t, x in sorted(meilleur.items(), key=lambda kv: -nb_type[kv[0]])[:60]}
    moy = round(sum(x[5] for x in L) / len(L)) if L else 0
    utiles = {x[3] for x in par_km + par_vols + par_pays if x[3]} | {v[2] for v in par_type.values() if v[2]}
    return {'jours': jours, 'du': jours[0], 'au': jours[-1], 'avions': len(L), 'km_moyen': moy,
            'km_total': sum(x[5] for x in L), 'vols': sum(x[4] for x in L),
            'champs': ['immat', 'hex', 'type', 'compagnie', 'vols', 'km', 'heures', 'aeroports', 'pays', 'plus_longue_etape', 'trajet', 'liste_pays'],
            'par_km': par_km, 'par_vols': par_vols, 'par_pays': par_pays,
            'par_type_champs': ['immat', 'hex', 'compagnie', 'vols', 'km', 'aeroports', 'pays', 'avions_du_type'], 'par_type': par_type,
            'noms_types': {t: NOMS_TYPES[t] for t in {x[2] for x in par_km + par_vols + par_pays} | set(par_type) if t in NOMS_TYPES},
            'compagnies': {c: noms[c][0] for c in utiles if c in noms and noms[c]},
            'source': 'ADSB.lol (ODbL 1.0), archives Cotes & Routes',
            'regle': "vols entre deux aéroports reconnus d'au moins 50 km ; distance à vol d'oiseau entre les aéroports ; avions de ligne seulement, aviation militaire écartée",
            'maj': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}

def ecrire(p, d):
    p = pathlib.Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sortie', default='data/voyageurs'); ap.add_argument('--semaines', type=int, default=8)
    ap.add_argument('--budget', type=int, default=1500)
    a = ap.parse_args(); T0 = time.time(); aeroports(); noms = tl.compagnies_alx()
    S = pathlib.Path(a.sortie); (S / 'semaines').mkdir(parents=True, exist_ok=True)
    depot = {}
    for dp in [f'cotes-et-routes-vols-{y}' for y in range(2023, datetime.date.today().year + 1)] + ['cotes-et-routes-vols']:
        ix = get(U + dp + '/main/index.json')
        try: Lj = (json.loads(ix).get('jours') or []) if ix else []
        except Exception: Lj = []
        for j in Lj:
            if re.match(r'^\d{4}-\d\d-\d\d$', j): depot.setdefault(j, dp)
    tous = sorted(depot); print('Journées archivées :', len(tous))
    if not tous: sys.exit('aucune journée lue')
    cache = {}
    def jours(L):
        manque = [j for j in L if j not in cache]
        with cf.ThreadPoolExecutor(6) as ex:
            for j, R in ex.map(lambda j: lire_jour(j, depot[j]), manque): cache[j] = R
        return [j for j in L if cache.get(j)]
    # 1) les 7 dernières journées
    der = tous[-7:]
    try: avant = json.loads((S / 'semaine.json').read_text()).get('jours')
    except Exception: avant = None
    ok = jours(der) if avant != der else []
    if avant == der: print('Semaine glissante inchangée')
    if len(ok) >= 5:
        ecrire(S / 'semaine.json', classer(ok, [cache[j] for j in ok], noms)); print('Semaine glissante :', ok[0], '→', ok[-1])
    # 2) semaines complètes (lundi → dimanche) pas encore calculées, des plus récentes aux plus anciennes
    sem = collections.defaultdict(list)
    for j in tous:
        y, w, _ = datetime.date.fromisoformat(j).isocalendar(); sem[f'{y}-S{w:02d}'].append(j)
    faites = {p.stem for p in (S / 'semaines').glob('*.json')}
    def finie(k):  # le dimanche de la semaine est archivé (ou déjà dépassé)
        d0 = datetime.date.fromisoformat(sem[k][0]); dim = d0 + datetime.timedelta(days=7 - d0.isoweekday())
        return dim.isoformat() <= tous[-1]
    a_faire = [k for k in sorted(sem, reverse=True) if k not in faites and len(sem[k]) >= 6 and finie(k)]
    n = 0
    for k in a_faire[:a.semaines]:
        if time.time() - T0 > a.budget: break
        for j in list(cache):
            if j not in sem[k] and j not in der: cache.pop(j, None)
        ok = jours(sem[k])
        if len(ok) >= 6:
            d = classer(ok, [cache[j] for j in ok], noms); d['semaine'] = k
            ecrire(S / 'semaines' / f'{k}.json', d); n += 1; print('Semaine', k, ':', d['avions'], 'avions', round(time.time() - T0), 's', flush=True)
    # 3) « Le marathonien du jour » (idée du 01/01/2027 au soir) : chaque journée des 30 derniers jours, gardée une par fichier
    cache.clear(); D = S / 'jours'; D.mkdir(exist_ok=True)
    def sans_navettes(j):
        try: return 'navettes' not in json.loads((D / f'{j}.json').read_text())
        except Exception: return True
    for j in [j for j in tous[-30:] if sans_navettes(j)][::-1]:
        if time.time() - T0 > a.budget + 300: break
        _, R = lire_jour(j, depot[j])
        if not R: continue
        d = classer([j], [R], noms)
        d2 = {k: d[k] for k in ('jours', 'du', 'au', 'avions', 'vols', 'km_moyen', 'champs', 'source', 'regle', 'maj')}
        d2['par_vols'] = d['par_vols'][:20]; d2['par_km'] = d['par_km'][:20]
        # « Les navettes infatigables » : un même avion qui fait la navette entre deux aéroports (au moins 6 étapes, toutes sur la même paire)
        nv = []
        for h, x in R.items():
            et = x[3]
            if len(et) < 6: continue
            pr = {tuple(sorted((e[1], e[2]))) for e in et}
            if len(pr) == 1:
                a_, b_ = next(iter(pr)); cie_ = x[2].most_common(1)[0][0] if x[2] else ''
                nv.append([x[0], h, x[1], cie_, len(et), a_, b_, et[0][3]])
        d2['navettes'] = sorted(nv, key=lambda y: (-y[4], -y[7]))[:20]
        d2['navettes_champs'] = ['immat', 'hex', 'type', 'compagnie', 'etapes', 'aeroport_a', 'aeroport_b', 'km']
        for y in d2['navettes']:
            if y[3] and y[3] in noms and noms[y[3]]: d['compagnies'][y[3]] = noms[y[3]][0]
            if y[2] in NOMS_TYPES: d['noms_types'][y[2]] = NOMS_TYPES[y[2]]
        utiles = {x[2] for x in d2['par_vols'] + d2['par_km'] + d2['navettes']}; d2['noms_types'] = {t: v for t, v in d['noms_types'].items() if t in utiles}
        cs = {x[3] for x in d2['par_vols'] + d2['par_km'] + d2['navettes']}; d2['compagnies'] = {c: v for c, v in d['compagnies'].items() if c in cs}
        ecrire(D / f'{j}.json', d2); print('Jour', j, flush=True)
    Lj, rec = sorted((p.stem for p in D.glob('????-??-??.json')), reverse=True), {}
    for j in Lj:  # records de chaque année parmi les journées calculées : le plus de vols, le plus de km en un jour
        try: d = json.loads((D / f'{j}.json').read_text())
        except Exception: continue
        r = rec.setdefault(j[:4], {})
        for cle_, i, L_ in (('vols', 4, d.get('par_vols') or []), ('km', 5, d.get('par_km') or [])):
            for x in L_[:1]:
                if cle_ not in r or x[i] > r[cle_][5 if cle_ == 'vols' else 6]:
                    r[cle_] = [j, x[0], x[1], x[2], d.get('compagnies', {}).get(x[3], x[3]), x[4], x[5]]
    try: jx0 = json.loads((D / 'index.json').read_text())
    except Exception: jx0 = {}
    if jx0.get('jours') != Lj: ecrire(D / 'index.json', {'jours': Lj, 'records': rec, 'champs_records': ['jour', 'immat', 'hex', 'type', 'compagnie', 'vols', 'km']})
    L = sorted((p.stem for p in (S / 'semaines').glob('*.json')), reverse=True)
    try: ix0 = json.loads((S / 'index.json').read_text())
    except Exception: ix0 = {}
    if ix0.get('semaines') != L or not ix0.get('glissante'):
        ecrire(S / 'index.json', {'semaines': L, 'glissante': (S / 'semaine.json').exists(), 'maj': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')})
    reste = len([k for k in a_faire if k not in L])
    print('Semaines ajoutées :', n, '; reste :', reste)
    pathlib.Path('/tmp/voyageurs-reste').write_text(str(reste))

if __name__ == '__main__':
    main()
