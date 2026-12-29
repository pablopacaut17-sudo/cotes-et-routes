#!/usr/bin/env python3
"""Passagers RÉELS des lignes des États-Unis : BTS T-100 Segment (toutes compagnies, domaine public), pour l'onglet
« Lignes les plus fréquentées » (outils/top-lignes.py). Le BTS publie chaque mois avec quelques mois de retard.

Écrit data/lignes/bts-t100.json : {routes: {"AAA-BBB": [passagers, sièges, vols]} (deux sens additionnés, A < B,
12 derniers mois publiés), mois_premier, mois_dernier, jours, source}. Si le BTS ne répond pas, l'ancien fichier est gardé.
Téléchargement : formulaire officiel TranStats « Download » (DL_SelectFields.aspx, table T-100 Segment All Carriers),
quelques champs seulement (ORIGIN, DEST, PASSENGERS, SEATS, DEPARTURES_PERFORMED, YEAR, MONTH, CLASS).
"""
import calendar, csv, datetime, html, io, json, pathlib, re, sys, time, urllib.parse, urllib.request, http.cookiejar, zipfile

SORTIE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else 'data/lignes/bts-t100.json')
BASE = 'https://www.transtats.bts.gov/'
TABLES = ['FMG', 'FIL']  # T-100 Segment (All Carriers) ; repli : T-100 Domestic Segment (All Carriers)
CHAMPS = ['PASSENGERS', 'SEATS', 'DEPARTURES_PERFORMED', 'ORIGIN', 'DEST', 'YEAR', 'MONTH', 'CLASS']
cj = http.cookiejar.CookieJar()
op = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
op.addheaders = [('User-Agent', 'Mozilla/5.0 (cotes-et-routes, robot des lignes)')]
JOURNAL = []
def log(*m): print(*m, flush=True); JOURNAL.append(' '.join(str(x) for x in m)[:300])

def lire(u, data=None, t=600):
    with op.open(urllib.request.Request(u, data=data), timeout=t) as r: return r.read()

def formulaire(page):
    champs = {}
    for m in re.finditer(r'<input[^>]+>', page, re.I):
        tag = m.group(0); nom = re.search(r'name="([^"]+)"', tag); typ = (re.search(r'type="([^"]+)"', tag) or [None, 'text'])[1].lower()
        if not nom: continue
        val = html.unescape((re.search(r'value="([^"]*)"', tag) or [None, ''])[1])
        if typ == 'hidden': champs[nom.group(1)] = val
        elif typ == 'checkbox':
            idt = (re.search(r'id="([^"]+)"', tag) or [None, ''])[1]
            if nom.group(1).upper() in CHAMPS or idt.upper() in CHAMPS: champs[nom.group(1)] = val or 'on'
    selects = {}
    for m in re.finditer(r'<select[^>]+name="([^"]+)"[^>]*>(.*?)</select>', page, re.I | re.S):
        opts = re.findall(r'<option([^>]*)value="([^"]*)"[^>]*>([^<]*)', m.group(2), re.I)
        selects[m.group(1)] = [(v, t.strip(), 'selected' in a.lower()) for a, v, t in opts]
    return champs, selects

def telecharger(table, annee):
    u = f'{BASE}DL_SelectFields.aspx?gnoyr_VQ={table}&QO_fu146_anzr=Nv4%20Pn44vr45'
    page = lire(u, t=120).decode('utf-8', 'replace')
    champs, selects = formulaire(page)
    log(table, annee, 'formulaire :', len(page), 'car.,', sorted(k for k in champs if not k.startswith('__'))[:12], {k: len(v) for k, v in selects.items()})
    for nom, opts in selects.items():
        n = nom.lower()
        if 'year' in n:
            v = [o[0] for o in opts if o[0] == str(annee) or o[1] == str(annee)]
            if not v: return None
            champs[nom] = v[0]
        elif 'period' in n:
            v = [o[0] for o in opts if 'all' in o[1].lower()] or [opts[0][0]]
            champs[nom] = v[0]
        else:
            sel = [o[0] for o in opts if o[2]] or [opts[0][0]] if opts else ['']
            champs[nom] = sel[0]
    bouton = re.search(r'<input[^>]+name="(btnDownload[^"]*)"[^>]*value="([^"]*)"', page, re.I)
    if bouton: champs[bouton.group(1)] = bouton.group(2)
    else: champs['btnDownload'] = 'Download'
    b = lire(u, urllib.parse.urlencode(champs).encode())
    if b[:2] != b'PK':
        log(table, annee, 'réponse non zip :', b[:200]); return None
    return b

