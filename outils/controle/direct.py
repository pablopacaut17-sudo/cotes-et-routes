"""Robot de contrôle « radar et carte en direct » de Cotes & Routes (21/12/2026, demande de Pablo du 15/12/2026).
Sur le site EN LIGNE, téléphone (390 px) et ordinateur, position simulée près de Paris puis de Nice :
  1. sources ADS-B (relais Cloudflare, adsb.lol, adsb.fi, airplanes.live, OpenSky) : temps de réponse, nombre d'avions,
     autorisation d'appel depuis le site (en-tête CORS) ;
  2. radar spotting (spotting/) : temps entre « Démarrer » et le premier affichage des avions, intervalle entre deux
     mises à jour (événement « spotmaj »), source qui a répondu ;
  3. carte en direct (#direct, icône « En direct » de la barre du bas) : fond de carte chargé (tuiles), avions affichés,
     un toucher sur un avion ouvre une fiche non vide.
Écrit /tmp/rapport.json pour outils/controle/rapporter.py et des captures dans /tmp/captures. Aucun appel payant."""
import json, os, re, time, datetime, urllib.request, pathlib
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'https://pablopacaut17-sudo.github.io/cotes-et-routes/')
SEUILS = {'radar_premier_s': 3.0, 'radar_premier_grave_s': 15.0, 'radar_intervalle_s': 12.0}
LIEUX = {'Paris': (48.85, 2.35), 'Nice': (43.70, 7.26)}
ORIGINE = 'https://pablopacaut17-sudo.github.io'
now = datetime.datetime.now(datetime.timezone.utc)
P, M = [], {'sources': {}, 'radar': {}, 'carte': {}}
CAP = pathlib.Path('/tmp/captures'); CAP.mkdir(exist_ok=True)


def pb(g, vue, typ, detail='', ecran=''):
    P.append({'gravite': g, 'vue': vue, 'type': typ, 'detail': detail, 'ecran': ecran})


def sources(lat, lon, nm=40):
    a, b = nm * 1.852 / 110.57, nm * 1.852 / (111.32 * 0.7)
    return {
        'relais': f'https://radar-spotting.pablopacaut17.workers.dev/adsb?lat={lat}&lon={lon}&nm={nm}',
        'adsb.lol': f'https://api.adsb.lol/v2/point/{lat}/{lon}/{nm}',
        'adsb.fi': f'https://opendata.adsb.fi/api/v3/lat/{lat}/lon/{lon}/dist/{nm}',
        'airplanes.live': f'https://api.airplanes.live/v2/point/{lat}/{lon}/{nm}',
        'OpenSky': f'https://opensky-network.org/api/states/all?lamin={lat-a:.3f}&lomin={lon-b:.3f}&lamax={lat+a:.3f}&lomax={lon+b:.3f}',
    }


for lieu, (la, lo) in LIEUX.items():
    for nom, u in sources(la, lo).items():
        t0 = time.time(); r = {'ok': False}
        try:
            req = urllib.request.Request(u, headers={'User-Agent': 'cotes-et-routes-controle', 'Origin': ORIGINE})
            with urllib.request.urlopen(req, timeout=15) as x:
                corps = x.read(); r['statut'] = x.status
                r['cors'] = x.headers.get('Access-Control-Allow-Origin') or ''
            j = json.loads(corps)
            n = len(j.get('ac') or j.get('aircraft') or j.get('states') or [])
            r.update(ok=True, avions=n, source=j.get('_source', ''))
        except Exception as e:
            r['erreur'] = str(e)[:120]
        r['secondes'] = round(time.time() - t0, 2)
        M['sources'][f'{lieu} · {nom}'] = r
        print('source', lieu, nom, r)
        time.sleep(1.2)
ok_sources = [k for k, v in M['sources'].items() if v.get('ok') and v.get('avions')]
if not ok_sources:
    pb('grave', 'spotting', 'aucune source ADS-B ne répond', '')

