#!/usr/bin/env python3
"""Cotes & Routes : rattrapage des archives d'avant le 16/12/2026 (séance du 31/12/2026).

L'archiveur (outils/archiveur.py) garde chaque version des données depuis le 16/12/2026. Les versions plus anciennes
n'existent que dans l'historique git de main, qui sera un jour remplacé par menage.yml (au-delà de 4 Go). Ce programme
relit cet historique jour par jour (dernier commit de chaque jour UTC, du premier jour connu au 15/12/2026) et verse
dans la branche « archives », au même format que l'archiveur, une version par jour de chaque fichier qui a changé :
  <thème>/<nom>/AAAA/MM/AAAA-MM-JJ.json.gz (complet) ou .resume.json.gz (changements depuis le dernier complet),
puis ajoute ces versions EN TÊTE de l'index de chaque donnée et dans le catalogue (le site les montre aussitôt dans
« Voir à une date passée »). Les versions d'après le 16/12 ne sont pas touchées.

Usage : archives-rattrapage.py <copie de main avec historique> <copie de la branche archives> <dernier jour inclus>
La copie de main est un clone partiel (--filter=blob:none --sparse) : chaque « git checkout » ne télécharge que les
fichiers qui ont changé. Fait une seule fois : stats.json garde « rattrapage_git » (fait, jours, versions, octets).
"""
import datetime
import hashlib
import json
import os
import pathlib
import subprocess
import sys

MAIN = pathlib.Path(sys.argv[1]).resolve()
ARCD = pathlib.Path(sys.argv[2]).resolve()
FIN = sys.argv[3] if len(sys.argv) > 3 else '2026-12-15'
sys.argv = [sys.argv[0], str(MAIN), str(ARCD)]
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import archiveur as A  # noqa: E402  (mêmes thèmes, noms, titres, résumés et mesures que l'archiveur)

PLAFOND = int(float(os.environ.get('RATTRAPAGE_PLAFOND_MO', '400')) * 2**20)  # sécurité : jamais plus de 400 Mo ajoutés


def git(*a, cwd=MAIN):
    return subprocess.run(['git', *a], cwd=cwd, check=True, capture_output=True, text=True).stdout


def lire(rel, defaut):
    try:
        return json.loads((ARCD / rel).read_text(encoding='utf-8'))
    except Exception:
        return defaut


