#!/usr/bin/env python3
"""Le jour le plus chargé du ciel (idée « Regard du passionné » du 02/01/2027).

Lit (sans jamais y écrire) les journées de vols ADSB.lol (ODbL 1.0) des dépôts d'archives cotes-et-routes-vols-AAAA et
cotes-et-routes-vols par raw.githubusercontent.com (jamais clonés), avec les règles de outils/voyageurs.py (avions de
ligne, étapes d'au moins 50 km entre deux aéroports reconnus, aviation militaire écartée). Pour chaque journée :
nombre d'avions de ligne captés en vol et d'étapes, dans le monde, par pays de départ et par compagnie (préfixe OACI le
plus fréquent des indicatifs de l'avion ce jour-là).

Sorties (branche main, archivées par l'archiveur) dans data/jour-charge/ :
  AAAA.json   une année : jours, monde [[avions, étapes]…], pays {FR: [avions…]}, compagnies {AFR: [avions…]}
              (pays et compagnies d'au moins 20 avions un jour de l'année) ; années passées figées
  index.json  par année : jour le plus chargé et le plus creux (monde), records depuis 2023 (monde, pays, compagnies),
              records battus dans les 7 derniers jours archivés
Usage : python3 outils/jour-charge.py --sortie data/jour-charge [--jours 2000] [--budget 1500]
"""
import argparse, collections, concurrent.futures as cf, datetime, importlib.util, json, pathlib, re, statistics, sys, time

ICI = pathlib.Path(__file__).resolve().parent
s = importlib.util.spec_from_file_location('voyageurs', ICI / 'voyageurs.py'); vy = importlib.util.module_from_spec(s); s.loader.exec_module(vy)

SOURCE = 'ADSB.lol (ODbL 1.0), archives Cotes & Routes (dépôts cotes-et-routes-vols-AAAA)'
REGLE = ("avions de ligne captés en vol dans la journée (UTC) avec au moins une étape de 50 km entre deux aéroports reconnus ; "
         "pays = pays d'un aéroport de départ de l'avion ce jour-là ; compagnie = préfixe OACI le plus fréquent de ses indicatifs. "
         "Le jour le plus creux ne compte que les journées d'au moins 60 % de la médiane de l'année (une journée plus basse est "
         "une panne de réception, pas un ciel vide). Ce sont des avions CAPTÉS par les récepteurs bénévoles : la couverture "
         "varie (faible en Afrique, en Sibérie, au-dessus des océans).")
SEUIL = 20


def ecrire(p, d):
    p = pathlib.Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    t = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
    if p.exists():
        try:
            v = json.loads(p.read_text(encoding='utf-8')); v.pop('maj', None); w = json.loads(t); w.pop('maj', None)
            if v == w: return
        except Exception: pass
    p.write_text(t, encoding='utf-8')


