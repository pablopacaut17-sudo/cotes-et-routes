#!/usr/bin/env python3
"""Les avions qui changent de maillot (idée « Regard du passionné » du 01/01/2027 au soir).

Pour chaque semaine ISO complète (lundi → dimanche) des archives ADSB.lol (ODbL 1.0) des dépôts cotes-et-routes-vols-AAAA
et cotes-et-routes-vols, lus par raw.githubusercontent.com (jamais clonés), on retient la compagnie « habituelle » de chaque
avion de ligne : le préfixe OACI de son indicatif (AFR, EZY…) s'il porte au moins 3 vols et 75 % des vols de la semaine.
Un avion dont la compagnie habituelle change d'une semaine à la suivante « change de maillot » (location avec équipage,
transfert de flotte, nouvelle compagnie, vente). Mêmes règles que outils/voyageurs.py (avions de ligne, militaires écartés).

Sorties (branche main, archivées par l'archiveur) dans data/maillots/ :
  semaines/AAAA-Sww.json  changements entre la semaine précédente et cette semaine (figé une fois calculé)
  par-avion.json          tous les changements connus, avion par avion (pour la fiche avion et la recherche)
  index.json              semaines calculées, dernière semaine
  etat.json.gz            compagnie habituelle de chaque avion à la dernière semaine calculée (reprise du calcul)
Usage : python3 outils/maillots.py --sortie data/maillots [--semaines 40] [--budget 1500]
"""
import argparse, collections, concurrent.futures as cf, datetime, gzip, importlib.util, json, pathlib, re, sys, time

ICI = pathlib.Path(__file__).resolve().parent
s = importlib.util.spec_from_file_location('voyageurs', ICI / 'voyageurs.py'); vy = importlib.util.module_from_spec(s); s.loader.exec_module(vy)


def habituelles(R_jours):
    """{hex: [immat, type, compagnie, vols de la compagnie, vols]} pour les avions à compagnie nette."""
    T = {}
    for R in R_jours:
        for h, x in R.items():
            y = T.setdefault(h, [x[0], x[1], collections.Counter(), 0])
            if not y[0]: y[0] = x[0]
            y[2].update(x[2]); y[3] += len(x[3])
    H = {}
    for h, (im, t, c, n) in T.items():
        if not c: continue
        cie, k = c.most_common(1)[0]
        if k >= 3 and k >= 0.75 * sum(c.values()): H[h] = [im, t, cie, k, n]
    return H


def ecrire(p, d):
    p = pathlib.Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sortie', default='data/maillots'); ap.add_argument('--semaines', type=int, default=40)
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
        return dim.isoformat() <= tous[-1] and len(sem[k]) >= 6
    completes = [k for k in sorted(sem) if finie(k)]
    try: E = json.loads(gzip.decompress((S / 'etat.json.gz').read_bytes()))
    except Exception: E = {'semaine': '', 'avions': {}}
    try: PA = json.loads((S / 'par-avion.json').read_text())
    except Exception: PA = {'avions': {}}
    a_faire = [k for k in completes if k > E.get('semaine', '')]
    if not E.get('semaine'): a_faire = completes  # premier passage : depuis la première semaine archivée
    prec = E.get('avions') or {}
    def sauver():
        (S / 'etat.json.gz').write_bytes(gzip.compress(json.dumps(E, separators=(',', ':')).encode(), 9, mtime=0))
        PA.update({'champs': ['semaine', 'avant', 'apres', 'type'], 'maj': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
                   'source': 'ADSB.lol (ODbL 1.0), archives Cotes & Routes'})
        ecrire(S / 'par-avion.json', PA)
        faites = sorted(p.stem for p in (S / 'semaines').glob('*.json'))
        ecrire(S / 'index.json', {'semaines': faites[::-1], 'derniere': faites[-1] if faites else '', 'avions_avec_changement': len(PA['avions']),
                                  'maj': PA['maj']})
    n = 0
    for k in a_faire[:a.semaines]:
        if time.time() - T0 > a.budget: break
        with cf.ThreadPoolExecutor(6) as ex:
            R = [r for _, r in ex.map(lambda j: vy.lire_jour(j, depot[j]), sem[k]) if r]
        if len(R) < 6: print('Semaine', k, 'incomplète, sautée'); continue
        H = habituelles(R)
        ch = []
        if prec:
            for h, x in H.items():
                p = prec.get(h)
                if p and p[2] != x[2]:
                    ch.append([x[0] or p[0], h, x[1], p[2], x[2], p[3], x[3]])
        ch.sort(key=lambda c: (c[4], c[0]))
        cs = {c[3] for c in ch} | {c[4] for c in ch}
        d = {'semaine': k, 'du': sem[k][0], 'au': sem[k][-1], 'avions_suivis': len(H), 'changements': ch,
             'champs': ['immat', 'hex', 'type', 'avant', 'apres', 'vols_avant', 'vols_apres'],
             'compagnies': {c: noms[c][0] for c in cs if c in noms and noms[c]},
             'noms_types': {t: vy.NOMS_TYPES[t] for t in {c[2] for c in ch} if t in vy.NOMS_TYPES},
             'premiere': not prec,
             'regle': "compagnie habituelle = préfixe OACI de l'indicatif portant au moins 3 vols et 75 % des vols de la semaine ; avions de ligne, aviation militaire écartée",
             'source': 'ADSB.lol (ODbL 1.0), archives Cotes & Routes',
             'maj': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}
        ecrire(S / 'semaines' / f'{k}.json', d)
        for c in ch:
            cle = c[0] or c[1]
            PA['avions'].setdefault(cle, []).append([k, c[3], c[4], c[2]])
            for x in (c[3], c[4]):
                if x in d['compagnies']: PA.setdefault('compagnies', {})[x] = d['compagnies'][x]
        # l'avion garde sa dernière compagnie connue même s'il n'a pas assez volé cette semaine-là
        prec = dict(prec); prec.update({h: x[:4] for h, x in H.items()})
        E = {'semaine': k, 'avions': prec}; n += 1
        if n % 10 == 0: sauver()
        print('Semaine', k, ':', len(H), 'avions suivis,', len(ch), 'changements', round(time.time() - T0), 's', flush=True)
    if n: sauver()
    reste = len([k for k in completes if k > E.get('semaine', '')])
    pathlib.Path('/tmp/maillots-reste').write_text(str(reste))
    print(n, 'semaines calculées ; reste', reste)


if __name__ == '__main__':
    main()
