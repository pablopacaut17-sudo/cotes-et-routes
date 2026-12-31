/* Cotes & Routes – site-v85 (31/12/2026, « Regard du passionné ») :
   « 📏 Lignes extrêmes » : la ligne la plus longue et la plus courte de chaque compagnie.
   - fiche compagnie (#ciRes) : encadré dans la partie « Carte et réseau » (3 plus longues, 3 plus courtes, distance et durée) ;
   - recherche : « ligne la plus longue d'Air France », « vol le plus court easyJet », « plus longue ligne Qantas ».
   Données : data/routes.json (déjà chargé par le site dans RN, robot des lignes ; archivé chaque jour par l'archiveur,
   « Voir à une date passée » de la rubrique Réseau). Aucune nouvelle donnée : seulement lue autrement. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  function rn() { try { return (typeof RN !== 'undefined' && RN && RN.pairs && RN.alN) ? RN : null; } catch (e) { return null; } }
  function lib(c) { try { return typeof apLabel === 'function' ? apLabel(c) : c; } catch (e) { return c; } }
  function duree(m) { return m ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : ''; }
  function styles() {
    if ($('v85css')) return;
    var s = document.createElement('style'); s.id = 'v85css';
    s.textContent = '.v85{border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0;background:var(--card,transparent)}'
      + '.v85 h4{margin:4px 0 6px;font-size:1rem}.v85 ol{margin:0 0 8px;padding-left:1.3em}.v85 li{margin:3px 0;line-height:1.4}'
      + '.v85 .n{opacity:.75;font-size:.9em}.v85 .g{display:grid;grid-template-columns:1fr;gap:4px 18px}@media(min-width:760px){.v85 .g{grid-template-columns:1fr 1fr}}'
      + '.v85 a{min-height:28px}';
    document.head.appendChild(s);
  }
  // identifiants de la compagnie dans RN.C : par code IATA (la plus grande si plusieurs) ou par nom
  function ids(R, iata, nom) {
    var L = [];
    if (iata) R.C.forEach(function (c, i) { if (c && c[0] === iata && R.alN.get(i)) L.push(i); });
    if (!L.length && nom) {
      var n = N(nom), best = -1, sc = 0;
      R.C.forEach(function (c, i) { if (!c || !R.alN.get(i)) return; var m = N(c[1]); if (!m) return;
        var s = m === n ? 3 : (m.indexOf(n) === 0 && n.length >= 3) ? 2 : (n.length >= 5 && m.indexOf(n) >= 0) ? 1 : 0;
        if (s && (s > sc || (s === sc && R.alN.get(i) > R.alN.get(best)))) { sc = s; best = i; } });
      if (best >= 0) L.push(best);
    }
    L.sort(function (a, b) { return R.alN.get(b) - R.alN.get(a); });
    return L.slice(0, 1);
  }
  function extremes(R, id) {
    var L = [];
    R.pairs.forEach(function (p) { if (p.km > 0 && p.c && p.c.has(id)) L.push(p); });
    L.sort(function (a, b) { return b.km - a.km; });
    return { n: L.length, longues: L.slice(0, 3), courtes: L.slice(-3).reverse() };
  }
  function ligne(p) {
    return '<li><b>' + E(lib(p.a)) + ' ↔ ' + E(lib(p.b)) + '</b> <span class="n">· ' + p.km.toLocaleString('fr-FR') + ' km' + (p.min ? ' · ≈ ' + duree(p.min) + ' de vol' : '') + '</span></li>';
  }
  function corps(R, id, x) {
    var nom = R.C[id][1] || R.C[id][0];
    if (x.n < 2) return '';
    return '<div class="g"><div><h4>📏 ' + (x.n > 3 ? 'Les plus longues' : 'La plus longue') + '</h4><ol>' + x.longues.map(ligne).join('') + '</ol></div>'
      + '<div><h4>🛬 ' + (x.n > 3 ? 'Les plus courtes' : 'La plus courte') + '</h4><ol>' + x.courtes.map(ligne).join('') + '</ol></div></div>'
      + '<p class="n">Parmi les ' + x.n.toLocaleString('fr-FR') + ' lignes de ' + E(nom) + ' dans le réseau du site (base des lignes data/routes.json, qui peut garder quelques lignes anciennes ; distance à vol d’oiseau entre les deux aéroports, durée indicative).'
      + ' <a href="#" data-v85q="' + E('lignes de ' + nom) + '">Toutes les lignes de ' + E(nom) + ' →</a></p>';
  }

  /* ---------- fiche compagnie ---------- */
  var tF = 0;
  function fiche() {
    if (tF) return; tF = setTimeout(function () {
      tF = 0;
      var res = $('ciRes'), R = rn(); if (!res || !res.offsetParent || !R) return;
      var h = res.querySelector('.eco-head h3'); if (!h) return;
      var cs = h.querySelector('.code'), m = cs ? cs.textContent.match(/·\s*([A-Z0-9]{2})\b/) : null;
      var nom = h.textContent.replace(cs ? cs.textContent : '', '').trim();
      var cle = (m ? m[1] : '') + '|' + nom, el = $('v85f');
      if (el && el.dataset.k === cle && res.contains(el)) return;
      if (el) el.remove();
      var I = ids(R, m && m[1], nom); if (!I.length) return;
      var x = extremes(R, I[0]), html = corps(R, I[0], x); if (!html) return;
      styles();
      el = document.createElement('div'); el.id = 'v85f'; el.className = 'v85'; el.dataset.k = cle;
      el.innerHTML = '<h3 style="margin:0 0 4px">Lignes extrêmes</h3>' + html;
      var t = res.querySelector(':scope > .cr66-g[data-g="carte"]');
      if (t) { var n = t.nextElementSibling; while (n && !(n.classList && n.classList.contains('cr66-g'))) n = n.nextElementSibling; res.insertBefore(el, n || null); el.style.order = t.style.order || ''; }
      else res.appendChild(el);
    }, 400);
  }

  /* ---------- recherche universelle ---------- */
  var RX = /\b(ligne|lignes|vol|vols|liaison|liaisons|route|routes|trajet)\b.*\b(plus longue?s?|plus courte?s?|plus long|plus court)\b|\b(plus longue?s?|plus courte?s?|plus long|plus court)\b.*\b(ligne|lignes|vol|vols|liaison|liaisons|route|routes)\b/;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var mt = 0;
  function recherche() {
    var g = $('gRes'), q = question(), b = $('v85r'), R = rn(), n = N(q);
    if (!g || !R || q.length < 8 || !RX.test(n)) { if (b) b.remove(); return; }
    var nom = n.replace(/\b(quelle|quel|est|la|le|les|l|de|du|des|d|chez|pour|a|en|sa|son|ses|plus|longue|longues|long|courte|courtes|court|ligne|lignes|vol|vols|liaison|liaisons|route|routes|trajet|compagnie|aerienne|reguliere|reguliers?)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (nom.length < 2) { if (b) b.remove(); return; }
    var I = /^[a-z0-9]{2}$/.test(nom) ? ids(R, nom.toUpperCase(), '') : [];
    if (!I.length) I = ids(R, '', nom);
    if (!I.length) { if (b) b.remove(); return; }
    var x = extremes(R, I[0]), html = corps(R, I[0], x); if (!html) { if (b) b.remove(); return; }
    styles();
    if (!b) { b = document.createElement('div'); b.id = 'v85r'; b.className = 'v85'; }
    if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
    var nm = R.C[I[0]][1] || R.C[I[0]][0];
    b.innerHTML = '<h3 style="margin:0 0 4px">Lignes extrêmes · ' + E(nm) + (R.C[I[0]][0] ? ' <small>(' + E(R.C[I[0]][0]) + ')</small>' : '') + '</h3>' + html;
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-v85q]'); if (!a) return;
    e.preventDefault();
    var q = a.getAttribute('data-v85q');
    location.hash = '#recherche';
    setTimeout(function () { var x = $('gq2') || $('gq'); if (x) { x.value = q; x.dispatchEvent(new Event('input', { bubbles: true })); } }, 300);
  });
  function demarrer() {
    window.addEventListener('hashchange', fiche);
    var ci = $('ciRes'); if (ci) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) { var t = M[i].target; if (!(t.closest && t.closest('.v85'))) { fiche(); return; } } }).observe(ci, { childList: true, subtree: true });
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#v85r'))) { clearTimeout(mt); mt = setTimeout(recherche, 200); return; } }).observe(g, { childList: true });
    // routes.json peut arriver après la fiche ou la question : on réessaie quelques fois
    var k = 0, iv = setInterval(function () { if (rn() || ++k > 40) { clearInterval(iv); fiche(); recherche(); } }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
