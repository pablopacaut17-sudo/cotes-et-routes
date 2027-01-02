/* Cotes & Routes — site-v94 (02/01/2027, « Regard du passionné » : « La flotte vivante d'une compagnie »).
   Données : data/dormeurs/flottes/index.json et data/dormeurs/flottes/AAAA/CIE.json (une année par fichier) (robot dormeurs.yml, outils/dormeurs.py,
   archives ADSB.lol ODbL) : semaine par semaine depuis 2023, avions en vol, avions endormis, neufs, apparus, arrivées, départs.
   Affichage : fiche compagnie (#ciRes), rubrique #voyageurs (choix de la compagnie), recherche « flotte vivante Air France ». */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var F = function (x) { return Number(x || 0).toLocaleString('fr-FR'); };
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  var B = 'data/dormeurs/flottes/';
  function styles() {
    if ($('f94css')) return;
    var s = document.createElement('style'); s.id = 'f94css';
    s.textContent = '.f94{margin-top:14px;overflow-x:auto}.f94 svg.f94g{width:100%;height:auto;display:block;max-width:760px;color:var(--ink,#0E2235)}.f94 table{width:100%;border-collapse:collapse;font-size:15px}'
      + '.f94 td,.f94 th{padding:4px 6px;border-bottom:1px solid var(--line,#dde);text-align:right}.f94 td:first-child,.f94 th:first-child{text-align:left}'
      + '.f94 .pl{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.f94 .pl span{border:1px solid var(--line,#ccd);border-radius:999px;padding:2px 10px}'
      + '.f94 .lg i{display:inline-block;width:14px;height:4px;border-radius:2px;margin:0 4px 3px 8px;vertical-align:middle}'
      + '.f94 select,.f94 input{font-size:16px;min-height:44px;max-width:100%;border-radius:10px;padding:0 8px;margin:4px 6px 4px 0}';
    document.head.appendChild(s);
  }
  function index() { return J(B + 'index.json'); }
  // une compagnie = un fichier par année (flottes/AAAA/CIE.json), recollés ici
  function charger(ix, c) {
    var e = (ix.compagnies || []).filter(function (x) { return x[0] === c; })[0]; if (!e) return Promise.reject('inconnue');
    var a0 = +String(e[5] || '2023').slice(0, 4), a1 = +String(ix.semaine || '').slice(0, 4) || new Date().getFullYear(), P = [];
    for (var a = a0; a <= a1; a++) P.push(J(B + a + '/' + c + '.json').catch(function () { return null; }));
    return Promise.all(P).then(function (R) {
      var d = null; R.forEach(function (x) { if (!x) return; if (!d) d = { cie: x.cie, nom: x.nom, regle: x.regle, source: x.source, semaines: [], l: [] }; d.semaines = d.semaines.concat(x.semaines || []); d.l = d.l.concat(x.l || []); });
      if (!d) throw 'absent'; return d;
    });
  }
  // retrouve le code OACI d'une compagnie à partir d'un texte (code, nom)
  function trouver(ix, t, titre) {
    var L = ix.compagnies || [], u = String(t || '').trim().toUpperCase(), n = N(t), i, x;
    for (i = 0; i < L.length; i++) if (L[i][0] === u) return L[i];
    try { var a = window.ALX && ALX[u]; if (a) for (i = 0; i < L.length; i++) if (N(L[i][1]) && N(L[i][1]) === N(a[0])) return L[i]; } catch (e) {}
    if (n.length > 3) {
      for (i = 0; i < L.length; i++) if (N(L[i][1]) === n) return L[i];
      for (i = 0; i < L.length; i++) { x = N(L[i][1]); if (x && (' ' + n + ' ').indexOf(' ' + x + ' ') >= 0 && x.length > 4) return L[i]; }
      for (i = 0; i < L.length; i++) { x = N(L[i][1]); if (x && x.indexOf(n) === 0) return L[i]; }
    }
    if (titre) { var U = String(titre).toUpperCase(); for (i = 0; i < L.length; i++) if (new RegExp('\\(([^)]*\\b)?' + L[i][0] + '\\b').test(U)) return L[i]; }
    return null;
  }
  function courbe(d) {
    var L = d.l || [], n = L.length; if (n < 2) return '';
    var W = 720, H = 280, g = 34, m = 1;
    L.forEach(function (r) { if (r) m = Math.max(m, r[0], r[1]); });
    var px = function (i) { return (g + i * (W - g - 6) / (n - 1)).toFixed(1); }, py = function (v) { return (H - 22 - v / m * (H - 34)).toFixed(1); };
    function ligne(j, c) {
      var s = '', on = false;
      L.forEach(function (r, i) { if (r) { s += (on ? ' L' : ' M') + px(i) + ',' + py(r[j]); on = true; } else on = false; });
      return '<path d="' + s + '" fill="none" stroke="' + c + '" stroke-width="2"/>';
    }
    var ans = '', an = '';
    (d.semaines || []).forEach(function (k, i) { var y = k.slice(0, 4); if (y !== an) { an = y; ans += '<line x1="' + px(i) + '" x2="' + px(i) + '" y1="8" y2="' + (H - 22) + '" stroke="currentColor" stroke-opacity=".15"/><text x="' + px(i) + '" y="' + (H - 6) + '" font-size="12" fill="currentColor">' + y + '</text>'; } });
    return '<svg class="f94g" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Avions en vol et avions endormis, semaine par semaine">' + ans
      + '<text x="2" y="16" font-size="12" fill="currentColor">' + F(m) + '</text><text x="2" y="' + (H - 24) + '" font-size="12" fill="currentColor">0</text>'
      + ligne(0, '#1B6FD1') + ligne(1, '#E07A1F') + '</svg>'
      + '<p class="lg"><i style="background:#1B6FD1"></i>avions en vol dans la semaine <i style="background:#E07A1F"></i>avions endormis (sans vol depuis 4 à 104 semaines)</p>';
  }
  function somme(L, a, b, j) { var s = 0; L.slice(a, b).forEach(function (r) { if (r) s += r[j]; }); return s; }
  function bloc(d) {
    var L = d.l || [], S = d.semaines || [], n = L.length, i = n - 1;
    while (i > 0 && !L[i]) i--;
    var r = L[i] || [0, 0, 0, 0, 0, 0], a1 = i >= 52 ? L[i - 52] : null;
    var h = '<div class="pl"><span>Semaine ' + E(S[i]) + ' : <b>' + F(r[0]) + '</b> avions en vol</span><span><b>' + F(r[1]) + '</b> endormis</span>'
      + (a1 ? '<span>Il y a un an : ' + F(a1[0]) + ' en vol (' + (r[0] >= a1[0] ? '+' : '') + F(r[0] - a1[0]) + ')</span>' : '') + '</div>'
      + courbe(d)
      + '<p><b>12 dernières semaines</b> : ' + F(somme(L, n - 12, n, 4)) + ' arrivées venues d’une autre compagnie, ' + F(somme(L, n - 12, n, 5)) + ' départs vers une autre, '
      + F(somme(L, n - 12, n, 2)) + ' avions neufs sortis d’usine. <b>Sur un an</b> : ' + F(somme(L, n - 52, n, 2)) + ' neufs, ' + F(somme(L, n - 52, n, 3)) + ' avions vus pour la première fois.</p>'
      + '<table><tr><th>Semaine</th><th>En vol</th><th>Endormis</th><th>Neufs</th><th>Arrivées</th><th>Départs</th></tr>'
      + L.slice(-10).map(function (x, j) { var k = S[n - Math.min(10, n) + j]; return '<tr><td>' + E(k) + '</td>' + (x ? x.slice(0, 3).concat([x[4], x[5]]).map(function (v) { return '<td>' + F(v) + '</td>'; }).join('') : '<td colspan="5">archive incomplète</td>') + '</tr>'; }).reverse().join('') + '</table>'
      + '<p class="note"><small>' + E(d.regle || '') + '. Source : ' + E(d.source || 'ADSB.lol (ODbL 1.0)') + '. Avions captés par les récepteurs bénévoles ADS-B : un avion qui vole hors couverture peut paraître endormi.</small></p>';
    return h;
  }
  // fiche compagnie
  function fiche() {
    var ci = $('ciRes'); if (!ci || !ci.offsetParent || !ci.querySelector('h3')) return;
    var v = (($('ciA') || {}).value || '').trim(); if (!v) return;
    var old = $('f94c'); if (old && old.dataset.q === v) return;
    index().then(function (ix) {
      var c = trouver(ix, v, (ci.querySelector('h3') || {}).textContent);
      var o = $('f94c'); if (o && o.dataset.q === v) return; if (o) o.remove();
      if (!c) return;
      return charger(ix, c[0]).then(function (d) {
        if ($('f94c')) return;
        styles(); var b = document.createElement('div'); b.id = 'f94c'; b.className = 'f94'; b.dataset.q = v;
        b.innerHTML = '<h3>📈 La flotte vivante de ' + E(d.nom || c[0]) + ' <small>(' + E(c[0]) + ')</small></h3>' + bloc(d) + '<p><a href="#voyageurs">Les avions qui dorment, changent de compagnie ou sortent d’usine ›</a></p>';
        ci.appendChild(b);
      });
    }).catch(function () {});
  }
  // classement : les flottes en vol qui grandissent ou rétrécissent le plus sur un an
  function evolution(L) {
    var V = L.filter(function (x) { return x[6] != null && x[6] >= 20 && x[2] >= 0; }).map(function (x) { return [x, x[2] - x[6], (x[2] - x[6]) / x[6] * 100]; });
    if (V.length < 10) return '';
    var li = function (z) { return '<li>' + E(z[0][1] || z[0][0]) + ' <small>(' + E(z[0][0]) + ')</small> : ' + F(z[0][6]) + ' → ' + F(z[0][2]) + ' avions en vol (' + (z[1] >= 0 ? '+' : '') + F(z[1]) + ', ' + (z[2] >= 0 ? '+' : '') + Math.round(z[2]) + ' %)</li>'; };
    var up = V.slice().sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8), dn = V.slice().sort(function (a, b) { return a[1] - b[1]; }).slice(0, 8).filter(function (z) { return z[1] < 0; });
    return '<h4>🚀 Les flottes qui grandissent le plus en un an</h4><ol>' + up.map(li).join('') + '</ol>' + (dn.length ? '<h4>📉 Celles qui rétrécissent le plus</h4><ol>' + dn.map(li).join('') + '</ol>' : '')
      + '<p class="note"><small>Avions en vol la dernière semaine calculée comparés à la même semaine de l’an passé (compagnies d’au moins 20 avions en vol il y a un an ; 0 = plus aucun vol capté sous ce code, par exemple après une fusion ou un arrêt). Une hausse peut aussi venir d’une meilleure couverture des récepteurs ADS-B.</small></p>';
  }
  // rubrique #voyageurs
  var etat = { c: '' };
  function section() {
    var v = $('d93') || $('m92') || $('vy89'); if (!v) return;
    var b = $('f94'); if (!b) { b = document.createElement('div'); b.id = 'f94'; b.className = 'f94'; v.parentNode.insertBefore(b, v.nextSibling); }
    styles();
    index().then(function (ix) {
      var L = ix.compagnies || []; if (!etat.c && L[0]) etat.c = L[0][0];
      var tete = '<h3>📈 La flotte vivante des compagnies</h3><p>Semaine par semaine depuis 2023 : combien d’avions de la compagnie volent, combien dorment, combien arrivent, partent ou sortent d’usine ('
        + F(L.length) + ' compagnies suivies).</p><label>Compagnie : <select id="f94s">' + L.slice(0, 300).map(function (x) { return '<option value="' + E(x[0]) + '"' + (x[0] === etat.c ? ' selected' : '') + '>' + E(x[1] || x[0]) + ' (' + E(x[0]) + ') – ' + F(x[2]) + ' en vol</option>'; }).join('') + '</select></label>' + evolution(L) + '<div id="f94b"><p><span class="eco-spin"></span></p></div>';
      if (!b.querySelector('#f94s')) b.innerHTML = tete;
      return charger(ix, etat.c).then(function (d) { var z = $('f94b'); if (z) z.innerHTML = bloc(d); });
    }).catch(function () { b.innerHTML = '<h3>📈 La flotte vivante des compagnies</h3><p class="note">Calcul en cours : les courbes apparaissent après le prochain passage du robot.</p>'; });
  }
  // recherche
  var RX = /\bflottes?\b/, RXG = /\b(compagnies?|flottes?) qui (grandissent|grossissent|retrecissent|diminuent)|compagnies? (qui croissent|en croissance|en declin)\b/, jeton = 0, mt = 0;
  var VIDES = /\b(la|le|les|de|d|du|des|flottes?|vivantes?|actives?|en|vol|avions?|combien|compagnie|semaine|par|evolution|d avions|qui|volent|dorment)\b/g;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function recherche() {
    var g = $('gRes'), q = question(), n = N(q), b = $('f94r'), k = ++jeton;
    if (g && RXG.test(n)) {
      index().then(function (ix) {
        if (k !== jeton) return; var h = evolution(ix.compagnies || []); if (!h) return; styles();
        b = $('f94r'); if (!b) { b = document.createElement('div'); b.id = 'f94r'; b.className = 'f94'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0'; }
        if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
        b.innerHTML = '<h3 style="margin:0 0 4px">📈 La flotte vivante des compagnies (semaine ' + E(ix.semaine) + ')</h3>' + h + '<p><a href="#voyageurs">Courbes de chaque compagnie ›</a></p>';
      }).catch(function () {});
      return;
    }
    if (!g || !RX.test(n)) { if (b) b.remove(); return; }
    var reste = n.replace(VIDES, ' ').replace(/\s+/g, ' ').trim(); if (!reste) { if (b) b.remove(); return; }
    index().then(function (ix) {
      if (k !== jeton) return;
      var c = trouver(ix, reste); if (!c) { if (b) b.remove(); return; }
      return charger(ix, c[0]).then(function (d) {
        if (k !== jeton) return; styles();
        b = $('f94r'); if (!b) { b = document.createElement('div'); b.id = 'f94r'; b.className = 'f94'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0'; }
        if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
        b.innerHTML = '<h3 style="margin:0 0 4px">📈 La flotte vivante de ' + E(d.nom || c[0]) + ' (' + E(c[0]) + ')</h3>' + bloc(d) + '<p><a href="#voyageurs">Toutes les compagnies ›</a></p>';
      });
    }).catch(function () {});
  }
  function vue() { return (location.hash || '').replace(/^#/, '').split(/[?&=]/)[0]; }
  function ouvrir() { if (vue() === 'voyageurs') { setTimeout(section, 900); setTimeout(section, 3500); } }
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'f94s') { etat.c = e.target.value; var z = $('f94b'); if (z) z.innerHTML = '<p><span class="eco-spin"></span></p>'; section(); } });
  function demarrer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#f94r'))) { clearTimeout(mt); mt = setTimeout(recherche, 250); return; } }).observe(g, { childList: true });
    var ci = $('ciRes'); if (ci) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#f94c'))) { if (!ci._f94) ci._f94 = setTimeout(function () { ci._f94 = 0; fiche(); }, 700); return; } }).observe(ci, { childList: true, subtree: true });
    ouvrir();
  }
  window.addEventListener('hashchange', ouvrir);
  window.CRFlottes = { section: section, recherche: recherche, fiche: fiche };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
