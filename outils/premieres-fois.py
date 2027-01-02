#!/usr/bin/env python3
"""Les premières fois de l'année (idée « Regard du passionné » du 01/01/2027), et les derniers vols de l'année précédente.

Pour chaque année AAAA (depuis 2024, première année dont le 31/12 précédent est archivé), d'après nos archives ADS-B
(ADSB.lol, ODbL 1.0 ; dépôts cotes-et-routes-vols-AAAA et cotes-et-routes-vols, LUS par raw.githubusercontent.com) :
  - dans chaque aéroport assez fréquenté : le premier décollage et le premier atterrissage du 1er janvier, EN HEURE LOCALE
    (journées UTC du 31/12 et du 01/01 lues ensemble, fuseau de data/direct/aeroports.json) ;
  - dans le monde : le premier vol de ligne de l'année, et le premier décollage de chaque gros porteur (A380, 747, 777,
    787, A350, A340, A330, 767…), chacun après minuit à l'heure de son aéroport de départ.
Vols militaires écartés (mêmes règles que outils/cargo.py) ; seuls les indicatifs de compagnie (3 lettres + chiffre) comptent.
Aussi (01/01/2027) « Le réveillon dans le ciel » : champ reveillon (vols en l'air à minuit local du départ, voyages dans le temps).
Sorties : data/premieres-fois/AAAA.json (une par année, figée une fois complète) et data/premieres-fois/index.json.
Usage : python3 outils/premieres-fois.py [--sortie data/premieres-fois] [--annee 2027] [--refaire]
"""
import argparse, datetime, gzip, importlib.util, json, os, pathlib, re, sys, time, urllib.request
from zoneinfo import ZoneInfo

ICI = pathlib.Path(__file__).resolve().parent
U = 'https://raw.githubusercontent.com/pablopacaut17-sudo/'
CH = ['icao24', 'immatriculation', 'type', 'indicatif', 'debut_utc', 'fin_utc', 'depart', 'arrivee', 'altitude_max_ft', 'distance_km']
FAMILLES = [  # (nom affiché, expression des codes OACI de type)
    ('Airbus A380', r'^A388$'), ('Boeing 747', r'^B74'), ('Boeing 777', r'^B77|^B779|^B778'), ('Boeing 787', r'^B78[89]$|^B78X$'),
    ('Airbus A350', r'^A35'), ('Airbus A340', r'^A34'), ('Airbus A330', r'^A33'), ('Boeing 767', r'^B76'), ('McDonnell Douglas MD-11', r'^MD11$'),
    ('Antonov An-124', r'^A124$'), ('Airbus A220', r'^BCS'), ('Airbus A320 (famille)', r'^A3(18|19|20|21)|^A2(0N|1N)'),
    ('Boeing 737', r'^B73|^B3'), ('ATR', r'^AT[4-7]'), ('Embraer E-Jet', r'^E1[79]0|^E75|^E2\d\d|^E195|^E290'),
]
MIN_MOUV = 20  # mouvements (décollages + atterrissages) du 1er janvier local pour qu'un aéroport figure

def charger_cargo():
    spec = importlib.util.spec_from_file_location('cargo', ICI / 'cargo.py'); m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m); return m

def get(url, essais=5):
    for i in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'cotes-et-routes'}), timeout=120) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
        except Exception:
            pass
        time.sleep(5 * (i + 1))
    return None

def lire_jour(j):
    """Journée UTC j (AAAA-MM-JJ) : dépôt de l'année d'abord, puis le dépôt courant."""
    for depot in (f'cotes-et-routes-vols-{j[:4]}', 'cotes-et-routes-vols'):
        b = get(f'{U}{depot}/main/jours/{j}.json.gz')
        if b:
            try:
                d = json.loads(gzip.decompress(b)); c = d.get('champs')
                ix = [c.index(n) if isinstance(c, list) and n in c else i for i, n in enumerate(CH)]
                print(f'{j} : {len(d.get("vols", []))} vols ({depot})', flush=True)
                return [[(v[k] if k is not None and k < len(v) else '') for k in ix] for v in d.get('vols', [])]
            except Exception as e:
                print(f'{j} : fichier illisible ({depot}) {type(e).__name__}', flush=True)
    print(f'{j} : absent', flush=True); return None

def hm(s):
    m = re.match(r'^(\d\d):(\d\d)', str(s or '')); return (int(m.group(1)), int(m.group(2))) if m else None

