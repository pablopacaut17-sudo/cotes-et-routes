/* Cotes & Routes – site-v82 (31/12/2026, séance Amélioration, « Croissance » + idée du « Regard du passionné »).
   « 🎂 Anniversaires de l'année » : chaque année, d'office, sans retouche (l'année vient de l'horloge du visiteur) :
   1. Compagnies disparues (#compagnies-disparues) : compagnies FONDÉES il y a 100, 90, 75, 60, 50, 40, 30 ou 25 ans
      et compagnies DISPARUES il y a 50, 40, 30, 25, 20, 15 ou 10 ans (data/rubriques/compagnies-disparues.json, Wikidata CC0) ;
   2. Pionniers (#pionniers) : aviateurs et astronautes NÉS il y a 150, 125, 100, 90 ou 75 ans (data/rubriques/pionniers.json) ;
   3. Accidents marquants (#accidents-marquants) : « en mémoire », accidents d'au moins 20 morts survenus il y a 50, 40, 30,
      25, 20 ou 10 ans, jour par jour (data/rubriques/accidents-marquants.json, base du site, militaire écarté).
   Données tenues à jour chaque jour par le robot rubriques-vivantes.yml et archivées (bouton « 🗓️ Voir à une date passée »).
   Recherche : « anniversaires », « anniversaires 2027 », « il y a 50 ans », « compagnies fondées en 1927 ».
   Rien n'est lu tant que la rubrique (ou la recherche) n'est pas ouverte. */
