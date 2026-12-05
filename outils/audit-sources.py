# Audit de la règle permanente (05/12/2026) : pour chaque source du compteur, fichiers de data/ que le site ne lit nulle part.
# Lancer depuis la racine du dépôt : python3 outils/audit-sources.py (n'affiche que les sources dont des fichiers ne sont pas cités).
import json,pathlib,re,gzip,collections,sys
D=pathlib.Path('data')
src=open('.github/workflows/compteur.yml').read()
ns={}
code=re.findall(r"<<'PYEOF'\n(.*?)\n\s*PYEOF",src,re.S)[0]
import textwrap; code=textwrap.dedent(code)
exec(code.split('def main')[0],ns)
group=ns['group']; LABELS=ns['LABELS']
files=collections.defaultdict(list)
for p in D.rglob('*'):
    if not p.is_file() or 'logs' in p.parts or p.suffix not in ('.json','.gz') or p.name in ("counter.json","archive-config.json","accidents-index.json.gz","fiches-index.json.gz","sujets.json"): continue
    files[group(p)].append(p.relative_to(D).as_posix())
web=''
for f in ['index.html']+[str(x) for x in pathlib.Path('.').glob('*.js')]+[str(x) for x in pathlib.Path('design').glob('*.js')]+[str(x) for x in pathlib.Path('spotting').rglob('*.html')]+[str(x) for x in pathlib.Path('spotting').rglob('*.js')]:
    try: web+=open(f,encoding='utf-8',errors='ignore').read()
    except Exception: pass
cnt=json.load(open('data/counter.json'))['sources']
res=[]
for g,L in files.items():
    lab=LABELS.get(g,g)
    vus=[f for f in L if f in web or f.split('.')[0] in web or ('/' in f and f.rsplit('/',1)[0]+'/' in web)]
    res.append((cnt.get(lab,0),lab,g,len(L),len(vus),[f for f in L if f not in vus][:4]))
for r in sorted(res,reverse=True):
    if r[4]<r[3]: print(r)