def calculer(annee, AP, OPS, CG):
    veille, jour = f'{annee - 1}-12-31', f'{annee}-01-01'
    V1, V2 = lire_jour(veille), lire_jour(jour)
    if V1 is None or V2 is None: return None
    zones = {}
    def local(iata, jutc, h):
        a = AP.get(iata)
        if not a or not a[5]: return None
        z = zones.get(a[5])
        if z is None:
            try: z = zones[a[5]] = ZoneInfo(a[5])
            except Exception: z = zones[a[5]] = False
        if not z: return None
        y, mo, d = map(int, jutc.split('-'))
        t = datetime.datetime(y, mo, d, h[0], h[1], tzinfo=datetime.timezone.utc)
        return t, t.astimezone(z)
    dep, arr, nb, ddep, darr = {}, {}, {}, {}, {}
    monde, fam, mdern = None, {}, None
    cdep, cder, cnb = {}, {}, {}  # 02/01/2027 : premier et dernier vol de l'année par compagnie
    for jutc, L, premier in ((veille, V1, True), (jour, V2, False)):
        for v in L:
            hexa = str(v[0] or '').lower(); reg = str(v[1] or '').strip().upper(); t = str(v[2] or '').upper(); cs = str(v[3] or '').strip().upper()
            if not re.match(r'^[A-Z]{3}\d', cs) or CG.militaire(hexa, t, cs): continue
            o = OPS.get(cs[:3])
            if o and re.search(r'air ?force|army|navy|armée|militar|luftwaffe|marine', str(o[0]), re.I): continue
            d, a = str(v[6] or '').upper(), str(v[7] or '').upper()
            if d and d == a: continue  # tour de piste, vol d'essai ou demi-tour
            ligne_reg = bool(t and CG.AVION_DE_LIGNE.match(t))
            hd, ha = hm(v[4]), hm(v[5])
            ligne = lambda hl, autre: [hl.strftime('%H:%M'), cs, reg, t, autre]
            # décollage : l'heure 00:00 du 01/01 UTC est la suite d'un vol commencé la veille (pas un décollage)
            if d and hd and not (not premier and hd == (0, 0)) and not (premier and hd == (0, 0)):
                r = local(d, jutc, hd)
                if r and r[1].date() == datetime.date(annee - 1, 12, 31):  # dernier décollage de l'année précédente
                    if d not in ddep or r[0] > ddep[d][0]: ddep[d] = (r[0], ligne(r[1], a))
                    if ligne_reg and (not mdern or r[0] > mdern[0]): mdern = (r[0], [r[1].strftime('%H:%M'), cs, reg, t, d, a, r[0].strftime('%d/%m %H:%M')])
                    if ligne_reg and (cs[:3] not in cder or r[0] > cder[cs[:3]][0]): cder[cs[:3]] = (r[0], [r[1].strftime('%H:%M'), cs, reg, t, d, a, r[0].strftime('%d/%m %H:%M')])
                if r and r[1].date() == datetime.date(annee, 1, 1):
                    nb[d] = nb.get(d, 0) + 1
                    if d not in dep or r[0] < dep[d][0]: dep[d] = (r[0], ligne(r[1], a))
                    if ligne_reg and (not monde or r[0] < monde[0]): monde = (r[0], [r[1].strftime('%H:%M'), cs, reg, t, d, a, r[0].strftime('%d/%m %H:%M')])
                    if ligne_reg:
                        cnb[cs[:3]] = cnb.get(cs[:3], 0) + 1
                        if cs[:3] not in cdep or r[0] < cdep[cs[:3]][0]: cdep[cs[:3]] = (r[0], [r[1].strftime('%H:%M'), cs, reg, t, d, a, r[0].strftime('%d/%m %H:%M')])
                    for nom, rx in FAMILLES:
                        if t and re.search(rx, t) and (nom not in fam or r[0] < fam[nom][0]):
                            fam[nom] = (r[0], [r[1].strftime('%H:%M'), cs, reg, t, d, a, r[0].strftime('%d/%m %H:%M')])
            # atterrissage : 23:59 la veille = vol encore en l'air à minuit UTC
            if a and ha and not (premier and ha >= (23, 59)):
                r = local(a, jutc, ha)
                if r and r[1].date() == datetime.date(annee - 1, 12, 31) and (a not in darr or r[0] > darr[a][0]): darr[a] = (r[0], ligne(r[1], d))
                if r and r[1].date() == datetime.date(annee, 1, 1):
                    nb[a] = nb.get(a, 0) + 1
                    if a not in arr or r[0] < arr[a][0]: arr[a] = (r[0], ligne(r[1], d))
    aps = {}
    for c in sorted(set(dep) | set(arr)):
        if nb.get(c, 0) < MIN_MOUV: continue
        aps[c] = {'n': nb[c], 'd': dep[c][1] if c in dep else None, 'a': arr[c][1] if c in arr else None,
                  'dd': ddep[c][1] if c in ddep else None, 'da': darr[c][1] if c in darr else None}
    cies = {c: {'n': cnb[c], 'premier': cdep[c][1], 'dernier': cder[c][1] if c in cder else None}
            for c in sorted(cdep, key=lambda c: -cnb[c]) if cnb[c] >= MIN_MOUV}
    noms = {}
    for x in [m[1] for m in ([monde, mdern] if monde and mdern else [monde] if monde else [])] + [f[1] for f in fam.values()] + [x for e in cies.values() for x in (e['premier'], e['dernier']) if x] + [e[k] for e in aps.values() for k in ('d', 'a', 'dd', 'da') if e.get(k)]:
        o = OPS.get(x[1][:3])
        if o and o[0]: noms[x[1][:3]] = o[0]
    return {'annee': annee, 'jours_utc': [veille, jour], 'source': 'ADSB.lol (ODbL 1.0), archives Cotes & Routes',
            'regle': "1er janvier en heure locale de l'aéroport ; vols de compagnie seulement, vols militaires écartés ; aéroports d'au moins %d mouvements ce jour-là" % MIN_MOUV,
            'champs_aeroport': ['heure_locale', 'indicatif', 'immatriculation', 'type', 'destination_ou_provenance'],
            'champs_monde': ['heure_locale', 'indicatif', 'immatriculation', 'type', 'depart', 'arrivee', 'utc'],
            'monde': monde[1] if monde else None, 'monde_dernier': mdern[1] if mdern else None,
            'note_derniers': "dd / da : dernier décollage et dernier atterrissage du 31 décembre précédent, heure locale", 'familles': {k: v[1] for k, v in sorted(fam.items(), key=lambda kv: kv[1][0])},
            'compagnies': noms, 'par_compagnie': cies, 'note_par_compagnie': "premier décollage du 1er janvier et dernier du 31 décembre précédent (heure locale de l'aéroport de départ), compagnies d'au moins %d départs d'avion de ligne le 1er janvier" % MIN_MOUV, 'aeroports': aps, 'n_aeroports': len(aps), 'reveillon': reveillon(annee, V1, V2, AP, OPS, CG)}