def ecrire_json(rel, d):
    A.ecrire(rel, (json.dumps(d, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8'))


def main():
    stats = lire('stats.json', {})
    if (stats.get('rattrapage_git') or {}).get('fait'):
        print('Rattrapage déjà fait :', stats['rattrapage_git'])
        return
    cat = lire('catalogue.json', {})
    F = cat.setdefault('fichiers', {})
    debut_archiveur = min((x.get('p') for x in F.values() if x.get('p')), default='2026-12-16')
    fin = min(FIN, (datetime.date.fromisoformat(debut_archiveur) - datetime.timedelta(days=1)).isoformat())
    premier = git('log', '--reverse', '--first-parent', '--format=%cs', 'HEAD').split('\n', 1)[0].strip()
    print(f'Historique de main depuis le {premier} ; rattrapage jusqu’au {fin} (archiveur depuis le {debut_archiveur}).')
    jours, d = [], datetime.date.fromisoformat(premier)
    while d.isoformat() <= fin:
        c = git('rev-list', '-1', '--first-parent', f'--before={d.isoformat()} 23:59:59 +0000', 'HEAD').strip()
        if c and (not jours or jours[-1][1] != c):
            jours.append((d.isoformat(), c))
        d += datetime.timedelta(days=1)
    print(f'{len(jours)} journées avec un état différent.')

    etat = {}      # src -> hash du dernier jour lu
    dernier_c = {}  # src -> (jour du dernier complet, chemin dans la branche) pour les résumés (relu au besoin : peu de mémoire)
    nouveaux = {}  # src -> liste de versions [clé, type, octets] et mesures, dans l'ordre
    total = 0
    for jour, commit in jours:
        git('checkout', '-q', '--force', commit)
        racine = MAIN / 'data'
        if not racine.is_dir():
            continue
        n_jour = 0
        for p in sorted(racine.rglob('*')):
            if not p.is_file() or not (p.name.endswith('.json') or p.name.endswith('.json.gz')):
                continue
            src = str(p.relative_to(MAIN))
            if A.EXCLU.search(src):
                continue
            b = p.read_bytes()
            h = hashlib.sha256(b).hexdigest()[:20]
            if etat.get(src) == h:
                continue
            etat[src] = h
            dd = A.charger(b, src)
            if dd is None:
                continue
            g = len(b) if src.endswith('.gz') else len(A.gz(b))
            mode = 'mois' if (g > A.LOURD or A.LENT.search(src)) else 'semaine' if g > A.MOYEN else 'jour'
            base = f'{A.theme(src)}/{A.slug(src)}'
            rep = f'{base}/{jour[:4]}/{jour[5:7]}'
            dc = dernier_c.get(src)
            per = A.PERIODE.get(mode, 0)
            if not dc or not per or (datetime.date.fromisoformat(jour) - datetime.date.fromisoformat(dc[0])).days >= per:
                o = len(b if src.endswith('.gz') else A.gz(b))
                A.ecrire(f'{rep}/{jour}.json.gz', b if src.endswith('.gz') else A.gz(b))
                typ = 'c'
                if per:
                    dernier_c[src] = (jour, f'{rep}/{jour}.json.gz')
            else:
                res = {'source': src, 'date': jour, 'depuis_complet': dc[0], 'octets_fichier': len(b), 'changements': A.diff(A.charger((ARCD / dc[1]).read_bytes(), 'x.gz'), dd),
                       'note': 'version retrouvée dans l’historique git de main (rattrapage du 31/12/2026)'}
                brut = json.dumps(res, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
                if len(brut) > 400_000:
                    res['changements'] = {'note': 'changements trop nombreux pour un résumé : voir l’instantané complet'}
                    brut = json.dumps(res, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
                o = A.ecrire(f'{rep}/{jour}.resume.json.gz', A.gz(brut))
                typ = 'r'
            try:
                mm = A.mesures(src, dd) or {}
            except Exception:
                mm = {}
            nouveaux.setdefault(src, {'mode': mode, 'v': [], 'm': []})
            nouveaux[src]['v'].append([jour, typ, o])
            nouveaux[src]['m'].append(mm)
            total += o
            n_jour += 1
        print(f'{jour} ({commit[:8]}) : {n_jour} fichier(s) ; {total / 2**20:.1f} Mo au total')
        if total > PLAFOND:
            print(f'::warning::Plafond de {PLAFOND // 2**20} Mo atteint : arrêt au {jour} (le reste n’est pas rattrapé).')
            break

    # index de chaque donnée : versions anciennes EN TÊTE, courbes complétées par le début
    nv = 0
    for src, x in nouveaux.items():
        th, sl = A.theme(src), A.slug(src)
        base = f'{th}/{sl}'
        idx = lire(base + '/index.json', None) or {'source': src, 'titre': A.titre(src), 'theme': th, 'mode': x['mode'], 'versions': [], 'series': {'t': [], 'm': {}}}
        anciens = [v for v in x['v'] if not idx['versions'] or v[0] < idx['versions'][0][0]]
        if not anciens:
            continue
        k = len(anciens)
        idx['versions'] = anciens + idx['versions']
        S = idx.setdefault('series', {'t': [], 'm': {}})
        n0 = len(S.get('t') or [])
        cles = set(S.get('m', {}))
        for mm in x['m'][:k]:
            cles |= set(mm)
        S['t'] = [v[0] for v in anciens] + (S.get('t') or [])
        for c in cles:
            S['m'][c] = [mm.get(c) for mm in x['m'][:k]] + (S['m'].get(c) or [None] * n0)
        ecrire_json(base + '/index.json', idx)
        e = F.setdefault(src, {'t': th, 's': sl, 'n': 0, 'o': 0, 'm': x['mode'], 'f': A.titre(src)})
        e['p'] = anciens[0][0]
        e['n'] = e.get('n', 0) + k
        e['o'] = e.get('o', 0) + sum(v[2] for v in anciens)
        if not e.get('h'):  # donnée disparue avant le 16/12 : dernier état connu
            e['d'] = anciens[-1][0]
            cc = [v for v in anciens if v[1] == 'c']
            if cc:
                e['c'] = cc[-1][0]
        nv += k
    cat['maj'] = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M')
    ecrire_json('catalogue.json', cat)
    stats['total_octets'] = stats.get('total_octets', 0) + total
    stats['fichiers_suivis'] = len(F)
    stats['versions'] = sum(v.get('n', 0) for v in F.values())
    stats['premier'] = min((v.get('p') for v in F.values() if v.get('p')), default=stats.get('premier'))
    stats['rattrapage_git'] = {'fait': True, 'le': cat['maj'], 'du': jours[0][0] if jours else None, 'au': fin,
                               'journees': len(jours), 'donnees': len(nouveaux), 'versions': nv, 'octets': total}
    ecrire_json('stats.json', stats)
    pathlib.Path(os.environ.get('ARCHIVEUR_SORTIE', '/tmp/rattrapage-ecrits.txt')).write_text('\n'.join(sorted(set(A.ECRITS))) + '\n', encoding='utf-8')
    print(f'Rattrapage : {len(nouveaux)} données, {nv} versions, {total / 2**20:.1f} Mo ajoutés à la branche archives.')


if __name__ == '__main__':
    main()
