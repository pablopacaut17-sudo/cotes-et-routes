#!/usr/bin/env python3
"""« Mon avion est-il à l'heure d'habitude ? » (idée « Regard du passionné » du 01/01/2027, voyageur fréquent).

Lit (sans jamais y écrire) les journées de vols ADSB.lol (ODbL 1.0) des dépôts d'archives cotes-et-routes-vols-AAAA et
cotes-et-routes-vols par raw.githubusercontent.com (jamais clonés), avec les règles de outils/voyageurs.py (avions de
ligne, étapes d'au moins 50 km entre deux aéroports reconnus, durée plausible, aviation militaire écartée).
Pour chaque indicatif de compagnie (« AFR7700 ») et chaque mois : nombre de vols captés, heure habituelle de
décollage (médiane, UTC), durée habituelle (médiane), plus court et plus long vol (avec le jour), ligne et type
les plus fréquents. Seuls les indicatifs d'au moins MIN vols dans le mois sont gardés (vols réguliers).

Sorties (branche main, archivées par l'archiveur) dans data/horaires-habituels/ :
  m/AAAA-MM/PFX.json.gz  un mois, une compagnie (préfixe OACI) : {indicatif: [n, décollage min UTC, durée médiane,
                      durée min, jour min, durée max, jour max, "DEP-ARR", type]} ; mois passés figés (fini: true)
  index.json          mois calculés, mois finis, nombre d'indicatifs par mois, préfixes présents
Usage : python3 outils/horaires-habituels.py --sortie data/horaires-habituels [--mois 12] [--budget 1500]
"""
import argparse, collections, concurrent.futures as cf, datetime, gzip, importlib.util, json, pathlib, re, statistics, sys, time

ICI = pathlib.Path(__file__).resolve().parent
s = importlib.util.spec_from_file_location('voyageurs', ICI / 'voyageurs.py'); vy = importlib.util.module_from_spec(s); s.loader.exec_module(vy)
SOURCE = 'ADSB.lol (ODbL 1.0), archives Cotes & Routes (dépôts cotes-et-routes-vols-AAAA)'
REGLE = ("vols d'avions de ligne captés par les récepteurs bénévoles sous cet indicatif, entre deux aéroports reconnus "
         "(au moins 50 km) ; décollage = première heure captée (UTC), durée = du premier au dernier point capté ; "
         "médianes du mois ; un indicatif n'est gardé que s'il a au moins %d vols dans le mois. Ce ne sont pas les "
         "horaires officiels : un vol mal capté (océan, Afrique) peut manquer ou paraître plus court.")
MIN = 4
CS = re.compile(r'^([A-Z]{3})(\d{1,4}[A-Z]{0,2})$')


def ecrire(p, d):
    p = pathlib.Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    t = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
    if p.exists():
        try:
            v = json.loads(p.read_text(encoding='utf-8')); v.pop('maj', None); w = json.loads(t); w.pop('maj', None)
            if v == w: return
        except Exception: pass
    p.write_text(t, encoding='utf-8')


