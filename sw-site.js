/* Cotes & Routes – service worker du site (v5, 30/12/2026, séance « Réparation hors ligne » ; Pablo : « Le hors ligne ne marche pas »).
   v5 : la panne venait d'une installation LOURDE et LENTE : à l'installation, index.html (980 Ko) était retéléchargé deux fois
        sans le cache du navigateur, puis les 105 fichiers design/ un par un (no-cache), et le service worker n'était enregistré
        qu'à la toute fin de la page (script « defer » après 105 autres) : en 4G lente ≈ 20 s avant la moindre protection, plus
        d'une minute en 3G ; une application fermée avant (ou mise en arrière-plan sur iPhone) n'était jamais prête hors ligne,
        sans que rien ne le dise. Désormais :
        - enregistrement dès le <head> de index.html (et des fiches f/) ;
        - installation LÉGÈRE : page de départ (./ = start_url ./#accueil, gardée aussi sous index.html), page hors connexion,
          aide, manifeste, icônes et feuilles de style, en reprenant le cache du navigateur (rien n'est retéléchargé) et
          l'ancienne réserve (cr-site-v4) ; le reste (scripts design/) est gardé juste après, en tâche de fond ;
        - le voyant de la page (design/site-v71.js) demande l'état : « prêt — X pages gardées » ou « en préparation… » ;
        - une page jamais vue affiche la page « hors connexion » (sans redirection) avec la liste des pages gardées ;
        - ?v= ignoré pour retrouver un fichier gardé quand le réseau manque ; délai réseau 6 s quand une copie existe.
   v4 : la liste de base se COMPLÈTE TOUTE SEULE à chaque ouverture en ligne (nouveau site-vNN.js, nouveau ?v=).
   - En ligne : TOUJOURS la version la plus récente (réseau d'abord) ; si GitHub ne répond pas, est lent, renvoie une erreur
     ou un fichier de données vide/abîmé, on affiche la dernière bonne version (« jamais de panne visible »).
   - Pages « gardées hors ligne » (bouton de design/site-v71.js) : cache GARDE, mis à jour à chaque passage en ligne.
   - Le radar spotting (spotting/) garde son propre service worker : rien n'est intercepté ici sous /spotting/. */
const V = 'cr-site-v5', DATA = 'cr-data-v1', EXT = 'cr-ext-v1', GARDE = 'cr-garde-v1', DELAI = 6000;
const MINI = ['./', 'hors-ligne.html', 'aide-hors-ligne.html', 'manifest.webmanifest', 'icones/icon-192.png', 'icones/icon-512.png', 'icones/icon-maskable-512.png', 'icones/apple-touch-icon.png', 'icones/favicon.svg', 'design/charge-vite.js', 'design/finition.css', 'design/finition.js', 'design/site-v71.js'];
const BASE = MINI;
const DONNEES_ACCUEIL = ['data/counter.json', 'data/calendrier-histoire.json', 'data/archive-config.json', 'data/faq/verifiees.json', 'data/officiel/wikidata-plus.json'];
const GROS = 25e6; // au-delà de 25 Mo, un fichier n'est pas recopié dans le téléphone

function listeIndex(html) {
  const vus = new Set(), re = /(?:src|href)\s*=\s*["']((?:design|icones)\/[^"'#]+)["']/g; let m;
  while ((m = re.exec(html))) vus.add(m[1]);
  return [...vus];
}
/* Copie d'un fichier dans la réserve : d'abord le cache du navigateur (la page vient de le charger : rien à retélécharger). */
async function copier(c, u, mode) {
  try { const r = await fetch(u, { cache: mode || 'default' }); if (r.ok && !r.redirected) { await c.put(u, await tamponner(r)); return true; } } catch (x) {}
  return false;
}
async function installer() {
  const c = await caches.open(V);
  // Ancienne réserve (v4) : reprise telle quelle, le téléphone n'a rien à retélécharger
  for (const n of await caches.keys()) if (/^cr-site-v\d+$/.test(n) && n !== V) {
    const o = await caches.open(n);
    for (const k of await o.keys()) { if (!(await c.match(k))) { const r = await o.match(k); if (r) await c.put(k, r).catch(() => {}); } }
  }
  let html = '';
  try {
    const r = await fetch('./', { cache: 'no-cache' });
    if (r.ok) { html = await r.clone().text(); const t = await tamponner(r); await c.put('./', t.clone()); await c.put('index.html', t); }
  } catch (x) {}
  const css = listeIndex(html).filter(u => /\.css(\?|$)/.test(u));
  await Promise.all(MINI.slice(1).concat(css).map(u => c.match(u).then(x => x || copier(c, u))));
}
self.addEventListener('install', e => { e.waitUntil(installer().then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('cr-') && ![V, DATA, EXT, GARDE].includes(n)).map(n => caches.delete(n))))
    .then(() => self.registration.navigationPreload ? self.registration.navigationPreload.disable().catch(() => {}) : 0)
    .then(() => self.clients.claim()));
});

