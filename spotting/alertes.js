/* Radar spotting : « 🔔 Alertes » (30/12/2026, journée « Finition et vitesse », séance 2 ; nouveauté validée par Pablo).
   Les réglages faits sur le site (rubrique #alertes : A380, avions spéciaux, types et immatriculations choisis) s'appliquent aussi
   ici, autour de VOTRE position (rayon du radar) : bandeau en haut de l'écran et notification si acceptée, une fois par avion et
   par jour. Les avions rares restent signalés par rares-alerte.js (sauf si « avions rares » est décoché sur le site).
   Tout reste sur l'appareil (localStorage partagé avec le site : même adresse) ; la liste des alertes est commune. */
(function () {
  'use strict';
  function lire(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var SPECIAUX = { A337: 'Airbus BelugaXL', A3ST: 'Airbus Beluga', BLCF: 'Boeing 747 Dreamlifter', A124: 'Antonov An-124 Rouslan', A225: 'Antonov An-225',
    B74S: 'Boeing 747SP', B741: 'Boeing 747-100', B742: 'Boeing 747-200', B743: 'Boeing 747-300', DC10: 'McDonnell Douglas DC-10', IL62: 'Iliouchine Il-62',
    IL96: 'Iliouchine Il-96', T154: 'Tupolev Tu-154', T204: 'Tupolev Tu-204', DC87: 'Douglas DC-8', DC3: 'Douglas DC-3', CONI: 'Lockheed Constellation', B712: 'Boeing 717', L101: 'Lockheed TriStar' };
  function reglages() { return Object.assign({ actif: false, a380: true, rare: true, special: true, types: [], immats: [] }, lire('cr_alertes', {}) || {}); }
  window.CRAlertesSpot = {
    reglages: reglages,
    noter: function (x) { var J = lire('cr_alertes_journal', []) || []; x.src = 'radar'; x.t = Date.now(); J.unshift(x); ecrire('cr_alertes_journal', J.slice(0, 80)); }
  };
  function notifier(titre, corps, tag) {
    try {
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      var o = { body: corps, tag: tag };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(function (r) { r.showNotification(titre, o); }).catch(function () {});
      else new Notification(titre, o);
    } catch (e) {}
  }
  function bandeau(titre, corps, hex) {
    var b = document.getElementById('alSpot');
    if (!b) {
      var st = document.createElement('style');
      st.textContent = '#alSpot{position:fixed;left:8px;right:8px;top:8px;z-index:9999;background:#0E8F7E;color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 6px 24px rgba(0,0,0,.3);font:600 16px/1.35 system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-width:560px;margin:0 auto}' +
        '#alSpot button{min-height:44px;border-radius:99px;border:1px solid rgba(255,255,255,.7);background:rgba(255,255,255,.15);color:#fff;font:inherit;padding:6px 14px;cursor:pointer}#alSpot small{font-weight:400;display:block;opacity:.92}#alSpot .t{flex:1 1 100%;min-width:0;overflow-wrap:anywhere}#alSpot{box-sizing:border-box}';
      document.head.appendChild(st);
      b = document.createElement('div'); b.id = 'alSpot'; b.setAttribute('role', 'alert'); document.body.appendChild(b);
    }
    b.innerHTML = '<div class="t">🔔 ' + E(titre) + '<small>' + E(corps) + '</small></div><button type="button" data-al="voir">Voir la fiche</button><button type="button" data-al="x" aria-label="Fermer">✕</button>';
    b.onclick = function (e) {
      var k = e.target.closest && e.target.closest('[data-al]'); if (!k) return;
      b.remove();
      if (k.getAttribute('data-al') === 'voir') { var t = document.querySelector('#avions .av[data-hex="' + hex + '"] .t'); if (t) t.click(); }
    };
    clearTimeout(bandeau.t); bandeau.t = setTimeout(function () { var x = document.getElementById('alSpot'); if (x) x.remove(); }, 60000);
  }
  document.addEventListener('spotmaj', function () {
    var R = reglages(), S = window.SPOT; if (!R.actif || !S || !S.liste || !S.liste.length) return;
    var cle = 'cr_alertes_vu_' + new Date().toISOString().slice(0, 10), VU = lire(cle, {}) || {}, lv = lire('cr_spot_livrees', {}) || {}, ma = (lire('cr_spot_liste', []) || []).map(function (x) { return String(x).toUpperCase(); });
    var IM = (R.immats || []).map(function (x) { return String(x).toUpperCase().replace(/[\s-]/g, ''); });
    for (var i = 0; i < S.liste.length; i++) {
      var o = S.liste[i], a = o.a || {}, t = String(a.t || '').toUpperCase(), im = String(a.r || '').toUpperCase().replace(/\s/g, '');
      if (!a.hex || VU[a.hex]) continue;
      if (window.CRFlux && CRFlux.militaire && CRFlux.militaire(a)) continue;
      var L = [];
      if (R.a380 && t === 'A388') L.push('A380');
      if (R.special && SPECIAUX[t]) L.push('avion spécial : ' + SPECIAUX[t]);
      if (R.special && im && lv[im] && ma.indexOf(im) < 0) L.push('livrée spéciale : ' + lv[im]);
      if (t && (R.types || []).indexOf(t) >= 0 && ma.indexOf(t) < 0) L.push('type choisi : ' + t);   // déjà dans « Mes avions à voir » : le radar prévient lui-même
      if (im && IM.indexOf(im.replace(/-/g, '')) >= 0 && ma.indexOf(im) < 0) L.push('immatriculation choisie : ' + a.r);
      if (!L.length) continue;
      VU[a.hex] = 1; ecrire(cle, VU);
      var km = o.p && o.p.distanceKm != null ? Math.round(o.p.distanceKm) : null, id = String(a.flight || '').trim() || a.r || a.hex, nom = SPECIAUX[t] || a.desc || t;
      var corps = nom + ' · ' + id + (a.r && a.r !== id ? ' (' + a.r + ')' : '') + (km != null ? ' · à ' + km + ' km de vous' : '');
      window.CRAlertesSpot.noter({ hex: a.hex, id: id, r: a.r || '', ty: t, nom: nom, pq: L.join(' · '), km: km, ou: 'vous' });
      bandeau(L[0], corps, a.hex); notifier('🔔 ' + L[0], corps, 'cr-alerte-' + a.hex);
      return;
    }
  });
})();
