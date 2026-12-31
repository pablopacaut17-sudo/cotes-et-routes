#!/usr/bin/env python3
"""Cotes & Routes : archiveur commun (demande de Pablo du 15/12/2026 : « des archives sur absolument tout »).

Chaque heure, après les robots, compare tous les fichiers de données de main (data/**) à leur dernière version archivée
et copie ceux qui ont changé dans la branche « archives » du même dépôt :

    <thème>/<nom>/AAAA/MM/AAAA-MM-JJ[-HH].json.gz          version complète (compressée)
    <thème>/<nom>/AAAA/MM/AAAA-MM-JJ.resume.json.gz         résumé des changements (fichiers lourds)
    <thème>/<nom>/index.json                                liste des versions + courbes (quelques mesures par version)
    catalogue.json                                          tout ce qui est archivé (lu par la rubrique « Archives »)
    stats.json                                              poids et nombre de fichiers archivés par jour (veille, rapport)

Rythmes : données en direct (vols en vol, urgences, statut FAA, météo spatiale) toutes les heures ; METAR, TAF,
SIGMET, PIREP toutes les 3 ou 6 h ; tout le reste au plus une fois par jour, seulement s'il a changé. Fichiers moyens
(30-100 Ko compressés) : instantané complet chaque semaine + résumé des changements chaque jour ; fichiers lourds
(> 100 Ko) : instantané complet toutes les 4 semaines + résumé quotidien (place : voir data/logs/archives-inventaire.md).
Trafic mondial heure par heure (data/trafic/AAAA-MM-JJ/HH.json.gz, effacé de main au bout de ~4 mois) : résumé de
chaque journée (avions vus par heure) + une heure complète par semaine (le mercredi).

Usage : archiveur.py <copie de main> <clone de la branche archives (--no-checkout, --filter=blob:none)>
Le dossier archives n'a pas de copie de travail complète : seuls les fichiers utiles au passage sont rapatriés
(lecture clairsemée), puis le robot ajoute les nouvelles versions et pousse.
"""
import datetime
import gzip
import hashlib
import json
import os
import pathlib
import re
import subprocess
import sys

SRC = pathlib.Path(sys.argv[1]).resolve()
ARC = pathlib.Path(sys.argv[2]).resolve()
FORCER = os.environ.get('FORCER', '') == '1'
MAINTENANT = datetime.datetime.now(datetime.timezone.utc)
if os.environ.get('ARCHIVEUR_DATE'):  # essais locaux uniquement
    MAINTENANT = datetime.datetime.fromisoformat(os.environ['ARCHIVEUR_DATE']).replace(tzinfo=datetime.timezone.utc)
J = MAINTENANT.strftime('%Y-%m-%d')
H = MAINTENANT.hour

# pas (en heures) des données en direct ; les autres fichiers : au plus une version par jour
DIRECT = {
    'data/officiel/en-vol.json': 1, 'data/officiel/urgences.json': 1, 'data/officiel/faa-statut.json': 1,
    'data/officiel/meteo-spatiale.json': 1,
    'data/weather.json': 3, 'data/taf.json': 3, 'data/officiel/sigmet.json': 6, 'data/officiel/pirep.json': 6,
}
MOYEN = 30 * 1024               # 30-100 Ko compressés : complet chaque semaine + résumé des changements chaque jour
LOURD = 100 * 1024              # au-delà : complet toutes les 4 semaines + résumé des changements chaque jour
LENT = re.compile(r'^data/(fiches-wp/|history/)')  # fiches qui grossissent sans cesse : rythme des fichiers lourds
PERIODE = {'jour': 0, 'semaine': 7, 'mois': 28}
PLAFOND_ALERTE = 1500 * 2**20   # 1,5 Go dans la branche : alerte, et tous les fichiers passent au rythme hebdomadaire
PLAFOND_DUR = 1800 * 2**20      # 1,8 Go : seulement les résumés (le dépôt principal ne doit pas dépasser 3,5 Go)
EXCLU = re.compile(r'^data/(logs/|aeroports/ap/|aeroports/cies/|histoire/(ap|cie)/|histoire/wikidata-codes|flights/\d|trafic/\d|recherche/|fiches-index\.json\.gz$|accidents-index\.json\.gz$|archive-config\.json$)')

