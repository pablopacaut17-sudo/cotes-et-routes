"""Cotes & Routes : nettoyage de la base des accidents après le robot des accidents (.github/workflows/accidents.yml).
Écrit par le chasseur d'erreurs. Deux corrections, sans IA :
1. Doublons Wikidata / NTSB (ou autre source) : un même accident décrit par Wikidata (souvent sans immatriculation)
   et par le NTSB (immatriculation, date parfois décalée d'un jour en heure UTC) était compté deux fois
   (Swissair 111, Air Canada 797, Helios 522…). On garde la ligne Wikidata, complétée par l'immatriculation et
   l'appareil de l'autre source, et on retire l'autre ligne.
2. Exploitant réduit à un chiffre (« 2 », « 5 » : code de catégorie du TSB lu à la place du nom) : effacé.
Champs d'une ligne : date, pays, lieu, appareil, immatriculation, exploitant, morts, gravite, resume, source, lien."""
import json, re, pathlib, datetime, collections

D = pathlib.Path('data/accidents')
VIDES = {'inc', 'ltd', 'llc', 'the', 'air', 'airlines', 'airline', 'airways', 'aviation', 'corp', 'company', 'lines', 'sas', 'system', 'systems', 'de', 'del', 'des'}


def mots(s):
    return {w for w in re.sub('[^a-z0-9 ]', ' ', (s or '').lower()).split() if len(w) >= 3 and w not in VIDES}


def jour(s):
    try:
        return datetime.date.fromisoformat(s[:10])
    except Exception:
        return None


def nettoyer(rows):
    """Renvoie (lignes gardées, nombre de doublons retirés, nombre d'exploitants effacés)."""
    nex = 0
    for x in rows:
        if isinstance(x[5], str) and re.fullmatch(r'\s*\d{1,3}\s*', x[5]):
            x[5] = ''
            nex += 1
    autres = collections.defaultdict(list)
    for i, x in enumerate(rows):
        if x[9] != 'Wikidata' and (x[6] or 0) >= 5 and (x[3] or x[4] or x[5]):
            autres[x[6]].append(i)
    retire = set()
    for x in rows:
        if x[9] != 'Wikidata' or (x[6] or 0) < 5:
            continue
        dw = jour(x[0])
        if not dw:
            continue
        for i in autres.get(x[6], []):
            if i in retire:
                continue
            o = rows[i]
            do = jour(o[0])
            if not do or abs((dw - do).days) > 1:
                continue
            ri = re.sub('[^A-Z0-9]', '', (x[4] or '').upper())
            ro = re.sub('[^A-Z0-9]', '', (o[4] or '').upper())
            if ri and ro and ri != ro:
                continue  # deux appareils différents (collision, coïncidence)
            if mots(x[5]) & mots(o[5]) or mots(x[3]) & mots(o[3]) or x[6] >= 20:
                if not x[4] and o[4]:
                    x[4] = o[4]
                if not x[3] and o[3]:
                    x[3] = o[3]
                if not x[2] and o[2]:
                    x[2] = o[2]
                retire.add(i)
    return [x for i, x in enumerate(rows) if i not in retire], len(retire), nex


def main():
    fichiers = sorted(D.glob('[0-9][0-9][0-9][0-9].json'))
    par, rows = {}, []
    for p in fichiers:
        par[p.stem] = json.loads(p.read_text(encoding='utf-8'))['items']
    for a, L in par.items():
        for x in L:
            rows.append((a, x))
    gardes, nd, nex = nettoyer([x for _, x in rows])
    if len(gardes) < 1000:
        print('Base anormalement petite : rien n’est modifié.')
        return
    ids = {id(x) for x in gardes}
    total, sources = 0, collections.Counter()
    annees = {}
    for a, L in par.items():
        L2 = [x for x in L if id(x) in ids]
        annees[a] = len(L2)
        total += len(L2)
        for x in L2:
            sources[x[9]] += 1
        (D / f'{a}.json').write_text(json.dumps({'annee': a, 'items': L2}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    pi = D / 'index.json'
    if pi.exists():
        I = json.loads(pi.read_text(encoding='utf-8'))
        I.update({'annees': {a: annees[a] for a in sorted(annees)}, 'total': total, 'sources': dict(sources)})
        pi.write_text(json.dumps(I, ensure_ascii=False), encoding='utf-8')
    print(f'Fusion : {nd} doublons retirés, {nex} exploitants réduits à un chiffre effacés, {total} événements.')


if __name__ == '__main__':
    main()
