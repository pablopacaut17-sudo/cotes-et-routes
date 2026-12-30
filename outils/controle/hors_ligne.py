"""Robot de contrôle « hors-ligne » de Cotes & Routes (29/12/2026, séance « Application hors ligne »).
Sur le site EN LIGNE, téléphone 390 px et ordinateur 1 280 px, comme l'application installée de Pablo :
  - service worker sw-site.js enregistré et aux commandes ; tous les fichiers design/ de index.html gardés ;
  - manifeste (start_url, scope, display standalone, icônes 192/512/maskable) et apple-touch-icon ;
  - bouton « 📥 Garder hors ligne » sur la fiche aéroport (CDG) ;
  - réseau COUPÉ : l'application s'ouvre (accueil, menu), la page gardée s'affiche avec « données du … »,
    une page déjà vue reste lisible, une page jamais vue affiche un message clair, une fiche f/ jamais vue → hors-ligne.html ;
  - réseau rétabli : pas de faux bandeau « Nouvelle version » ; aucune erreur JavaScript.
Écrit /tmp/rapport.json pour outils/controle/rapporter.py et des captures dans /tmp/captures. Aucun appel payant."""
import datetime, json, os, pathlib, re
from playwright.sync_api import sync_playwright

BASE = os.environ.get('SITE', 'https://pablopacaut17-sudo.github.io/cotes-et-routes/')
CAP = pathlib.Path('/tmp/captures'); CAP.mkdir(parents=True, exist_ok=True)
now = datetime.datetime.now(datetime.timezone.utc)
P, M = [], {}


def pb(g, vue, typ, detail='', ecran=''):
    P.append({'gravite': g, 'vue': vue, 'type': typ, 'detail': str(detail)[:300], 'ecran': ecran})


def texte(p, sel):
    try:
        return p.evaluate('s => { const n = document.querySelector(s); return n ? n.textContent.trim() : "" }', sel)
    except Exception:
        return ''


def aller(p, chemin, attente):
    p.goto('about:blank')
    try:
        p.goto(BASE + chemin, wait_until='domcontentloaded', timeout=45000)
    except Exception as e:
        return str(e)[:120]
    p.wait_for_timeout(attente)
    return ''