LOTS = ['data/histoire/ap', 'data/histoire/cie']  # archivés en un seul fichier par dossier (voir main)

THEMES = [
    ('aeroports', 'Fiches aéroport et gros porteurs (nos archives)', r'^data/aeroports/'),
    ('direct', 'Vols en direct, urgences et statut FAA', r'^data/officiel/(en-vol|urgences|faa-statut)\.json$'),
    ('meteo', 'Météo, prévisions et phénomènes dangereux', r'^data/(weather|taf|climate)\.json$|^data/officiel/(sigmet|pirep|meteo-spatiale|meteo[^/]*)\.json$'),
    ('economie', 'Bourse, prix et économie', r'^data/officiel/(bourse[^/]*|carburant|prix-billets|emploi|vacances|economie[^/]*|co2[^/]*)\.json$|^data/(fx|fuel|co2cert|eurostat)\.json$'),
    ('trafic', 'Trafic, ponctualité et vols observés', r'^data/(trafic/|flights/|vols/|history/|annual/|semaine/|routes\.json|opensky\.json|bts\.json|eurocontrol\.json)|^data/officiel/(trafic[^/]*|retards[^/]*|roulage[^/]*|ponctualite[^/]*|aeroports-[^/]*|mouvements[^/]*|enplanements[^/]*|lignes[^/]*)\.json$'),
    ('popularite', 'Popularité et classements', r'^data/officiel/(popularite[^/]*|classement[^/]*|palmares[^/]*)\.json$|^data/counter\.json$'),
    ('questions', 'Questions-réponses', r'^data/faq/'),
    ('actualite', 'Actualité', r'^data/(news|actualite)/'),
    ('securite', 'Accidents, enquêtes et consignes', r'^data/(accidents/|ntsb\.json|corrections-accidents\.json)|^data/officiel/(enquetes[^/]*|consignes|difficultes|collisions[^/]*|cimetieres)'),
    ('registres', 'Registres, immatriculations et flottes', r'^data/(registres/|registre/|immat/|flottes/|fleet[^/]*\.json|icao24-[^/]*\.json|types-all\.json)'),
    ('aeroports', 'Aéroports, infrastructures et cartes', r'^data/(airports[^/]*|osm-airports|navaids|infrastructures|cities|world-[^/]*|noise|configurations)\.json$|^data/trajet/'),
    ('encyclopedie', 'Encyclopédie, fiches et rubriques', r'.'),
]
TITRES = {
    'data/histoire/index.json': 'Histoire : index des aéroports et compagnies (nom, ville, année)',
    'data/histoire/ap/_lot.json': 'Histoire des aéroports (Wikidata : dates clés, toutes les fiches)',
    'data/histoire/cie/_lot.json': 'Histoire des compagnies (Wikidata : dates clés, toutes les fiches)',
    'data/aeroports/gros-porteurs.json': 'Gros porteurs : classement mondial des aéroports et par modèle',
    'data/aeroports/index.json': 'Aéroports suivis : mouvements et gros porteurs par jour',
    'data/officiel/en-vol.json': 'Avions en vol dans le monde (positions, nombre)',
    'data/officiel/urgences.json': 'Urgences en vol (codes 7700, 7600, 7500)',
    'data/officiel/faa-statut.json': 'Statut des aéroports américains (FAA : retards, arrêts au sol)',
    'data/officiel/meteo-spatiale.json': 'Météo spatiale (NOAA)',
    'data/weather.json': 'Météo des aéroports (METAR)',
    'data/taf.json': 'Prévisions des aéroports (TAF)',
    'data/officiel/sigmet.json': 'Phénomènes dangereux (SIGMET)',
    'data/officiel/pirep.json': 'Messages des pilotes (PIREP : turbulences, givrage)',
    'data/officiel/bourse.json': 'Bourse : compagnies et constructeurs',
    'data/officiel/bourse-complement.json': 'Bourse : sociétés européennes et asiatiques',
    'data/officiel/carburant.json': 'Prix du kérosène et du Brent',
    'data/officiel/prix-billets.json': 'Prix des billets d’avion',
    'data/officiel/emploi.json': 'Emploi dans le transport aérien',
    'data/officiel/popularite.json': 'Popularité des avions (Wikipédia)',
    'data/officiel/popularite-historique.json': 'Popularité des avions depuis 2015',
    'data/counter.json': 'Compteur de données du site',
    'data/news/index.json': 'Ancienne archive d’actualité (totaux par mois, arrêtée le 20/12/2026)',
    'data/actualite/index.json': 'Actualité : titres et liens des flux RSS officiels (index)',
    'data/actualite/etat.json': 'Actualité : état des flux RSS et des liens d’archives des journaux',
    'data/faq/index.json': 'Questions-réponses (index)',
    'data/opensky.json': 'Vols observés : statistiques cumulées',
    'data/flights/stats.json': 'Vols observés : statistiques par aéroport',
    'data/wikidata.json': 'Fiches Wikidata (compagnies, aéroports, avions)',
    'data/airports.json': 'Aéroports (annuaire)',
    'data/routes.json': 'Lignes aériennes',
    'data/fleet.json': 'Flottes des compagnies',
    'data/syntheses.json': 'Synthèses des données ouvertes',
    'data/ntsb.json': 'Enquêtes NTSB',
}


