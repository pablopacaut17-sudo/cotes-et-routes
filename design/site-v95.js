/* Cotes & Routes — site-v95 (02/01/2027, « Regard du passionné » : « L'âge de la flotte qui vole vraiment »).
   Données : data/age-flotte/index.json, data/age-flotte/AAAA/CIE.json (une année par fichier), data/age-flotte/semaines/AAAA-Sww.json
   (robot age-flotte.yml, outils/age-flotte.py : archives ADSB.lol ODbL × années de construction des registres ouverts FAA, ANAC, IAA).
   Affichage : fiche compagnie (#ciRes), rubrique #voyageurs (classements, plus vieux avions en vol, choix de la semaine),
   recherche « âge de la flotte en vol Delta », « plus vieux avions en vol ». */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var F = function (x, d) { return Number(x || 0).toLocaleString('fr-FR', { maximumFractionDigits: d == null ? 0 : d }); };
  var Y = function (x) { return Number(x || 0).toFixed(1).replace('.', ','); };   // année moyenne, sans espace des milliers
  var C = {};
  // « Piedmont Airlines (1948-1989) » : le nom d'une ancienne compagnie au même code OACI, sans ses dates
  var NC = function (t) { return String(t || '').replace(/\s*\(\d{4}\s*-\s*\d{4}\)\s*$/, ''); };
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  var B = 'data/age-flotte/';
  function styles() {
    if ($('a95css')) return;
    var s = document.createElement('style'); s.id = 'a95css';
    s.textContent = '.a95{margin-top:14px;overflow-x:auto}.a95 svg{width:100%;height:auto;display:block;max-width:760px;color:var(--ink,#0E2235)}.a95 table{width:100%;border-collapse:collapse;font-size:15px}'
      + '.a95 td,.a95 th{padding:4px 6px;border-bottom:1px solid var(--line,#dde);text-align:right}.a95 td:first-child,.a95 th:first-child{text-align:left}'
      + '.a95 .pl{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.a95 .pl span{border:1px solid var(--line,#ccd);border-radius:999px;padding:2px 10px}'
      + '.a95 select{font-size:16px;min-height:44px;max-width:100%;border-radius:10px;padding:0 8px;margin:4px 6px 4px 0}.a95 a{word-break:break-word}';
    document.head.appendChild(s);
  }
  function index() { return J(B + 'index.json'); }
  function couv(x) { return x[2] ? Math.round(x[3] / x[2] * 100) : 0; }
  function trouver(ix, t, titre) {
    var L = ix.compagnies || [], u = String(t || '').trim().toUpperCase(), n = N(t), i, x;
    for (i = 0; i < L.length; i++) if (L[i][0] === u) return L[i];
    try { var a = window.ALX && ALX[u]; if (a) for (i = 0; i < L.length; i++) if (N(L[i][1]) && N(L[i][1]) === N(a[0])) return L[i]; } catch (e) {}
    if (n.length > 3) {
      for (i = 0; i < L.length; i++) if (N(L[i][1]) === n) return L[i];
      for (i = 0; i < L.length; i++) { x = N(L[i][1]); if (x && x.length > 4 && (' ' + n + ' ').indexOf(' ' + x + ' ') >= 0) return L[i]; }
      for (i = 0; i < L.length; i++) { x = N(L[i][1]); if (x && x.indexOf(n) === 0) return L[i]; }
    }
    if (titre) { var U = String(titre).toUpperCase(); for (i = 0; i < L.length; i++) if (new RegExp('\\(([^)]*\\b)?' + L[i][0] + '\\b').test(U)) return L[i]; }
    return null;
  }
  function charger(ix, c) {
    var ks = ix.semaines || [], a0 = +String(ks[ks.length - 1] || '2023').slice(0, 4), a1 = +String(ix.semaine || '').slice(0, 4) || new Date().getFullYear(), P = [];
    for (var a = a0; a <= a1; a++) P.push(J(B + a + '/' + c + '.json').catch(function () { return null; }));
    return Promise.all(P).then(function (R) {
      var d = null; R.forEach(function (x) { if (!x) return; if (!d) d = { cie: x.cie, nom: x.nom, regle: x.regle, source: x.source, semaines: [], l: [] }; d.semaines = d.semaines.concat(x.semaines || []); d.l = d.l.concat(x.l || []); });
      if (!d) throw 'absent'; return d;
    });
  }
  function courbe(d) {
    var P = []; (d.l || []).forEach(function (r, i) { if (r && r[1] >= 10) P.push([i, r[2], d.semaines[i]]); });
    if (P.length < 2) return '';
    var W = 720, H = 220, g = 34, lo = 1e9, hi = 0, n = d.l.length;
    P.forEach(function (p) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }); lo = Math.max(0, Math.floor(lo - 1)); hi = Math.ceil(hi + 1);
    var px = function (i) { return (g + i * (W - g - 6) / Math.max(1, n - 1)).toFixed(1); }, py = function (v) { return (H - 22 - (v - lo) / (hi - lo) * (H - 34)).toFixed(1); };
    var s = '', an = '', ax = '', prev = -2;
    P.forEach(function (p) { s += (p[0] === prev + 1 ? ' L' : ' M') + px(p[0]) + ',' + py(p[1]); prev = p[0]; });
    (d.semaines || []).forEach(function (k, i) { var y = k.slice(0, 4); if (y !== an) { an = y; ax += '<line x1="' + px(i) + '" x2="' + px(i) + '" y1="8" y2="' + (H - 22) + '" stroke="currentColor" stroke-opacity=".15"/><text x="' + px(i) + '" y="' + (H - 6) + '" font-size="12" fill="currentColor">' + y + '</text>'; } });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Âge moyen des avions en vol, semaine par semaine">' + ax
      + '<text x="2" y="16" font-size="12" fill="currentColor">' + hi + ' ans</text><text x="2" y="' + (H - 24) + '" font-size="12" fill="currentColor">' + lo + ' ans</text>'
      + '<path d="' + s + '" fill="none" stroke="#7A4FD1" stroke-width="2"/></svg><p class="note"><small>Âge moyen des avions datés réellement captés en vol, semaine par semaine. Seule l’année de construction est connue : l’âge de chaque avion augmente d’un an au 1er janvier, d’où les marches.</small></p>';
  }
  function bloc(d, e) {
    var L = d.l || [], S = d.semaines || [], i = L.length - 1; while (i > 0 && !L[i]) i--;
    var r = L[i]; if (!r) return '<p class="note">Pas assez d’avions datés pour cette compagnie.</p>';
    var a1 = i >= 52 && L[i - 52] ? L[i - 52] : null;
    var h = '<div class="pl"><span>Semaine ' + E(S[i]) + ' : âge moyen en vol <b>' + F(r[2], 1) + ' ans</b> (médiane ' + F(r[3], 1) + ')</span><span>' + F(r[1]) + ' avions datés sur ' + F(r[0]) + ' en vol (' + Math.round(r[1] / Math.max(1, r[0]) * 100) + ' %)</span>'
      + (e && e[6] != null ? '<span>Flotte inscrite au registre : ' + F(e[6], 1) + ' ans (' + F(e[7]) + ' avions)</span>' : '')
      + (a1 ? '<span>Il y a un an : ' + F(a1[2], 1) + ' ans</span>' : '') + '</div>';
    if (e && e[6] != null) { var dv = r[2] - e[6]; h += '<p>' + (Math.abs(dv) < 0.8 ? 'Les avions qui volent ont à peu près l’âge de la flotte inscrite.' : dv < 0 ? 'Les avions qui volent vraiment sont <b>plus jeunes de ' + F(-dv, 1) + ' ans</b> que la flotte inscrite : les plus anciens restent souvent au sol (réserve, stockage, retrait).' : 'Les avions qui volent sont <b>plus vieux de ' + F(dv, 1) + ' ans</b> que la flotte inscrite.') + '</p>'; }
    if (e && e[8]) h += '<p>Été ' + e[8][0] + ' : année de construction moyenne des avions en vol ' + Y(e[8][1]) + ' ; hiver ' + e[8][0] + '-' + (e[8][0] + 1) + ' : ' + Y(e[8][2]) + (e[8][2] < e[8][1] - 0.3 ? ' → <b>les plus vieux avions sortent davantage l’hiver</b>.' : e[8][2] > e[8][1] + 0.3 ? ' → les plus vieux avions volent surtout l’été (pointe de trafic) ou les avions neufs arrivent l’hiver.' : ' : pas de différence nette.') + '</p>';
    h += '<p>Doyen en vol cette semaine : <a href="#avion=' + E(r[6]) + '">' + E(r[6]) + '</a> (' + E(r[7]) + '), ' + F(r[5]) + ' ans.</p>' + courbe(d)
      + '<p class="note"><small>' + E(d.regle || '') + '. Source : ' + E(d.source || '') + '. Une couverture faible (avions immatriculés dans un pays sans registre ouvert) rend l’âge moins sûr.</small></p>';
    return h;
  }
  function fiche() {
    var ci = $('ciRes'); if (!ci || !ci.offsetParent || !ci.querySelector('h3')) return;
    var v = (($('ciA') || {}).value || '').trim(); if (!v) return;
    var old = $('a95c'); if (old && old.dataset.q === v) return;
    index().then(function (ix) {
      var c = trouver(ix, v, (ci.querySelector('h3') || {}).textContent);
      var o = $('a95c'); if (o && o.dataset.q === v) return; if (o) o.remove();
      if (!c) return;
      return charger(ix, c[0]).then(function (d) {
        if ($('a95c')) return; styles();
        var b = document.createElement('div'); b.id = 'a95c'; b.className = 'a95'; b.dataset.q = v;
        b.innerHTML = '<h3>👴 L’âge de la flotte qui vole vraiment</h3>' + bloc(d, c);
        var f = $('f94c'); if (f && f.parentNode === ci) ci.insertBefore(b, f.nextSibling); else ci.appendChild(b);
      });
    }).catch(function () {});
  }
  function classements(ix) {
    var L = (ix.compagnies || []).filter(function (x) { return x[3] >= 20 && couv(x) >= 50; });
    if (L.length < 5) return '';
    var li = function (x) { return '<li>' + E(NC(x[1]) || x[0]) + ' <small>(' + E(x[0]) + ')</small> : <b>' + F(x[4], 1) + ' ans</b> <small>(' + F(x[3]) + ' avions datés, ' + couv(x) + ' %)</small></li>'; };
    var vieux = L.slice().sort(function (a, b) { return b[4] - a[4]; }).slice(0, 10), jeunes = L.slice().sort(function (a, b) { return a[4] - b[4]; }).slice(0, 10);
    var G = L.filter(function (x) { return x[6] != null; }).map(function (x) { return [x, x[4] - x[6]]; }).sort(function (a, b) { return a[1] - b[1]; }).slice(0, 8).filter(function (z) { return z[1] < -0.8; });
    var H = L.filter(function (x) { return x[8]; }).map(function (x) { return [x, x[8][1] - x[8][2]]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 8).filter(function (z) { return z[1] > 0.3; });
    return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:4px 18px"><div><h4>🧓 Les flottes en vol les plus âgées</h4><ol>' + vieux.map(li).join('') + '</ol></div><div><h4>🐣 Les plus jeunes</h4><ol>' + jeunes.map(li).join('') + '</ol></div></div>'
      + (G.length ? '<h4>🪂 Elles font voler leurs plus jeunes avions (âge en vol bien inférieur à la flotte inscrite)</h4><ol>' + G.map(function (z) { return '<li>' + E(NC(z[0][1]) || z[0][0]) + ' : ' + F(z[0][4], 1) + ' ans en vol contre ' + F(z[0][6], 1) + ' ans au registre (' + F(z[1], 1) + ')</li>'; }).join('') + '</ol>' : '')
      + (H.length ? '<h4>❄️ Elles sortent leurs plus vieux avions l’hiver</h4><ol>' + H.map(function (z) { return '<li>' + E(NC(z[0][1]) || z[0][0]) + ' : année moyenne ' + Y(z[0][8][1]) + ' l’été ' + z[0][8][0] + ', ' + Y(z[0][8][2]) + ' l’hiver suivant</li>'; }).join('') + '</ol>' : '');
  }
  function doyens(d) {
    var nt = d.noms_types || {}, nc = d.noms_cies || (Array.isArray(d.compagnies) ? {} : d.compagnies) || {};
    return '<table><tr><th>Avion</th><th>Type</th><th>Compagnie</th><th>Construit</th><th>Âge</th></tr>' + (d.plus_vieux || []).slice(0, 25).map(function (z) {
      return '<tr><td><a href="#avion=' + E(z[0]) + '">' + E(z[0] || z[1]) + '</a></td><td>' + E(nt[z[2]] || z[2]) + '</td><td>' + E(nc[z[3]] || z[3]) + '</td><td>' + E(z[4]) + ' <small>(' + E(z[6]) + ')</small></td><td>' + F(z[5]) + ' ans</td></tr>';
    }).join('') + '</table>';
  }
  var etat = { c: '', k: '' };
  function section() {
    var v = $('f94') || $('d93') || $('vy89'); if (!v) return;
    var b = $('a95'); if (!b) { b = document.createElement('div'); b.id = 'a95'; b.className = 'a95'; v.parentNode.insertBefore(b, v.nextSibling); }
    styles();
    index().then(function (ix) {
      var L = (ix.compagnies || []).filter(function (x) { return x[3] >= 10; }); if (!etat.c && L[0]) etat.c = L[0][0]; if (!etat.k) etat.k = ix.semaine;
      if (!b.querySelector('#a95s')) b.innerHTML = '<h3>👴 L’âge de la flotte qui vole vraiment</h3><p>Âge moyen des avions de chaque compagnie <b>réellement captés en vol</b> chaque semaine depuis 2023, comparé à celui de la flotte inscrite au registre (semaine ' + E(ix.semaine) + ', ' + F(L.length) + ' compagnies dont au moins 10 avions en vol sont datés).</p>'
        + classements(ix) + '<label>Compagnie : <select id="a95s">' + L.slice(0, 200).map(function (x) { return '<option value="' + E(x[0]) + '"' + (x[0] === etat.c ? ' selected' : '') + '>' + E(NC(x[1]) || x[0]) + ' (' + E(x[0]) + ') – ' + F(x[4], 1) + ' ans</option>'; }).join('') + '</select></label><div id="a95b"></div>'
        + '<h4>🏛️ Les plus vieux avions de ligne en vol</h4><label>Semaine : <select id="a95k">' + (ix.semaines || []).map(function (k) { return '<option' + (k === etat.k ? ' selected' : '') + '>' + E(k) + '</option>'; }).join('') + '</select></label><div id="a95d"></div>';
      var c = trouver(ix, etat.c);
      if (c) charger(ix, c[0]).then(function (d) { var z = $('a95b'); if (z) z.innerHTML = bloc(d, c); }).catch(function () {});
      J(B + 'semaines/' + etat.k + '.json').then(function (d) { var z = $('a95d'); if (z) z.innerHTML = '<p><small>Du ' + E(d.du) + ' au ' + E(d.au) + ' : ' + F(d.avions_dates) + ' avions datés sur ' + F(d.avions_en_vol) + ' captés.</small></p>' + doyens(d); }).catch(function () {});
    }).catch(function () { b.innerHTML = '<h3>👴 L’âge de la flotte qui vole vraiment</h3><p class="note">Calcul en cours : les chiffres apparaissent après le prochain passage du robot.</p>'; });
  }
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t) return;
    if (t.id === 'a95s') { etat.c = t.value; section(); }
    if (t.id === 'a95k') { etat.k = t.value; section(); }
  });
  // recherche
  var RXV = /\b(plus vieux|plus vieil|plus anciens?|doyens?) (avions?|appareils?)( de ligne)? (en vol|qui volent|encore en service|en service)\b/;
  var RXA = /\bage (moyen )?(de la |des )?(flotte|avions)( qui vole| en vol| qui volent| reelle?)\b|\bage (de la )?flotte (en vol|active|qui vole)\b/;
  var VIDES = /\b(age|moyen|de|la|le|les|des|du|d|flotte|avions?|qui|vole|volent|vraiment|en|vol|active|reelle?)\b/g, jeton = 0, mt = 0;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function boite(g) { var b = $('a95r'); if (!b) { b = document.createElement('div'); b.id = 'a95r'; b.className = 'a95'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0'; } if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g); styles(); return b; }
  function recherche() {
    var g = $('gRes'), n = N(question()), k = ++jeton, b = $('a95r');
    if (!g || !(RXV.test(n) || RXA.test(n))) { if (b) b.remove(); return; }
    index().then(function (ix) {
      if (k !== jeton) return;
      if (RXV.test(n)) { boite(g).innerHTML = '<h3 style="margin:0 0 4px">🏛️ Les plus vieux avions de ligne en vol (semaine ' + E(ix.semaine) + ')</h3>' + doyens(ix) + '<p><a href="#voyageurs">Toutes les semaines depuis 2023 ›</a></p>'; return; }
      var reste = n.replace(VIDES, ' ').replace(/\s+/g, ' ').trim(), c = reste ? trouver(ix, reste) : null;
      if (!c) { boite(g).innerHTML = '<h3 style="margin:0 0 4px">👴 L’âge de la flotte qui vole vraiment (semaine ' + E(ix.semaine) + ')</h3>' + classements(ix) + '<p><a href="#voyageurs">Chaque compagnie ›</a></p>'; return; }
      return charger(ix, c[0]).then(function (d) { if (k !== jeton) return; boite(g).innerHTML = '<h3 style="margin:0 0 4px">👴 Âge de la flotte en vol de ' + E(NC(d.nom) || c[0]) + ' (' + E(c[0]) + ')</h3>' + bloc(d, c) + '<p><a href="#voyageurs">Toutes les compagnies ›</a></p>'; });
    }).catch(function () {});
  }
  function vue() { return (location.hash || '').replace(/^#/, '').split(/[?&=]/)[0]; }
  function ouvrir() { if (vue() === 'voyageurs') { setTimeout(section, 1200); setTimeout(section, 4000); } }
  function demarrer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#a95r'))) { clearTimeout(mt); mt = setTimeout(recherche, 260); return; } }).observe(g, { childList: true });
    var ci = $('ciRes'); if (ci) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#a95c'))) { if (!ci._a95) ci._a95 = setTimeout(function () { ci._a95 = 0; fiche(); }, 900); return; } }).observe(ci, { childList: true, subtree: true });
    ouvrir();
  }
  window.addEventListener('hashchange', ouvrir);
  window.CRAgeFlotte = { section: section, recherche: recherche, fiche: fiche };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