ECRANS = (('téléphone', {'width': 390, 'height': 844}, True), ('ordinateur', {'width': 1366, 'height': 900}, False))
with sync_playwright() as p:
    nav = p.chromium.launch()
    for ecran, vp, mobile in ECRANS:
        for lieu, (la, lo) in LIEUX.items():
            if ecran == 'ordinateur' and lieu == 'Nice':
                continue
            ctx = nav.new_context(viewport=vp, is_mobile=mobile, has_touch=mobile, geolocation={'latitude': la, 'longitude': lo},
                                  permissions=['geolocation'], locale='fr-FR')
            ctx.route(re.compile(r'(goatcounter|plausible|workers\.dev/ia|/ia\?)'), lambda r: r.abort())
            pg = ctx.new_page(); errs = []; req = {}
            pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            pg.on('console', lambda m: m.type == 'error' and errs.append('console : ' + m.text[:160]))
            pg.add_init_script("window.__maj=[];document.addEventListener('spotmaj',function(){window.__maj.push(performance.now())});")
            # ---- radar spotting
            cle = f'{ecran} · {lieu}'
            try:
                pg.goto(BASE + 'spotting/', wait_until='load', timeout=60000)
                pg.wait_for_timeout(800)
                t0 = pg.evaluate('performance.now()')
                pg.click('#demarrer')
                premier = None
                for _ in range(150):
                    n = pg.evaluate("()=>document.querySelectorAll('#avions .av').length")
                    if n:
                        premier = (pg.evaluate('performance.now()') - t0) / 1000; break
                    pg.wait_for_timeout(200)
                pg.wait_for_timeout(36000)
                maj = pg.evaluate('window.__maj')
                iv = [round((b - a) / 1000, 1) for a, b in zip(maj, maj[1:])]
                etat = pg.inner_text('#etat'); cred = pg.inner_text('#credit')
                diag = pg.evaluate('window.CRFlux&&CRFlux.stats?CRFlux.stats():(window.SPOT_DIAG||[])')
                nb = pg.evaluate("()=>document.querySelectorAll('#avions .av').length")
                M['radar'][cle] = {'premier_s': premier and round(premier, 2), 'intervalles_s': iv, 'avions': nb, 'etat': etat, 'credit': cred[:120], 'diag': diag}
                print('radar', cle, M['radar'][cle])
                pg.screenshot(path=str(CAP / f'radar-{ecran}-{lieu}.png'))
                # 29/12/2026 : la nuit, Nice peut n'avoir vraiment aucun avion (adsb.lol et OpenSky comptaient 0) :
                # ciel vide confirmé par les sources = simple information, pas une panne grave.
                ciel_vide = not any(v.get('avions') for k, v in M['sources'].items() if k.startswith(lieu + ' ·') and v.get('ok'))
                if premier is None and ciel_vide:
                    pb('moyen', 'spotting', 'aucun avion affiché : ciel vide selon les sources (nuit ?)', etat, cle)
                elif premier is None:
                    pb('grave', 'spotting', 'aucun avion affiché après 30 s', etat, cle)
                elif premier > SEUILS['radar_premier_grave_s']:
                    pb('grave', 'spotting', f'premier affichage en {premier:.1f} s', '', cle)
                elif premier > SEUILS['radar_premier_s']:
                    pb('important', 'spotting', f'premier affichage en {premier:.1f} s (seuil {SEUILS["radar_premier_s"]} s)', '', cle)
                if iv and sorted(iv)[len(iv) // 2] > SEUILS['radar_intervalle_s']:
                    pb('important', 'spotting', f'mises à jour trop espacées (médiane {sorted(iv)[len(iv)//2]} s)', '', cle)
                if not maj:
                    pb('moyen', 'spotting', 'aucune mise à jour mesurée', '', cle)
            except Exception as e:
                pb('grave', 'spotting', 'le radar ne s’ouvre pas', str(e)[:160], cle)
            # ---- carte en direct
            for vue in ('direct',):
                try:
                    pg.goto(BASE + 'index.html#' + vue, wait_until='load', timeout=60000)
                    pg.wait_for_timeout(1500)
                    if pg.query_selector('#dtMoi') and pg.evaluate("!!window.CRCarte"):
                        pg.click('#dtMoi')
                    t0 = time.time(); n = 0
                    for _ in range(60):
                        n = pg.evaluate("()=>window.CRCarte?CRCarte.etat().affiches:document.querySelectorAll('#dtCarte .leaflet-marker-icon').length")
                        if n: break
                        pg.wait_for_timeout(500)
                    t_av = round(time.time() - t0, 1)
                    pg.wait_for_timeout(2500)
                    tuiles = pg.evaluate("()=>{var t=[].slice.call(document.querySelectorAll('.leaflet-tile'));return {n:t.length,ok:t.filter(function(i){return i.complete&&i.naturalWidth>0}).length,src:(t[0]||{}).src||''}}")
                    etat = pg.evaluate("()=>{var e=document.getElementById('dtEtat');return e?e.innerText:''}")
                    fiche = ''
                    pg.evaluate("()=>{var c=document.getElementById('cdCarte')||document.getElementById('dtCarte');c&&c.scrollIntoView({block:'center'})}")
                    pg.wait_for_timeout(800)
                    pt = pg.evaluate("()=>window.CRCarte?CRCarte.point():null")
                    if not pt:
                        m = pg.query_selector('#dtCarte .leaflet-marker-icon')
                        if m:
                            bb = m.bounding_box(); pt = {'x': bb['x'] + bb['width'] / 2, 'y': bb['y'] + bb['height'] / 2}
                    if pt:
                        if mobile:
                            pg.touchscreen.tap(pt['x'], pt['y'])
                        else:
                            pg.mouse.click(pt['x'], pt['y'])
                        pg.wait_for_timeout(3000)
                        fiche = pg.evaluate("()=>{var f=document.getElementById('cdFiche');if(f&&!f.hidden)return f.innerText;var p=document.querySelector('.leaflet-popup-content');return p?p.innerText:''}")
                    pg.screenshot(path=str(CAP / f'carte-{vue}-{ecran}-{lieu}.png'))
                    if fiche:
                        pg.wait_for_timeout(2500)
                        pg.screenshot(path=str(CAP / f'fiche-{vue}-{ecran}-{lieu}.png'))
                    M['carte'][cle] = {'avions': n, 'secondes': t_av, 'tuiles': tuiles, 'etat': etat[:200], 'fiche': re.sub(r'\s+', ' ', fiche)[:600]}
                    print('carte', cle, M['carte'][cle])
                    if not tuiles['ok']:
                        pb('grave', vue, 'fond de carte absent (aucune tuile chargée)', tuiles['src'][:80], cle)
                    if not n:
                        pb('grave', vue, 'aucun avion sur la carte après 30 s', etat[:120], cle)
                    elif not pt and re.match(r'\s*0 avion', etat or ''):
                        # 01/01/2027 : CRCarte.etat().affiches compte les avions filtrés de toute la zone chargée,
                        # mais aucun n'était dans la partie visible (nuit du Nouvel An à Nice : « 0 avion affiché ») :
                        # rien à toucher = ciel vide, pas une panne de la fiche.
                        pb('moyen', vue, 'aucun avion dans la zone visible (ciel vide, nuit ?)', etat[:120], cle)
                    elif not fiche or len(fiche) < 40:
                        pb('important', vue, 'toucher un avion n’ouvre pas de fiche', fiche[:80], cle)
                    elif not re.search(r'Altitude', fiche):
                        pb('moyen', vue, 'fiche sans altitude', fiche[:80], cle)
                    else:
                        # 29/12 (fiche « comme Flightradar ») : compagnie, départ/arrivée (ou « estimé » / « non connus »),
                        # avancement du vol et graphique altitude + vitesse
                        fv = pg.evaluate("()=>{var f=document.getElementById('cdFiche');if(!f||f.hidden)return null;var t=f.innerText;return {cie:!!(f.querySelector('.fv-cie')&&f.querySelector('.fv-cie').textContent.trim()),route:/Départ → arrivée/i.test(t)&&/(parcourus|estimé|non connus|inconnue|depuis)/.test(t),barre:!!f.querySelector('.fv-bar'),graph:!!f.querySelector('.fv-gr svg')||/Pas encore assez de positions/.test(t),etq:!!document.getElementById('cdEtq')}}")
                        M['carte'][cle]['fiche_vol'] = fv
                        if not fv:
                            pb('important', vue, 'fiche complète (fiche-vol.js) absente', '', cle)
                        else:
                            if not fv['cie']: pb('moyen', vue, 'fiche sans compagnie', fiche[:80], cle)
                            if not fv['route']: pb('important', vue, 'fiche sans départ / arrivée (ni « estimé », ni « non connus »)', fiche[:80], cle)
                            if not fv['graph']: pb('moyen', vue, 'fiche sans graphique altitude + vitesse', '', cle)
                            if not fv['etq']: pb('moyen', vue, 'bouton « Noms des compagnies » absent', '', cle)
                except Exception as e:
                    pb('grave', vue, 'la carte ne s’ouvre pas', str(e)[:160], cle)
            dep = pg.evaluate('()=>document.documentElement.scrollWidth>window.innerWidth+2')
            if dep:
                pb('moyen', 'direct', 'débordement horizontal', '', cle)
            # « Access to fetch … CORS » : un service extérieur refuse les machines de GitHub (429/403 sans en-tête) : noté, pas un bogue du site
            refus = [e for e in errs if re.search(r'Access to fetch|CORS', e)]
            if refus:
                pb('faible', 'spotting/direct', 'sources refusées depuis la machine du robot', ' | '.join(sorted(set(re.sub(r".*at '(https://[^/]+).*", r'\1', e) for e in refus)))[:200], cle)
            vrais = [e for e in errs if not re.search(r'Failed to load resource|net::|ERR_|Event|favicon|CORS|blocked|Access to fetch', e)]
            if vrais:
                pb('important', 'spotting/direct', 'erreurs JavaScript', ' | '.join(vrais[:3]), cle)
            M.setdefault('erreurs', {})[cle] = errs[:8]
            ctx.close()
    nav.close()

R = {'robot': 'direct', 'date': now.strftime('%Y-%m-%d %H:%M'), 'controles': {'sources': len(M['sources']), 'radar': len(M['radar']), 'carte': len(M['carte'])},
     'mesures': M, 'problemes': P}
pathlib.Path('/tmp/rapport.json').write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding='utf-8')
print(json.dumps(M, ensure_ascii=False, indent=1))
print('\n'.join(f"{x['gravite']} {x['vue']} {x['ecran']} : {x['type']} {x['detail']}" for x in P) or 'Tout est bon')
