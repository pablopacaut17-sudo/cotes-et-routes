/* Radar spotting : avions déplacés en douceur sur la carte (21/12/2026, demande de Pablo du 15/12).
   Les marqueurs sont gardés d'une mise à jour à l'autre (au lieu d'être tous effacés puis recréés) et avancent chaque seconde
   selon leur cap et leur vitesse (extrapolation, spotting/flux.js). Toucher un avion ouvre sa fiche (comme dans la liste). */
(function () {
  'use strict';
  var M = {}, liste = [], minu = null, carte = null;
  var PATH = 'M12 2c.8 0 1.2.9 1.2 2v5.2l8 4.6v2l-8-2.4v4.8l2.2 1.6v1.5L12 20.5l-3.4.8v-1.5l2.2-1.6v-4.8l-8 2.4v-2l8-4.6V4c0-1.1.4-2 1.2-2z';
  function icone(o) {
    return L.divIcon({ className: 'pl' + (o.i.interessant ? ' pi' : '') + (o._cg ? ' pc' : ''), iconSize: [44, 44], iconAnchor: [22, 22],
      html: '<svg viewBox="0 0 24 24" width="28" height="28" style="transform:rotate(' + (o.a.track || 0) + 'deg)"><path d="' + PATH + '"/></svg>' + (o._etq ? '<span class="plc">' + String(o._etq).replace(/[&<>"]/g, '') + '</span>' : '') });
  }
  function ouvrir(hex) {
    var c = document.querySelector('#avions .av[data-hex="' + hex + '"] .t');
    if (c) c.click();
  }
  function bouger() {
    if (document.hidden) return;
    var now = Date.now();
    Object.keys(M).forEach(function (h) { var m = M[h]; m.mk.setLatLng(CRFlux.extrapoler(m.a, now, 90)); });
  }
  var dern = null;
  window.SPOT_REDESSINER = function () { if (dern) window.SPOT_DESSINER(dern[0], dern[1], dern[2]); };
  window.SPOT_DESSINER = function (v, g, S0) {
    dern = [v, g, S0];
    var C = window.SPOT_CARGO, S = S0.filter(function (o) { o._cg = !!(C && C.est(o.a)); return !(C && C.seul() && !o._cg); });  // 29/12 : vols cargo (spotting/cargo.js)
    carte = v; liste = S; var vus = {};
    // 29/12 : nom de la compagnie à côté de l'avion (spotting/fiche-vol.js), seulement s'il y a peu d'avions (lisible)
    var FV = window.CRFicheVol, etq = FV && FV.etiquettesActives() && S.length <= 90;
    S.forEach(function (o) { o._etq = etq ? FV.cie(o.a).court : ''; });
    S.forEach(function (o) {
      var h = o.a.hex; vus[h] = 1;
      var m = M[h], cleI = (o.i.interessant ? 1 : 0) + (o._cg ? 'c' : '') + ':' + Math.round((o.a.track || 0) / 5) + ':' + (o._etq || '');
      if (!m) {
        m = M[h] = { mk: L.marker(CRFlux.extrapoler(o.a, Date.now(), 90), { icon: icone(o), keyboard: false }).addTo(g), cle: cleI };
        m.mk.on('click', function () { ouvrir(h); });
      } else if (m.cle !== cleI) { m.mk.setIcon(icone(o)); m.cle = cleI; }
      m.a = o.a;
      m.mk.setLatLng(CRFlux.extrapoler(o.a, Date.now(), 90));
      var t = [o.a.r || o.a.hex, (o.a.flight || '').trim(), typeof o.a.alt_baro === 'number' ? Math.round(o.a.alt_baro * 0.3048) + ' m' : ''].filter(Boolean).join(' · ');
      if (m.titre !== t) { m.titre = t; m.mk.options.title = t; var el = m.mk.getElement(); if (el) { el.setAttribute('title', t); el.setAttribute('aria-label', t); } }
    });
    Object.keys(M).forEach(function (h) { if (!vus[h]) { g.removeLayer(M[h].mk); delete M[h]; } });
    if (!minu) minu = setInterval(bouger, 1000);
  };
  var st = document.createElement('style');
  st.textContent = '.pl{background:none;border:0;display:flex!important;align-items:center;justify-content:center;cursor:pointer}.pl svg{transition:transform .4s}';
  document.head.appendChild(st);
})();
