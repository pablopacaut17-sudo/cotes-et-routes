"""Mesure de vitesse « Finition et vitesse » (30/12/2026, demande de Pablo du 28/12 : « rapide et impeccable sur téléphone »).

Pour chaque page : téléphone 390 px, 4G simulée (10 Mbit/s, 100 ms, processeur ralenti ×2), cache vide, service worker bloqué
(= première visite, le cas le plus lent). Mesures :
  - utilisable_s : page analysée (DOMContentLoaded), la rubrique affichée visible et contient au moins 250 caractères de texte (ou sa fiche ouverte) ;
  - demarrage_mo : octets téléchargés (compressés) jusqu'à ce moment ;
  - total_mo     : octets téléchargés 8 s plus tard (ce qui continue à arriver en arrière-plan) ;
  - fichiers, decalage (CLS : saut de mise en page), erreurs JavaScript.
Usage : BASE=https://…/cotes-et-routes/ python3 outils/controle/mesure_vitesse.py [sortie.json]
Variables : PAGES (liste séparée par des virgules de « nom=adresse »), ECRAN=telephone|ordinateur."""
import json, os, sys, time, datetime
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'https://pablopacaut17-sudo.github.io/cotes-et-routes/')
DEFAUT = ('accueil=#accueil,direct=#direct,avion=#avion=F-GKXA,aeroport=#aeroport=CDG,compagnie=#compagnie?c=AFR,cargo=#cargo,'
          'lignes-frequentees=#lignesobs,top-lignes=#top-lignes,recherche=#recherche,accidents=#accidents,aeroports=#aeroports,'
          'compagnies=#compagnies,catalogue=#catalogue,vols=#vols,actu=#actu,carte=#carte,meteo=#meteo,avions=#avions,'
          'archives=#archives,immat=#immat,gros-porteurs=#gros-porteurs')
PAGES = [p.split('=', 1) for p in os.environ.get('PAGES', DEFAUT).split(',') if '=' in p]
ECRANS = os.environ.get('ECRAN', 'telephone').split(',')
BLOQUE = ('googletagmanager', 'google-analytics', 'goatcounter', 'workers.dev', 'plausible')

PRET = r"""(min) => {
  if (document.readyState === 'loading') return false;
  const s = [...document.querySelectorAll('section[data-view]')].filter(e => e.offsetParent && !e.hidden);
  const f = [...document.querySelectorAll('[role=dialog], .modal, .fiche-ouverte')].filter(e => e.offsetParent && (e.innerText||'').length > min);
  const t = s.map(e => (e.innerText || '').replace(/\s+/g, ' ').length).reduce((a, b) => Math.max(a, b), 0);
  return t >= min || f.length > 0;
}"""


def mesurer(pw, nom, adresse, ecran):
    nav = pw.chromium.launch()
    tel = ecran == 'telephone'
    ctx = nav.new_context(viewport={'width': 390, 'height': 844} if tel else {'width': 1366, 'height': 800},
                          device_scale_factor=1, is_mobile=tel, has_touch=tel, service_workers='block', locale='fr-FR',
                          user_agent=('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
                                      if tel else None))
    ctx.route('**/*', lambda r: r.abort() if any(b in r.request.url for b in BLOQUE) else r.continue_())
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    cdp.send('Network.enable')
    if tel:
        cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 100, 'downloadThroughput': 10e6 / 8, 'uploadThroughput': 3e6 / 8})
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 2})
    octets, n = [0], [0]

    def fini(ev):
        octets[0] += ev.get('encodedDataLength', 0); n[0] += 1
    cdp.on('Network.loadingFinished', fini)
    erreurs = []
    page.on('pageerror', lambda e: erreurs.append(str(e)[:160]))
    page.add_init_script("window.__cls=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__cls+=e.value}).observe({type:'layout-shift',buffered:true})}catch(e){}")
    t0 = time.time(); ok = True
    try:
        page.goto(BASE + adresse, wait_until='commit', timeout=60000)
        page.wait_for_function(PRET, arg=250, timeout=30000, polling=100)
    except Exception:
        ok = False
    t = round(time.time() - t0, 2)
    demarrage = octets[0]; fich_dem = n[0]
    page.wait_for_timeout(8000)
    try:
        fcp = page.evaluate("(performance.getEntriesByName('first-contentful-paint')[0]||{}).startTime||0")
        cls = page.evaluate('window.__cls')
    except Exception:
        fcp, cls = 0, 0
    r = {'page': nom, 'adresse': adresse, 'ecran': ecran, 'utilisable_s': t if ok else None, 'premier_affichage_s': round(fcp / 1000, 2),
         'demarrage_mo': round(demarrage / 1e6, 2), 'fichiers_demarrage': fich_dem, 'total_mo': round(octets[0] / 1e6, 2),
         'fichiers': n[0], 'decalage': round(cls, 3), 'erreurs': erreurs[:5]}
    nav.close()
    return r


def main():
    sortie = sys.argv[1] if len(sys.argv) > 1 else '/tmp/mesure-vitesse.json'
    res = []
    with sync_playwright() as pw:
        for ecran in ECRANS:
            for nom, adr in PAGES:
                r = mesurer(pw, nom, adr, ecran)
                print(json.dumps(r, ensure_ascii=False), flush=True)
                res.append(r)
    doc = {'date': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d %H:%M UTC'), 'site': BASE,
           'conditions': 'téléphone 390 px, 4G simulée 10 Mbit/s 100 ms, processeur ×2, cache vide, service worker bloqué',
           'objectifs': {'accueil_utilisable_s': 3, 'accueil_demarrage_mo': 1.5, 'page_max_s': 5}, 'mesures': res}
    ancien = {}
    if os.path.exists(sortie):
        try:
            ancien = json.load(open(sortie))
        except Exception:
            ancien = {}
    hist = (ancien.get('historique') or [])[-19:]
    if ancien.get('mesures'):
        hist.append({'date': ancien.get('date'), 'mesures': ancien['mesures']})
    doc['historique'] = hist
    json.dump(doc, open(sortie, 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
