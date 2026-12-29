#!/usr/bin/env python3
"""Petits fichiers pour la fiche d'un avion en direct (carte #direct et radar spotting, séance du 29/12/2026).
   data/direct/compagnies.json : OACI -> [nom, IATA, pays]   (table ALX d'index.html, seule référence des compagnies)
   data/direct/aeroports.json  : IATA -> [OACI, ville, pays ISO2, lat, lon, fuseau, taille 1-3]  (data/airports.json OurAirports
                                 domaine public + fuseaux de data/routes.json)
   À relancer après une mise à jour d'ALX ou des aéroports : python3 outils/fiche-vol-donnees.py"""
import json, re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
html = (R / 'index.html').read_text(encoding='utf-8')
m = re.search(r'ALX=(\{.*?\});', html, re.S)
ALX = json.loads(m.group(1))
cies = {k: [v[0], v[1] or '', v[3] if len(v) > 3 else ''] for k, v in ALX.items() if re.fullmatch(r'[A-Z]{3}', k)}
(R / 'data/direct/compagnies.json').write_text(json.dumps(cies, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
A = json.loads((R / 'data/airports.json').read_text(encoding='utf-8'))
RT = json.loads((R / 'data/routes.json').read_text(encoding='utf-8'))
TZ, RA = RT.get('tz', {}), RT.get('airports', {})
out = {}
for a in A['airports']:
    iata, icao, nom, ville, pays = a[0], a[1], a[2], a[3], a[4]
    if not iata: continue
    out[iata] = [icao or '', (ville or nom or '').strip(), pays or '', round(a[7], 3), round(a[8], 3), TZ.get(iata, ''), a[10] or 0]
for iata, v in RA.items():
    if iata not in out:
        out[iata] = ['', v[1] or v[0], v[2], v[3], v[4], TZ.get(iata, ''), 0]
(R / 'data/direct/aeroports.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(len(cies), 'compagnies ;', len(out), 'aéroports ;', sum(1 for v in out.values() if v[5]), 'avec fuseau')
