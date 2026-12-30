/* Cotes & Routes – fiches f/ : bouton « 📥 Garder hors ligne » (30/12/2026, séance « Réparation hors ligne »).
   La fiche est déjà gardée quand on l'ouvre (service worker) ; le bouton la met en plus dans les « pages gardées »
   (cache cr-garde-v1, jamais effacé par les pages vues, mis à jour à chaque passage en ligne) avec sa photo,
   et confirme « Gardée hors ligne ✓ ». Liste partagée avec design/site-v71.js (clé cr-garde-liste). */
(function () {
  'use strict';
  if (!('caches' in window) || !window.isSecureContext) return;
  var CLE = 'cr-garde-liste', id = 'fiche:' + location.pathname.split('/').pop().replace(/\.html$/, '');
  function lire() { try { return JSON.parse(localStorage.getItem(CLE) || '[]') || []; } catch (e) { return []; } }
  function ecrire(l) { try { localStorage.setItem(CLE, JSON.stringify(l.slice(0, 200))); } catch (e) {} }
  var h1 = document.querySelector('h1'); if (!h1) return;
  var b = document.createElement('button'); b.type = 'button';
  b.style.cssText = 'display:inline-flex;align-items:center;min-height:44px;margin:4px 0 12px;padding:8px 14px;border-radius:12px;border:1.5px solid #1B6FD1;background:transparent;color:inherit;font:700 .92rem system-ui,-apple-system,Arial,sans-serif;cursor:pointer';
  function maj() { var x = lire().some(function (e) { return e.id === id; }); b.textContent = x ? '✅ Gardée hors ligne ✓' : '📥 Garder hors ligne'; b.style.borderColor = x ? '#2E7D4F' : '#1B6FD1'; b.disabled = false; }
  b.onclick = function () {
    b.disabled = true; b.textContent = '⏳ Enregistrement…';
    var urls = [location.href.split('#')[0]];
    document.querySelectorAll('img[src]').forEach(function (i, n) { if (n < 3) urls.push(i.currentSrc || i.src); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    caches.open('cr-garde-v1').then(function (c) {
      return Promise.all(urls.map(function (u) {
        var ext = new URL(u).origin !== location.origin;
        return fetch(u, ext ? { mode: 'no-cors' } : {}).catch(function () { return caches.match(u, { ignoreSearch: true }); })
          .then(function (r) { return r && (r.ok || r.type === 'opaque') ? c.put(u, r).then(function () { return 1; }) : 0; }).catch(function () { return 0; });
      }));
    }).then(function (t) {
      if (!t[0]) { b.disabled = false; b.textContent = '⚠️ Pas de réseau : réessayez'; return; }
      var l = lire().filter(function (e) { return e.id !== id; });
      l.unshift({ id: id, type: 'fiche', k: id, titre: 'Fiche : ' + h1.textContent.trim().slice(0, 80), url: urls[0], urls: urls.filter(function (u, i) { return t[i]; }), octets: 0, le: Date.now() });
      ecrire(l); maj();
    });
  };
  maj();
  h1.insertAdjacentElement('afterend', b);
})();