def theme(src):
    for k, _, rx in THEMES:
        if re.search(rx, src):
            return k
    return 'encyclopedie'


def slug(src):
    s = src[5:]
    s = re.sub(r'\.json(\.gz)?$', '', s)
    return re.sub(r'[^A-Za-z0-9_.-]+', '-', s.replace('/', '-')).strip('-') or 'racine'


def titre(src):
    if src in TITRES:
        return TITRES[src]
    s = src[5:].replace('.json.gz', '').replace('.json', '')
    return s.replace('/', ' › ').replace('-', ' ')


def sh(*a, check=True, cwd=None, entree=None):
    r = subprocess.run(list(a), cwd=cwd or ARC, capture_output=True, text=True, input=entree)
    if check and r.returncode:
        raise RuntimeError(f"{' '.join(a[:4])} : {r.stderr.strip()[:400]}")
    return r.stdout


def gz(b):
    return gzip.compress(b, 9, mtime=0)


def charger(b, src):
    try:
        if src.endswith('.gz'):
            b = gzip.decompress(b)
        return json.loads(b)
    except Exception:
        return None


# ---------- mesures pour les courbes ----------
def mesures(src, d):
    m = {}
    try:
        if src == 'data/officiel/bourse.json' or src == 'data/officiel/bourse-complement.json':
            for code, s in (d.get('societes') or {}).items():
                sem = s.get('semaines') or {}
                if sem:
                    m[(s.get('nom') or code)[:40]] = sem[max(sem)]
            return m
        if src == 'data/officiel/en-vol.json':
            m['avions en vol'] = d.get('en_vol')
        if src == 'data/officiel/urgences.json':
            m['urgences en cours'] = len(d.get('actifs') or [])
        if src == 'data/officiel/faa-statut.json':
            m['aéroports perturbés'] = len(d.get('aeroports') or [])
        if src == 'data/counter.json':
            m['données'] = d.get('total')
        if src == 'data/officiel/carburant.json':
            for k in ('kerosene_usd_gallon', 'brent_usd_baril'):
                s = d.get(k) or {}
                if isinstance(s, dict) and s:
                    m[k.replace('_', ' ')] = s[max(s)]
        # 31/12/2026 : courbes plus riches (feuille de route, « Archives de tout ») : popularité, prix des billets,
        # retards en Europe, registre, records du jour et gros porteurs
        if src == 'data/officiel/popularite.json':
            T = d.get('types') or {}
            top = sorted(((v.get('mois') or {}).get(max(v.get('mois') or {'': 0}), 0), v.get('titre') or c) for c, v in T.items() if isinstance(v, dict) and v.get('mois'))
            for n_, t_ in top[::-1][:6]:
                m['vues ' + str(t_)[:30]] = n_
            m['types suivis'] = len(T)
            return {k: v for k, v in m.items() if isinstance(v, (int, float))}
        if src == 'data/officiel/prix-billets.json':
            for c, s in (d.get('pays') or {}).items():
                if isinstance(s, dict) and s and len(m) < 8:
                    m['indice ' + c] = s[max(s)]
            return m
        if src == 'data/officiel/retards-europe.json':
            A = d.get('aeroports') or {}
            mois = max((k for v in A.values() if isinstance(v, dict) for k in (v.get('mois') or {})), default='')
            if mois:
                L = [v['mois'][mois] for v in A.values() if isinstance(v, dict) and isinstance((v.get('mois') or {}).get(mois), list)]
                m['arrivées (' + mois + ')'] = sum(x[0] for x in L if x and isinstance(x[0], (int, float)))
                m['minutes de retard (' + mois + ')'] = sum(x[1] for x in L if len(x) > 1 and isinstance(x[1], (int, float)))
            m['aéroports'] = len(A)
            return m
        if src == 'data/registre/evolution.json':
            m['avions au registre'] = d.get('total')
            for c in ('B738', 'A320', 'A20N', 'B38M'):
                s = (d.get('types') or {}).get(c) or {}
                if s:
                    m[c] = s[max(s)]
            return {k: v for k, v in m.items() if isinstance(v, (int, float))}
        if src == 'data/aeroports/records.json':
            for k in ('vols', 'gros_porteurs', 'a380', 'types_vus'):
                m[k.replace('_', ' ')] = d.get(k)
            if d.get('plus_longs'):
                m['vol le plus long (km)'] = d['plus_longs'][0][0]
            return {k: v for k, v in m.items() if isinstance(v, (int, float))}
        if src == 'data/aeroports/gros-porteurs.json':
            m['gros porteurs par jour (monde)'] = d.get('total_monde_j30')
            for c in ('A388', 'B77W', 'B789', 'A359'):
                s = (d.get('monde_mois') or {}).get(c) or {}
                if s:
                    m[c + ' par jour'] = s[max(s)]
            return {k: v for k, v in m.items() if isinstance(v, (int, float))}
        if isinstance(d, list):
            m['éléments'] = len(d)
        elif isinstance(d, dict):
            for k, v in d.items():
                if len(m) >= 8:
                    break
                if isinstance(v, (list, dict)) and k not in ('serie', 'series', 'history', 'semaines'):
                    m.setdefault('nb ' + k, len(v))
                elif isinstance(v, (int, float)) and not isinstance(v, bool):
                    m.setdefault(k, v)
    except Exception:
        pass
    return {k: v for k, v in m.items() if isinstance(v, (int, float)) and not isinstance(v, bool)}


