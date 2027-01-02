#!/usr/bin/env python3
"""Les avions qui dorment (idée « Regard du passionné » du 02/01/2027).

Pour chaque semaine ISO complète des archives ADSB.lol (ODbL 1.0) des dépôts cotes-et-routes-vols-AAAA et
cotes-et-routes-vols (lues par raw.githubusercontent.com, jamais clonées), on note la dernière semaine où chaque avion
de ligne a volé (mêmes règles que outils/voyageurs.py : avions de ligne, aviation militaire écartée, étapes d'au moins
50 km entre deux aéroports connus) et le dernier aéroport où il s'est posé.
Un avion « régulier » (vu au moins 8 semaines) qui ne vole plus depuis au moins 4 semaines « dort » : stockage,
retrait, démantèlement, longue maintenance, ou vols hors de la couverture des récepteurs ADS-B.

Sorties (branche main, archivées par l'archiveur) dans data/dormeurs/ :
  semaines/AAAA-Sww.json  avions endormis cette semaine-là (dernier vol 4 semaines plus tôt) et réveils (retour après
                          au moins 4 semaines d'absence) — figé une fois calculé
  flottes/AAAA/CIE.json   « La flotte vivante d'une compagnie » (idée du 02/01/2027) : pour chaque compagnie (préfixe OACI), semaine
                          par semaine : avions en vol, avions endormis (4 à 104 semaines), avions neufs (usine), avions apparus,
                          arrivées et départs (compagnie habituelle sûre : ≥ 3 vols et ≥ 75 % des vols de la semaine) ; flottes/index.json
  actuel.json             avions qui dorment à la dernière semaine calculée (absents depuis 4 à 104 semaines),
                          totaux par type, par compagnie et par aéroport de stationnement
  index.json              semaines calculées
  etat.json.gz            reprise du calcul
Usage : python3 outils/dormeurs.py --sortie data/dormeurs [--semaines 400] [--budget 1500]
"""
import argparse, collections, concurrent.futures as cf, datetime, gzip, importlib.util, json, pathlib, re, sys, time

ICI = pathlib.Path(__file__).resolve().parent
s = importlib.util.spec_from_file_location('voyageurs', ICI / 'voyageurs.py'); vy = importlib.util.module_from_spec(s); s.loader.exec_module(vy)

MIN_SEM = 8      # semaines vues pour être un avion « régulier »
SOMMEIL = 4      # semaines sans vol
MAX_ACTUEL = 104
REGLE_FL = ("compagnie d'un avion = préfixe OACI le plus fréquent de ses indicatifs dans la semaine ; en vol = au moins un vol capté ; "
            "endormis = avions de cette compagnie sans vol depuis 4 à 104 semaines ; arrivée / départ = compagnie habituelle sûre "
            "(≥ 3 vols et ≥ 75 % des vols de la semaine) différente de la précédente ; neufs = premier vol au départ d'une usine")
REGLE = ("avion de ligne vu au moins 8 semaines, sans aucun vol capté depuis au moins 4 semaines ; "
         "dernier aéroport = arrivée de son dernier vol capté ; aviation militaire écartée")
SOURCE = 'ADSB.lol (ODbL 1.0), archives Cotes & Routes'
# aéroports des usines d'assemblage (premier vol capté au départ de l'un d'eux, pour un type encore construit = avion neuf, livraison probable)
USINES = {'TLS': 'Airbus / ATR (Toulouse)', 'XFW': 'Airbus (Hambourg-Finkenwerder)', 'TSN': 'Airbus (Tianjin)', 'MOB': 'Airbus (Mobile)',
          'YMX': 'Airbus A220 (Mirabel)', 'PAE': 'Boeing (Everett)', 'BFI': 'Boeing (Boeing Field)', 'RNT': 'Boeing (Renton)',
          'CHS': 'Boeing (Charleston)', 'SJK': 'Embraer (São José dos Campos)', 'GPX': 'Embraer (Gavião Peixoto)'}


def ecrire(p, d, garder_si_pareil=False):
    p = pathlib.Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    if garder_si_pareil and p.exists():
        try:
            v = json.loads(p.read_text(encoding='utf-8'))
            if {k: x for k, x in v.items() if k != 'maj'} == json.loads(json.dumps({k: x for k, x in d.items() if k != 'maj'})): return
        except Exception: pass
    p.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


