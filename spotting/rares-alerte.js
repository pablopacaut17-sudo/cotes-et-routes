/* Radar spotting : alerte « ✨ Avion rare près de vous » (30/12/2026, chantier « Battre Flightradar » : avions rares).
   Un type civil vu seulement 1 à 10 jours sur les 60 derniers de nos archives (data/aeroports/records.json → peu_vus,
   via CRFicheVol.rare) qui apparaît dans le radar déclenche un bandeau en haut de l'écran (une fois par avion et par jour),
   et, si l'utilisateur l'a accepté, une notification du téléphone. Toucher le bandeau ouvre la fiche de l'avion. */
(function () {
  'use strict';
  var F = window.CRFicheVol; if (!F || !F.rare) return;
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var CLE = 'cr_rares_vus_' + new Date().toISOString().slice(0, 10), VU = {};
  try { VU = JSON.parse(sessionStorage.getItem(CLE) || localStorage.getItem(CLE) || '{}') || {}; } catch (e) {}
  function garder() { try { localStorage.setItem(CLE, JSON.stringify(VU)); } catch (e) {} }
  var st = document.createElement('style');
  st.textContent = '#raAlerte{position:fixed;left:8px;right:8px;top:8px;z-index:9999;background:#7A5AE0;color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 6px 24px rgba(0,0,0,.3);font:600 15px/1.35 system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-width:560px;margin:0 auto}' +
    '#raAlerte button{min-height:44px;border-radius:99px;border:1px solid rgba(255,255,255,.7);background:rgba(255,255,255,.15);color:#fff;font:inherit;padding:6px 14px;cursor:pointer}#raAlerte small{font-weight:400;opacity:.9;display:block}#raAlerte .ra-t{flex:1 1 200px}';
  document.head.appendChild(st);
  function ouvrir(hex) { var t = document.querySelector('#avions .av[data-hex="' + hex + '"] .t'); if (t) t.click(); }
  function notifier(titre, corps) {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
      if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(function (r) { r.showNotification(titre, { body: corps, tag: 'avion-rare' }); }).catch(function () {});
      else new Notification(titre, { body: corps });
    } catch (e) {}
  }
  function bandeau(a, r, km) {
    var b = $('raAlerte'); if (!b) { b = document.createElement('div'); b.id = 'raAlerte'; b.setAttribute('role', 'alert'); document.body.appendChild(b); }
    var nom = r[0] || a.t, id = (a.flight || '').trim() || a.r || a.hex;
    b.innerHTML = '<div class="ra-t">✨ Avion rare près de vous : ' + E(nom) + '<small>' + E(id) + (a.r && a.r !== id ? ' · ' + E(a.r) : '') + (km != null ? ' · à ' + Math.round(km) + ' km' : '') + ' · type vu ' + r[1] + ' jour' + (r[1] > 1 ? 's' : '') + ' sur 60 dans nos archives</small></div>' +
      '<button type="button" data-ra="voir">Voir la fiche</button>' + ('Notification' in window && Notification.permission === 'default' ? '<button type="button" data-ra="notif">🔔 Prévenir aussi écran éteint</button>' : '') + '<button type="button" data-ra="x" aria-label="Fermer">✕</button>';
    b.onclick = function (e) {
      var k = e.target.closest && e.target.closest('[data-ra]'); if (!k) return;
      var v = k.getAttribute('data-ra');
      if (v === 'voir') { b.remove(); ouvrir(a.hex); }
      else if (v === 'notif') { try { Notification.requestPermission().then(function () { k.remove(); }); } catch (x) {} }
      else b.remove();
    };
    clearTimeout(bandeau.t); bandeau.t = setTimeout(function () { var x = $('raAlerte'); if (x) x.remove(); }, 60000);
    notifier('✨ Avion rare près de vous : ' + nom, id + (km != null ? ' · à ' + Math.round(km) + ' km' : ''));
  }
  document.addEventListener('spotmaj', function () {
    var S = window.SPOT; if (!S || !S.liste || !S.liste.length) return;
    var AL = window.CRAlertesSpot ? window.CRAlertesSpot.reglages() : null; if (AL && AL.rare === false) return; // 30/12 : « avions rares » décoché dans #alertes
    F.chargerRares().then(function () {
      for (var i = 0; i < S.liste.length; i++) {
        var o = S.liste[i], a = o.a || {}, r = F.rare(a);
        if (!r || !a.hex || VU[a.hex]) continue;
        VU[a.hex] = 1; garder();
        bandeau(a, r, o.p && o.p.distanceKm);
        if (window.CRAlertesSpot) { var id = (a.flight || '').trim() || a.r || a.hex; window.CRAlertesSpot.noter({ hex: a.hex, id: id, r: a.r || '', ty: a.t || '', nom: r[0] || a.t, pq: 'avion rare : ' + (r[0] || a.t) + ' (vu ' + r[1] + ' j sur 60)', km: o.p && o.p.distanceKm != null ? Math.round(o.p.distanceKm) : null, ou: 'vous' }); }
        return;
      }
    }).catch(function () {});
  });
  window.CRRaresAlerte = { tester: function (a, r) { bandeau(a, r || ['Iliouchine Il-62', 3], 12); } };
})();
