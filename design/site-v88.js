/* Cotes & Routes – site-v88 (01/01/2027, « Regard du passionné » : « Les premières fois de l'année »).
   Rubrique #premieres-fois : pour chaque année depuis 2024, le premier vol de ligne du monde, le premier décollage de chaque
   gros porteur (A380, 747, 777…) et, aéroport par aéroport, le premier décollage et le premier atterrissage du 1er janvier
   en heure locale. Données : data/premieres-fois/AAAA.json (robot premieres-fois.yml, archives ADS-B ADSB.lol ODbL ;
   figées une fois l'année calculée, archivées par l'archiveur). Aussi : ligne « 🎉 Premiers vols de l'année » dans la fiche
   aéroport, et recherche : « premier vol de l'année », « premières fois 2026 », « premier vol de l'année CDG », « premier A380 2025 ».
   Rien n'est lu tant que la rubrique, la fiche ou la recherche ne le demandent pas. */
(function () {
  'use strict';
  if (window.CRPremieres) return;
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var nf = function (x) { return (+x || 0).toLocaleString('fr-FR'); };
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  var AP = null;
  function aps() { return AP = AP || J('data/direct/aeroports.json').catch(function () { return {}; }); }
  function index() { return J('data/premieres-fois/index.json'); }
  function annee(a) { return J('data/premieres-fois/' + a + '.json'); }
  function cie(d, cs) { var n = (d.compagnies || {})[String(cs || '').slice(0, 3)]; return n ? E(n) : ''; }
  function nomAp(A, c) { var a = A[c]; return a ? E(a[1]) + ' (' + E(c) + ')' : E(c || '?'); }
  function imm(r) { return r ? '<a href="#avion=' + encodeURIComponent(r) + '">' + E(r) + '</a>' : ''; }
  function vol(d, x, A, sens) {  // x = [heure locale, indicatif, immat, type, autre aéroport]
    if (!x) return '—';
    var autre = x[4] ? (sens === 'd' ? ' → ' : ' ← ') + nomAp(A, x[4]) : '';
    return '<b>' + E(x[0]) + '</b> ' + E(x[1]) + (cie(d, x[1]) ? ' <small>' + cie(d, x[1]) + '</small>' : '') + ' · ' + E(x[3] || '?') + ' ' + imm(x[2]) + autre;
  }
  function dern(d, x, A, sens) { return x ? '<br><small>🌙 dernier du 31/12/' + (d.annee - 1) + ' : ' + vol(d, x, A, sens) + '</small>' : ''; }
  var css = false;
  function styles() {
    if (css) return; css = true;
    var s = document.createElement('style');
    s.textContent = '.v88{overflow-x:auto}.v88 table{width:100%;border-collapse:collapse;font-size:15px}.v88 td,.v88 th{padding:4px 6px;border-bottom:1px solid var(--line,#dde);text-align:left;vertical-align:top;white-space:normal;overflow-wrap:anywhere}'
      + '.v88 .v88an{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.v88 .v88an button{min-height:44px;min-width:64px;border-radius:10px;border:1px solid var(--line,#ccd);background:transparent;color:inherit;font:inherit;cursor:pointer}'
      + '.v88 .v88an button[aria-pressed=true]{background:#1B6FD1;color:#fff;border-color:#1B6FD1}.v88 input{font-size:16px;min-height:44px;width:100%;max-width:420px;box-sizing:border-box;padding:6px 10px;border-radius:10px;border:1px solid var(--line,#ccd)}';
    document.head.appendChild(s);
  }
  var etat = { an: 0, f: '' };
  function page(d, A, annees) {
    var fam = Object.keys(d.familles || {}).map(function (k) { return [k, d.familles[k]]; });
    var L = Object.keys(d.aeroports || {}).map(function (c) { return [c, d.aeroports[c]]; }).sort(function (a, b) { return b[1].n - a[1].n; });
    var f = N(etat.f);
    if (f) L = L.filter(function (x) { var a = A[x[0]] || []; return N(x[0] + ' ' + (a[0] || '') + ' ' + (a[1] || '') + ' ' + (a[2] || '')).indexOf(f) >= 0; });
    var m = d.monde;
    return '<div class="v88an" role="group" aria-label="Année">' + annees.map(function (a) { return '<button type="button" data-v88an="' + a + '" aria-pressed="' + (a === d.annee) + '">' + a + '</button>'; }).join('') + '</div>'
      + '<h3>🎆 Le premier vol de ligne de ' + d.annee + ' dans le monde</h3>'
      + (m ? '<p>' + vol(d, [m[0], m[1], m[2], m[3], ''], A, 'd') + ' au départ de ' + nomAp(A, m[4]) + (m[5] ? ' vers ' + nomAp(A, m[5]) : '') + ' <small>(' + E(m[6]) + ' UTC)</small></p>' : '<p>Non capté.</p>')
      + (d.monde_dernier ? (function (x) { return '<h3>🌙 Le dernier vol de ligne de ' + (d.annee - 1) + '</h3><p>' + vol(d, [x[0], x[1], x[2], x[3], ''], A, 'd') + ' au départ de ' + nomAp(A, x[4]) + (x[5] ? ' vers ' + nomAp(A, x[5]) : '') + ', le 31 décembre à l’heure locale <small>(' + E(x[6]) + ' UTC)</small></p>'; })(d.monde_dernier) : '')
      + '<h3>✈️ Le premier décollage de chaque famille d’avions</h3><p class="note">Heure locale de l’aéroport de départ, dans l’ordre où ils ont décollé.</p>'
      + '<table><tr><th>Avion</th><th>Premier décollage de ' + d.annee + '</th></tr>' + fam.map(function (x) {
        var v = x[1]; return '<tr><td>' + E(x[0]) + '</td><td>' + vol(d, [v[0], v[1], v[2], v[3], v[5]], A, 'd') + ' <small>de ' + nomAp(A, v[4]) + '</small></td></tr>';
      }).join('') + '</table>'
      + '<h3>🛫 Aéroport par aéroport : premier décollage et premier atterrissage du 1er janvier ' + d.annee + '</h3>'
      + '<p class="note">' + nf(d.n_aeroports) + ' aéroports d’au moins 20 mouvements ce jour-là, du plus fréquenté au moins fréquenté. Heure locale.</p>'
      + '<p><input id="v88f" type="search" placeholder="Filtrer : Paris, CDG, Japon…" value="' + E(etat.f) + '" aria-label="Filtrer les aéroports"></p>'
      + '<table><tr><th>Aéroport</th><th>Premier décollage <small>(et dernier de la veille)</small></th><th>Premier atterrissage <small>(et dernier de la veille)</small></th></tr>' + L.slice(0, f ? 400 : 120).map(function (x) {
        return '<tr><td><a href="#aeroport=' + E(x[0]) + '">' + nomAp(A, x[0]) + '</a><br><small>' + nf(x[1].n) + ' mouvements</small></td><td>' + vol(d, x[1].d, A, 'd') + dern(d, x[1].dd, A, 'd') + '</td><td>' + vol(d, x[1].a, A, 'a') + dern(d, x[1].da, A, 'a') + '</td></tr>';
      }).join('') + '</table>' + (!L.length ? '<p>Aucun aéroport ne correspond cette année-là (couverture ADS-B plus faible en ' + d.annee + ' pour certains aéroports).</p>' : '') + (!f && L.length > 120 ? '<p class="note">120 premiers affichés : filtrez pour voir les ' + nf(L.length) + '.</p>' : '')
      + '<p class="note">Source : ' + E(d.source) + '. Règle : ' + E(d.regle) + '. Calculé à partir des journées UTC du ' + E((d.jours_utc || []).join(' et du ')) + '.</p>';
  }
  function dessiner() {
    var b = $('pf88'); if (!b) return;
    styles(); b.className = 'v88';
    index().then(function (ix) {
      var L = (ix.annees || []).slice().sort(function (a, b) { return b - a; });
      if (!L.length) { b.innerHTML = '<p>Aucune année calculée pour l’instant.</p>'; return; }
      if (L.indexOf(etat.an) < 0) etat.an = L[0];
      return Promise.all([annee(etat.an), aps()]).then(function (r) {
        b.innerHTML = page(r[0], r[1], L) + (L.indexOf(new Date().getFullYear()) < 0 ? '<p class="note">L’année ' + new Date().getFullYear() + ' apparaîtra dès que les journées du 31/12 et du 01/01 seront archivées (en général le 2 ou le 3 janvier).</p>' : '');
      });
    }).catch(function () { b.innerHTML = '<p>Données momentanément indisponibles.</p>'; });
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-v88an]'); if (!t) return;
    etat.an = +t.getAttribute('data-v88an'); dessiner();
  });
  var mf = 0;
  document.addEventListener('input', function (e) {
    if (!e.target || e.target.id !== 'v88f') return;
    etat.f = e.target.value; clearTimeout(mf);
    mf = setTimeout(function () { dessiner(); setTimeout(function () { var x = $('v88f'); if (x) { x.focus(); x.setSelectionRange(x.value.length, x.value.length); } }, 60); }, 300);
  });
  function vue() { return (location.hash || '').replace(/^#/, '').split(/[?&=]/)[0]; }
  /* fiche aéroport : une ligne par année */
  function fiche() {  // le site réécrit l'adresse en « #aeroport » : le code est lu dans la fiche (#a75, data-code)
    var tente = 0, fait = {};
    (function poser() {
      if (vue() !== 'aeroport') return;
      if (++tente < 45) setTimeout(poser, 700);
      var ap = $('a75'), c = ap && ap.dataset.code; if (!c || $('a75-pf88') || fait[c]) return;
      fait[c] = 1;
      index().then(function (ix) {
        var L = (ix.annees || []).slice().sort(function (a, b) { return b - a; }).slice(0, 3);
        return Promise.all(L.map(annee).concat([aps()])).then(function (R) {
          var A = R.pop(), lignes = R.map(function (d) { var x = (d.aeroports || {})[c]; return x ? '<li><b>' + d.annee + '</b> : décollage ' + vol(d, x.d, A, 'd') + ' ; atterrissage ' + vol(d, x.a, A, 'a') + dern(d, x.dd, A, 'd') + '</li>' : ''; }).join('');
          var box = $('a75'); if (!lignes || !box || box.dataset.code !== c || $('a75-pf88')) { fait[c] = 0; return; }
          styles();
          var b = document.createElement('details'); b.id = 'a75-pf88'; var p = $('a75plus'); if (p && p.parentNode === box) box.insertBefore(b, p); else box.appendChild(b);
          b.innerHTML = '<summary>🎉 Premiers vols de l’année <small>1er janvier, heure locale</small></summary><div class="a75-in v88"><ul>' + lignes + '</ul><p class="note"><a href="#premieres-fois">Tous les aéroports et le premier vol du monde →</a></p></div>';
          fait[c] = 0;
        });
      }).catch(function () { fait[c] = 0; });
    })();
  }
  function ouvrir() { if (vue() === 'premieres-fois') dessiner(); else if (vue() === 'aeroport') fiche(); }
  /* recherche */
  var RX = /\b(premiers? vols? de l ?annee|derniers? vols? de l ?annee|premieres? fois|premier (vol|decollage|atterrissage|a380|747|777|787|a350)( de l ?annee)?( 20\d\d)?|first flight of the year)\b/;
  var jeton = 0, mt = 0;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function recherche() {
    var g = $('gRes'), q = question(), n = N(q), b = $('v88r'), k = ++jeton;
    if (!g || !RX.test(n) || (/premier (vol|decollage|atterrissage)$/.test(n))) { if (b) b.remove(); return; }
    var ma = n.match(/\b(20\d\d)\b/), code = (q.match(/\b[A-Z]{3}\b/) || [''])[0];
    index().then(function (ix) {
      var L = (ix.annees || []).slice().sort(function (a, b) { return b - a; }); if (!L.length) return;
      var an = ma && L.indexOf(+ma[1]) >= 0 ? +ma[1] : L[0];
      return Promise.all([annee(an), aps()]).then(function (r) {
        if (k !== jeton) return;
        var d = r[0], A = r[1], m = d.monde, h = '';
        if (code && d.aeroports[code]) h = '<p>' + nomAp(A, code) + ', 1er janvier ' + an + ' : décollage ' + vol(d, d.aeroports[code].d, A, 'd') + ' ; atterrissage ' + vol(d, d.aeroports[code].a, A, 'a') + dern(d, d.aeroports[code].dd, A, 'd') + '</p>';
        var fm = Object.keys(d.familles || {}).filter(function (f) { return n.indexOf(N(f).replace(/^(airbus|boeing) /, '')) >= 0; })[0];
        if (fm) { var v = d.familles[fm]; h += '<p>Premier ' + E(fm) + ' de ' + an + ' : ' + vol(d, [v[0], v[1], v[2], v[3], v[5]], A, 'd') + ' <small>de ' + nomAp(A, v[4]) + '</small></p>'; }
        if (/dernier/.test(n) && d.monde_dernier) { var w = d.monde_dernier; h += '<p>🌙 Dernier vol de ligne de ' + (an - 1) + ' : ' + vol(d, [w[0], w[1], w[2], w[3], w[5]], A, 'd') + ' <small>de ' + nomAp(A, w[4]) + '</small></p>'; }
        if (m) h += '<p>Premier vol de ligne du monde en ' + an + ' : ' + vol(d, [m[0], m[1], m[2], m[3], m[5]], A, 'd') + ' <small>de ' + nomAp(A, m[4]) + '</small></p>';
        styles();
        b = $('v88r'); if (!b) { b = document.createElement('div'); b.id = 'v88r'; b.className = 'v88'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0'; }
        if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
        b.innerHTML = '<h3 style="margin:0 0 4px">🎉 Les premières fois de ' + an + '</h3>' + h + '<p style="margin:4px 0"><a href="#premieres-fois">Tous les aéroports et tous les avions →</a></p>';
      });
    }).catch(function () {});
  }
  function demarrer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#v88r'))) { clearTimeout(mt); mt = setTimeout(recherche, 200); return; } }).observe(g, { childList: true });
    ouvrir();
  }
  window.addEventListener('hashchange', ouvrir);
  window.CRPremieres = { dessiner: dessiner, recherche: recherche };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