/* Réponse recopiée avec la date d'enregistrement (x-cr-le) et sa taille (x-cr-taille) : la page affiche « données du … ». */
async function tamponner(r) {
  if (r.type === 'opaque') return r;
  const b = await r.clone().blob(), h = new Headers(r.headers);
  h.set('x-cr-le', String(Date.now())); h.set('x-cr-taille', String(b.size));
  return new Response(b, { status: r.status, statusText: r.statusText, headers: h });
}
async function ranger(nom, req, r) {
  try {
    const n = +(r.headers.get('content-length') || 0); if (n > GROS) return;
    const t = await tamponner(r), g = await caches.open(GARDE);
    if (await g.match(req, { ignoreSearch: true })) { await g.put(req, t); return; } // page gardée : une seule copie, tenue à jour
    await (await caches.open(nom)).put(req, t);
  } catch (x) {}
}
const avecDelai = (p, ms) => new Promise((ok, ko) => { const t = setTimeout(() => ko(new Error('lent')), ms); p.then(r => { clearTimeout(t); ok(r); }, x => { clearTimeout(t); ko(x); }); });
const META = new Set(['maj', 'updated', 'date', 'source', 'sources', 'licence', 'note', 'notes', 'generated', 'jour', 'version']);
function vide(o) { if (o == null) return true; if (Array.isArray(o)) return o.length === 0; if (typeof o === 'object') return Object.keys(o).every(k => META.has(k) || vide(o[k])); return false; }
async function bonneReponse(req, r) {
  if (!r || !r.ok) return false;
  if (!new URL(req.url).pathname.endsWith('.json')) return true;
  try { const t = await r.clone().text(); const o = JSON.parse(t); return !(t.length < 400 && vide(o)); } catch (x) { return false; }
}
function prevenir(id, msg) { if (!id) return; self.clients.get(id).then(c => c && c.postMessage(msg)).catch(() => {}); }
const date = r => +(r.headers.get('x-cr-le') || 0) || Date.parse(r.headers.get('last-modified') || r.headers.get('date') || '') || 0;

/* v4-v5 : garder les fichiers de l'application qui manquent encore, en tâche de fond (6 à la fois, cache du navigateur
   d'abord). Appelé après chaque index.html frais, au message « completer » de la page et à chaque demande d'état. */
