/* Cotes & Routes – site-v87 (01/01/2027, « Regard du passionné » : « Quel avion sur ma ligne ? ») :
   dans la recherche universelle, « quel avion pour Paris Nice », « avions Paris-Londres », « type d'avion CDG NCE »,
   « quel avion entre Madrid et Barcelone » → pour chaque ligne du top 300 qui relie les deux villes (ou codes IATA) :
   les types d'avions vus ces 30 derniers jours (part des vols, sièges typiques) et les compagnies, avec lien vers la
   rubrique « Lignes les plus fréquentées ». Données : data/lignes/top300.json (robot lignes-top300.yml, vols observés
   ADSB.lol ODbL ; archivé chaque jour par l'archiveur, consultable à une date passée). Lu seulement si la question s'y prête.
   ?v=2 (01/01/2027) : types d'avions de chaque compagnie de la ligne (champ types_cie de top300.json, outils/top-lignes.py). */
(function () {
  'use strict';
  if (window.CRAvionLigne) return;
  var $ = function (id) { return document.getElementById(id); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var fr = function (j) { var m = String(j || '').match(/^(\d{4})-(\d\d)-(\d\d)$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(j || ''); };
  var nf = function (x, d) { return (+x || 0).toLocaleString('fr-FR', { maximumFractionDigits: d || 0 }); };
  // noms français → noms du fichier (souvent en anglais ou dans la langue du pays)
  var SYN = { londres: 'london', barcelone: 'barcelona', francfort: 'frankfurt', munich: 'munchen', lisbonne: 'lisbon', rome: 'rome',
    milan: 'milan', venise: 'venezia', naples: 'napoli', geneve: 'geneva', bale: 'basel', vienne: 'vienna', prague: 'prague',
    varsovie: 'warsaw', moscou: 'moscow', athenes: 'athens', le_caire: 'cairo', pekin: 'beijing', canton: 'guangzhou', tokyo: 'tokyo',
    seoul: 'seoul', singapour: 'singapore', copenhague: 'copenhagen', stockholm: 'stockholm', bruxelles: 'brussels', dublin: 'dublin',
    edimbourg: 'edinburgh', seville: 'sevilla', malaga: 'malaga', palma: 'palma', new: 'new york', montreal: 'montreal',
    mexico: 'mexico', sao: 'sao paulo', bombay: 'mumbai', delhi: 'delhi', dubai: 'dubai', doha: 'doha', istanbul: 'istanbul', oslo: 'oslo',
    helsinki: 'helsinki', marrakech: 'marrakech', alger: 'algiers', tunis: 'tunis', sydney: 'sydney', melbourne: 'melbourne' };
  var VIDE = { quel: 1, quels: 1, quelle: 1, quelles: 1, avion: 1, avions: 1, appareil: 1, appareils: 1, type: 1, types: 1, pour: 1, sur: 1,
    entre: 1, et: 1, de: 1, du: 1, des: 1, la: 1, le: 1, les: 1, l: 1, d: 1, a: 1, ma: 1, mon: 1, ligne: 1, vol: 1, vols: 1, est: 1, ce: 1,
    qu: 1, quoi: 1, utilise: 1, utilises: 1, vole: 1, volent: 1, en: 1, au: 1, aux: 1, fait: 1, font: 1, modele: 1, modeles: 1, y: 1, il: 1, on: 1, prend: 1 };
  var RX = /\b(avion|avions|appareil|appareils|type|types|modele|modeles)\b/;
  var TOP = null;
  function top() { if (!TOP) TOP = fetch('data/lignes/top300.json').then(function (r) { return r.ok ? r.json() : null; }).catch(function () { TOP = null; return null; }); return TOP; }
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function lieux(q) {
    var brut = q.match(/\b[A-Z]{3}\b/g) || [];
    var n = N(q).replace(/\bnew york\b/g, 'new').replace(/\ble caire\b/g, 'le_caire').replace(/\bsao paulo\b/g, 'sao');
    return n.split(' ').filter(function (w) { return w && !VIDE[w] && (w.length >= 3 || SYN[w]); }).map(function (w) { return SYN[w] || w; })
      .concat(brut.map(function (c) { return c.toLowerCase(); })).filter(function (w, i, L) { return L.indexOf(w) === i; });
  }
  function cote(l, s, t) {  // t (mot) désigne le côté s (« a » ou « b ») de la ligne l ?
    var code = l[s].toLowerCase(), v = ' ' + N(l['v' + s]) + ' ', nom = ' ' + N(l['n' + s]) + ' ';
    return t === code || t.length >= 4 && (v.indexOf(' ' + t) >= 0 || nom.indexOf(' ' + t + ' ') >= 0);
  }
  function lignes(d, T) {
    if (T.length < 2) return [];
    var R = [];
    (d.lignes || []).forEach(function (l) {
      for (var i = 0; i < T.length; i++) for (var j = 0; j < T.length; j++) {
        if (i !== j && cote(l, 'a', T[i]) && cote(l, 'b', T[j])) { R.push(l); return; }
      }
    });
    return R.slice(0, 4);
  }
  function carte(l, d) {
    var ty = (l.types || []).filter(function (x) { return x[0] !== '?'; }).slice(0, 6);
    var ci = (l.cies || []).slice(0, 5);
    return '<div style="margin:8px 0 10px"><p style="margin:2px 0"><b>' + E(l.va) + ' (' + E(l.a) + ') ↔ ' + E(l.vb) + ' (' + E(l.b) + ')</b> · '
      + nf(l.j, 1) + ' vols par jour · ' + nf(l.km) + ' km · ' + (l.min ? Math.floor(l.min / 60) + ' h ' + String(l.min % 60).padStart(2, '0') : '') + '</p>'
      + (ty.length ? '<table style="width:100%;border-collapse:collapse;margin:4px 0"><tr><th style="text-align:left">Type d’avion</th><th style="text-align:right">Part des vols</th><th style="text-align:right">Sièges typiques</th></tr>'
        + ty.map(function (x) {
          return '<tr><td><a href="#" class="v87q" data-q="' + E(x[2] || x[0]) + '">' + E(x[2] || x[0]) + '</a> <small>' + E(x[0]) + '</small></td><td style="text-align:right"><b>' + nf(x[1], 1) + ' %</b></td><td style="text-align:right">' + (x[3] ? nf(x[3]) : '—') + '</td></tr>';
        }).join('') + '</table>' : '<p>Types d’avions non transmis.</p>')
      + (ci.length ? '<p style="margin:2px 0" class="note">Compagnies : ' + ci.map(function (c) { var tc = (l.types_cie || {})[c[0]]; return E(c[1] || c[0]) + ' ' + nf(c[3], 1) + ' %' + (tc && tc.length ? ' <small>(' + tc.slice(0, 3).map(function (t) { return E(t[2] || t[0]) + ' ' + nf(t[1]) + ' %'; }).join(', ') + ')</small>' : ''); }).join(' · ') + '</p>' : '')
      + '</div>';
  }
  var mt = 0, jeton = 0;
  function recherche() {
    var g = $('gRes'), q = question(), b = $('v87r'), n = N(q), k = ++jeton;
    if (!g || q.length < 7 || !RX.test(n)) { if (b) b.remove(); return; }
    var T = lieux(q); if (T.length < 2) { if (b) b.remove(); return; }
    top().then(function (d) {
      if (k !== jeton) return;
      var L = d ? lignes(d, T) : [];
      b = $('v87r');
      if (!L.length) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('div'); b.id = 'v87r'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0;overflow-x:auto'; }
      if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
      b.innerHTML = '<h3 style="margin:0 0 4px">✈️ Quel avion sur cette ligne ?</h3><p class="note" style="margin:0 0 4px">Vols observés du ' + E(fr(d.debut)) + ' au ' + E(fr(d.fin)) + ' (30 jours, les deux sens, données ADS-B ouvertes).</p>'
        + L.map(function (l) { return carte(l, d); }).join('')
        + '<p style="margin:4px 0"><a href="#top-lignes">Toutes les lignes les plus fréquentées →</a></p>';
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.v87q'); if (!a) return;
    e.preventDefault();
    var x = $('gq2') && $('gq2').offsetParent ? $('gq2') : ($('gq3') && $('gq3').offsetParent ? $('gq3') : $('gq'));
    if (x) { x.value = a.getAttribute('data-q'); x.dispatchEvent(new Event('input', { bubbles: true })); x.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }
  });
  function demarrer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#v87r'))) { clearTimeout(mt); mt = setTimeout(recherche, 200); return; } }).observe(g, { childList: true });
  }
  window.CRAvionLigne = { recherche: recherche };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
