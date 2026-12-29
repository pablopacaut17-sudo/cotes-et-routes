#!/usr/bin/env python3
"""Cotes & Routes : « Histoire » de chaque compagnie et de chaque aéroport du site (demande de Pablo du 30/12/2026).

Pour chaque aéroport (data/airports.json, code IATA) et chaque compagnie (table ALX data/direct/compagnies.json + exploitants
du registre data/fleet.json, code OACI) :
  1. l'élément Wikidata (CC0) trouvé par son code (P238 IATA d'aéroport, P230 OACI de compagnie), choisi par le nom quand
     plusieurs éléments partagent le code ; aviation militaire écartée (bases aériennes, armées de l'air, garde-côtes…) ;
  2. une HISTOIRE COURTE écrite par modèles de phrases (aucune IA, aucune API payante) : création / ouverture, fondateurs,
     prédécesseur / successeur, fusions et événements datés, rachats et maison mère, changements de nom, hubs, alliance,
     cessation d'activité, passagers (dernier chiffre et record), effectif ; + une FRISE des dates clés ;
  3. le lien vers la grande fiche Wikipédia en français du site (f/<page>.html, robot fiches-wikipedia.yml) quand elle existe,
     avec l'extrait de sa partie « Histoire » (CC BY-SA 4.0, source et lien) ;
  4. sinon, si un article Wikipédia en anglais existe : son introduction (CC BY-SA 4.0), TRADUITE par Argos Translate
     (logiciel libre MIT, modèle anglais → français OPUS, exécuté sur la machine du robot, gratuit) ; la traduction est
     gardée tant que le texte anglais ne change pas. Si la traduction échoue : seulement le lien « Lire l'histoire en
     anglais sur Wikipédia ».
Sorties : data/histoire/ap/<IATA>.json, data/histoire/cie/<OACI>.json, data/histoire/index.json (recherche), journal
data/logs/histoire.json (combien ont une histoire, sur combien, et pourquoi pas les autres).
Usage : histoire.py [--budget SECONDES] [--sans-traduction]
"""
import datetime
import difflib
import gzip
import hashlib
import io
import json
import os
import pathlib
import re
import sys
import time
import unicodedata
import urllib.parse
import urllib.request
import zipfile

T0 = time.time()
BUDGET = int(sys.argv[sys.argv.index('--budget') + 1]) if '--budget' in sys.argv else 4800
SANS_TRAD = '--sans-traduction' in sys.argv
OUT = pathlib.Path('data/histoire')
AUJ = datetime.date.today().isoformat()
UA = {'User-Agent': "CotesEtRoutes/1.0 (https://pablopacaut17-sudo.github.io/cotes-et-routes/; encyclopédie de l'aviation civile)"}
LOG = {'date': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'etapes': []}


def note(*a):
    m = ' '.join(str(x) for x in a)
    print(m, flush=True)
    LOG['etapes'].append(m)


def get(url, data=None, essais=4, brut=False):
    for i in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=UA), timeout=120) as r:
                b = r.read()
                return b if brut else json.loads(b)
        except Exception as e:
            print('  essai', i + 1, ':', str(e)[:160], flush=True)
            time.sleep(4 * (i + 1))
    return None


