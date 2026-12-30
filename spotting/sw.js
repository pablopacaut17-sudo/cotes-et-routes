/* Version 82 (30/12/2026) : « Radar rapide » : une seule copie par fichier (le ?v= est ignoré dans le cache, plus d'anciennes versions mélangées), réseau d'abord pour la page et les scripts, anciens caches supprimés à l'activation. Version 81 (30/12/2026) : alertes A380, avions spéciaux, types et immatriculations choisis sur le site (#alertes), autour de vous (alertes.js). Version 80 (30/12/2026) : carte des aéroports de chaque avion (fiche-vol.js ?v=9). Version 79 (30/12/2026) : alerte « ✨ Avion rare près de vous » (rares-alerte.js). Version 78 (29/12/2026) : heures de vol et aéroports de chaque avion, année par année (fiche-vol.js). Version 77 (29/12/2026) : avions rares signalés dans la fiche (fiche-vol.js). Version 76 (29/12/2026) : la vie de chaque avion depuis 2023 dans sa fiche (fiche-vol.js). Version 75 (29/12/2026) : liens vers les fiches aéroport depuis la fiche d'un avion. Version 74 (29/12/2026) : fiche complète d'un avion et noms des compagnies sur la carte (fiche-vol.js, fiche-plus.js). Version 72 (29/12/2026) : vols cargo (cargo.js). Version 71 : le radar s'ouvre aussi hors connexion (page et scripts gardés, réseau d'abord). */
/* Service worker du radar spotting : notifications Android + installation sur l'écran d'accueil + ouverture hors ligne.
   Les positions des avions (sources externes) ne sont jamais gardées : sans réseau, le radar s'ouvre et le dit. */
var CACHE = 'spotting-v82';
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(['./', 'index.html'].map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (n) { return /^spotting-v/.test(n) && n !== CACHE; }).map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request; if (r.method !== 'GET' || r.headers.has('range')) return;
  var u = new URL(r.url);
  var local = u.origin === location.origin && u.pathname.indexOf('/spotting/') >= 0;
  var lib = /unpkg\.com|fonts\.(googleapis|gstatic)\.com/.test(u.hostname);
  if (!local && !lib) return;
  if (lib) {
    e.respondWith(caches.match(r).then(function (x) { return x || fetch(r).then(function (n) { if (n && (n.ok || n.type === 'opaque')) { var c = n.clone(); caches.open(CACHE).then(function (k) { k.put(r, c); }); } return n; }); }));
    return;
  }
  var cle = u.origin + u.pathname; // une seule copie par fichier, quelle que soit la version demandée (?v=)
  e.respondWith(fetch(r).then(function (n) {
    if (n && n.ok) { var c = n.clone(); e.waitUntil(caches.open(CACHE).then(function (k) { return k.put(cle, c); }).catch(function () {})); }
    return n;
  }).catch(function () {
    return caches.match(r, { ignoreSearch: true }).then(function (x) {
      return x || (r.mode === 'navigate' ? caches.match('index.html', { ignoreSearch: true }) : null) || Response.error();
    }).then(function (x) { return x || Response.error(); });
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (l) {
    for (var i = 0; i < l.length; i++) if ('focus' in l[i]) return l[i].focus();
    return self.clients.openWindow('./');
  }));
});
