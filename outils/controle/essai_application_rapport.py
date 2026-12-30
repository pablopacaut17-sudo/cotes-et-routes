"""Ajoute les problèmes de l'essai complet de l'application (essai_application.mjs, Android + iPhone, 4G lente) au rapport
du robot « hors-ligne » (/tmp/rapport.json), pour que rapporter.py les signale comme les autres (30/12/2026)."""
import json, pathlib, sys
essai, rapport = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
if not essai.exists():
    sys.exit(0)
E_ = json.loads(essai.read_text(encoding='utf-8'))
R = json.loads(rapport.read_text(encoding='utf-8')) if rapport.exists() else {'robot': 'hors-ligne', 'date': E_.get('date'), 'controles': {}, 'mesures': {}, 'problemes': []}
R.setdefault('mesures', {})['application'] = [{k: r.get(k) for k in ('navigateur', 'service_worker', 'accueil_en_ligne', 'voyant_hors_ligne')} for r in E_.get('resultats', [])]
R.setdefault('controles', {})['scenario_application'] = len(E_.get('resultats', []))
for r in E_.get('resultats', []):
    for t in r.get('problemes', []):
        g = 'grave' if any(m in t for m in ('ne s’ouvre pas', 'jamais', 'en échec', 'impossible')) and 'liste' not in t else 'moyen'
        R.setdefault('problemes', []).append({'gravite': g, 'vue': 'application', 'type': t[:120], 'detail': r.get('navigateur', ''), 'ecran': 'telephone'})
rapport.write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding='utf-8')
