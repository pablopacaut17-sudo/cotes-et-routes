/* Radar spotting : avions déplacés en douceur sur la carte (21/12/2026, demande de Pablo du 15/12).
   Les marqueurs sont gardés d'une mise à jour à l'autre (au lieu d'être tous effacés puis recréés) et avancent chaque seconde
   selon leur cap et leur vitesse (extrapolation, spotting/flux.js). Toucher un avion ouvre sa fiche (comme dans la liste).
   30/12/2026 « Radar rapide » : seuls les avions visibles sur la carte sont déplacés (pas ceux hors de l'écran, ni quand
   l'onglet Radar est caché) ; le cap tourne l'icône sans la recréer ; avions de la photographie mondiale en semi-transparent ;
   bandeau « Peu d'antennes ici » (SPOT_COUV). */
(function () {
  'use strict';
  var M = {}, ETQ = {}, minu = null, carte = null, zone = null;
  var PATH = 'M12 2c.8 0 1.2.9 1.2 2v5.2l8 4.6v2l-8-2.4v4.8l2.2 1.6v1.5L12 20.5l-3.4.8v-1.5l2.2-1.6v-4.8l-8 2.4v-2l8-4.6V4c0-1.1.4-2 1.2-2z';
  function icone(o) {
    return L.divIcon({ className: 'pl' + (o.i.interessant ? ' pi' : '') + (o._cg ? ' pc' : '') + (o.a._monde ? ' pm' : ''), iconSize: [44, 44], iconAnchor: [22, 22],
      html: '<svg viewBox="0 0 24 24" width="28" height="28" style="transform:rotate(' + (o.a.track || 0) + 'deg)"><path d="' + PATH + '"/></svg>' + (o._etq ? '<span class="plc">' + String(o._etq).replace(/[&<>"]/g, '') + '</span>' : '') });
  }
  function tourner(m, cap) {
    cap = Math.round(cap || 0); if (m.cap === cap) return; m.cap = cap;
    var el = m.mk.getElement(), s = el && el.querySelector('svg'); if (s) s.style.transform = 'rotate(' + cap + 'deg)';
  }
  function ouvrir(hex) {
    var c = document.querySelector('#avions .av[data-hex="' + hex + '"] .t');
    if (c) c.click();
  }
  function visibleCarte() { var r = document.getElementById('radar'); return !document.hidden && (!r || r.classList.contains('actif')); }
  function majZone() { zone = carte ? carte.getBounds().pad(0.25) : null; }
  function bouger() {
    if (!carte || !visibleCarte()) return;
    var now = Date.now();
    for (var h in M) {
      var m = M[h], p = CRFlux.extrapoler(m.a, now, 90);
      if (zone && !zone.contains(p) && !m.dedans) continue;   // hors de l'écran : pas déplacé
      m.dedans = !zone || zone.contains(p);
      m.mk.setLatLng(p);
    }
  }
  var dern = null;
  window.SPOT_REDESSINER = function () { ETQ = {}; if (dern) window.SPOT_DESSINER(dern[0], dern[1], dern[2]); };  // noms recalculés (compagnies chargées)
  window.SPOT_DESSINER = function (v, g, S0) {
    dern = [v, g, S0];
    if (carte !== v) { carte = v; v.on('moveend zoomend', function () { majZone(); bouger(); }); }
    majZone();
    var C = window.SPOT_CARGO, S = S0.filter(function (o) { o._cg = !!(C && C.est(o.a)); return !(C && C.seul() && !o._cg); });  // 29/12 : vols cargo (spotting/cargo.js)
    var vus = {}, now = Date.now();
    // 29/12 : nom de la compagnie à côté de l'avion (spotting/fiche-vol.js), seulement s'il y a peu d'avions (lisible)
    var FV = window.CRFicheVol, etq = FV && FV.etiquettesActives && FV.etiquettesActives() && S.length <= 90;
    S.forEach(function (o) {
      var h = o.a.hex; vus[h] = 1;
      if (etq) { var ke = h + '|' + (o.a.flight || ''), e = ETQ[ke]; if (!e) { e = FV.cie(o.a).court || ''; if (e) ETQ[ke] = e; } o._etq = e; } else o._etq = '';   // calculé une fois par avion
      var m = M[h], cleI = (o.i.interessant ? 1 : 0) + (o._cg ? 'c' : '') + (o.a._monde ? 'm' : '') + ':' + (o._etq || ''), p = CRFlux.extrapoler(o.a, now, 90);
      if (!m) {
        m = M[h] = { mk: L.marker(p, { icon: icone(o), keyboard: false }).addTo(g), cle: cleI, cap: Math.round(o.a.track || 0) };
        m.mk.on('click', function () { ouvrir(h); });
      } else if (m.cle !== cleI) { m.mk.setIcon(icone(o)); m.cle = cleI; m.cap = Math.round(o.a.track || 0); }
      else tourner(m, o.a.track);
      m.a = o.a;
      var dedans = !zone || zone.contains(p);
      if (dedans || m.dedans) m.mk.setLatLng(p);
      m.dedans = dedans;
      var t = [o.a.r || o.a.hex, (o.a.flight || '').trim(), typeof o.a.alt_baro === 'number' ? Math.round(o.a.alt_baro * 0.3048) + ' m' : ''].filter(Boolean).join(' · ');
      if (m.titre !== t) { m.titre = t; m.mk.options.title = t; var el = m.mk.getElement(); if (el) { el.setAttribute('title', t); el.setAttribute('aria-label', t); } }
    });
    for (var h in M) if (!vus[h]) { g.removeLayer(M[h].mk); delete M[h]; }
    if (!minu) minu = setInterval(bouger, 1000);
  };

  /* 30/12 : bandeau de couverture (peu d'antennes / photographie mondiale en attendant le direct) */
  window.SPOT_COUV = function (r) {
    var b = document.getElementById('couv');
    if (!b) {
      b = document.createElement('p'); b.id = 'couv'; b.setAttribute('role', 'status');
      var cb = document.querySelector('.carteBox'); if (!cb) return; cb.parentNode.insertBefore(b, cb);
    }
    var c = r && r.couverture, txt = '', l = r && r.lieu;
    /* 31/12 « Radar rapide 2 » : Chine continentale (antennes ADS-B amateurs interdites : direct presque nul) */
    var chine = l && l.lat > 18 && l.lat < 54 && l.lon > 73 && l.lon < 135 && !(l.lat > 21.8 && l.lat < 25.5 && l.lon > 119.8 && l.lon < 122.2) && !(l.lat > 22.1 && l.lat < 22.6 && l.lon > 113.8 && l.lon < 114.5);
    if (c && r.provisoire) txt = '⏳ Avions de la photographie mondiale d’il y a ' + c.age + ' min (déplacés selon cap et vitesse), en attendant le direct…';
    else if (c && c.faible && c.direct) txt = '📡 Peu ou pas d’antennes ici : ' + c.direct + ' avion' + (c.direct > 1 ? 's' : '') + ' en direct + ' + c.monde + ' avion' + (c.monde > 1 ? 's' : '') + ' de la photographie mondiale d’il y a ' + c.age + ' min (positions estimées selon cap et vitesse, en transparence).';
    else if (c && c.faible) txt = '📡 Peu ou pas d’antennes ici : avions de la photographie mondiale d’il y a ' + c.age + ' min (positions estimées selon cap et vitesse)' + (c.monde ? '' : ' — aucun avion connu dans ce rayon pour le moment') + '.';
    if (chine && (txt || (r && r.avions && r.avions.length < 15))) txt = (txt || '📡 Peu ou pas d’antennes ici.') + ' En Chine, les antennes ADS-B amateurs sont interdites : le direct y est très limité, beaucoup d’avions manquent ou sont en retard.';
    b.textContent = txt; b.style.display = txt ? '' : 'none';
  };

  var st = document.createElement('style');
  st.textContent = '.pl{background:none;border:0;display:flex!important;align-items:center;justify-content:center;cursor:pointer}.pl svg{transition:transform .4s}.pl.pm{opacity:.6}'
    + '#couv{margin:0 0 8px;padding:8px 10px;border-radius:10px;background:#FFF4D6;color:#5A4300;border:1px solid #E8C35A;font-size:.85rem;line-height:1.35}@media (prefers-color-scheme:dark){#couv{background:#2B2410;color:#F3DC9A;border-color:#6B5520}}';
  document.head.appendChild(st);
})();