# ---------- résumé des changements (fichiers lourds) ----------
def canon(x):
    return json.dumps(x, ensure_ascii=False, sort_keys=True, separators=(',', ':'))


def petit(x, n=200):
    s = canon(x)
    return x if len(s) <= n else s[:n] + '…'


def diff(a, b, prof=0):
    if isinstance(a, dict) and isinstance(b, dict):
        aj = [k for k in b if k not in a]
        re_ = [k for k in a if k not in b]
        mo = [k for k in b if k in a and canon(a[k]) != canon(b[k])]
        r = {'type': 'dict', 'avant': len(a), 'apres': len(b), 'ajouts': len(aj), 'retraits': len(re_), 'modifies': len(mo)}
        if prof == 0 and len(b) <= 40:  # premier niveau court (« maj », « societes », « avions »…) : on descend d'un cran
            r['parties'] = {k: diff(a[k], b[k], 1) for k in mo}
            r['parties'].update({k: {'nouveau': petit(b[k])} for k in aj})
        else:
            r['ajoutes'] = {k: petit(b[k]) for k in aj[:100]}
            r['retires'] = re_[:100]
            r['modifs'] = {k: petit(b[k]) for k in mo[:100]}
        return r
    if isinstance(a, list) and isinstance(b, list):
        ca = {canon(x) for x in a}
        cb = {canon(x) for x in b}
        nouveaux = [x for x in b if canon(x) not in ca]
        partis = [x for x in a if canon(x) not in cb]
        return {'type': 'liste', 'avant': len(a), 'apres': len(b), 'ajouts': len(nouveaux), 'retraits': len(partis),
                'ajoutes': [petit(x) for x in nouveaux[:100]], 'retires': [petit(x) for x in partis[:100]]}
    return {'type': 'valeur', 'avant': petit(a), 'apres': petit(b)}


# ---------- lecture clairsemée de la branche archives ----------
def nouvelle_branche():
    return not sh('git', 'rev-parse', '--verify', '-q', 'HEAD', check=False).strip()