def main():
    auj = datetime.date.today(); R = {}; mois = set()
    for table in TABLES:
        for annee in (auj.year, auj.year - 1):
            try: z = telecharger(table, annee)
            except Exception as e: log(table, annee, 'échec :', e); z = None
            if not z: continue
            Z = zipfile.ZipFile(io.BytesIO(z)); nom = next(n for n in Z.namelist() if n.lower().endswith('.csv'))
            n = 0
            for r in csv.DictReader(io.TextIOWrapper(Z.open(nom), encoding='utf-8', errors='ignore')):
                r = {k.strip().upper(): v for k, v in r.items() if k}
                if (r.get('CLASS') or 'F') not in ('F', 'L'): continue  # vols réguliers et non réguliers de passagers
                try: y, m = int(float(r['YEAR'])), int(float(r['MONTH']))
                except Exception: continue
                a, b = sorted((r.get('ORIGIN', ''), r.get('DEST', '')))
                if not a or a == b: continue
                k = (f'{y}-{m:02d}', a + '-' + b); x = R.setdefault(k, [0, 0, 0])
                for i, c in enumerate(('PASSENGERS', 'SEATS', 'DEPARTURES_PERFORMED')):
                    try: x[i] += float(r.get(c) or 0)
                    except Exception: pass
                mois.add(f'{y}-{m:02d}'); n += 1
            log(table, annee, 'lignes CSV :', n)
        if mois: break
    if not mois:
        log('Aucune donnée BTS : ancien fichier gardé')
        return 1
    # 12 derniers mois publiés (mois dont le total est cohérent : ≥ 60 % du mois le plus chargé)
    tot = {m: sum(v[0] for (mm, _), v in R.items() if mm == m) for m in mois}
    bons = sorted(m for m in mois if tot[m] >= 0.6 * max(tot.values()))[-12:]
    routes = {}
    for (m, k), v in R.items():
        if m in bons:
            x = routes.setdefault(k, [0, 0, 0])
            for i in range(3): x[i] += v[i]
    routes = {k: [int(v[0]), int(v[1]), int(v[2])] for k, v in sorted(routes.items(), key=lambda y: -y[1][0]) if v[0] >= 1000}
    jours = sum(calendar.monthrange(int(m[:4]), int(m[5:]))[1] for m in bons)
    SORTIE.parent.mkdir(parents=True, exist_ok=True)
    SORTIE.write_text(json.dumps({'maj': auj.isoformat(), 'source': 'Bureau of Transportation Statistics, T-100 Segment (toutes compagnies), domaine public',
        'mois_premier': bons[0], 'mois_dernier': bons[-1], 'mois': bons, 'jours': jours, 'lignes': len(routes), 'routes': routes,
        'note': 'Passagers réellement transportés déclarés par les compagnies au BTS, deux sens additionnés, 12 derniers mois publiés. Le BTS publie avec quelques mois de retard.'},
        ensure_ascii=False, separators=(',', ':')))
    log('BTS :', len(routes), 'lignes,', bons[0], '→', bons[-1])
    return 0

if __name__ == '__main__':
    try: c = main()
    except Exception as e: log('Erreur :', e); c = 1
    pathlib.Path('/tmp/bts-journal.txt').write_text('\n'.join(JOURNAL))
    sys.exit(0)
