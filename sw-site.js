/* Cotes & Routes – service worker du site (v4, 30/12/2026, journée « Finition et vitesse » ; v3 du 29/12, « Application hors ligne »).
   v4 : la liste de base se COMPLÈTE TOUTE SEULE à chaque ouverture en ligne : quand index.html (lu sur le réseau) appelle un
        fichier design/ ou icones/ que le téléphone n'a pas encore (nouveau site-vNN.js, nouveau ?v=), il est gardé aussitôt,
        même si ce service worker n'a pas changé. Une application installée n'est donc jamais en retard d'une version.
   - En ligne : TOUJOURS la version la plus récente (réseau d'abord) ; si GitHub ne répond pas, est lent, renvoie une erreur
     ou un fichier de données vide/abîmé, on affiche la dernière bonne version (« jamais de panne visible »).
   - Hors ligne : l'application s'ouvre (accueil, menu, tous les fichiers design/ listés dans index.html), chaque page et
     donnée déjà consultée reste lisible (date « données du … » envoyée à la page), une page jamais vue affiche hors-ligne.html.
   - Liste de base GÉNÉRÉE AUTOMATIQUEMENT : à l'installation, le service worker lit index.html et garde tous les fichiers
     design/ et icones/ qu'il appelle (plus besoin de tenir la liste à jour à la main). BASE ci-dessous = minimum de secours.
   - Pages « gardées hors ligne » (bouton de design/site-v71.js) : cache GARDE, mis à jour à chaque passage en ligne.
   - Le radar spotting (spotting/) garde son propre service worker : rien n'est intercepté ici sous /spotting/. */
const V = 'cr-site-v4', DATA = 'cr-data-v1', EXT = 'cr-ext-v1', GARDE = 'cr-garde-v1', DELAI = 8000;
const BASE = ['./', 'index.html', 'hors-ligne.html', 'manifest.webmanifest', 'icones/icon-192.png', 'icones/icon-512.png', 'icones/icon-maskable-512.png', 'icones/apple-touch-icon.png', 'icones/favicon.svg', 'design/charge-vite.js', 'design/finition.css', 'design/finition.js', 'design/site-v71.js'];
const DONNEES_ACCUEIL = ['data/counter.json', 'data/calendrier-histoire.json', 'data/archive-config.json', 'data/faq/verifiees.json', 'data/officiel/wikidata-plus.json'];
const GROS = 25e6; // au-delà de 25 Mo, un fichier n'est pas recopié dans le téléphone

function listeIndex(html) {
  const vus = new Set(), re = /(?:src|href)\s*=\s*["']((?:design|icones)\/[^"'#]+)["']/g; let m;
  while ((m = re.exec(html))) vus.add(m[1]);
  return [...vus];
}
async function installer() {
  const c = await caches.open(V);
  let liste = BASE.slice();
  try {
    const r = await fetch('index.html', { cache: 'no-store' });
    if (r.ok) { const t = await r.clone().text(); await c.put('index.html', await tamponner(r)); liste = liste.concat(listeIndex(t)); }
  } catch (x) {}
  liste = [...new Set(liste)];
  await Promise.all(liste.map(u => fetch(u, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put(u, await tamponner(r)); }).catch(() => {})));
  const d = await caches.open(DATA);
  await Promise.all(DONNEES_ACCUEIL.map(u => d.match(u).then(x => x || fetch(u).then(async r => { if (r.ok) await d.put(u, await tamponner(r)); })).catch(() => {})));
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

/* v4 : après chaque index.html frais, garder les fichiers de l'application qui manquent encore (au plus une fois par 5 min). */
let dernierComplement = 0;
async function completer(r) {
  const t = Date.now(); if (t - dernierComplement < 5 * 60e3) return; dernierComplement = t;
  try {
    const html = await r.text(), c = await caches.open(V), liste = [...new Set(BASE.concat(listeIndex(html)))];
    const manque = [];
    for (const u of liste) if (!(await c.match(u))) manque.push(u);
    for (let i = 0; i < manque.length; i += 6) await Promise.all(manque.slice(i, i + 6).map(u => fetch(u, { cache: 'no-cache' }).then(async x => { if (x.ok) await c.put(u, await tamponner(x)); }).catch(() => {})));
  } catch (x) {}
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
    if (repli === 'hors-ligne.html' && req.mode === 'navigate' && !/hors-ligne\.html$/.test(new URL(req.url).pathname)) return Response.redirect(new URL('hors-ligne.html?de=' + encodeURIComponent(req.url), self.registration.scope).href, 302);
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
});