def ecrire_gz(p, d):
    p = pathlib.Path(p); p.parent.mkdir(parents=True, exist_ok=True)
    t = json.dumps(d, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    if p.exists():
        try:
            if gzip.decompress(p.read_bytes()) == t: return
        except Exception: pass
    p.write_bytes(gzip.compress(t, 9, mtime=0))


def lire(j, depot):
    """Une journée → [(indicatif, minute décollage, durée, dep, arr, type)]."""
    b = vy.get(f'{vy.U}{depot}/main/jours/{j}.json.gz')
    if not b: return j, None
    try: d = json.loads(gzip.decompress(b))
    except Exception: return j, None
    c = d.get('champs'); ix = [c.index(n) if isinstance(c, list) and n in c else i for i, n in enumerate(vy.CH)]
    L = []
    for v in d.get('vols', []):
        g = lambda i: (v[ix[i]] if ix[i] < len(v) else '') or ''
        cs = str(g(3)).strip().upper()
        if not CS.match(cs): continue
        dep, arr = str(g(6)).upper(), str(g(7)).upper()
        if not dep or not arr or dep == arr: continue
        hexa, t = str(g(0)).lower(), str(g(2)).upper()
        if not t or (not vy.AVION_DE_LIGNE.match(t) and t not in vy.SIEGES) or vy.militaire(hexa, t, cs): continue
        k = vy.km(dep, arr)
        if k < 50: continue
        m1, m2 = vy.mn(str(g(4))), vy.mn(str(g(5)))
        if m1 is None or m2 is None or m2 <= m1: continue
        du = m2 - m1
        if not (0.5 * (20 + k / 780 * 60) <= du <= 1.6 * (20 + k / 780 * 60) + 15): continue
        L.append((cs, m1, du, dep, arr, t))
    return j, L


def mediane_heure(M):
    """Médiane circulaire simple : décale de 24 h les heures d'avant 04:00 si la plupart sont tardives."""
    if sum(1 for m in M if m >= 18 * 60) > len(M) / 2: M = [m + 1440 if m < 4 * 60 else m for m in M]
    return round(statistics.median(M)) % 1440


def calculer_mois(mois, jours, depot, T0, budget):
    A = collections.defaultdict(list)   # indicatif → [(jour, min, durée, dep, arr, type)]
    lus = 0
    with cf.ThreadPoolExecutor(6) as ex:
        for j, L in ex.map(lambda j: lire(j, depot[j]), jours):
            if L is None: print('  ', j, 'illisible'); continue
            lus += 1
            for cs, m1, du, dep, arr, t in L: A[cs].append((j, m1, du, dep, arr, t))
    P = collections.defaultdict(dict)
    for cs, V in A.items():
        if len(V) < MIN: continue
        route = collections.Counter(f'{x[3]}-{x[4]}' for x in V).most_common(1)[0][0]
        V2 = [x for x in V if f'{x[3]}-{x[4]}' == route] or V   # la ligne principale seulement (un indicatif peut servir 2 lignes)
        if len(V2) < MIN: continue
        typ = collections.Counter(x[5] for x in V2).most_common(1)[0][0]
        mi = min(V2, key=lambda x: x[2]); mx = max(V2, key=lambda x: x[2])
        P[CS.match(cs).group(1)][cs] = [len(V2), mediane_heure([x[1] for x in V2]), round(statistics.median(x[2] for x in V2)),
                                        mi[2], int(mi[0][8:]), mx[2], int(mx[0][8:]), route, typ]
    return lus, P


def vents(S, maj):
    """« Les vols qui rallongent l'hiver » (idée du 02/01/2027) : lignes de plus de 3 000 km volées dans les deux sens ;
    durée habituelle de chaque sens mois par mois (médiane pondérée des indicatifs) ; l'écart aller / retour suit le
    courant-jet (vents d'ouest plus forts l'hiver)."""
    D = collections.defaultdict(lambda: collections.defaultdict(list))   # (a, b) → mois → [(durée, n)]
    for f in sorted((S / 'm').glob('*/*.json.gz')):
        try: d = json.loads(gzip.decompress(f.read_bytes()))
        except Exception: continue
        m = d.get('mois')
        for cs, v in (d.get('indicatifs') or {}).items():
            a, _, b = str(v[7]).partition('-')
            if a and b: D[(a, b)][m].append((v[2], v[0]))
    def med(L):
        L = sorted(L); t = sum(n for _, n in L); c = 0
        for x, n in L:
            c += n
            if c * 2 >= t: return x
    R = []
    for (a, b), Ma in D.items():
        if a > b or (b, a) not in D: continue
        k = vy.km(a, b)
        if k < 3000: continue
        Mb = D[(b, a)]; mois = sorted(set(Ma) & set(Mb))
        if len(mois) < 3: continue
        vols = sum(n for m in mois for _, n in Ma[m] + Mb[m])
        L = [[m, med(Ma[m]), med(Mb[m]), sum(n for _, n in Ma[m]), sum(n for _, n in Mb[m])] for m in mois]
        hiv = [x[1] - x[2] for x in L if x[0][5:] in ('12', '01', '02')]; ete = [x[1] - x[2] for x in L if x[0][5:] in ('06', '07', '08')]
        R.append({'ligne': f'{a}-{b}', 'km': k, 'vols': vols, 'mois': L,
                  'ecart_hiver': round(statistics.mean(hiv)) if hiv else None, 'ecart_ete': round(statistics.mean(ete)) if ete else None})
    R.sort(key=lambda r: -r['vols']); R = R[:150]
    ecrire(S / 'vents.json', {'maj': maj, 'lignes': R, 'champs_mois': ['mois', 'duree_aller', 'duree_retour', 'vols_aller', 'vols_retour'],
                              'regle': "Lignes d'au moins 3 000 km volées dans les deux sens ; durée habituelle (médiane des vols captés) de chaque sens, mois par mois ; écart = aller − retour (ligne écrite dans l'ordre alphabétique des codes) ; hiver = décembre à février, été = juin à août (saisons de l'hémisphère nord : inversées pour Sydney ou Perth). Vols captés par des récepteurs bénévoles : au-dessus d'un océan mal couvert, un sens peut paraître plus court qu'il n'est.",
                              'source': SOURCE})
    print('Vents :', len(R), 'lignes')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sortie', default='data/horaires-habituels'); ap.add_argument('--mois', type=int, default=12)
    ap.add_argument('--budget', type=int, default=1500); ap.add_argument('--force', action='store_true')
    a = ap.parse_args(); T0 = time.time(); vy.aeroports()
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
    parmois = collections.defaultdict(list)
    for j in tous: parmois[j[:7]].append(j)
    idx_f = S / 'index.json'
    try: IDX = json.loads(idx_f.read_text(encoding='utf-8'))
    except Exception: IDX = {}
    M = IDX.get('mois', {})
    dernier = tous[-1]
    def fini(m):   # mois terminé et son dernier jour archivé (ou un jour du mois suivant archivé)
        return dernier[:7] > m
    a_faire = [m for m in sorted(parmois) if not (M.get(m, {}).get('fini') and M[m].get('jours') == len(parmois[m]))]
    # mois en cours : recalculé seulement tous les 7 jours archivés de plus (≈ 1 Mo compressé, pour ne pas alourdir
    # l'historique du dépôt chaque jour) ; il est recalculé en entier le jour où il se termine
    a_faire = [m for m in a_faire if fini(m) or m not in M or len(parmois[m]) - M[m].get('jours', 0) >= 7 or a.force]
    # le mois en cours (et le précédent tant qu'il change) d'abord, puis le rattrapage du plus récent au plus ancien
    recents = [m for m in a_faire if m in M or m >= dernier[:7]]
    vieux = sorted([m for m in a_faire if m not in recents], reverse=True)
    ordre = recents + vieux
    print('Mois à calculer :', len(ordre), ordre[:6]); n = 0
    for m in ordre[:a.mois]:
        if time.time() - T0 > a.budget: print('Budget atteint, suite au prochain passage'); break
        lus, P = calculer_mois(m, parmois[m], depot, T0, a.budget)
        maj = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC')
        D = S / 'm' / m
        for f in D.glob('*.json.gz') if D.exists() else []:
            if f.name[:-8] not in P: f.unlink()
        for pfx, X in P.items():
            ecrire_gz(D / f'{pfx}.json.gz', {'mois': m, 'prefixe': pfx, 'fini': fini(m), 'jours': lus,
                                       'champs': ['vols', 'decollage_min_utc', 'duree_mediane', 'duree_min', 'jour_min',
                                                  'duree_max', 'jour_max', 'ligne', 'type'],
                                       'indicatifs': dict(sorted(X.items()))})
        M[m] = {'fini': fini(m), 'jours': lus, 'indicatifs': sum(len(X) for X in P.values()), 'prefixes': len(P)}
        n += 1; print(f'{m} : {lus} jours, {M[m]["indicatifs"]} indicatifs, {len(P)} compagnies, {round(time.time() - T0)} s', flush=True)
    reste = len([m for m in parmois if not (M.get(m, {}).get('fini'))]) - (0 if fini(dernier[:7]) else 1)
    pathlib.Path('/tmp/horaires-habituels-reste').write_text(str(max(reste, 0)))
    vents(S, datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC'))
    pf = sorted({f.name[:-8] for f in (S / 'm').glob('*/*.json.gz')}) if (S / 'm').exists() else []
    ecrire(idx_f, {'maj': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
                   'mois': dict(sorted(M.items())), 'prefixes': pf, 'dernier_jour': dernier, 'min_vols': MIN,
                   'regle': REGLE % MIN, 'source': SOURCE})
    print('Fini :', n, 'mois calculés ; reste', max(reste, 0), ';', round(time.time() - T0), 's')


if __name__ == '__main__':
    main()