with sync_playwright() as pw:
    nav = pw.chromium.launch()
    for ecran, vp in (('telephone', {'width': 390, 'height': 844}), ('ordinateur', {'width': 1280, 'height': 860})):
        m = M[ecran] = {}
        ctx = nav.new_context(viewport=vp, locale='fr-FR', is_mobile=ecran == 'telephone', has_touch=ecran == 'telephone')
        p = ctx.new_page()
        errs = []
        p.on('pageerror', lambda e: errs.append('JS ' + str(e)))
        p.on('console', lambda c: c.type == 'error' and errs.append(c.text))
        aller(p, 'index.html#accueil', 2000)
        try:
            p.wait_for_function('() => navigator.serviceWorker && navigator.serviceWorker.controller', timeout=40000)
            m['sw'] = p.evaluate('() => navigator.serviceWorker.controller.scriptURL')
        except Exception:
            m['sw'] = None
            pb('grave', 'application', 'service worker non enregistré', 'navigator.serviceWorker.controller vide après 40 s', ecran)
        p.wait_for_timeout(4000)
        # Fichiers de l'application gardés (liste lue dans index.html)
        m['base'] = p.evaluate('''async () => {
            const h = await (await fetch('index.html?cr-maj=' + Date.now(), {cache: 'no-store'})).text();
            const l = [...new Set([...h.matchAll(/(?:src|href)\\s*=\\s*["']((?:design|icones)\\/[^"'#]+)["']/g)].map(x => x[1]))];
            const manque = [];
            for (const u of l) if (!(await caches.match(u, {ignoreSearch: true}))) manque.push(u);
            return {total: l.length, manque: manque, caches: await caches.keys()};
        }''')
        if m['base']['manque']:
            pb('important', 'application', 'fichiers de l’application non gardés', ', '.join(m['base']['manque'][:8]), ecran)
        # Manifeste
        if ecran == 'telephone':
            man = p.evaluate('''async () => { try { return await (await fetch('manifest.webmanifest', {cache: 'no-store'})).json(); } catch (e) { return null; } }''') or {}
            M['manifeste'] = {k: man.get(k) for k in ('id', 'start_url', 'scope', 'display')}
            tailles = {(i.get('sizes'), i.get('purpose', 'any')) for i in man.get('icons', [])}
            if man.get('display') != 'standalone' or not man.get('start_url') or not man.get('scope'):
                pb('important', 'manifeste', 'start_url / scope / display incorrects', json.dumps(M['manifeste']), ecran)
            for t in (('192x192', 'any'), ('512x512', 'any'), ('512x512', 'maskable')):
                if t not in tailles:
                    pb('moyen', 'manifeste', 'icône manquante', ' '.join(t), ecran)
            if not p.evaluate('() => !!document.querySelector("link[rel=apple-touch-icon]")'):
                pb('moyen', 'manifeste', 'apple-touch-icon absent', '', ecran)
        # Pages vues en ligne + fiche gardée
        aller(p, 'index.html#aeroport=CDG', 9000)
        try:
            p.click('section.on .crg-b', timeout=15000)
            p.wait_for_function('() => /Gardée/.test((document.querySelector("section.on .crg-b") || {}).textContent || "")', timeout=60000)
            m['garde'] = p.evaluate('() => CRHorsLigne.liste().map(x => [x.id, x.urls.length, x.octets])')
        except Exception as e:
            pb('important', 'aeroport', 'bouton « Garder hors ligne » inopérant', str(e)[:160], ecran)
        aller(p, 'index.html#meteo', 6000)
        p.screenshot(path=str(CAP / f'en-ligne-{ecran}.png'))
        # RÉSEAU COUPÉ
        ctx.set_offline(True)
        e = aller(p, 'index.html#accueil', 5000)
        acc = p.evaluate('() => [ (document.querySelector("section.on") || {dataset: {}}).dataset.view, !!document.querySelector("nav a"), typeof CRHorsLigne ]') if not e else [None, False, e]
        m['hl_accueil'] = acc
        p.screenshot(path=str(CAP / f'hors-ligne-accueil-{ecran}.png'))
        if acc[0] != 'accueil' or not acc[1]:
            pb('grave', 'application', 'l’application ne s’ouvre pas sans réseau', json.dumps(acc), ecran)
        aller(p, 'index.html#aeroport=CDG', 8000)
        m['hl_garde'] = [texte(p, '#apRes .l1'), texte(p, 'section.on .crg-hl')]
        try:
            m['hl_garde_manques'] = p.evaluate('() => CRHorsLigne.manques.slice(0, 12)')
        except Exception:
            m['hl_garde_manques'] = []
        p.screenshot(path=str(CAP / f'hors-ligne-garde-{ecran}.png'))
        if not m['hl_garde'][0]:
            pb('grave', 'aeroport', 'page gardée illisible sans réseau', json.dumps(m['hl_garde'], ensure_ascii=False), ecran)
        elif 'données du' not in m['hl_garde'][1]:
            pb('moyen', 'aeroport', 'date « données du … » absente hors ligne', m['hl_garde'][1][:60] + ' — manquent : ' + ', '.join(m['hl_garde_manques']), ecran)
        aller(p, 'index.html#meteo', 6000)
        m['hl_vue'] = texte(p, 'section.on .crg-hl')
        aller(p, 'index.html#bourse', 7000)
        m['hl_jamais'] = texte(p, 'section.on .crg-hl')
        p.screenshot(path=str(CAP / f'hors-ligne-jamais-vue-{ecran}.png'))
        if 'Hors connexion' not in m['hl_jamais']:
            pb('moyen', 'bourse', 'pas de message « hors connexion » sur une page jamais vue', m['hl_jamais'], ecran)
        aller(p, 'f/abx-air.html', 3000)
        m['hl_f'] = [p.url, texte(p, 'h1')]
        # 30/12/2026 (sw-site v5) : la page « hors connexion » est servie à la même adresse (plus de redirection)
        if 'hors-ligne' not in p.url and 'ABX' not in m['hl_f'][1] and 'Hors connexion' not in m['hl_f'][1]:
            pb('important', 'fiches f/', 'page jamais vue sans message clair', json.dumps(m['hl_f'], ensure_ascii=False), ecran)
        # RETOUR DU RÉSEAU
        ctx.set_offline(False)
        aller(p, 'index.html#accueil', 4000)
        try:
            m['maj'] = p.evaluate('() => CRHorsLigne.verifierMaj(true)')
            p.wait_for_timeout(1500)
            if m['maj'] or p.evaluate('() => !!document.getElementById("crMaj")'):
                pb('moyen', 'application', 'bandeau « Nouvelle version » affiché sans changement', '', ecran)
        except Exception as x:
            pb('important', 'application', 'vérification de mise à jour impossible', str(x)[:160], ecran)
        vrais = [x for x in errs if not re.search(r'Failed to load resource|net::|ERR_|^JS Event$|favicon|CORS|blocked|Access to fetch|ERR_INTERNET_DISCONNECTED', x)]
        m['erreurs'] = errs[:10]
        # « _leaflet_pos » : carte Leaflet quittée pendant une animation (déjà vu par l'explorateur le 27/12, sans lien avec le hors ligne)
        leaflet = [x for x in vrais if '_leaflet_pos' in x]
        vrais = [x for x in vrais if '_leaflet_pos' not in x]
        if leaflet:
            pb('faible', 'carte', 'erreur Leaflet (carte quittée pendant une animation)', leaflet[0], ecran)
        if vrais:
            pb('important', 'application', 'erreurs JavaScript', ' | '.join(vrais[:3]), ecran)
        ctx.close()
    # Une fiche f/ ouverte directement enregistre le service worker
    ctx = nav.new_context(viewport={'width': 390, 'height': 844})
    p = ctx.new_page()
    aller(p, 'f/abx-air.html', 1000)
    try:
        p.wait_for_function('() => navigator.serviceWorker && navigator.serviceWorker.controller', timeout=30000)
        M['fiche_f_sw'] = True
    except Exception:
        M['fiche_f_sw'] = False
        pb('moyen', 'fiches f/', 'service worker non enregistré depuis une fiche f/', 'f/abx-air.html', 'telephone')
    ctx.close()
    nav.close()

R = {'robot': 'hors-ligne', 'date': now.strftime('%Y-%m-%d %H:%M'), 'controles': {'ecrans': 2, 'scenarios': 7}, 'mesures': M, 'problemes': P}
pathlib.Path('/tmp/rapport.json').write_text(json.dumps(R, ensure_ascii=False, indent=1), encoding='utf-8')
print(json.dumps(M, ensure_ascii=False, indent=1))
print('\n'.join(f"{x['gravite']} {x['vue']} {x['ecran']} : {x['type']} {x['detail']}" for x in P) or 'Tout est bon')