NA = {}
NEUFS_TYPES = re.compile(r'^(A19N|A20N|A21N|A32[01]|A33[0-9]|A35[9K]|A388|BCS[13]|B3[789X]M|B76[234]|B77[LW89]|B78[89X]|B748|E17[05]|E19[05]|E29[05]|E75[LS]|AT7[2-6]|AT4[3-6]|C919|C909)$')


def noms_aeroports(codes):
    if not NA:
        try:
            for x in json.load(open('data/airports.json'))['airports']:
                if x[0]: NA[x[0]] = [x[3] or x[2] or '', x[4] or '']
        except Exception as e: print('noms des aéroports :', e)
    return {c: NA[c] for c in codes if c in NA}


def semaine_vue(R_jours):
    """{hex: [immat, type, compagnie habituelle, premier départ (heure, aéroport), dernière arrivée (heure, aéroport)]}"""
    T = {}
    for R in R_jours:
        for h, x in R.items():
            y = T.setdefault(h, [x[0], x[1], collections.Counter(), None, None])
            if not y[0]: y[0] = x[0]
            y[2].update(x[2])
            for e in x[3]:
                if y[3] is None or e[0] < y[3][0]: y[3] = (e[0], e[1])
                if y[4] is None or e[0] > y[4][0]: y[4] = (e[0], e[2])
    for h, y in T.items():
        m = y[2].most_common(1); tot = sum(y[2].values())
        y.append(bool(m) and m[0][1] >= 3 and m[0][1] >= 0.75 * tot)   # y[5] : compagnie habituelle sûre
        y[2] = m[0][0] if m else ''
    return T


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sortie', default='data/dormeurs'); ap.add_argument('--semaines', type=int, default=400)
    ap.add_argument('--budget', type=int, default=1500)
    a = ap.parse_args(); T0 = time.time(); vy.aeroports(); noms = vy.tl.compagnies_alx()
    S = pathlib.Path(a.sortie); (S / 'semaines').mkdir(parents=True, exist_ok=True)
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
        d0 = datetime.date.fromisoformat(sem[k][0]); dim = d0 + datetime.timedelta(days=7 - d0.isoweekday())
        return dim.isoformat() <= tous[-1]
    # toutes les semaines du calendrier depuis la première (un trou d'archive compte comme une semaine sans donnée)
    completes = []
    d = datetime.date.fromisoformat(tous[0]); d -= datetime.timedelta(days=d.isoweekday() - 1)
    while True:
        y, w, _ = d.isocalendar(); k = f'{y}-S{w:02d}'
        if d.isoformat() > tous[-1] or (k in sem and not finie(k)): break
        completes.append(k); d += datetime.timedelta(days=7)
    rang = {k: i for i, k in enumerate(completes)}
    try: E = json.loads(gzip.decompress((S / 'etat.json.gz').read_bytes()))
    except Exception: E = {'semaine': '', 'avions': {}, 'trous': []}
    A = E.get('avions') or {}   # hex: [immat, type, cie, première sem., dernière sem., nb sem., dernier aéroport, dernière heure]
    trous = set(E.get('trous') or [])
    a_faire = [k for k in completes if k > E.get('semaine', '')]
    FL = {}   # cie: {semaine: [en vol, endormis, neufs, apparus, arrivées, départs]}
    if E.get('semaine'):
        for f in (S / 'flottes').glob('*/*.json'):
            try:
                v = json.loads(f.read_text(encoding='utf-8'))
                FL.setdefault(f.stem, {}).update({k: r for k, r in zip(v['semaines'], v['l']) if r and k <= E['semaine']})
            except Exception: pass

    def dort(x, i):
        r = rang.get(x[4]); return r is not None and x[5] >= MIN_SEM and i - r - 1 >= SOMMEIL

    def sauver(k):
        E.update({'semaine': k, 'avions': A, 'trous': sorted(trous)})
        (S / 'etat.json.gz').write_bytes(gzip.compress(json.dumps(E, separators=(',', ':')).encode(), 9, mtime=0))
        i = rang[k]; L = []
        for h, x in A.items():
            if dort(x, i):
                ab = i - rang[x[4]]
                if ab <= MAX_ACTUEL: L.append([x[0], h, x[1], x[2], x[4], ab, x[6], x[7], x[5]])
        L.sort(key=lambda z: (z[5], z[2], z[0]))
        tt = collections.Counter(z[2] for z in L); tc = collections.Counter(z[3] for z in L if z[3]); ta = collections.Counter(z[6] for z in L if z[6])
        actifs = sum(1 for x in A.values() if x[4] == k)
        aps = noms_aeroports(set(ta))
        maj = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
        ecrire(S / 'actuel.json', {
            'semaine': k, 'du': (sem.get(k) or [''])[0], 'au': (sem.get(k) or [''])[-1], 'avions_actifs_semaine': actifs,
            'dormeurs': L, 'champs': ['immat', 'hex', 'type', 'compagnie', 'derniere_semaine', 'semaines_sans_vol', 'dernier_aeroport', 'dernier_vol_utc', 'semaines_vues'],
            'par_type': tt.most_common(80), 'par_compagnie': tc.most_common(80), 'par_aeroport': ta.most_common(60),
            'paliers': {p: sum(1 for z in L if z[5] >= int(p)) for p in ('4', '8', '12', '26', '52')},
            'aeroports': aps,
            'compagnies': {c: noms[c][0] for c in set(tc) if c in noms and noms[c]},
            'noms_types': {t: vy.NOMS_TYPES[t] for t in tt if t in vy.NOMS_TYPES},
            'regle': REGLE, 'source': SOURCE, 'maj': maj})
        flottes(k, maj)
        faites = sorted(p.stem for p in (S / 'semaines').glob('*.json'))
        ecrire(S / 'index.json', {'semaines': faites[::-1], 'derniere': k, 'dormeurs': len(L), 'maj': maj})

    def flottes(k, maj):
        ks = [w for w in completes if w <= k]; ix = []
        for c, D in FL.items():
            pic = max((r[0] for r in D.values()), default=0)
            if pic < 5 or not re.match(r'^[A-Z]{3}$', c): continue
            k0 = min(D); der = D.get(k) or [0] * 6
            # un fichier par compagnie et par année (flottes/AAAA/CIE.json) : chaque semaine ne réécrit que l'année en cours
            for an in sorted({w[:4] for w in ks if w >= k0}):
                W = [w for w in ks if w >= k0 and w[:4] == an]
                ecrire(S / 'flottes' / an / f'{c}.json', {'cie': c, 'nom': (noms.get(c) or [''])[0], 'semaines': W, 'l': [D.get(w) for w in W],
                       'champs': ['en_vol', 'endormis', 'neufs', 'apparus', 'arrivees', 'departs'], 'regle': REGLE_FL, 'source': SOURCE}, True)
            an = (D.get(ks[-53]) or [None])[0] if len(ks) > 52 else None
            ix.append([c, (noms.get(c) or [''])[0], der[0], der[1], pic, k0, an])
        ix.sort(key=lambda z: -z[2])
        ecrire(S / 'flottes' / 'index.json', {'semaine': k, 'compagnies': ix, 'champs': ['cie', 'nom', 'en_vol', 'endormis', 'pic_en_vol', 'depuis', 'en_vol_il_y_a_un_an'], 'maj': maj}, True)

    n = 0
    for k in a_faire[:a.semaines]:
        if time.time() - T0 > a.budget: break
        i = rang[k]
        if k in sem and len(sem[k]) >= 6:
            with cf.ThreadPoolExecutor(6) as ex:
                R = [r for _, r in ex.map(lambda j: vy.lire_jour(j, depot[j]), sem[k]) if r]
        else: R = []
        if len(R) < 6:
            # semaine absente ou trop incomplète : on ne conclut rien (personne ne « s'endort » à cause d'un trou)
            trous.add(k); print('Semaine', k, 'incomplète, sans conclusion'); E['semaine'] = k; n += 1; continue
        V = semaine_vue(R)
        reveils, neufs = [], []
        cpt = collections.defaultdict(lambda: [0] * 6)
        for h, y in V.items():
            x = A.get(h)
            if y[2]: cpt[y[2]][0] += 1
            if x is None and i >= 8 and y[2]: cpt[y[2]][3] += 1
            if y[5] and y[2]:
                sure = x[8] if x is not None and len(x) > 8 else ''
                if sure and sure != y[2]: cpt[sure][5] += 1; cpt[y[2]][4] += 1
            if x and dort(x, i):
                ab = i - rang[x[4]] - 1
                if not any(completes[j] in trous for j in range(rang[x[4]] + 1, i)):
                    reveils.append([y[0] or x[0], h, y[1], y[2] or x[2], x[4], ab, x[6], (y[3] or ('', ''))[1]])
            if x is None and i >= 8 and y[3] and y[3][1] in USINES and NEUFS_TYPES.match(y[1] or ''):
                neufs.append([y[0], h, y[1], y[2], y[3][0], y[3][1], (y[4] or ('', ''))[1]])
            if x is None: A[h] = x = [y[0], y[1], y[2], k, k, 1, (y[4] or ('', ''))[1], (y[4] or ('', ''))[0]]
            else:
                x[0] = y[0] or x[0]; x[1] = y[1] or x[1]; x[2] = y[2] or x[2]
                if x[4] != k: x[5] += 1
                x[4] = k; x[6] = (y[4] or ('', ''))[1] or x[6]; x[7] = (y[4] or ('', ''))[0] or x[7]
            if y[5] and y[2]:
                if len(x) > 8: x[8] = y[2]
                else: x.append(y[2])
        # endormis cette semaine : dernier vol exactement 4 semaines pleines plus tôt, sans trou d'archive entre-temps
        endormis = []
        if i - SOMMEIL - 1 >= 0 and not any(completes[j] in trous for j in range(i - SOMMEIL, i + 1)):
            ref = completes[i - SOMMEIL - 1]
            for h, x in A.items():
                if x[4] == ref and x[5] >= MIN_SEM: endormis.append([x[0], h, x[1], x[2], x[4], SOMMEIL, x[6], x[7], x[5]])
        for z in neufs:
            if z[3]: cpt[z[3]][2] += 1
        for h, x in A.items():
            if x[2] and dort(x, i) and i - rang[x[4]] <= MAX_ACTUEL: cpt[x[2]][1] += 1
        for c, r in cpt.items(): FL.setdefault(c, {})[k] = r
        endormis.sort(key=lambda z: (z[2], z[0])); reveils.sort(key=lambda z: (-z[5], z[0]))
        neufs.sort(key=lambda z: (z[5], z[4]))
        cs = {z[3] for z in endormis + reveils + neufs if z[3]}
        ecrire(S / 'semaines' / f'{k}.json', garder_si_pareil=True, d={
            'semaine': k, 'du': sem[k][0], 'au': sem[k][-1], 'avions_actifs': len(V),
            'endormis': endormis, 'champs_endormis': ['immat', 'hex', 'type', 'compagnie', 'derniere_semaine', 'semaines_sans_vol', 'dernier_aeroport', 'dernier_vol_utc', 'semaines_vues'],
            'reveils': reveils, 'champs_reveils': ['immat', 'hex', 'type', 'compagnie', 'derniere_semaine_avant', 'semaines_sans_vol', 'aeroport_avant', 'aeroport_retour'],
            'neufs': neufs, 'champs_neufs': ['immat', 'hex', 'type', 'compagnie', 'premier_vol_utc', 'usine', 'arrivee_semaine'],
            'nouveaux_avions': sum(1 for h in V if A.get(h, [0] * 8)[3] == k), 'usines': USINES,
            'compagnies': {c: noms[c][0] for c in cs if c in noms and noms[c]},
            'aeroports': noms_aeroports({z[6] for z in endormis + reveils + neufs} | {z[7] for z in reveils}),
            'noms_types': {t: vy.NOMS_TYPES[t] for t in {z[2] for z in endormis + reveils + neufs} if t in vy.NOMS_TYPES},
            'regle': REGLE, 'source': SOURCE, 'maj': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')})
        E['semaine'] = k; n += 1
        if n % 20 == 0: sauver(k)
        print('Semaine', k, ':', len(V), 'avions,', len(endormis), 'endormis,', len(reveils), 'réveils,', len(neufs), 'neufs', round(time.time() - T0), 's', flush=True)
    if n: sauver(E['semaine'])
    reste = len([k for k in completes if k > E.get('semaine', '')])
    pathlib.Path('/tmp/dormeurs-reste').write_text(str(reste))
    print(n, 'semaines calculées ; reste', reste)


if __name__ == '__main__':
    main()
