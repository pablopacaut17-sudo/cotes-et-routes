/* Cotes & Routes — « Les avions qui changent de maillot » (Regard du passionné, idée du 01/01/2027 au soir ; fait le 02/01/2027).
   Données : data/maillots/ (robot maillots.yml + outils/maillots.py, archives ADSB.lol ODbL) : compagnie habituelle de chaque
   avion de ligne semaine par semaine (préfixe OACI de l'indicatif : au moins 3 vols et 75 % des vols de la semaine) ;
   un changement d'une semaine à la suivante = location avec équipage, transfert de flotte, nouvelle compagnie, vente…
   Affichage : section sous les classements de la rubrique #voyageurs (choix de la semaine), ligne dans la fiche avion
   (#avion=…) quand l'avion a changé de compagnie, recherche « avions qui changent de compagnie », « avions loués »,
   « changement de compagnie F-HBXA ». Fichiers lus seulement quand on en a besoin. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]+/g, ' ').trim(); };
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  function date(j) { var p = String(j || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : E(j); }
  function imm(r, h) { var x = r || h; return x ? '<a href="#avion=' + encodeURIComponent(x) + '">' + E(x) + '</a>' : '?'; }
  function cie(d, c) { var n = (d.compagnies || {})[c]; return n ? E(n) + ' <small>(' + E(c) + ')</small>' : E(c); }
  var etat = { k: '' };
  function styles() {
    if ($('m92css')) return;
    var s = document.createElement('style'); s.id = 'm92css';
    s.textContent = '.m92{overflow-x:auto;margin-top:14px}.m92 table{width:100%;border-collapse:collapse;font-size:15px}.m92 td,.m92 th{padding:4px 6px;border-bottom:1px solid var(--line,#dde);text-align:left;vertical-align:top;overflow-wrap:anywhere}'
      + '.m92 select{font-size:16px;min-height:44px;max-width:100%;border-radius:10px;padding:0 8px}.m92 small{opacity:.8}';
    document.head.appendChild(s);
  }
  function tableau(d, L) {
    return '<table><tr><th>Avion</th><th>Avant</th><th>Après</th></tr>' + L.map(function (x) {  // [immat, hex, type, avant, après, vols avant, vols après]
      return '<tr><td>' + imm(x[0], x[1]) + '<br><small>' + E((d.noms_types || {})[x[2]] || x[2]) + '</small></td><td>' + cie(d, x[3]) + '<br><small>' + x[5] + ' vols</small></td><td>→ ' + cie(d, x[4]) + '<br><small>' + x[6] + ' vols</small></td></tr>';
    }).join('') + '</table>';
  }
  function section() {
    var v = $('vy89'); if (!v) return;
    var b = $('m92'); if (!b) { b = document.createElement('div'); b.id = 'm92'; b.className = 'm92'; v.parentNode.insertBefore(b, v.nextSibling); }
    styles();
    J('data/maillots/index.json').then(function (ix) {
      var S = ix.semaines || [], k = etat.k || ix.derniere || S[0]; if (!k) throw 0;
      return J('data/maillots/semaines/' + k + '.json').then(function (d) {
        var L = d.changements || [];
        b.innerHTML = '<h3>🎽 Les avions qui changent de maillot</h3>'
          + '<p class="note">Avions de ligne dont la compagnie habituelle (indicatif radio : au moins 3 vols et 75 % des vols de la semaine) n’est plus la même que la semaine précédente : location avec équipage, transfert entre filiales, vente, nouvelle compagnie. '
          + E(ix.avions_avec_changement || 0) + ' avions ont changé au moins une fois depuis février 2023.</p>'
          + '<label>Semaine : <select id="m92s">' + S.map(function (s) { return '<option value="' + E(s) + '"' + (s === k ? ' selected' : '') + '>' + E(s) + '</option>'; }).join('') + '</select></label>'
          + '<p>Du ' + date(d.du) + ' au ' + date(d.au) + ' : <b>' + L.length + ' changement' + (L.length > 1 ? 's' : '') + '</b> sur ' + (d.avions_suivis || 0).toLocaleString('fr-FR') + ' avions suivis.</p>'
          + (d.premiere ? '<p class="note">Première semaine des archives : pas de semaine précédente à comparer.</p>' : L.length ? tableau(d, L.slice(0, 200)) : '')
          + '<p class="note">Source : ' + E(d.source) + '. Règle : ' + E(d.regle) + '.</p>';
      });
    }).catch(function () { b.innerHTML = '<h3>🎽 Les avions qui changent de maillot</h3><p class="note">Calcul en cours : la liste apparaît après le premier passage du robot.</p>'; });
  }
  /* fiche avion : historique de ses compagnies */
  function fiche() {
    var m = (location.hash || '').match(/^#avion=([^&?]+)/); if (!m) return;
    var im = decodeURIComponent(m[1]).toUpperCase();
    J('data/maillots/par-avion.json').then(function (P) {
      var L = (P.avions || {})[im]; if (!L || !L.length) return;
      var box = document.querySelector('.v64, #avRes, #avionRes') || null;
      var h = Array.prototype.slice.call(document.querySelectorAll('h2,h3')).filter(function (z) { return z.offsetParent && z.textContent.indexOf(im) >= 0; })[0];
      var hote = box || (h && h.parentNode); if (!hote || hote.querySelector('.m92f')) return;
      var z = document.createElement('div'); z.className = 'm92f';
      z.innerHTML = '<h4>🎽 Changements de compagnie observés</h4><ul>' + L.map(function (x) { return '<li>Semaine ' + E(x[0]) + ' : ' + cie(P, x[1]) + ' → ' + cie(P, x[2]) + '</li>'; }).join('')
        + '</ul><p class="note">D’après l’indicatif radio de ses vols (ADSB.lol, ODbL) ; voir « Les avions qui changent de maillot » dans <a href="#voyageurs">Avions les plus voyageurs</a>.</p>';
      hote.appendChild(z);
    }).catch(function () {});
  }
  /* recherche */
  var RX = /\b(changent de (maillot|compagnie)|change de (maillot|compagnie)|changements? de compagnie|avions? loues?|location avec equipage|wet lease|maillots?|transferts? de flotte)\b/;
  var jeton = 0, mt = 0;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function recherche() {
    var g = $('gRes'), q = question(), n = N(q), b = $('m92r'), k = ++jeton;
    if (!g || !RX.test(n)) { if (b) b.remove(); return; }
    var im = (q.toUpperCase().match(/\b([A-Z0-9]{1,2}-[A-Z0-9]{2,5}|N[1-9][0-9A-Z]{1,4})\b/) || [])[1];
    Promise.all([J('data/maillots/index.json'), J('data/maillots/par-avion.json')]).then(function (r) {
      var ix = r[0], P = r[1];
      return J('data/maillots/semaines/' + ix.derniere + '.json').then(function (d) {
        if (k !== jeton) return;
        var h = '';
        if (im) { var L = (P.avions || {})[im]; h += L && L.length ? '<p><b>' + imm(im) + '</b> : ' + L.map(function (x) { return 'semaine ' + E(x[0]) + ' ' + cie(P, x[1]) + ' → ' + cie(P, x[2]); }).join(' ; ') + '.</p>' : '<p>' + E(im) + ' : aucun changement de compagnie observé depuis février 2023.</p>'; }
        var L2 = d.changements || [];
        h += '<p>Semaine ' + E(d.semaine) + ' (' + date(d.du) + ' → ' + date(d.au) + ') : <b>' + L2.length + ' avions</b> ont changé de compagnie habituelle.</p><ul>'
          + L2.slice(0, 6).map(function (x) { return '<li>' + imm(x[0], x[1]) + ' : ' + cie(d, x[3]) + ' → ' + cie(d, x[4]) + '</li>'; }).join('') + '</ul>';
        styles();
        b = $('m92r'); if (!b) { b = document.createElement('div'); b.id = 'm92r'; b.className = 'm92'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0'; }
        if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
        b.innerHTML = '<h3 style="margin:0 0 4px">🎽 Les avions qui changent de maillot</h3>' + h + '<p style="margin:4px 0 0"><a href="#voyageurs">Toute la liste, semaine par semaine ›</a></p>';
      });
    }).catch(function () {});
  }
  function vue() { return (location.hash || '').replace(/^#/, '').split(/[?&=]/)[0]; }
  function ouvrir() { if (vue() === 'voyageurs') section(); if (vue() === 'avion') { setTimeout(fiche, 2500); setTimeout(fiche, 7000); } }
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'm92s') { etat.k = e.target.value; section(); } });
  function demarrer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#m92r'))) { clearTimeout(mt); mt = setTimeout(recherche, 250); return; } }).observe(g, { childList: true });
    ouvrir();
  }
  window.addEventListener('hashchange', ouvrir);
  window.CRMaillots = { section: section, recherche: recherche, fiche: fiche };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