let dernierComplement = 0, enCours = null, liste = null;
async function listeApp(html) {
  if (!html) { const r = await caches.match('index.html'); html = r ? await r.text() : ''; }
  const l = [...new Set(BASE.concat(listeIndex(html)))];
  if (html) liste = l;
  return l;
}
async function manquants(l) {
  const c = await caches.open(V), m = [];
  for (const u of l) if (!(await c.match(u))) m.push(u);
  return m;
}
function completer(r) {
  if (enCours) return enCours;
  const t = Date.now(); if (r && t - dernierComplement < 5 * 60e3 && liste) return Promise.resolve();
  enCours = (async () => {
    try {
      const html = r ? await r.text() : '', l = await listeApp(html), c = await caches.open(V), manque = await manquants(l);
      if (manque.length) dernierComplement = 0; else dernierComplement = t;
      for (let i = 0; i < manque.length; i += 6) await Promise.all(manque.slice(i, i + 6).map(u => copier(c, u)));
      if (manque.length) dernierComplement = Date.now();
      const d = await caches.open(DATA);
      await Promise.all(DONNEES_ACCUEIL.map(u => d.match(u).then(x => x || fetch(u).then(async y => { if (y.ok) await d.put(u, await tamponner(y)); })).catch(() => {})));
    } catch (x) {}
    enCours = null;
  })();
  return enCours;
}
/* État pour le voyant : prêt (tous les fichiers de l'application gardés) et nombre de pages lisibles sans réseau. */
async function etat() {
  const l = liste || await listeApp(''), m = await manquants(l);
  const pages = new Set();
  for (const n of [V, GARDE, DATA]) {
    const c = await caches.open(n);
    for (const k of await c.keys()) { const p = new URL(k.url).pathname; if (/\/f\/[^/]+\.html$/.test(p)) pages.add(p); }
  }
  return { t: 'etat', v: V, pret: !!(await caches.match('./')) && m.length === 0, total: l.length, manque: m.length, fiches: pages.size };
}
/* Page « hors connexion » servie à la place d'une page jamais vue (même adresse : « Réessayer » recharge la bonne page). */
async function pageHorsConnexion() {
  const p = await caches.match('hors-ligne.html', { ignoreSearch: true });
  let t = p ? await p.text() : '<!doctype html><meta charset="utf-8"><title>Hors connexion · Cotes & Routes</title><h1>Hors connexion</h1><p>Cette page n’a pas encore été gardée sur cet appareil.</p><p><a href="./index.html#accueil">Ouvrir Cotes &amp; Routes</a></p>';
  t = t.replace(/<head>/i, '<head><base href="' + self.registration.scope + '">');
  return new Response(t, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'x-cr-hors-connexion': '1' } });
}
async function reseauDabord(e, req, cache, repli) {
  const garde = caches.match(req, { ignoreSearch: true }), deja = await garde, id = e.clientId || e.resultingClientId;
  try {
    const r = deja ? await avecDelai(fetch(req), DELAI) : await fetch(req);
    if (await bonneReponse(req, r)) {
      e.waitUntil(ranger(cache, req, r.clone()));
      if (repli === 'index.html' && /html/.test(r.headers.get('content-type') || '')) e.waitUntil(completer(r.clone()));
      return r;
    }
    if (deja) { prevenir(id, { t: 'cache', u: req.url, le: date(deja), cause: 'abime' }); return deja; }
    return r;
  } catch (x) {
    if (deja) { prevenir(id, { t: 'cache', u: req.url, le: date(deja), cause: 'reseau' }); return deja; }
    const proche = await plusRecent(req); if (proche) { prevenir(id, { t: 'cache', u: req.url, le: date(proche), cause: 'reseau' }); return proche; }
    if (repli === 'hors-ligne.html' && req.mode === 'navigate') return pageHorsConnexion();
    if (repli) { const p = await caches.match(repli, { ignoreSearch: true }); if (p) return p; }
    prevenir(id, { t: 'manque', u: req.url });
    try { return await fetch(req); } catch (y) { return Response.error(); }
  }
}
/* Données à nom daté (data/trafic/2026-12-29/14.json.gz, …/2026/12.json) : hors ligne, la plus récente version gardée. */
async function plusRecent(req) {
  const u = new URL(req.url); if (!/\/data\//.test(u.pathname)) return null;
  const echap = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let change = false;
  const motif = u.pathname.split('/').map(seg => {
    let m = /^(\d{4}-\d{2}-\d{2})(.*)$/.exec(seg); if (m) { change = true; return '\\d{4}-\\d{2}-\\d{2}' + echap(m[2]); }
    m = /^(\d{2}|\d{4})(\..+)?$/.exec(seg); if (m) { change = true; return '\\d{' + m[1].length + '}' + echap(m[2] || ''); }
    return echap(seg);
  }).join('/');
  if (!change) return null;
  const re = new RegExp('^' + motif + '$'); let meilleur = null, cle = '', ou = null;
  for (const nom of [GARDE, DATA]) {
    const c = await caches.open(nom);
    for (const k of await c.keys()) { const p = new URL(k.url).pathname; if (re.test(p) && p > cle) { cle = p; meilleur = k; ou = c; } }
  }
  return meilleur ? ou.match(meilleur) : null;
}
const cacheDabord = (e, req, cache) => caches.match(req).then(r => r || fetch(req).then(n => { if (n && (n.ok || n.type === 'opaque')) { const c = n.clone(); e.waitUntil(caches.open(cache).then(x => x.put(req, c)).catch(() => {})); } return n; }));

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || req.headers.has('range')) return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    if (u.pathname.includes('/spotting/') || u.searchParams.has('cr-maj')) return;
    if (req.mode === 'navigate') {
      const p = u.pathname.replace(/^.*?\/cotes-et-routes\//, '/'), racine = /\/$|\/index\.html$/.test(p);
      return e.respondWith(reseauDabord(e, req, V, racine ? 'index.html' : 'hors-ligne.html'));
    }
    if (u.pathname.includes('/data/')) return e.respondWith(reseauDabord(e, req, DATA));
    return e.respondWith(reseauDabord(e, req, V));
  }
  if (/cdn\.jsdelivr\.net|unpkg\.com|fonts\.(googleapis|gstatic)\.com|upload\.wikimedia\.org|cdnjs\.cloudflare\.com/.test(u.hostname)) return e.respondWith(cacheDabord(e, req, EXT));
});

/* Messages de la page : date d'enregistrement de fichiers, version du service worker. */
self.addEventListener('message', e => {
  const m = e.data || {};
  if (m.t === 'quand') e.waitUntil(Promise.all((m.u || []).map(u => caches.match(u, { ignoreSearch: true }).then(r => r ? date(r) : 0))).then(l => e.source && e.source.postMessage({ t: 'quand', id: m.id, le: l })));
  if (m.t === 'version' && e.source) e.source.postMessage({ t: 'version', v: V });
  if (m.t === 'completer') e.waitUntil(completer(null));
  if (m.t === 'etat') e.waitUntil(etat().then(x => { if (e.source) e.source.postMessage(x); if (!x.pret) return completer(null).then(etat).then(y => e.source && e.source.postMessage(y)); }).catch(() => {}));
});