(function () {
  'use strict';
  if (window.CR82) return;
  window.CR82 = true;
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var AN = new Date().getFullYear();
  function wp(t) { return t ? 'https://fr.wikipedia.org/wiki/' + encodeURIComponent(String(t).replace(/ /g, '_')) : ''; }
  function lien(nom, art) { var u = wp(art); return u ? '<a href="' + E(u) + '" target="_blank" rel="noopener">' + E(nom) + '</a>' : E(nom); }

  function styles() {
    if ($('v82css')) return;
    var st = document.createElement('style'); st.id = 'v82css';
    st.textContent = '.v82{margin:14px 0 18px;padding:14px 16px;border-radius:14px;border:1px solid rgba(127,140,160,.35);background:rgba(10,124,255,.05)}' +
      '.v82 h3{margin:0 0 8px;font-size:1.1rem}.v82 h4{margin:12px 0 4px;font-size:1rem}.v82 ul{margin:4px 0 0;padding-left:20px}' +
      '.v82 li{margin:3px 0;line-height:1.45;font-size:16px}.v82 .v82n{opacity:.8;font-size:15px}.v82 details summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:600}';
    document.head.appendChild(st);
  }
  function poser(vue, html) {
    var sec = document.querySelector('section[data-view="' + vue + '"]'); if (!sec) return;
    styles();
    var b = sec.querySelector('.v82');
    if (!b) {
      b = document.createElement('div'); b.className = 'v82';
      var ap = sec.querySelector('p.lead') || sec.querySelector('h2');
      if (ap && ap.parentNode === sec) sec.insertBefore(b, ap.nextSibling); else sec.insertBefore(b, sec.firstChild);
    }
    b.innerHTML = html;
  }
  function groupes(liste, ecarts, an, rendu, max, A) {
    var out = ''; A = A || AN;
    ecarts.forEach(function (n) {
      var L = liste.filter(function (x) { return an(x) === A - n; });
      if (!L.length) return;
      out += '<h4>' + n + ' ans (' + (A - n) + ')</h4><ul>' + L.slice(0, max || 12).map(rendu).join('') + (L.length > (max || 12) ? '<li class="v82n">… et ' + (L.length - (max || 12)) + ' autres</li>' : '') + '</ul>';
    });
    return out;
  }

  function compagnies(A) {
    return J('data/rubriques/compagnies-disparues.json').then(function (d) {
      var L = (d.compagnies || []).slice().sort(function (a, b) { return (b[6] || 0) - (a[6] || 0); });
      var r = function (x) { return '<li>' + lien(x[0], x[7]) + ' <span class="v82n">· ' + E(x[1] || '') + ' · ' + (x[2] || '?') + '–' + (x[3] || '?') + (x[4] ? ' · ' + E(x[4]) : '') + '</span></li>'; };
      var f = groupes(L, [100, 90, 75, 60, 50, 40, 30, 25], function (x) { return +x[2]; }, r, 10, A);
      var g = groupes(L, [50, 40, 30, 25, 20, 15, 10], function (x) { return +x[3]; }, r, 10, A);
      return (f ? '<details open><summary>✈️ Fondées il y a…</summary>' + f + '</details>' : '') + (g ? '<details' + (f ? '' : ' open') + '><summary>🕰️ Disparues il y a…</summary>' + g + '</details>' : '');
    });
  }
  function pionniers() {
    return J('data/rubriques/pionniers.json').then(function (d) {
      var vus = {}, L = [];
      (d.aviateurs || []).concat(d.astronautes || [], d.ingenieurs || []).forEach(function (x) { if (x && !vus[x[0]]) { vus[x[0]] = 1; L.push(x); } });
      L.sort(function (a, b) { return (b[4] || 0) - (a[4] || 0); });
      return groupes(L, [150, 125, 100, 90, 75], function (x) { return parseInt(x[3], 10); }, function (x) {
        return '<li>' + lien(x[0], x[2]) + ' <span class="v82n">· né(e) en ' + E(x[3]) + (x[1] ? ' · ' + E(x[1]) : '') + '</span></li>';
      }, 12);
    });
  }
  function accidents() {
    return J('data/rubriques/accidents-marquants.json').then(function (d) {
      var L = [];
      Object.keys(d.jour || {}).forEach(function (j) { (d.jour[j] || []).forEach(function (x) { if (x && (x[6] || x[2] || x[1])) L.push({ j: j, x: x }); }); });
      L.sort(function (a, b) { return a.j < b.j ? -1 : 1; });
      return groupes(L, [50, 40, 30, 25, 20, 10], function (o) { return +o.x[0]; }, function (o) {
        var x = o.x, m = o.j.split('-');
        return '<li><b>' + (+m[1]) + ' ' + MOIS[(+m[0]) - 1] + ' ' + E(x[0]) + '</b> · ' + E(x[6] || x[1] || 'accident') + (x[2] ? ', ' + E(x[2]) : '') + (x[3] && x[3].length > 2 ? ' (' + E(x[3]) + ')' : '') + ' <span class="v82n">· ' + E(x[4]) + ' morts' + (x[5] ? ' · ' + E(x[5]) : '') + '</span></li>';
      }, 20);
    });
  }
  var RUB = {
    'compagnies-disparues': [compagnies, '🎂 Anniversaires de ' + AN, 'Compagnies dont c’est un anniversaire « rond » cette année.'],
    pionniers: [pionniers, '🎂 Anniversaires de ' + AN, 'Pionniers et astronautes nés il y a un nombre rond d’années.'],
    'accidents-marquants': [accidents, '🕯️ En mémoire, en ' + AN, 'Accidents d’au moins 20 morts survenus il y a 10, 20, 25, 30, 40 ou 50 ans.']
  };
  function vue() { return (location.hash || '').replace(/^#/, '').split(/[?&=]/)[0]; }
  var faits = {};
  function ouvrir() {
    var v = vue(), R = RUB[v]; if (!R || faits[v]) return;
    faits[v] = 1;
    R[0]().then(function (h) {
      poser(v, '<h3>' + R[1] + '</h3><p class="v82n">' + R[2] + ' Source : Wikidata (CC0) et base des accidents du site, mise à jour chaque jour.</p>' + (h || '<p>Aucun anniversaire rond cette année dans nos données.</p>'));
    }).catch(function () { faits[v] = 0; });
  }
  window.addEventListener('hashchange', ouvrir);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ouvrir); else ouvrir();

  /* recherche : « anniversaires », « il y a 50 ans », « fondées en 1927 » */
  var RX = /\b(anniversaires?|il y a \d{2,3} ans|fondees? en (1[89]\d\d|20\d\d)|centenaire)\b/;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var t = 0;
  function recherche() {
    var g = $('gRes'), n = N(question()), b = $('v82r');
    if (!g || !RX.test(n)) { if (b) b.remove(); return; }
    var m = n.match(/fondees? en (\d{4})/), an = m ? +m[1] : 0, ma = n.match(/anniversaires? (?:de |en )?(19\d\d|20\d\d)/), A = ma ? +ma[1] : AN;
    var p = an ? J('data/rubriques/compagnies-disparues.json').then(function (d) {
      var L = (d.compagnies || []).filter(function (x) { return +x[2] === an; }).sort(function (a, b) { return (b[6] || 0) - (a[6] || 0); });
      return L.length ? '<ul>' + L.slice(0, 15).map(function (x) { return '<li>' + lien(x[0], x[7]) + ' <span class="v82n">· ' + E(x[1]) + ' · ' + x[2] + '–' + (x[3] || '?') + '</span></li>'; }).join('') + '</ul>' : '<p>Aucune compagnie disparue fondée en ' + an + ' dans nos données.</p>';
    }) : compagnies(A).catch(function () { return ''; });
    p.then(function (h) {
      styles(); b = $('v82r'); if (!b) { b = document.createElement('div'); b.id = 'v82r'; b.className = 'v82'; }
      b.innerHTML = '<h3>🎂 ' + (an ? 'Compagnies disparues fondées en ' + an : 'Anniversaires de l’aviation en ' + A) + '</h3>' + h +
        '<p><a href="#compagnies-disparues">Compagnies (fondées ou disparues il y a 10 à 100 ans) →</a><br><a href="#pionniers">Pionniers nés il y a 75 à 150 ans →</a><br><a href="#accidents-marquants">En mémoire : accidents d’il y a 10 à 50 ans →</a></p>';
      if (b.parentNode !== g) g.insertBefore(b, g.firstChild);
    }).catch(function () {});
  }
  document.addEventListener('input', function (e) { if (e.target && /^gq/.test(e.target.id || '')) { clearTimeout(t); t = setTimeout(recherche, 350); } }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && /^gq/.test(e.target.id || '')) setTimeout(recherche, 400); }, true);
})();
