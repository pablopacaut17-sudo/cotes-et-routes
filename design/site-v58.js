/* Cotes & Routes : confort de lecture (design/site-v58.js, 09/12/2026, séance « confort de lecture », demande de Pablo du 08/12).
   Chargé EN PREMIER (avant site-v16.js), sans « defer », pour pouvoir ordonner les téléchargements dès le début.
   1. Chargement plus rapide : les gros fichiers de données (≈ 5 Mo compressés : opensky, statistiques des vols, Wikidata,
      lignes, Eurostat, annuaire des aéroports, etc.) ne partent plus pendant l'affichage de la page : ils attendent que la page
      soit affichée et ses scripts prêts (événement « load »), puis partent aussitôt. Dès que le lecteur touche la recherche,
      change de rubrique ou touche l'écran, ils partent immédiatement. Rien n'est supprimé : toutes les données arrivent comme avant.
      Mode « économie de données » du téléphone (ou réseau 2G/3G) : les gros fichiers attendent le premier geste du lecteur.
   2. Lecture sur téléphone : petits textes portés à 14 px minimum, notes à 15 px, interlignage plus aéré, boutons et
      pastilles d'au moins 44 px de haut, cases à cocher plus grandes, contrastes renforcés (pastilles vertes, liens des familles).
   3. Accès direct aux rubriques les plus utiles sous la recherche de l'accueil. */