def N(s):
    s = unicodedata.normalize('NFKD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()


# ---------------------------------------------------------------- l'univers du site
AP = {}
for x in json.loads(pathlib.Path('data/airports.json').read_text(encoding='utf-8'))['airports']:
    AP[x[0]] = {'oaci': x[1], 'nom': x[2], 'ville': x[3], 'pays': x[4], 'taille': x[10], 'enwp': urllib.parse.unquote(x[13] or '').replace('_', ' ') if len(x) > 13 else ''}
CIE = {}
OPS = {}
for k, v in json.loads(pathlib.Path('data/direct/compagnies.json').read_text(encoding='utf-8')).items():
    CIE[k] = {'nom': v[0], 'iata': v[1], 'pays': v[2]}
try:
    OPS = json.loads(pathlib.Path('data/fleet.json').read_text(encoding='utf-8')).get('operators', {})
    for k in OPS:
        if re.fullmatch(r'[A-Z]{3}', k) and k not in CIE:
            CIE[k] = {'nom': '', 'iata': '', 'pays': ''}
except Exception as e:
    note('fleet.json illisible :', e)
note('Univers :', len(AP), 'aéroports,', len(CIE), 'compagnies')

MIL_NOM = re.compile(r'air force|army|navy|naval|armee|luftwaffe|fuerza aerea|forca aerea|aeronautica militare|military|militar|coast ?guard|air corps|marine corps|air national guard|gendarmerie|\bmilitary\b|\braf\b|\bbase aerienne\b|air base|airbase|\bafb\b|ministry of defen|defence force|defense force|royal australian air|royal canadian air', re.I)
MIL_CLASSES = {'Q695850', 'Q176799', 'Q245016'}  # base aérienne militaire, unité militaire, base militaire
EXCLUS = set()
try:
    EXCLUS = set(json.loads(pathlib.Path('data/fiches-exclues.json').read_text(encoding='utf-8')).get('titres', []))
except Exception:
    pass

# ---------------------------------------------------------------- les grandes fiches en français du site (même calcul que fiches-wikipedia.yml)
FICHE = {}  # QID -> {page, titre, wp, histoire}
noms = set()


def nom_page(t, q):
    s = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower()
    return re.sub('[^a-z0-9]+', '-', s).strip('-')[:80] or q.lower()


def extrait_histoire(x):
    lignes, dedans, n = [], False, 0
    for l in x.split('\n'):
        if l.startswith('**') and l.endswith('**'):
            if dedans and lignes:
                break
            dedans = bool(re.search(r'histo|chronolog|création|origine|années', l, re.I))
            continue
        if dedans:
            lignes.append(l)
            n += len(l)
            if n > 900:
                break
    t = ' '.join(lignes)
    if len(t) > 1000:
        t = t[:1000].rsplit('. ', 1)[0] + '.'
    return t


for p_ in sorted(pathlib.Path('data/fiches-wp').glob('f*.json')):
    for q, x in json.loads(p_.read_text(encoding='utf-8')).items():
        if not x.get('x'):
            continue
        n = nom_page(x['t'], q)
        if n in noms:
            n = n + '-' + q.lower()
        noms.add(n)
        if x.get('c') in ('compagnie', 'aeroport'):
            FICHE[q] = {'page': 'f/' + n + '.html', 'titre': x['t'], 'wp': 'https://fr.wikipedia.org/wiki/' + urllib.parse.quote(x.get('wp', x['t']).replace(' ', '_')), 'histoire': extrait_histoire(x['x'])}
note('Grandes fiches en français (compagnies et aéroports) :', len(FICHE))

# ---------------------------------------------------------------- 1. codes -> éléments Wikidata
CACHE = OUT / 'wikidata-codes.json'
codes = json.loads(CACHE.read_text(encoding='utf-8')) if CACHE.exists() else {}
if codes.get('maj') and (datetime.date.today() - datetime.date.fromisoformat(codes['maj'])).days < 6 and '--relire' not in sys.argv:
    note('Codes Wikidata gardés du', codes['maj'])
else:
    trouve = {'ap': {}, 'cie': {}}
    ok = True
    for typ, prop, liste in (('ap', 'P238', sorted(AP)), ('cie', 'P230', sorted(CIE))):
        for i in range(0, len(liste), 150):
            lot = liste[i:i + 150]
            req = ('SELECT ?i ?c ?n ?l ?o (GROUP_CONCAT(DISTINCT ?k; separator="|") AS ?ks) (GROUP_CONCAT(DISTINCT ?al; separator="|") AS ?als) (GROUP_CONCAT(DISTINCT ?ia; separator="|") AS ?ias) WHERE { VALUES ?c { %s } ?i wdt:%s ?c ; wikibase:sitelinks ?n . '
                   'OPTIONAL { ?i rdfs:label ?l FILTER(LANG(?l) = "en") } OPTIONAL { ?i wdt:P239 ?o } OPTIONAL { ?i wdt:P31 ?k } '
                   + ('OPTIONAL { ?i wdt:P229 ?ia } OPTIONAL { ?i skos:altLabel ?al FILTER(LANG(?al) IN ("en", "fr")) } ' if typ == 'cie' else '')
                   + '} GROUP BY ?i ?c ?n ?l ?o') % (' '.join('"%s"' % c for c in lot), prop)
            r = get('https://query.wikidata.org/sparql', urllib.parse.urlencode({'query': req, 'format': 'json'}).encode())
            if not r:
                ok = False
                note('⚠️ Wikidata ne répond pas pour un lot de', typ, i)
                continue
            for b in r['results']['bindings']:
                trouve[typ].setdefault(b['c']['value'], []).append({'q': b['i']['value'].rsplit('/', 1)[-1], 'n': int(b['n']['value']), 'l': b.get('l', {}).get('value', ''), 'o': b.get('o', {}).get('value', ''), 'k': [x.rsplit('/', 1)[-1] for x in b.get('ks', {}).get('value', '').split('|') if x], 'al': [x for x in b.get('als', {}).get('value', '').split('|') if x][:12], 'ia': [x for x in b.get('ias', {}).get('value', '').split('|') if x]})
            time.sleep(1)
    # compagnies sans code OACI dans Wikidata : essai par le code IATA (P229), nom vérifié plus bas
    par_iata = {}
    for c, v in CIE.items():
        if c not in trouve['cie'] and re.fullmatch(r'[A-Z0-9]{2}', v.get('iata') or '') and v.get('nom'):
            par_iata.setdefault(v['iata'], []).append(c)
    L2 = sorted(par_iata)
    for i in range(0, len(L2), 250):
        lot = L2[i:i + 250]
        req = ('SELECT ?i ?c ?n ?l WHERE { VALUES ?c { %s } ?i wdt:P229 ?c ; wikibase:sitelinks ?n . MINUS { ?i wdt:P230 [] } '
               'OPTIONAL { ?i rdfs:label ?l FILTER(LANG(?l) = "en") } }') % ' '.join('"%s"' % c for c in lot)
        r = get('https://query.wikidata.org/sparql', urllib.parse.urlencode({'query': req, 'format': 'json'}).encode())
        for b in (r or {}).get('results', {}).get('bindings', []):
            for c in par_iata.get(b['c']['value'], []):
                if difflib.SequenceMatcher(None, N(b.get('l', {}).get('value', '')), N(CIE[c]['nom'])).ratio() >= .7:
                    trouve['cie'].setdefault(c, []).append({'q': b['i']['value'].rsplit('/', 1)[-1], 'n': int(b['n']['value']), 'l': b.get('l', {}).get('value', ''), 'o': '', 'k': []})
        time.sleep(1)
    # choix de l'élément quand plusieurs partagent le code
    choix = {'ap': {}, 'cie': {}}
    for c, L in trouve['ap'].items():
        L.sort(key=lambda e: (e['o'] == AP[c]['oaci'], difflib.SequenceMatcher(None, N(e['l']), N(AP[c]['nom'])).ratio() > .5, e['n']), reverse=True)
        choix['ap'][c] = L[0]
    def sim(e, nom):
        m = 0
        for x in [e['l']] + e.get('al', []):
            x = N(x)
            if x and nom:
                m = max(m, difflib.SequenceMatcher(None, x, nom).ratio(), .9 if (len(x) >= 4 and (x in nom or nom in x)) else 0)
        return m
    for c, L in trouve['cie'].items():
        nom, ia = N(CIE[c]['nom']), CIE[c].get('iata') or ''
        L.sort(key=lambda e: (bool(ia and ia in e.get('ia', [])), (sim(e, nom) if nom else 0) * 100 + min(e['n'], 60)), reverse=True)
        best = L[0]
        if nom and sim(best, nom) < .45 and not (ia and ia in best.get('ia', [])):
            continue  # même code OACI mais une autre compagnie (ni le nom ni le code IATA ne concordent) : on ne se trompe pas d'histoire
        choix['cie'][c] = best
    codes = {'maj': AUJ if ok else codes.get('maj', ''), 'ap': choix['ap'], 'cie': choix['cie']}
    OUT.mkdir(parents=True, exist_ok=True)
    CACHE.write_text(json.dumps(codes, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
note('Éléments Wikidata : %d aéroports, %d compagnies' % (len(codes['ap']), len(codes['cie'])))

# ---------------------------------------------------------------- 2. lecture des éléments (wbgetentities)
Q = {}
ids = sorted({e['q'] for t in ('ap', 'cie') for e in codes[t].values()})


def lire_entites(ids, props, extra=None):
    res = {}
    for i in range(0, len(ids), 50):
        if time.time() - T0 > BUDGET * .45:
            note('⚠️ budget de temps : lecture Wikidata arrêtée à', i)
            break
        par = {'action': 'wbgetentities', 'ids': '|'.join(ids[i:i + 50]), 'props': props, 'languages': 'fr|en', 'format': 'json'}
        par.update(extra or {})
        r = get('https://www.wikidata.org/w/api.php?' + urllib.parse.urlencode(par))
        if r and 'entities' in r:
            res.update(r['entities'])
        time.sleep(.3)
    return res


Q = lire_entites(ids, 'claims|sitelinks|labels', {'sitefilter': 'frwiki|enwiki'})
note('Éléments lus :', len(Q), 'sur', len(ids))
GARDER = {'P31', 'P17', 'P571', 'P1619', 'P576', 'P112', 'P1365', 'P1366', 'P155', 'P156', 'P749', 'P127', 'P355', 'P159', 'P113', 'P114',
          'P793', 'P1128', 'P3872', 'P1448', 'P138', 'P137', 'P931', 'P729', 'P730', 'P2561', 'P1056', 'P452'}


def valeurs(e, p):
    out = []
    for c in (e.get('claims') or {}).get(p, []):
        if c.get('rank') == 'deprecated':
            continue
        dv = (c.get('mainsnak') or {}).get('datavalue')
        if not dv:
            continue
        ql = {}
        for qp, qs in (c.get('qualifiers') or {}).items():
            for s in qs:
                if s.get('datavalue'):
                    ql.setdefault(qp, s['datavalue']['value'])
        out.append((dv['value'], ql, c.get('rank')))
    out.sort(key=lambda x: x[2] != 'preferred')
    return out


refs = set()
for e in Q.values():
    for p in GARDER:
        for v, ql, _ in valeurs(e, p):
            if isinstance(v, dict) and v.get('id', '').startswith('Q'):
                refs.add(v['id'])
LAB = {}
manque = sorted(r for r in refs if r not in Q)
for k, e in lire_entites(manque, 'labels').items():
    l = e.get('labels') or {}
    LAB[k] = (l.get('fr') or l.get('en') or {}).get('value', '')
for k, e in Q.items():
    l = e.get('labels') or {}
    LAB[k] = (l.get('fr') or l.get('en') or {}).get('value', '')
note('Libellés lus :', len(LAB))

# ---------------------------------------------------------------- 3. modèles de phrases
MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']


def date(v):
    """Wikidata time -> (clé de tri, 'le 7 octobre 1933' / 'en octobre 1933' / 'en 1933', 'texte court')."""
    if not isinstance(v, dict) or 'time' not in v:
        return None
    m = re.match(r'([+-])(\d+)-(\d\d)-(\d\d)', v['time'])
    if not m or m.group(1) == '-':
        return None
    a, mo, j, pr = int(m.group(2)), int(m.group(3)), int(m.group(4)), v.get('precision', 9)
    if a < 1850 or a > datetime.date.today().year + 1:
        return None
    if pr >= 11 and mo and j:
        return ('%04d-%02d-%02d' % (a, mo, j), 'le %s %s %d' % ('1er' if j == 1 else j, MOIS[mo - 1], a), '%s %s %d' % ('1er' if j == 1 else j, MOIS[mo - 1], a))
    if pr == 10 and mo:
        return ('%04d-%02d' % (a, mo), 'en %s %d' % (MOIS[mo - 1], a), '%s %d' % (MOIS[mo - 1], a))
    if pr >= 9:
        return ('%04d' % a, 'en %d' % a, '%d' % a)
    return None


def depuis(d):
    return ('le ' if d[0].count('-') == 2 else '') + d[2]


def jusque(d):
    return ('au ' if d[0].count('-') == 2 else 'en ') + d[2]


def de(l):
    return ('d’' if re.match(r'[AEIOUYÉÈÊÀÂÎÔHaeiouyéèêh]', l or '') and not re.match(r'(?i)ha[ck]|hu[bt]', l) else 'de ') + l


def lab(v):
    return LAB.get(v.get('id', ''), '') if isinstance(v, dict) else ''


def nb(n):
    if n >= 1e6:
        x = round(n / 1e6, 1)
        return ('%s million%s' % (('%.1f' % x).replace('.0', '').replace('.', ','), 's' if x >= 2 else ''))
    return '{:,}'.format(int(n)).replace(',', ' ')


def liste_fr(L):
    L = [x for x in L if x]
    return L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' et ' + L[-1] if L else ''


def premiere(e, *props):
    for p in props:
        for v, ql, _ in valeurs(e, p):
            d = date(v)
            if d:
                return d, p
    return None, None


def quantite(v):
    try:
        return float(v['amount'])
    except Exception:
        return None


IATA_DE_Q = {e['q']: c for c, e in codes['ap'].items()}
VILLE = {c: AP[c]['ville'] for c in AP}


def histoire(typ, code, e, nom):
    """Renvoie (phrases, frise)."""
    P, F = [], []
    il, elle = ('Il', 'Elle') if typ == 'ap' else ('Elle', 'Elle')
    sujet = 'L’aéroport' if typ == 'ap' else nom
    accord = '' if typ == 'ap' else 'e'
    # création / ouverture
    if typ == 'ap':
        d1, _ = premiere(e, 'P1619')
        d0, _ = premiere(e, 'P571')
        if d0 and (not d1 or d0[0] < d1[0]):
            P.append('L’aéroport a été créé %s.' % d0[1])
            F.append((d0[0], d0[2], 'Création'))
        if d1:
            P.append('%s a ouvert %s.' % ('Il' if P else 'L’aéroport', d1[1]))
            F.append((d1[0], d1[2], 'Ouverture'))
    else:
        d0, _ = premiere(e, 'P571')
        fond = [lab(v) for v, _, _ in valeurs(e, 'P112')][:4]
        if d0:
            P.append('%s a été fondée %s%s.' % (nom, d0[1], (' par ' + liste_fr(fond)) if fond else ''))
            F.append((d0[0], d0[2], 'Création'))
        elif fond:
            P.append('%s a été fondée par %s.' % (nom, liste_fr(fond)))
        d1, _ = premiere(e, 'P729', 'P1619')
        if d1 and (not d0 or d1[0] > d0[0]):
            P.append('Ses premiers vols datent %s.' % d1[1].replace('le ', 'du ').replace('en ', 'de '))
            F.append((d1[0], d1[2], 'Premiers vols'))
    # nom
    servis = {N(lab(v)) for v, _, _ in valeurs(e, 'P931')}
    for v, ql, _ in valeurs(e, 'P138'):
        l = lab(v)
        if l and N(l) not in ('', N(nom)) and N(l) not in servis and N(l) not in N(VILLE.get(code, '')):
            d = date(ql.get('P580'))
            P.append('%s porte le nom %s%s.' % (il if P else sujet, de(l), (' depuis ' + depuis(d)) if d else ''))
            if d:
                F.append((d[0], d[2], 'Prend le nom de ' + l))
            break
    anciens = []
    for p in ('P1448', 'P2561'):
        for v, ql, _ in valeurs(e, p):
            t = v.get('text') if isinstance(v, dict) else ''
            fin, deb = date(ql.get('P582')), date(ql.get('P580'))
            if t and fin and N(t) != N(nom) and t not in [a[0] for a in anciens]:
                anciens.append((t, fin, deb))
    for t, fin, deb in sorted(anciens, key=lambda x: x[1][0])[:4]:
        P.append('%s s’appelait « %s »%s jusqu’%s.' % (il if P else sujet, t, (' depuis ' + depuis(deb)) if deb else '', jusque(fin)))
        F.append((fin[0], fin[2], 'Fin du nom « %s »' % t))
    # prédécesseur / successeur
    pred = [lab(v) for p in ('P1365', 'P155') for v, _, _ in valeurs(e, p)]
    pred = list(dict.fromkeys(x for x in pred if x))[:3]
    if pred:
        P.append('%s a succédé à %s.' % (il if P else sujet, liste_fr(pred)))
    for p in ('P1366', 'P156'):
        for v, ql, _ in valeurs(e, p)[:2]:
            l, d = lab(v), date(ql.get('P585') or ql.get('P580'))
            if l:
                P.append('%s a été remplacé%s par %s%s.' % (il if P else sujet, accord, l, (' ' + d[1]) if d else ''))
                if d:
                    F.append((d[0], d[2], 'Remplacé%s par %s' % (accord, l)))
        if any(p2 for p2 in ('P1366',) if valeurs(e, p2)):
            break
    for v, ql, _ in valeurs(e, 'P793')[:6]:
        l = lab(v)
        d = date(ql.get('P585') or ql.get('P580'))
        if l and d and not MIL_NOM.search(N(l)):
            F.append((d[0], d[2], l[:1].upper() + l[1:]))
            P.append('Événement marquant %s : %s.' % (d[1], l))
    # propriétaires
    prop_ = []
    for p in ('P749', 'P127'):
        for v, ql, _ in valeurs(e, p):
            l = lab(v)
            if not l or ql.get('P582') or l in [x[0] for x in prop_]:
                continue
            prop_.append((l, date(ql.get('P580'))))
    if prop_:
        P.append('%s appartient à %s.' % (il if P else sujet, liste_fr([l + ((' (depuis ' + depuis(d) + ')') if d else '') for l, d in prop_[:3]])))
        for l, d in prop_[:3]:
            if d:
                F.append((d[0], d[2], 'Passe sous le contrôle : ' + l))
    if typ == 'ap':
        ex = [x for x in (lab(v) for v, ql, _ in valeurs(e, 'P137') if not ql.get('P582')) if x and x not in [o[0] for o in prop_]][:3]
        if ex:
            P.append('%s est exploité par %s.' % (il if P else sujet, liste_fr(ex)))
        sv = [lab(v) for v, _, _ in valeurs(e, 'P931')][:3]
        if sv:
            P.append('%s dessert %s.' % (il if P else sujet, liste_fr(sv)))
    else:
        hq = [lab(v) for v, ql, _ in valeurs(e, 'P159') if not ql.get('P582')][:2]
        if hq:
            P.append('Son siège est %s.' % liste_fr([('à l’' + h) if re.match(r'a[ée]roport', h) else ('à ' + h) for h in hq]).replace(' et à ', ' et '))
        hubs = []
        for v, ql, _ in valeurs(e, 'P113'):
            if ql.get('P582'):
                continue
            c = IATA_DE_Q.get(v.get('id'))
            l = lab(v)
            if l or c:
                hubs.append((l or c) + (' (%s)' % c if c else ''))
        if hubs:
            P.append('Ses principales bases (hubs) : %s.' % liste_fr(hubs[:5]))
        for v, ql, _ in valeurs(e, 'P114'):
            l, deb, fin = lab(v), date(ql.get('P580')), date(ql.get('P582'))
            if not l:
                continue
            if fin:
                P.append('%s a été membre de l’alliance %s%s jusqu’%s.' % (elle, l, (' depuis ' + depuis(deb)) if deb else '', jusque(fin)))
                F.append((fin[0], fin[2], 'Quitte ' + l))
            else:
                P.append('%s est membre de l’alliance %s%s.' % (elle, l, (' depuis ' + depuis(deb)) if deb else ''))
            if deb:
                F.append((deb[0], deb[2], 'Entre dans ' + l))
        fil = [lab(v) for v, ql, _ in valeurs(e, 'P355') if not ql.get('P582')]
        fil = [x for x in fil if x][:6]
        if fil:
            P.append('Filiales : %s.' % liste_fr(fil))
    # passagers et effectif
    pax = {}
    for v, ql, _ in valeurs(e, 'P3872'):
        d, n = date(ql.get('P585')), quantite(v)
        if d and n and n > 0:
            pax[d[0][:4]] = max(pax.get(d[0][:4], 0), n)
    if pax:
        an = max(pax)
        rec = max(pax, key=lambda a: pax[a])
        pas = lambda n: nb(n) + (' de passagers' if n >= 1e6 else ' passagers')
        txt = 'En %s, %s %s %s' % (an, 'l’aéroport' if typ == 'ap' else nom, 'a accueilli' if typ == 'ap' else 'a transporté', pas(pax[an]))
        if rec != an and pax[rec] > pax[an] * 1.02:
            txt += ' (record : %s en %s)' % (nb(pax[rec]), rec)
            F.append((rec, rec, 'Record : %s' % pas(pax[rec])))
        P.append(txt + '.')
    emp = None
    for v, ql, _ in valeurs(e, 'P1128'):
        d, n = date(ql.get('P585')), quantite(v)
        if n and (not emp or (d and (not emp[1] or d[0] > emp[1][0]))):
            emp = (n, d)
    if emp and emp[0] >= 5:
        P.append('%s emploie environ %s personnes%s.' % (elle if typ == 'cie' else il, nb(emp[0]), (' (' + emp[1][2] + ')') if emp[1] else ''))
    # fin
    fin_, _ = premiere(e, 'P576', 'P730')
    if fin_:
        P.append(('%s a fermé %s.' if typ == 'ap' else '%s a cessé son activité %s.') % (il if typ == 'ap' else nom, fin_[1]))
        F.append((fin_[0], fin_[2], 'Fermeture' if typ == 'ap' else 'Fin d’activité'))
    vus, frise = set(), []
    for k, d, t in sorted(F):
        if (k, t) in vus:
            continue
        vus.add((k, t))
        frise.append([k, d, t])
    return P, frise[:14]


def militaire(typ, code, e, nom):
    if MIL_NOM.search(N(nom)) or nom in EXCLUS:
        return True
    if e:
        cl = {v.get('id') for v, _, _ in valeurs(e, 'P31') if isinstance(v, dict)}
        if cl & MIL_CLASSES:
            return True
        lfr = ((e.get('labels') or {}).get('fr') or {}).get('value', '')
        if lfr in EXCLUS or MIL_NOM.search(N(lfr)):
            return True
    return False


# ---------------------------------------------------------------- 4. introductions Wikipédia en anglais
def intros(titres):
    out = {}
    L = sorted(set(t for t in titres if t))
    for i in range(0, len(L), 20):
        if time.time() - T0 > BUDGET * .6:
            note('⚠️ budget de temps : introductions anglaises arrêtées à', i, 'sur', len(L))
            break
        r = get('https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'prop': 'extracts', 'exintro': 1, 'explaintext': 1, 'exlimit': 20, 'redirects': 1, 'titles': '|'.join(L[i:i + 20]), 'format': 'json', 'formatversion': 2}))
        if not r:
            continue
        q = r.get('query') or {}
        red = {x['to']: x['from'] for x in (q.get('normalized') or []) + (q.get('redirects') or [])}
        for pg in q.get('pages') or []:
            t = pg.get('title', '')
            x = re.sub(r'\s+', ' ', re.sub(r'\([^()]*\)', '', pg.get('extract') or '')).replace(' ,', ',').replace(' .', '.').strip()
            if len(x) < 120:
                continue
            ph = re.split(r'(?<=[.!?])\s+(?=[A-Z0-9"“])', x)
            res, n = [], 0
            for s in ph:
                if n + len(s) > 900 and res:
                    break
                res.append(s)
                n += len(s)
            src = t
            while src in red:
                src = red[src]
            out[src] = {'titre': t, 'texte': ' '.join(res)}
            out[t] = out[src]
        time.sleep(.3)
    return out


# ---------------------------------------------------------------- 5. traduction libre (Argos Translate, modèle OPUS en → fr)
TRAD = None


def traducteur():
    global TRAD
    if TRAD is not None or SANS_TRAD:
        return TRAD
    TRAD = False
    try:
        import ctranslate2
        import sentencepiece
        idx = get('https://raw.githubusercontent.com/argosopentech/argospm-index/main/index.json')
        pk = [p for p in idx if p.get('from_code') == 'en' and p.get('to_code') == 'fr'][0]
        rep = pathlib.Path('/tmp/argos-en-fr')
        if not rep.exists():
            z = get(pk['links'][0], brut=True)
            zipfile.ZipFile(io.BytesIO(z)).extractall(rep)
        mod = [p.parent for p in rep.rglob('model.bin')][0]
        spm = [p for p in rep.rglob('sentencepiece.model')][0]
        tr = ctranslate2.Translator(str(mod), device='cpu', inter_threads=1, intra_threads=os.cpu_count() or 2)
        sp = sentencepiece.SentencePieceProcessor(model_file=str(spm))
        TRAD = (tr, sp, 'Argos Translate %s (modèle %s)' % (pk.get('package_version', ''), pk.get('code', 'translate-en_fr')))
        note('Traducteur libre prêt :', TRAD[2])
    except Exception as ex:
        note('⚠️ traduction libre indisponible :', type(ex).__name__, str(ex)[:200])
    return TRAD


def traduire(textes):
    t = traducteur()
    if not t:
        return None
    tr, sp, _ = t
    phr, plan = [], []
    for i, x in enumerate(textes):
        S = [s for s in re.split(r'(?<=[.!?])\s+(?=[A-Z0-9"“])', x) if s]
        plan.append(len(S))
        phr += S
    out = []
    for i in range(0, len(phr), 24):
        tok = [sp.encode(s, out_type=str) for s in phr[i:i + 24]]
        res = tr.translate_batch(tok, beam_size=2, max_decoding_length=300, max_batch_size=24)
        out += [sp.decode(r.hypotheses[0]).replace('▁', ' ').strip() for r in res]
    R, k = [], 0
    for n in plan:
        R.append(' '.join(out[k:k + n]))
        k += n
    return R


# ---------------------------------------------------------------- 6. assemblage
(OUT / 'ap').mkdir(parents=True, exist_ok=True)
(OUT / 'cie').mkdir(parents=True, exist_ok=True)
ancien = {}


def lire_ancien(typ, c):
    p = OUT / typ / (c + '.json')
    try:
        return json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}
    except Exception:
        return {}


ENTITES = [('ap', c, AP[c]) for c in sorted(AP)] + [('cie', c, CIE[c]) for c in sorted(CIE)]
fiches = {}
besoin_en = {}
stats = {t: {'total': 0, 'militaire': 0, 'wikidata': 0, 'histoire': 0, 'fiche_fr': 0, 'sans_fiche': 0, 'sans_fiche_avec_histoire': 0, 'intro_en': 0, 'intro_traduite': 0, 'rien': 0} for t in ('ap', 'cie')}
for typ, c, s in ENTITES:
    sel = codes[typ].get(c)
    e = Q.get(sel['q']) if sel else None
    old = lire_ancien(typ, c)
    if sel and e is None and old:
        fiches[(typ, c)] = old  # Wikidata n'a pas répondu ce coup-ci : on garde la dernière version
        continue
    lab_fr = ((e or {}).get('labels') or {}).get('fr', {}).get('value', '') if e else ''
    nom = s.get('nom') if typ == 'cie' and s.get('nom') else (lab_fr or s.get('nom') or (((e or {}).get('labels') or {}).get('en') or {}).get('value', '') or c)
    if typ == 'ap':
        nom = lab_fr or s['nom']
        nom = nom[:1].upper() + nom[1:]
    stats[typ]['total'] += 1
    if militaire(typ, c, e, nom if typ == 'cie' else (s['nom'] + ' ' + lab_fr)):
        stats[typ]['militaire'] += 1
        p = OUT / typ / (c + '.json')
        if p.exists():
            p.unlink()
        continue
    d = {'code': c, 'nom': nom, 'maj': AUJ}
    if typ == 'ap':
        d['ville'], d['pays'] = s['ville'], s['pays']
    else:
        d['iata'], d['pays'] = s['iata'], s['pays']
    if e:
        stats[typ]['wikidata'] += 1
        d['q'] = sel['q']
        P, F = histoire(typ, c, e, 'La compagnie' if typ == 'cie' and not nom else nom)
        d['phrases'], d['frise'] = P, F
        sl = e.get('sitelinks') or {}
        if 'frwiki' in sl:
            d['frwp'] = sl['frwiki']['title']
        if 'enwiki' in sl:
            d['enwp'] = sl['enwiki']['title']
    if typ == 'ap' and not d.get('enwp') and s.get('enwp'):
        d['enwp'] = s['enwp']
    fi = FICHE.get(d.get('q', ''))
    if fi:
        d['fiche'] = fi
        stats[typ]['fiche_fr'] += 1
    else:
        stats[typ]['sans_fiche'] += 1
        if d.get('enwp'):
            besoin_en[(typ, c)] = d['enwp']
            o = old.get('en') or {}
            if o:
                d['en'] = o
    fiches[(typ, c)] = d

if time.time() - T0 < BUDGET * .55:
    I = intros(besoin_en.values())
    note('Introductions anglaises lues :', len({id(v) for v in I.values()}), 'sur', len(besoin_en))
    for k, t in besoin_en.items():
        x = I.get(t)
        if not x:
            continue
        d = fiches[k]
        h = hashlib.md5(x['texte'].encode()).hexdigest()[:12]
        o = d.get('en') or {}
        d['en'] = {'titre': x['titre'], 'url': 'https://en.wikipedia.org/wiki/' + urllib.parse.quote(x['titre'].replace(' ', '_')), 'h': h, 'texte': x['texte']}
        if o.get('h') == h and o.get('fr'):
            d['en']['fr'], d['en']['trad'] = o['fr'], o.get('trad', '')
# traductions manquantes, par lots, tant qu'il reste du temps
a_traduire = [k for k, d in fiches.items() if (d.get('en') or {}).get('texte') and not d['en'].get('fr')]
a_traduire.sort(key=lambda k: (k[0] != 'cie', k[1]))
note('À traduire :', len(a_traduire))
fait = 0
for i in range(0, len(a_traduire), 40):
    if time.time() - T0 > BUDGET * .92:
        note('Temps écoulé : traductions restantes au prochain passage.')
        break
    lot = a_traduire[i:i + 40]
    try:
        R = traduire([fiches[k]['en']['texte'] for k in lot])
    except Exception as ex:
        note('⚠️ traduction :', type(ex).__name__, str(ex)[:150])
        R = None
    if not R:
        break
    for k, t in zip(lot, R):
        if t and len(t) > 60:
            fiches[k]['en']['fr'] = t
            fiches[k]['en']['trad'] = TRAD[2]
            fait += 1
note('Traductions faites ce passage :', fait)

index = {'maj': AUJ, 'ap': {}, 'cie': {}}
for (typ, c), d in fiches.items():
    st = stats[typ]
    a_hist = bool(d.get('phrases') or d.get('frise'))
    if a_hist:
        st['histoire'] += 1
    if not d.get('fiche'):
        if a_hist or (d.get('en') or {}).get('texte'):
            st['sans_fiche_avec_histoire'] += 1
        if (d.get('en') or {}).get('texte'):
            st['intro_en'] += 1
        if (d.get('en') or {}).get('fr'):
            st['intro_traduite'] += 1
    if not (a_hist or d.get('fiche') or (d.get('en') or {}).get('texte') or d.get('enwp')):
        st['rien'] += 1
    # le texte anglais n'est pas affiché : gardé seulement pour savoir quand retraduire
    (OUT / typ / (c + '.json')).write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    an = (d['frise'][0][0][:4] if d.get('frise') else '')
    poids = (AP.get(c, {}).get('taille') or 0) if typ == 'ap' else (OPS.get(c) or 0)
    index[typ][c] = [d['nom'], d.get('ville') or d.get('iata') or '', an, 1 if d.get('fiche') else 0, 1 if a_hist else 0, poids]
for typ in ('ap', 'cie'):
    gardes = {c for (t, c) in fiches if t == typ}
    for p in (OUT / typ).glob('*.json'):
        if p.stem not in gardes:
            p.unlink()
(OUT / 'index.json').write_text(json.dumps(index, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
LOG['stats'] = stats
LOG['duree_s'] = int(time.time() - T0)
LOG['traductions_restantes'] = len(a_traduire) - fait
LOG['explication'] = ('aéroports : %(histoire)d histoires Wikidata sur %(total)d (%(fiche_fr)d avec grande fiche en français, %(intro_traduite)d résumés anglais traduits) ; ' % stats['ap']
                      + 'compagnies : %(histoire)d histoires Wikidata sur %(total)d (%(fiche_fr)d avec grande fiche en français, %(intro_traduite)d résumés anglais traduits). ' % stats['cie']
                      + 'Sans histoire : pas d’élément Wikidata pour leur code (petites compagnies, aérodromes), ou élément sans date ni événement ; militaires écartés.')
pathlib.Path('data/logs').mkdir(parents=True, exist_ok=True)
pathlib.Path('data/logs/histoire.json').write_text(json.dumps(LOG, ensure_ascii=False, indent=1), encoding='utf-8')
pathlib.Path('/tmp/histoire-reste').write_text(str(LOG['traductions_restantes'] if fait else 0))  # pas de relance sans progrès
note(LOG['explication'])
