#!/usr/bin/env python3
"""Destinations par ville (30/12/2026, demande de Pablo : « destinations par pays et par ville »).

Regroupe tous les aéroports commerciaux d'une même ville (Paris : CDG, ORY, BVA ; Londres : LHR, LGW, STN, LTN, LCY, SEN…) et calcule
pour la ville : destinations DIFFÉRENTES (sans double compte), intérieures / outre-mer / internationales, rangées par pays, avec pour
chaque destination le ou les aéroports de la ville qui la desservent et les vols par jour ; part de chaque aéroport.

Regroupement (table ouverte et vérifiable) :
  1. data/villes/groupes.json : grandes villes, corrigé à la main ;
  2. Wikidata (CC0) : propriété P931 « lieu desservi » de chaque aéroport (code IATA P238), aéroport à moins de 80 km de la ville
     (P625), au moins 2 aéroports avec du trafic ; cache data/villes/wikidata-p931.json relu chaque semaine.
Aviation militaire exclue : nos archives l'écartent déjà, et les noms de bases aériennes sont refusés ici.

Entrées : data/aeroports/ap/<IATA>.json (champ dest_tout, écrit par outils/fiches-aeroports.py), data/airports.json (OurAirports).
Sorties : data/villes/index.json, data/villes/v/<ville>.json, data/villes/historique/AAAA-MM-JJ.json (archive de chaque jour).
"""
import collections
import datetime
import json
import math
import pathlib
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request

R = pathlib.Path(__file__).resolve().parent.parent
AP = R / 'data' / 'aeroports' / 'ap'
OUT = R / 'data' / 'villes'
UA = {'User-Agent': "CotesEtRoutes/1.0 (https://pablopacaut17-sudo.github.io/cotes-et-routes/; encyclopédie de l'aviation civile)"}

# territoires rattachés à un État (comptés à part : « outre-mer »)
SOUV = {'FR': 'GP MQ GF RE YT PM BL MF NC PF WF TF', 'US': 'PR VI GU AS MP UM', 'GB': 'GI BM KY VG TC AI MS FK SH IO GG JE IM',
        'NL': 'AW CW SX BQ', 'DK': 'GL FO', 'NO': 'SJ', 'AU': 'CX CC NF', 'NZ': 'CK NU'}
ETAT = {t: k for k, v in SOUV.items() for t in v.split()}
MIL = re.compile(r'\b(air base|air force|base aerienne|afb|raf|nas|naval|militar|military|army|airbase|air station|jrb)\b')


def N(s):
    s = unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


def slug(s):
    return re.sub(r'[^a-z0-9]+', '-', N(s)).strip('-')[:40]


def etat(p):
    return ETAT.get(p, p)


def categorie(a, b):
    if not a or not b: return 'i'
    if a == b: return 'd'
    return 'o' if etat(a) == etat(b) else 'i'


def km(la1, lo1, la2, lo2):
    p = math.pi / 180
    h = math.sin((la2 - la1) * p / 2) ** 2 + math.cos(la1 * p) * math.cos(la2 * p) * math.sin((lo2 - lo1) * p / 2) ** 2
    return 12742 * math.asin(min(1, math.sqrt(h)))


def get(url, data=None, essais=3):
    for i in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=UA), timeout=120) as r:
                return json.loads(r.read())
        except Exception as e:
            print('  essai', i + 1, ':', str(e)[:160], flush=True)
            time.sleep(4 * (i + 1))
    return None


def wikidata(codes):
    """P931 (lieu desservi) de chaque aéroport, avec le nom français et les coordonnées de la ville."""
    cache = OUT / 'wikidata-p931.json'
    try:
        C = json.loads(cache.read_text())
        if (datetime.date.today() - datetime.date.fromisoformat(C['maj'])).days < 7 and C.get('ap'): return C['ap']
    except Exception:
        C = None
    res, ok = {}, True
    L = sorted(codes)
    for i in range(0, len(L), 200):
        req = ('SELECT ?c ?v ?vl ?ve ?co WHERE { VALUES ?c { %s } ?i wdt:P238 ?c ; wdt:P931 ?v . '
               'OPTIONAL { ?v rdfs:label ?vl FILTER(LANG(?vl) = "fr") } OPTIONAL { ?v rdfs:label ?ve FILTER(LANG(?ve) = "en") } OPTIONAL { ?v wdt:P625 ?co } }') % ' '.join('"%s"' % c for c in L[i:i + 200])
        r = get('https://query.wikidata.org/sparql', urllib.parse.urlencode({'query': req, 'format': 'json'}).encode())
        if not r: ok = False; continue
        for b in r['results']['bindings']:
            m = re.match(r'Point\(([-\d.eE]+) ([-\d.eE]+)\)', b.get('co', {}).get('value', ''))
            e = [b['v']['value'].rsplit('/', 1)[-1], b.get('vl', {}).get('value') or b.get('ve', {}).get('value', ''),
                 float(m.group(2)) if m else None, float(m.group(1)) if m else None]
            lst = res.setdefault(b['c']['value'], [])
            if e[0] not in [x[0] for x in lst]: lst.append(e)
        time.sleep(1)
    if not res and C: return C.get('ap', {})
    if res:
        OUT.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps({'maj': datetime.date.today().isoformat() if ok else '2000-01-01', 'source': 'Wikidata (CC0), P238 → P931', 'ap': res}, ensure_ascii=False, separators=(',', ':')))
    return res