def reveillon(annee, V1, V2, AP, OPS, CG):
    """« Le réveillon dans le ciel » (Regard du passionné, 01/01/2027) : les vols de compagnie EN L'AIR au moment où leur
    aéroport de départ passait à la nouvelle année (minuit local), et les « voyages dans le temps » : décollage le 1er janvier
    (heure locale du départ), atterrissage encore le 31 décembre (heure locale de l'arrivée). Les vols coupés à minuit UTC
    entre les deux journées archivées sont recollés (même avion, fin 23:59 puis début 00:00)."""
    veille, jour = f'{annee - 1}-12-31', f'{annee}-01-01'
    utc = datetime.timezone.utc; zones = {}
    def zone(c):
        a = AP.get(c)
        if not a or not a[5]: return None
        if a[5] not in zones:
            try: zones[a[5]] = ZoneInfo(a[5])
            except Exception: zones[a[5]] = None
        return zones[a[5]]
    def dt(j, h):
        y, mo, d = map(int, j.split('-')); return datetime.datetime(y, mo, d, h[0], h[1], tzinfo=utc)
    def ok(v):
        hexa = str(v[0] or '').lower(); t = str(v[2] or '').upper(); cs = str(v[3] or '').strip().upper()
        if not re.match(r'^[A-Z]{3}\d', cs) or CG.militaire(hexa, t, cs): return False
        o = OPS.get(cs[:3])
        return not (o and re.search(r'air ?force|army|navy|armée|militar|luftwaffe|marine', str(o[0]), re.I))
    suite = {}
    for v in V2:
        if ok(v) and hm(v[4]) == (0, 0): suite.setdefault(str(v[0] or '').lower(), v)
    vols = []
    for jutc, L in ((veille, V1), (jour, V2)):
        for v in L:
            if not ok(v): continue
            hd, ha = hm(v[4]), hm(v[5])
            if not hd or not ha or hd == (0, 0): continue  # début inconnu (suite d'un vol de la veille)
            d, a, fin = str(v[6] or '').upper(), str(v[7] or '').upper(), dt(jutc, ha)
            if jutc == veille and ha >= (23, 59):
                w = suite.get(str(v[0] or '').lower())
                if not w or not hm(w[5]): continue
                a, fin = str(w[7] or '').upper(), dt(jour, hm(w[5]))
            if not d or not a or d == a: continue
            deb = dt(jutc, hd); mn_ = (fin - deb).total_seconds() / 60
            try:  # distance à vol d'oiseau entre les deux aéroports (la distance ADS-B suit la trace, parfois deux vols)
                import math
                p1, p2 = AP[d], AP[a]; r_ = math.pi / 180
                x_ = math.sin((p2[3] - p1[3]) * r_ / 2) ** 2 + math.cos(p1[3] * r_) * math.cos(p2[3] * r_) * math.sin((p2[4] - p1[4]) * r_ / 2) ** 2
                km_ = 12742 * math.asin(math.sqrt(x_))
            except Exception: km_ = 0
            # durée plausible : 20 min à 20 h, et vitesse moyenne d'au moins ≈ 500 km/h (vol d'oiseau) une fois ôtées 2 h (roulage, attente,
            # trous de réception) : écarte les enregistrements ADS-B qui recollent deux vols séparés par une escale
            if mn_ < 20 or mn_ > 1200 or not km_ or mn_ > km_ / 500 * 60 + 120: continue
            vols.append((deb, fin, v, d, a))
    en_lair, fuseaux, temps = [], {}, []
    for deb, fin, v, d, a in vols:
        zd, za = zone(d), zone(a)
        if not zd: continue
        mn = datetime.datetime(annee, 1, 1, tzinfo=zd).astimezone(utc)
        cs, reg, t = str(v[3]).strip().upper(), str(v[1] or '').strip().upper(), str(v[2] or '').upper()
        dur = int((fin - deb).total_seconds() // 60)
        if deb < mn < fin:
            off = mn.astimezone(zd).utcoffset().total_seconds() / 3600
            k = ('+' if off >= 0 else '-') + '%02d:%02d' % (int(abs(off)), int(round(abs(off) * 60)) % 60)
            fuseaux[k] = fuseaux.get(k, 0) + 1
            en_lair.append((dur, [cs, reg, t, d, a, deb.astimezone(zd).strftime('%d/%m %H:%M'), fin.astimezone(za).strftime('%d/%m %H:%M') if za else fin.strftime('%d/%m %H:%M UTC'), dur]))
        if za and deb.astimezone(zd).date() == datetime.date(annee, 1, 1) and fin.astimezone(za).date() == datetime.date(annee - 1, 12, 31):
            temps.append((deb, [cs, reg, t, d, a, deb.astimezone(zd).strftime('%d/%m %H:%M'), fin.astimezone(za).strftime('%d/%m %H:%M'), dur]))
    en_lair.sort(key=lambda x: -x[0]); temps.sort(key=lambda x: x[0])
    return {'champs': ['indicatif', 'immatriculation', 'type', 'depart', 'arrivee', 'decollage_local_depart', 'atterrissage_local_arrivee', 'minutes'],
            'en_lair': len(en_lair), 'fuseaux': dict(sorted(fuseaux.items(), key=lambda kv: -float(kv[0][:3]) - (1 if kv[0][0] == '+' else -1) * int(kv[0][4:]) / 60)),
            'plus_longs': [x[1] for x in en_lair[:25]], 'voyages_temps': [x[1] for x in temps[:40]], 'n_voyages_temps': len(temps),
            'regle': "vols de compagnie (indicatif 3 lettres + chiffre), militaires écartés ; minuit à l'heure de l'aéroport de départ ; vols coupés à minuit UTC recollés"}

def main():
    p = argparse.ArgumentParser(); p.add_argument('--sortie', default='data/premieres-fois'); p.add_argument('--annee', type=int)
    p.add_argument('--refaire', action='store_true'); a = p.parse_args()
    S = pathlib.Path(a.sortie); S.mkdir(parents=True, exist_ok=True)
    AP = json.load(open(ICI.parent / 'data/direct/aeroports.json', encoding='utf-8'))
    OPS = json.load(open(ICI.parent / 'data/registre/operateurs.json', encoding='utf-8')).get('operateurs', {})
    CG = charger_cargo()
    maintenant = datetime.datetime.now(datetime.timezone.utc)
    annees = [a.annee] if a.annee else list(range(2024, maintenant.year + 1))
    faits = 0
    for y in annees:
        f = S / f'{y}.json'
        if f.exists() and not a.refaire:
            try:
                if 'par_compagnie' in json.loads(f.read_text(encoding='utf-8')): continue  # 02/01/2027 : années refaites pour le premier/dernier vol par compagnie
            except Exception: pass
        r = calculer(y, AP, OPS, CG)
        if not r: print(f'{y} : journées pas encore archivées, plus tard'); continue
        f.write_text(json.dumps(r, ensure_ascii=False, separators=(',', ':')), encoding='utf-8'); faits += 1
        print(f'{y} : {r["n_aeroports"]} aéroports ; premier vol du monde : {r["monde"]}', flush=True)
    idx = {'maj': maintenant.strftime('%Y-%m-%d %H:%M UTC'), 'annees': sorted(int(x.stem) for x in S.glob('[0-9][0-9][0-9][0-9].json'))}
    old = S / 'index.json'
    if faits or not old.exists(): old.write_text(json.dumps(idx, ensure_ascii=False), encoding='utf-8')
    print('Années prêtes :', idx['annees'])

if __name__ == '__main__':
    main()
