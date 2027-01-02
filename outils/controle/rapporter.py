"""Robots de contrôle de Cotes & Routes : partie commune (14/12/2026).
Lit le rapport brut d'un robot (/tmp/rapport.json) et :
  - écrit data/logs/controle-<nom>.json (dernier passage + historique des 120 derniers passages) ;
  - ajoute un résumé lisible daté dans data/logs/controles/<nom>/AAAA-MM-JJ.md (30 jours gardés) ;
  - crée ou complète l'issue GitHub « Robot de contrôle : <nom> » s'il y a un problème grave ou important,
    et la ferme quand tout est revenu dans l'ordre ;
  - les problèmes « grave » sont recopiés dans la clé « graves » du rapport : la veille (veille.yml) les ajoute à
    data/logs/veille.json, que lit la tâche Claude « Veille des pannes ».
Aucun appel payant : seulement l'API GitHub avec le jeton automatique du robot."""
import json, os, sys, pathlib, datetime, urllib.request

src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/rapport.json'
R = json.loads(pathlib.Path(src).read_text(encoding='utf-8'))
nom = R['robot']
L = pathlib.Path('data/logs'); L.mkdir(parents=True, exist_ok=True)
now = datetime.datetime.now(datetime.timezone.utc)
pbs = R.get('problemes', [])
compte = {}
for p in pbs:
    compte[p['gravite']] = compte.get(p['gravite'], 0) + 1
R['compte'] = compte
# historique
f = L / f'controle-{nom}.json'
try:
    avant = json.loads(f.read_text(encoding='utf-8'))
except Exception:
    avant = {}
hist = (avant.get('historique') or [])[-119:]
hist.append({'date': R['date'], 'tranche': R.get('tranche', ''), 'compte': compte, 'controles': R.get('controles', R.get('stats'))})
R['historique'] = hist
# robots à rotation : on garde les problèmes de chaque tranche (24 h) pour juger l'ensemble du site
pt = {k: v for k, v in (avant.get('par_tranche') or {}).items() if v.get('date', '') >= (now - datetime.timedelta(hours=26)).strftime('%Y-%m-%d %H:%M')}
# 02/01/2027 : un passage interrompu (rapport de secours sans tranche → « unique ») restait 24 h en panne grave
# même quand les passages suivants terminaient bien ; un passage complet plus récent efface cette alerte.
if R.get('complet') and R.get('tranche') and 'unique' in pt and pt['unique'].get('date', '') <= R['date'] \
        and all('pas pu terminer' in p.get('type', '') for p in pt['unique'].get('problemes', [])):
    del pt['unique']
pt[str(R.get('tranche', 'unique'))] = {'date': R['date'], 'problemes': [p for p in pbs if p['gravite'] in ('grave', 'important')]}
R['par_tranche'] = pt
R['problemes_24h'] = [p for v in pt.values() for p in v['problemes']]
f.write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding='utf-8')
# résumé lisible daté
D = L / 'controles' / nom; D.mkdir(parents=True, exist_ok=True)
for v in sorted(D.glob('*.md'))[:-30]:
    v.unlink()
NOMS = {'grave': '🔴 Grave', 'important': '🟠 Important', 'moyen': '🟡 Moyen', 'faible': '⚪ Faible'}
md = [f"\n## Passage du {R['date']}" + (f" (tranche {R['tranche']})" if R.get('tranche') else ''),
      f"Contrôlé : {json.dumps(R.get('controles', R.get('stats')), ensure_ascii=False)}",
      'Résultat : ' + (', '.join(f'{n} {g}' for g, n in compte.items()) if compte else 'aucun problème ✓')]
for p in pbs[:80]:
    md.append(f"- {NOMS.get(p['gravite'], p['gravite'])} · **{p.get('vue', '')}**{(' (' + p['ecran'] + ')') if p.get('ecran') else ''} : {p['type']}" + (f" — {p['detail']}" if p.get('detail') else ''))
if len(pbs) > 80:
    md.append(f'- … et {len(pbs) - 80} autres (voir data/logs/controle-{nom}.json)')
fm = D / f"{now:%Y-%m-%d}.md"
if not fm.exists():
    fm.write_text(f"# Robot de contrôle « {nom} » : {now:%d/%m/%Y}\n", encoding='utf-8')
with fm.open('a', encoding='utf-8') as x:
    x.write('\n'.join(md) + '\n')
print('\n'.join(md))
# issue GitHub
TOK, DEP = os.environ.get('GITHUB_TOKEN') or os.environ.get('GH_TOKEN'), os.environ.get('GITHUB_REPOSITORY')
if not TOK or not DEP:
    sys.exit(0)
def api(m, chemin, corps=None):
    r = urllib.request.Request(f'https://api.github.com/repos/{DEP}{chemin}', method=m,
                               data=json.dumps(corps).encode() if corps is not None else None,
                               headers={'Authorization': f'Bearer {TOK}', 'Accept': 'application/vnd.github+json', 'User-Agent': 'robot-controle'})
    with urllib.request.urlopen(r, timeout=60) as y:
        return json.loads(y.read() or b'null')
TITRE = f'Robot de contrôle : {nom}'
try:
    ouv = [i for i in api('GET', '/issues?state=open&labels=robot-controle&per_page=50') or [] if i['title'] == TITRE and 'pull_request' not in i]
    serieux = R['problemes_24h']
    if serieux:
        cle = sorted({(p.get('vue', ''), p['type']) for p in serieux})
        ancien = sorted({(p.get('vue', ''), p['type']) for p in (avant.get('problemes_24h') or [])})
        corps = (f"Passage du {R['date']}" + (f" (tranche {R['tranche']})" if R.get('tranche') else '') + f" : **{len(serieux)} problème(s) grave(s) ou important(s)** sur les dernières 24 h.\n\n"
                 + '\n'.join(f"- {NOMS[p['gravite']]} · **{p.get('vue', '')}**{(' (' + p['ecran'] + ')') if p.get('ecran') else ''} : {p['type']}" + (f" — `{p['detail'][:200]}`" if p.get('detail') else '') for p in serieux[:40])
                 + f"\n\nRapport complet : `data/logs/controle-{nom}.json` et `data/logs/controles/{nom}/`.")
        if ouv:
            if cle != ancien:
                api('POST', f"/issues/{ouv[0]['number']}/comments", {'body': corps})
        else:
            api('POST', '/issues', {'title': TITRE, 'body': corps, 'labels': ['robot-controle']})
    elif ouv and R.get('complet', True):
        for i in ouv:
            api('POST', f"/issues/{i['number']}/comments", {'body': f"Passage du {R['date']} : plus aucun problème grave ou important. Issue fermée automatiquement."})
            api('PATCH', f"/issues/{i['number']}", {'state': 'closed'})
except Exception as e:
    print('Issue GitHub impossible :', e)
