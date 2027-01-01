/* Cotes & Routes : EXTRAITS SOUS LES RÉSULTATS DE LA RECHERCHE PLEIN TEXTE (site-v86, 01/01/2027, chantier « recherche
   universelle » de la feuille de route : « reste : extraits sous chaque résultat des fiches »).
   Sous chaque résultat du bloc « Dans les textes du site » (site-v65, #cru65) : les premières lignes de la fiche
   encyclopédique ou de la réponse, mots cherchés surlignés. Données : data/recherche/extraits.json.gz (≈ 0,5 Mo,
   écrit chaque jour par outils/index-recherche.py, robot index-recherche.yml), lu une seule fois, seulement quand des
   résultats sont affichés (bloc replié : à son ouverture). Un extrait n'est montré que si le titre correspond. */
(function () {
  'use strict';
  if (window.CRExtraits) return;
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function N(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function racine(w) { return w.length > 5 ? w.replace(/(ees|ee|es|s|x|e)$/, '') : w; }
  var X = null, chg = null;
  function charger() {
    if (chg) return chg;
    chg = fetch('data/recherche/extraits.json.gz').then(function (r) {
      if (!r.ok || typeof DecompressionStream === 'undefined') return null;
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    }).then(function (d) {
      X = {}; ((d && d.x) || []).forEach(function (p) { if (p && p[0] && p[1] && !X[p[0]]) X[p[0]] = p[1]; });
      return X;
    }).catch(function () { chg = null; return null; });
    return chg;
  }
  function question() {
    var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = document.getElementById(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); });
    return q;
  }
  function surligner(txt, q) {
    var T = N(q).split(' ').filter(function (w) { return w.length >= 4 || w.length === 3 && /\d/.test(w); }).map(racine);
    return txt.split(/(\s+)/).map(function (m) {
      var n = N(m);
      return n && T.some(function (t) { return n.indexOf(t) === 0 || n.split(' ').some(function (p) { return p.indexOf(t) === 0; }); }) ? '<mark>' + E(m) + '</mark>' : E(m);
    }).join('');
  }
  function titreDe(a) {
    var c = a.cloneNode(true), s = c.querySelector('.cru86-x'); if (s) s.remove();
    return c.textContent.trim();
  }
  function poser(box) {
    var L = box.querySelectorAll('a.cru65-l'); if (!L.length) return;
    var d = box.querySelector('details');
    if (d && !d.open) { if (!d.dataset.cru86) { d.dataset.cru86 = '1'; d.addEventListener('toggle', function () { if (d.open) poser(box); }); } return; }
    var manque = Array.prototype.some.call(L, function (a) { return !a.querySelector('.cru86-x') && !a.dataset.cru86; });
    if (!manque) return;
    charger().then(function (x) {
      if (!x) return;
      var q = question();
      Array.prototype.forEach.call(box.querySelectorAll('a.cru65-l'), function (a) {
        if (a.querySelector('.cru86-x') || a.dataset.cru86) return;
        a.dataset.cru86 = '1';
        var t = titreDe(a), ex = x[t]; if (!ex) return;
        var s = document.createElement('span'); s.className = 'cru86-x'; s.innerHTML = surligner(ex, q);
        a.appendChild(s);
      });
    });
  }
  var st = document.createElement('style');
  st.textContent = '.cru86-x{display:block;font-size:.9rem;line-height:1.35;opacity:.78;margin-top:3px;font-weight:normal}'
    + '.cru86-x mark{background:rgba(255,200,0,.35);color:inherit;padding:0 1px;border-radius:2px}';
  document.head.appendChild(st);
  var att = null;
  function surveiller() {
    var b = document.getElementById('cru65'); if (b) poser(b);
  }
  new MutationObserver(function () { clearTimeout(att); att = setTimeout(surveiller, 120); })
    .observe(document.body || document.documentElement, { childList: true, subtree: true });
  window.CRExtraits = { charger: charger, poser: surveiller };
})();