def rapatrier(chemins):
    """Rapatrie (en un seul lot) les fichiers demandés de la branche archives dans la copie de travail."""
    if NEUVE:
        return
    pats = ['/catalogue.json', '/stats.json'] + ['/' + c for c in sorted(set(chemins))]
    sh('git', 'sparse-checkout', 'set', '--no-cone', '--stdin', entree='\n'.join(pats) + '\n')
    sh('git', 'checkout', '-q', 'archives', check=False)
    sh('git', 'read-tree', '-mu', 'HEAD')


def lire_json(rel, defaut):
    p = ARC / rel
    try:
        return json.loads(p.read_text(encoding='utf-8'))
    except Exception:
        return defaut


ECRITS = []


def ecrire(rel, octets):
    p = ARC / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(octets)
    ECRITS.append(rel)
    return len(octets)


def ecrire_json(rel, d):
    return ecrire(rel, (json.dumps(d, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8'))


def cle_date(cle):
    return datetime.date.fromisoformat(cle[:10])


def main():
    global NEUVE
    NEUVE = nouvelle_branche()
    if not NEUVE:
        sh('git', 'sparse-checkout', 'init', '--no-cone')
    rapatrier([])
    cat = lire_json('catalogue.json', {})
    stats = lire_json('stats.json', {})
    F = cat.setdefault('fichiers', {})
    total = stats.get('total_octets', 0)
    # taille du dépôt entier (main + branches), donnée par GitHub au robot : plafond 3,5 Go fixé par Pablo
    try:
        depot = int(os.environ.get('TAILLE_DEPOT_KO') or 0) * 1024
    except ValueError:
        depot = 0
    stats['taille_depot_octets'] = depot or stats.get('taille_depot_octets', 0)
    alerte = total > PLAFOND_ALERTE or depot > 3.2 * 2**30
    dur = total > PLAFOND_DUR or depot > 3.4 * 2**30

    # 1. repérer ce qui a changé
    sources = sorted(str(p.relative_to(SRC)) for p in (SRC / 'data').rglob('*') if p.is_file() and re.search(r'\.json(\.gz)?$', p.name))
    a_faire = []
    for src in sources:
        if EXCLU.search(src):
            continue
        b = (SRC / src).read_bytes()
        h = hashlib.sha256(b).hexdigest()[:20]
        e = F.get(src)
        if e and e.get('h') == h:
            continue
        g = len(b) if src.endswith('.gz') else None
        pas = DIRECT.get(src)
        if pas:
            cle = f'{J}-{(H // pas) * pas:02d}'
            mode = 'heure' if pas == 1 else f'{pas}h'
        else:
            cle = J
            if g is None:
                g = len(gz(b))
            mode = 'mois' if (g > LOURD or LENT.search(src) or dur) else 'semaine' if (g > MOYEN or alerte) else 'jour'
        if e and e.get('d') == cle and not FORCER:
            continue  # déjà une version pour ce créneau (jour ou heure) : la suivante sera prise au créneau suivant
        a_faire.append((src, b, h, cle, mode))

    # 31/12/2026 : dossiers de petites fiches écartées une à une (des milliers de fichiers) archivés en LOT :
    # un seul fichier virtuel {nom: contenu}, rythme selon son poids (complet toutes les 4 semaines + résumé des changements)
    for dossier in LOTS:
        dd = SRC / dossier
        if not dd.is_dir():
            continue
        lot = {}
        for p in sorted(dd.glob('*.json')):
            try:
                x = json.loads(p.read_text(encoding='utf-8'))
            except Exception:
                continue
            if isinstance(x, dict):  # la date de passage du robot, la même partout, est mise à part : le résumé ne garde que les vrais changements
                m = x.pop('maj', None)
                if m and str(m) > str(lot.get('_maj', '')):
                    lot['_maj'] = m
            lot[p.stem] = x
        if not lot:
            continue
        src = dossier + '/_lot.json'
        b = json.dumps(lot, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode('utf-8')
        h = hashlib.sha256(b).hexdigest()[:20]
        e = F.get(src)
        if e and e.get('h') == h:
            continue
        g = len(gz(b))
        mode = 'mois' if (g > LOURD or dur) else 'semaine' if (g > MOYEN or alerte) else 'jour'
        if e and e.get('d') == J and not FORCER:
            continue
        a_faire.append((src, b, h, J, mode))

    # trafic mondial heure par heure : journées complètes pas encore résumées
    tdir = SRC / 'data/trafic'
    jours_trafic = []
    if tdir.exists():
        tf = F.get('data/trafic/heures') or {}
        for d in sorted(x.name for x in tdir.iterdir() if x.is_dir() and re.fullmatch(r'\d{4}-\d{2}-\d{2}', x.name)):
            if d < J and d > (tf.get('d') or ''):
                jours_trafic.append(d)

    # 2. rapatrier les index des fichiers concernés (+ dernier complet des fichiers lourds) en un seul lot
    besoin = []
    for src, b, h, cle, mode in a_faire:
        base = f'{theme(src)}/{slug(src)}'
        besoin.append(base + '/index.json')
        e = F.get(src) or {}
        if PERIODE.get(mode) and e.get('c'):
            besoin.append(f"{base}/{e['c'][:4]}/{e['c'][5:7]}/{e['c']}.json.gz")
    if jours_trafic:
        besoin.append('trafic/trafic-heures/index.json')
    rapatrier(besoin)

    jour_stats = stats.setdefault('jours', {}).setdefault(J, {'fichiers': 0, 'octets': 0, 'complets': 0, 'resumes': 0, 'passages': 0})
    jour_stats['passages'] += 1
    nb = 0
    for src, b, h, cle, mode in a_faire:
        th, sl = theme(src), slug(src)
        base = f'{th}/{sl}'
        e = F.setdefault(src, {'t': th, 's': sl, 'p': cle, 'n': 0, 'o': 0})
        e['t'], e['s'], e['m'] = th, sl, mode
        idx = lire_json(base + '/index.json', None) or {'source': src, 'titre': titre(src), 'theme': th, 'versions': [], 'series': {'t': [], 'm': {}}}
        idx['titre'], idx['mode'] = titre(src), mode
        # même créneau déjà archivé (passage forcé) : la nouvelle version remplace l'ancienne dans la liste
        S0 = idx.setdefault('series', {'t': [], 'm': {}})
        while idx['versions'] and idx['versions'][-1][0] == cle:
            idx['versions'].pop()
        while S0['t'] and S0['t'][-1] == cle:
            S0['t'].pop()
            for v in S0['m'].values():
                del v[len(S0['t']):]
        d = charger(b, src)
        rep = f'{base}/{cle[:4]}/{cle[5:7]}'
        complet = True
        if PERIODE.get(mode) and e.get('c') and not FORCER:
            dernier_c = cle_date(e['c'])
            if (cle_date(cle) - dernier_c).days < PERIODE[mode]:
                complet = False
        if complet:
            o = ecrire(f'{rep}/{cle}.json.gz', b if src.endswith('.gz') else gz(b))
            e['c'] = cle
            idx['versions'].append([cle, 'c', o])
            jour_stats['complets'] += 1
        else:
            ancien = charger((ARC / f"{base}/{e['c'][:4]}/{e['c'][5:7]}/{e['c']}.json.gz").read_bytes(), 'x.gz') if (ARC / f"{base}/{e['c'][:4]}/{e['c'][5:7]}/{e['c']}.json.gz").exists() else None
            res = {'source': src, 'date': cle, 'depuis_complet': e['c'], 'octets_fichier': len(b)}
            res['changements'] = diff(ancien, d) if (ancien is not None and d is not None) else 'contenu précédent indisponible'
            brut = json.dumps(res, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
            if len(brut) > 400_000:
                res['changements'] = {'note': 'changements trop nombreux pour un résumé : voir l’instantané complet de la semaine'}
                brut = json.dumps(res, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
            o = ecrire(f'{rep}/{cle}.resume.json.gz', gz(brut))
            idx['versions'].append([cle, 'r', o])
            jour_stats['resumes'] += 1
        mm = mesures(src, d) if d is not None else {}
        S = idx.setdefault('series', {'t': [], 'm': {}})
        S['t'].append(cle)
        for k in set(S['m']) | set(mm):
            S['m'].setdefault(k, [None] * (len(S['t']) - 1)).append(mm.get(k))
        ecrire_json(base + '/index.json', idx)
        e.update({'h': h, 'd': cle, 'n': e.get('n', 0) + 1, 'o': e.get('o', 0) + o, 'f': titre(src)})
        jour_stats['fichiers'] += 1
        jour_stats['octets'] += o
        total += o
        nb += 1

    # 3. trafic mondial : résumé quotidien (+ une heure complète le mercredi)
    if jours_trafic:
        src = 'data/trafic/heures'
        e = F.setdefault(src, {'t': 'trafic', 's': 'trafic-heures', 'p': jours_trafic[0], 'n': 0, 'o': 0, 'm': 'jour', 'f': 'Trafic mondial heure par heure (avions vus)'})
        base = 'trafic/trafic-heures'
        idx = lire_json(base + '/index.json', None) or {'source': 'data/trafic/AAAA-MM-JJ/HH.json.gz', 'titre': e['f'], 'theme': 'trafic', 'mode': 'jour', 'versions': [], 'series': {'t': [], 'm': {}}}
        for d in jours_trafic:
            heures = {}
            for f in sorted((tdir / d).glob('*.json.gz')):
                x = charger(f.read_bytes(), 'x.gz') or {}
                heures[f.name[:2]] = len(x.get('avions') or [])
            if not heures:
                continue
            rep = f'{base}/{d[:4]}/{d[5:7]}'
            o = ecrire(f'{rep}/{d}.resume.json.gz', gz(json.dumps({'date': d, 'avions_par_heure': heures, 'source': 'OpenSky Network (data/trafic)'}, separators=(',', ':')).encode()))
            idx['versions'].append([d, 'r', o])
            if datetime.date.fromisoformat(d).weekday() == 2 and not dur:
                h12 = min(heures, key=lambda k: abs(int(k) - 12))
                o2 = ecrire(f'{rep}/{d}-{h12}.json.gz', (tdir / d / f'{h12}.json.gz').read_bytes())
                idx['versions'].append([f'{d}-{h12}', 'c', o2])
                o += o2
            idx['series']['t'].append(d)
            idx['series']['m'].setdefault('avions vus (max par heure)', [None] * (len(idx['series']['t']) - 1)).append(max(heures.values()))
            e.update({'d': d, 'n': e['n'] + 1, 'o': e['o'] + o})
            jour_stats['fichiers'] += 1
            jour_stats['octets'] += o
            total += o
            nb += 1
        ecrire_json(base + '/index.json', idx)

    # 4. catalogue et poids
    cat['maj'] = MAINTENANT.strftime('%Y-%m-%d %H:%M')
    cat['depot'] = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/archives/'
    cat['themes'] = {k: t for k, t, _ in THEMES}
    stats['maj'] = cat['maj']
    stats['total_octets'] = total
    stats['fichiers_suivis'] = len(F)
    stats['versions'] = sum(x.get('n', 0) for x in F.values())
    stats['premier'] = min((x.get('p', J) for x in F.values()), default=J)
    stats['alerte'] = ('⚠️ archives au plafond (branche > 1,8 Go ou dépôt > 3,4 Go) : seuls les résumés sont gardés, il faut un dépôt dédié' if dur else
                       '⚠️ archives proches du plafond (branche > 1,5 Go ou dépôt > 3,2 Go) : rythme hebdomadaire pour tous les fichiers, prévoir un dépôt dédié' if alerte else '')
    # 60 derniers jours seulement dans stats.json
    for k in sorted(stats['jours'])[:-60]:
        del stats['jours'][k]
    if nb or NEUVE:
        ecrire_json('catalogue.json', cat)
    ecrire_json('stats.json', stats)
    pathlib.Path(os.environ.get('ARCHIVEUR_SORTIE', '/tmp/archiveur-ecrits.txt')).write_text('\n'.join(sorted(set(ECRITS))) + '\n', encoding='utf-8')
    print(f'{nb} fichier(s) archivé(s) ce passage ({jour_stats["octets"] / 2**20:.1f} Mo aujourd’hui) ; branche : {total / 2**20:.0f} Mo ; {len(F)} fichiers suivis')
    if stats['alerte']:
        print(stats['alerte'])


NEUVE = False
if __name__ == '__main__':
    main()
