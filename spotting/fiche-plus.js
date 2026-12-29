/* Radar spotting : fiche complète d'un avion (comme la carte en direct du site) et nom de la compagnie à côté de chaque
   avion sur la carte (29/12/2026, demande de Pablo du 25/12 « Trafic en direct comme Flightradar »). Moteur : spotting/fiche-vol.js.
   La fiche d'origine du radar (distance, passage au plus près, raisons « intéressant ») reste en dessous, dans « Détails spotting ». */
(function () {
  'use strict';
  var F = window.CRFicheVol; if (!F) return;
  var $ = function (i) { return document.getElementById(i); };
  var ouvert = null;
  function trouver(hex) { var S = window.SPOT; if (!S || !S.liste) return null; for (var i = 0; i < S.liste.length; i++) if (S.liste[i].a.hex === hex) return S.liste[i].a; return null; }
  function fermer() { var f = $('fiche'); if (f) f.style.display = 'none'; ouvert = null; }
  function habiller(hex) {
    var f = $('fiche'), box = f && f.querySelector('.fbox'), a = trouver(hex); if (!box || !a) return;
    if (box.querySelector('.fv-sp')) return;
    var orig = document.createElement('details'); orig.className = 'fv-orig';
    orig.innerHTML = '<summary style="min-height:44px;display:flex;align-items:center;font-weight:700;cursor:pointer">Détails spotting : distance, passage au plus près, rareté</summary>';
    while (box.firstChild) orig.appendChild(box.firstChild);
    var z = document.createElement('div'); z.className = 'fv-sp';
    box.appendChild(z); box.appendChild(orig);
    var ff = orig.querySelector('#ffermer'); if (ff) ff.style.display = 'none';
    ouvert = hex;
    F.remplir(z, a, { cur: function () { return ouvert === hex ? (trouver(hex) || a) : null; }, fermer: fermer });
    f.scrollTop = 0;
  }
  // un toucher sur la liste ou sur la carte passe par « .av .t » : la fiche d'origine est construite, puis habillée
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('#avions .av .t'); if (!t) return;
    var hex = t.parentNode.dataset.hex; setTimeout(function () { habiller(hex); }, 0);
  });
  var fi = $('fiche'); if (fi) fi.addEventListener('click', function (e) { if (e.target === fi) fermer(); });
  document.addEventListener('spotmaj', function () {
    var S = window.SPOT; if (!S || !S.liste) return;
    F.echantillonner(S.liste.map(function (o) { return o.a; }));
    var f = $('fiche');
    if (ouvert && f && f.style.display !== 'none') { var a = trouver(ouvert), z = f.querySelector('.fv-sp'); if (a && z) F.remplir(z, a, { maj: true, cur: function () { return trouver(ouvert); }, fermer: fermer }); }
  });
  // réglage « Noms des compagnies sur la carte »
  var cb = document.querySelector('.carteBox');
  if (cb && !$('fvEtq')) {
    var b = document.createElement('button'); b.type = 'button'; b.id = 'fvEtq'; b.className = 'btn';
    b.style.cssText = 'min-height:44px;width:100%;margin:0 0 8px;background:var(--surface);color:var(--ink);border:1px solid var(--line)';
    var maj = function () { var on = F.etiquettesActives(); b.textContent = on ? '🏷️ Noms des compagnies sur la carte : affichés' : '🏷️ Noms des compagnies sur la carte : masqués'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
    b.onclick = function () { F.basculer(); maj(); if (window.SPOT_REDESSINER) SPOT_REDESSINER(); };
    maj(); cb.after(b);
  }
  F.chargerCies().then(function () { if (window.SPOT_REDESSINER) SPOT_REDESSINER(); });
  var st = document.createElement('style');
  st.textContent = '.pl{position:relative}.pl .plc{position:absolute;left:34px;top:14px;white-space:nowrap;pointer-events:none;font:600 11px/15px system-ui,sans-serif;padding:0 5px;border-radius:4px;background:rgba(255,255,255,.9);color:#13202B;border:1px solid rgba(19,32,43,.3)}'
    + '#fiche .fv-sp{margin-bottom:8px}#fiche .fv-h{background:var(--surface)}';
  document.head.appendChild(st);
})();