(function () {
  'use strict';
  /* ---------- 1. Ordonnancement des téléchargements ---------- */
  var nf = window.fetch ? window.fetch.bind(window) : null;
  var LOURD = /\/data\/(opensky|flights\/stats|flights\/\d{4}-\d\d-\d\d|wikidata|routes|eurostat|airports|airports-plus|icao24-type|osm-airports|news\/index|cities|types-all|fleet|eurocontrol|climate|engine-emissions|noise|weather|bts|accidents\/\d{4}|faq\/\d{4}|calendrier-histoire|officiel\/(retards-europe|wikidata-plus|consignes-faa|difficultes-faa|popularite))(\/|\.|$)/;
  var libre = false, file = [];
  var c = navigator.connection || {};
  var econome = !!(c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || ''));
  function liberer() {
    if (libre) return; libre = true;
    var f = file; file = [];
    f.forEach(function (x) { x(); });
  }
  window.CR_LIBERER_DONNEES = liberer;
  if (nf) {
    window.fetch = function (r, o) {
      if (libre) return nf(r, o);
      var u = '';
      try { u = new URL(typeof r === 'string' ? r : (r && r.url) || '', location.href); } catch (e) { return nf(r, o); }
      if (u.origin !== location.origin || !LOURD.test(u.pathname)) return nf(r, o);
      return new Promise(function (ok) { file.push(function () { ok(nf(r, o)); }); });
    };
    var geste = function () { liberer(); };
    ['pointerdown', 'keydown', 'touchstart', 'hashchange', 'focusin'].forEach(function (t) { addEventListener(t, geste, { once: true, passive: true, capture: true }); });
    if (!econome) {
      var apres = function () { setTimeout(liberer, 150); };
      if (document.readyState === 'complete') apres(); else addEventListener('load', apres);
      setTimeout(liberer, 15000); // filet de sécurité
    }
  }
  /* ---------- 2. Lecture et boutons ---------- */
  var css = [
    '.v27-bdg.maj{background:#1E7A47}',
    '.v27-fam h3 a{color:color-mix(in srgb,var(--c) 72%,#000)}',
    ':root[data-theme="dark"] .v27-fam h3 a{color:color-mix(in srgb,var(--c) 70%,#fff)}',
    '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .v27-fam h3 a{color:color-mix(in srgb,var(--c) 70%,#fff)}}',
    '.v58-raccourcis{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 4px;padding:0;list-style:none;max-width:100%;min-width:0}',
    '.hero>div{min-width:0}',
    '#v58Racc{order:0}',
    '.hero .v58-raccourcis a{color:#fff;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.3)}',
    '.hero .v58-titre{color:#C9D5E0}',
    '.v58-raccourcis a{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:6px 14px;border-radius:99px;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);text-decoration:none;font-weight:600;font-size:.95rem}',
    '.v58-raccourcis a:hover,.v58-raccourcis a:focus-visible{border-color:var(--amber)}',
    '.v27-tiles span,.figs>div small,.figs span{font-size:max(14px,.85em)}',
    '.v58-titre{margin:14px 0 0;font-size:.95rem;font-weight:700;color:var(--muted)}',
    '@media (max-width:700px){',
    ' body{line-height:1.6}',
    ' section[data-view] p,section[data-view] li{line-height:1.6}',
    ' .note{font-size:max(15px,.92rem)!important;line-height:1.55}',
    ' small,.figs span,.figs>div small,.eco-kpis span,.v27-tiles span,.v27-fam li small,.fr,.cr-lk{font-size:max(14px,.85em)!important}',
    ' .cr-pct{font-size:13px!important}',
    ' .v27-bdg{font-size:12px!important}',
    ' section[data-view] code{font-size:max(14px,.85em)}',
    ' table{font-size:max(15px,.92rem)}',
    ' td,th{padding-top:8px;padding-bottom:8px}',
    ' .v58-raccourcis{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;padding-bottom:4px;scrollbar-width:none}',
    ' .v58-raccourcis a{flex:none}',
    '}',
    '@media (pointer:coarse){',
    ' .chip,.cr-btn,button.theme,.v27-star,.v27-heroTabs button,.v26-vois a,.v27-reprendre a,.controls select,.controls input[type=search],.controls input[type=text],section[data-view] select,section[data-view] input[type=search],section[data-view] input[type=text]{min-height:44px}',
    ' section[data-view] button:not(.cr-lk):not(.v27-share),header button,section[data-view] input:not([type=checkbox]):not([type=radio]):not([type=range]){min-height:44px}',
    ' .chip{padding:8px 14px}',
    ' .v27-heroTabs button,.v27-reprendre a,.v26-vois a{display:inline-flex;align-items:center}',
    ' .v27-star{padding:8px 14px}',
    ' td .cr-lk,li .cr-lk,p .cr-lk{padding:.4em .15em}',
    ' input[type=checkbox],input[type=radio]{width:22px;height:22px}',
    ' summary{min-height:44px;display:flex;align-items:center}',
    '}'
  ].join('\n');
  function styler() {
    if (document.getElementById('v58Css')) return;
    var s = document.createElement('style'); s.id = 'v58Css'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  styler();
  /* ---------- 3. Raccourcis vers les rubriques les plus utiles ---------- */
  var R = [['archives', '🗂️', 'Archives des vols'], ['direct', '📡', 'Carte en direct'], ['aeroport', '🛫', 'Fiche aéroport'],
    ['immat', '🔎', 'Un avion (immatriculation)'], ['vols', '🕒', 'Vols du jour'], ['meteo', '🌦️', 'Météo des aéroports'], ['plan', '🗺️', 'Toutes les rubriques']];
  function raccourcis() {
    var s = document.querySelector('section[data-view="accueil"]');
    if (!s || document.getElementById('v58Racc')) return;
    var b = s.querySelector('.bigsearch'); if (!b) return;
    var ok = R.filter(function (x) { return document.querySelector('section[data-view="' + x[0] + '"]'); });
    if (!ok.length) return;
    var t = document.createElement('p'); t.className = 'v58-titre'; t.textContent = 'Accès direct';
    var n = document.createElement('nav'); n.id = 'v58Racc'; n.className = 'v58-raccourcis'; n.setAttribute('aria-label', 'Rubriques les plus utiles');
    n.innerHTML = ok.map(function (x) { return '<a href="#' + x[0] + '"><span aria-hidden="true">' + x[1] + '</span>' + x[2] + '</a>'; }).join('');
    var ex = b.parentNode.querySelector('.fin-ex');
    var apres = ex || (b.nextElementSibling && b.nextElementSibling.matches('.note') ? b.nextElementSibling : b);
    apres.parentNode.insertBefore(n, apres.nextSibling);
    apres.parentNode.insertBefore(t, n);
  }
  /* Images sans texte alternatif : on leur donne un texte neutre tiré de leur légende, ou on les marque décoratives. */
  function alts() {
    Array.prototype.forEach.call(document.querySelectorAll('img:not([alt])'), function (i) {
      var f = i.closest('figure'), cap = f && f.querySelector('figcaption');
      i.setAttribute('alt', cap ? cap.textContent.trim().slice(0, 120) : '');
    });
  }
  function placer() { // la boîte d'exemples (finition.js) et le compteur bougent après coup : on remet l'accès direct juste sous les exemples
    var n = document.getElementById('v58Racc'), ex = document.querySelector('section[data-view="accueil"] .fin-ex');
    if (!n || !ex || ex.nextElementSibling === n.previousElementSibling) return;
    var t = n.previousElementSibling; ex.parentNode.insertBefore(n, ex.nextSibling); if (t && t.className === 'v58-titre') ex.parentNode.insertBefore(t, n);
  }
  function pret() { raccourcis(); alts(); setInterval(alts, 4000); addEventListener('load', function () { placer(); setTimeout(placer, 1500); setTimeout(placer, 5000); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pret); else pret();
})();