def compter(R):
    """{hex: [immat, type, Counter, étapes]} → (avions, étapes, Counter pays, Counter compagnies)."""
    P, C = collections.Counter(), collections.Counter(); et = 0
    for h, x in R.items():
        et += len(x[3])
        for pa in {vy.AP.get(z[1], (0, 0, ''))[2] for z in x[3]}:
            if pa and re.match(r'^[A-Z]{2}$', pa): P[pa] += 1
        if x[2]: C[x[2].most_common(1)[0][0]] += 1
    return len(R), et, P, C


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sortie', default='data/jour-charge'); ap.add_argument('--jours', type=int, default=2000)
    ap.add_argument('--budget', type=int, default=1500)
    a = ap.parse_args(); T0 = time.time(); vy.aeroports(); noms = vy.tl.compagnies_alx()
    S = pathlib.Path(a.sortie); S.mkdir(parents=True, exist_ok=True)
    depot = {}
    for dp in [f'cotes-et-routes-vols-{y}' for y in range(2023, datetime.date.today().year + 1)] + ['cotes-et-routes-vols']:
        ix = vy.get(vy.U + dp + '/main/index.json')
        try: Lj = (json.loads(ix).get('jours') or []) if ix else []
        except Exception: Lj = []
        for j in Lj:
            if re.match(r'^\d{4}-\d\d-\d\d$', j): depot.setdefault(j, dp)
    tous = sorted(depot); print('Journées archivées :', len(tous))
    if not tous: sys.exit('aucune journée lue')
    # états par année : {jour: (avions, étapes, {pays: n}, {cie: n})}
    AN = {}
    for f in S.glob('[0-9][0-9][0-9][0-9].json'):
        try:
            v = json.loads(f.read_text(encoding='utf-8')); J = v['jours']; E = AN.setdefault(f.stem, {})
            for i, j in enumerate(J):
                E[j] = (v['monde'][i][0], v['monde'][i][1], {p: L[i] for p, L in v['pays'].items() if L[i]},
                        {c: L[i] for c, L in v['compagnies'].items() if L[i]})
        except Exception as e: print(f, e)
    faits = {j for E in AN.values() for j in E}
    a_faire = [j for j in tous if j not in faits][:a.jours]
    print('Journées à calculer :', len(a_faire)); n = 0
    with cf.ThreadPoolExecutor(6) as ex:
        for i in range(0, len(a_faire), 12):
            if time.time() - T0 > a.budget: break
            for j, R in ex.map(lambda j: vy.lire_jour(j, depot[j]), a_faire[i:i + 12]):
                if not R: print('Journée', j, 'illisible'); continue
                av, et, P, C = compter(R); AN.setdefault(j[:4], {})[j] = (av, et, dict(P), dict(C)); n += 1
            print('…', n, 'journées', round(time.time() - T0), 's', flush=True)
    reste = len([j for j in tous if not any(j in E for E in AN.values())])
    pathlib.Path('/tmp/jour-charge-reste').write_text(str(reste))
    maj = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
    # fichiers annuels
    for y, E in sorted(AN.items()):
        J = sorted(E); pays = collections.defaultdict(lambda: [0] * len(J)); cies = collections.defaultdict(lambda: [0] * len(J))
        for i, j in enumerate(J):
            for p, k in E[j][2].items(): pays[p][i] = k
            for c, k in E[j][3].items(): cies[c][i] = k
        ecrire(S / f'{y}.json', {'annee': int(y), 'jours': J, 'monde': [[E[j][0], E[j][1]] for j in J],
               'champs_monde': ['avions', 'etapes'],
               'pays': {p: L for p, L in sorted(pays.items()) if max(L) >= SEUIL},
               'compagnies': {c: L for c, L in sorted(cies.items()) if max(L) >= SEUIL and re.match(r'^[A-Z]{3}$', c)},
               'regle': REGLE, 'source': SOURCE, 'maj': maj})
    # index
    tousj = sorted(j for E in AN.values() for j in E)
    if not tousj: return
    G = {j: AN[j[:4]][j] for j in tousj}
    annees = []
    for y, E in sorted(AN.items()):
        J = sorted(E); med = statistics.median(E[j][0] for j in J); ok = [j for j in J if E[j][0] >= 0.6 * med]
        mx = max(J, key=lambda j: E[j][0]); mn = min(ok, key=lambda j: E[j][0]) if ok else None
        sem = collections.Counter(datetime.date.fromisoformat(j).weekday() for j in J)
        moy_js = {d: round(sum(E[j][0] for j in J if datetime.date.fromisoformat(j).weekday() == d) / sem[d]) for d in sem}
        annees.append({'annee': int(y), 'jours': len(J), 'mediane': round(med), 'plus_charge': [mx, E[mx][0], E[mx][1]],
                       'plus_creux': [mn, E[mn][0], E[mn][1]] if mn else None,
                       'moyenne_par_jour_semaine': [moy_js.get(d) for d in range(7)],
                       'top10': [[j, E[j][0]] for j in sorted(J, key=lambda j: -E[j][0])[:10]]})
    top_monde = [[j, G[j][0], G[j][1]] for j in sorted(tousj, key=lambda j: -G[j][0])[:20]]
    RP, RC = {}, {}
    for j in tousj:
        for p, k in G[j][2].items():
            if k > RP.get(p, (0, ''))[0]: RP[p] = (k, j)
        for c, k in G[j][3].items():
            if k > RC.get(c, (0, ''))[0]: RC[c] = (k, j)
    der = tousj[-7:]; d0 = tousj[-1]
    bat = lambda R, n: [[x, R[x][0], R[x][1]] for x in sorted(R, key=lambda x: -R[x][0]) if R[x][1] in der and R[x][0] >= n and
                        sum(1 for j in tousj if j < R[x][1]) >= 200]   # un record n'a de sens qu'après 200 jours d'historique
    rp = {p: v for p, v in RP.items() if v[0] >= 50}; rc = {c: v for c, v in RC.items() if v[0] >= SEUIL and re.match(r'^[A-Z]{3}$', c)}
    dern = G[d0]
    ecrire(S / 'index.json', {
        'maj': maj, 'dernier_jour': d0, 'premier_jour': tousj[0], 'journees': len(tousj), 'reste': reste,
        'dernier': {'jour': d0, 'avions': dern[0], 'etapes': dern[1], 'rang_depuis_debut': 1 + sum(1 for j in tousj if G[j][0] > dern[0]),
                    'il_y_a_un_an': (lambda k: [k, G[k][0]] if k in G else None)(str(int(d0[:4]) - 1) + d0[4:])},
        'annees': annees, 'records_monde': top_monde,
        'records_pays': {p: [v[1], v[0]] for p, v in sorted(rp.items(), key=lambda z: -z[1][0])[:120]},
        'records_compagnies': {c: [v[1], v[0]] for c, v in sorted(rc.items(), key=lambda z: -z[1][0])[:300]},
        'records_recents': {'pays': bat(rp, 50)[:30], 'compagnies': bat(rc, 30)[:40]},
        'noms_compagnies': {c: noms[c][0] for c in rc if c in noms and noms[c]},
        'regle': REGLE, 'source': SOURCE})
    print('Fini :', n, 'journées calculées,', reste, 'restantes,', round(time.time() - T0), 's')


if __name__ == '__main__':
    main()