def main():
    sans_wd = '--sans-wikidata' in sys.argv
    INFO = {x[0]: x for x in json.loads((R / 'data' / 'airports.json').read_text()).get('airports', [])}
    F = {}
    for p in AP.glob('*.json'):
        try: d = json.loads(p.read_text())
        except Exception: continue
        if d.get('dest_tout') or d.get('destinations'): F[d['code']] = d
    print('Fiches aéroport :', len(F), '; avec dest_tout :', sum(1 for d in F.values() if d.get('dest_tout')), flush=True)

    def actif(c):
        d = F.get(c)
        return bool(d) and d['r30']['par_jour'] >= 2 and not MIL.search(N(d.get('nom', '')))

    LIGNE = re.compile(r'^(A3|A2|A1|BCS|B7|B3|E1[79]|E2|E75|E70|CRJ|AT[4-7]|DH8|SU9|C919|ARJ|RJ|B46|F100|F70|MD8|MD9|B71|SF34|J328|D328|A148|A158|AN24|AN26|IL|TU|B190)')

    def ligne(c):  # aéroport commercial (Wikidata) : avions de ligne ≥ 15 % des mouvements et ≥ 6 par jour (écarte l'aviation d'affaires : PDK, TEB…)
        d = F[c]; part = sum(t[2] for t in d.get('types', []) if LIGNE.match(t[0] or ''))
        return part >= 15 and d['r30']['par_jour'] * part / 100 >= 6

    groupes, pris = [], set()
    man = json.loads((OUT / 'groupes.json').read_text())['villes']
    for s, nom, pays, codes, alias in man:
        cs = [c for c in codes if actif(c)]
        if len(cs) >= 2:
            groupes.append({'slug': s, 'nom': nom, 'pays': pays, 'codes': cs, 'alias': alias, 'source': 'table corrigée à la main'}); pris.update(cs)
    WD = {} if sans_wd else wikidata([c for c in F if actif(c)])
    par_ville = collections.defaultdict(list); nomv = {}
    for c, L in WD.items():
        if c in pris or not actif(c) or not ligne(c) or c not in INFO: continue
        la, lo = INFO[c][7], INFO[c][8]
        # une seule ville par aéroport : la plus proche de celles qu'il dessert (DTW → Detroit, pas Toledo)
        cand = sorted([(km(la, lo, vla, vlo) if vla is not None else 999, q, nom) for q, nom, vla, vlo in L])
        if cand and (cand[0][0] <= 80 or cand[0][0] == 999):
            par_ville[cand[0][1]].append(c); nomv[cand[0][1]] = cand[0][2]
    deja = {s['slug'] for s in groupes}
    manuels = {x[0] for x in man} | {a for x in man for a in x[4]} | {N(x[1]) for x in man}
    for q, cs in sorted(par_ville.items(), key=lambda y: -len(y[1])):
        cs = [c for c in cs if c not in pris]
        pays = {F[c].get('pays') for c in cs}
        if len(cs) < 2 or len(pays) > 1 or not nomv[q] or N(nomv[q]) in manuels or slug(nomv[q]) in manuels: continue
        s = slug(nomv[q])
        if s in deja: s = s + '-' + slug(list(pays)[0])
        if s in deja: continue
        deja.add(s); pris.update(cs)
        groupes.append({'slug': s, 'nom': nomv[q], 'pays': list(pays)[0], 'codes': cs, 'alias': [N(nomv[q])], 'source': 'Wikidata ' + q + ' (P931)'})
    print('Villes à plusieurs aéroports :', len(groupes), flush=True)

    maj = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M')
    (OUT / 'v').mkdir(parents=True, exist_ok=True)
    index, idx_ap = [], {}
    for g in groupes:
        cs = sorted(g['codes'], key=lambda c: -F[c]['r30']['par_jour']); paysv = g['pays']
        D = {}
        for c in cs:
            for x in (F[c].get('dest_tout') or F[c].get('destinations') or []):
                if x[0] in cs: continue  # liaisons entre aéroports de la même ville
                e = D.setdefault(x[0], {'code': x[0], 'ville': x[1], 'pays': x[2], 'v': 0, 'par': []})
                e['v'] += x[5]; e['par'].append([c, round(x[5], 2), x[6]])
        dest = sorted(D.values(), key=lambda e: -e['v'])
        cat = {'d': [0, 0.0], 'o': [0, 0.0], 'i': [0, 0.0]}
        P = collections.defaultdict(lambda: [0, 0.0])
        for e in dest:
            k = categorie(paysv, e['pays']); e['cat'] = k; cat[k][0] += 1; cat[k][1] += e['v']
            P[e['pays'] or '?'][0] += 1; P[e['pays'] or '?'][1] += e['v']
        tot = sum(F[c]['r30']['par_jour'] for c in cs) or 1
        aps = [{'code': c, 'nom': F[c].get('nom') or INFO.get(c, [0, 0, ''])[2], 'oaci': F[c].get('oaci', ''), 'par_jour': F[c]['r30']['par_jour'],
                'part': round(100 * F[c]['r30']['par_jour'] / tot, 1), 'destinations': len(F[c].get('dest_tout') or F[c].get('destinations') or []),
                'seul': sum(1 for e in dest if len(e['par']) == 1 and e['par'][0][0] == c)} for c in cs]
        doc = {'maj': maj, 'slug': g['slug'], 'nom': g['nom'], 'pays': paysv, 'source_groupe': g['source'], 'jours': F[cs[0]]['r30']['jours'],
               'dernier_jour': max(F[c].get('dernier_jour', '') for c in cs),
               'source': 'Archives Cotes & Routes des vols ADS-B (ADSB.lol, ODbL 1.0), 30 derniers jours, vols observés dans les deux sens, aviation militaire écartée ; regroupement : ' + g['source'] + '.',
               'aeroports': aps, 'par_jour': round(tot, 1), 'n_dest': len(dest),
               'interieur': [cat['d'][0], round(cat['d'][1], 1)], 'outremer': [cat['o'][0], round(cat['o'][1], 1)], 'international': [cat['i'][0], round(cat['i'][1], 1)],
               'pays_desservis': sorted([[p, v[0], round(v[1], 1), categorie(paysv, p if p != '?' else '')] for p, v in P.items()], key=lambda y: (-y[1], -y[2])),
               'destinations': [[e['code'], e['ville'], e['pays'], round(e['v'], 2), e['cat'], sorted(e['par'], key=lambda y: -y[1])] for e in dest]}
        (OUT / 'v' / f"{g['slug']}.json").write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')))
        index.append([g['slug'], g['nom'], paysv, cs, doc['par_jour'], len(dest), cat['i'][0], len(P), g['alias'], g['source'][:9]])
        for c in cs: idx_ap[c] = g['slug']
    for p in (OUT / 'v').glob('*.json'):
        if p.stem not in {x[0] for x in index}: p.unlink()
    index.sort(key=lambda y: -y[5])
    I = {'maj': maj, 'source': 'Regroupement : data/villes/groupes.json (corrigé à la main) puis Wikidata P931 (CC0). Destinations : archives Cotes & Routes (ADSB.lol, ODbL 1.0), 30 derniers jours.',
         'champs': ['slug', 'nom', 'pays', 'aeroports', 'mouvements_par_jour', 'destinations', 'internationales', 'pays_desservis', 'alias', 'source'],
         'villes': index, 'ap': idx_ap, 'outremer': SOUV}
    (OUT / 'index.json').write_text(json.dumps(I, ensure_ascii=False, separators=(',', ':')))
    H = OUT / 'historique'; H.mkdir(exist_ok=True)
    j = max((F[c].get('dernier_jour') or '') for c in F) or datetime.date.today().isoformat()
    (H / f'{j}.json').write_text(json.dumps({'jour': j, 'maj': maj, 'villes': [[x[0], x[3], x[4], x[5], x[6], x[7]] for x in index]}, ensure_ascii=False, separators=(',', ':')))
    for x in index[:12]: print(' ', x[0], x[3], x[5], 'destinations dont', x[6], 'internationales')


if __name__ == '__main__':
    main()
