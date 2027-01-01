/* Cotes & Routes – site-v91 (01/01/2027, séance Amélioration, idée du « Regard du passionné » : « Ce jour-là » sur l'accueil).
   Encadré « 📅 Ce jour-là dans l'aviation » sous « Que cherchez-vous ? » : premiers vols d'avions, créations de compagnies et
   ouvertures d'aéroports tombant à la date du jour (toutes années), avec « il y a N ans » ; les anniversaires ronds d'abord.
   Données : data/calendrier-histoire.json (robot histoire-wikidata.yml, Wikidata CC0, archivé chaque jour ; fichier déjà lu
   par l'accueil, 22 Ko compressés). Aviation militaire écartée. Rien ne s'affiche si aucun événement ce jour-là.
   Recherche : « ce jour-là dans l'aviation », « que s'est-il passé le 2 mars », « éphéméride 14 juillet ». */
(function () {
  'use strict';
  if (window.CR91) return; window.CR91 = true;
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], MN = MOIS.map(N);
  var MIL = /marine|air ?force|army|navy|armee|armée|militar|luftwaffe|luftstreitkr|defen[cs]e|royal air|bomb|chasse|fighter/i;
  var P = null;
  function charger() { return P = P || fetch('data/calendrier-histoire.json').then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { P = null; throw e; }); }
  function md(d) { return ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function libelle(m) { return +m.slice(3) + (m.slice(3) === '01' ? 'er' : '') + ' ' + MOIS[+m.slice(0, 2) - 1]; }
  function duJour(d, m) {
    var an = new Date().getFullYear();
    return (d.evenements || []).filter(function (e) { return e[0] === m && !MIL.test(e[3] + ' ' + (e[4] || '')); })
      .map(function (e) { var n = an - e[1]; return { e: e, n: n, rond: n > 0 && n % 5 === 0 ? (n % 25 === 0 ? 2 : 1) : 0, poids: e[2] === 'vol' ? 2 : e[2] === 'cie' ? 1 : 0 }; })
      .sort(function (a, b) { return b.rond - a.rond || b.poids - a.poids || a.e[1] - b.e[1]; });
  }
  function ligne(x) {
    var e = x.e, t;
    if (e[2] === 'vol') t = '✈️ premier vol du <b>' + E(e[3]) + '</b>' + (e[4] ? ' <span class="v91n">(' + E(e[4]) + ')</span>' : '');
    else if (e[2] === 'cie') { var c = String(e[4] || '').split(' · ')[0]; t = '🏷️ création de <b>' + (c && /^[A-Z0-9]{2,3}$/.test(c) ? '<a href="#compagnie=' + E(c) + '">' + E(e[3]) + '</a>' : E(e[3])) + '</b>' + (/disparue/.test(e[4] || '') ? ' <span class="v91n">(' + E(String(e[4]).split(' · ').slice(1).join(' · ')) + ')</span>' : ''); }
    else t = '🛫 ouverture de l’<b>' + (e[4] ? '<a href="#aeroport=' + E(e[4]) + '">' + E(String(e[3]).replace(/^(a[ée]roport|a[ée]rodrome) (de |d’|d'|du |des )?/i, function (m) { return m; })) + '</a>' : E(e[3])) + '</b>';
    return '<li><b>' + e[1] + '</b> ' + (x.n > 0 ? '<span class="v91n">(il y a ' + x.n + ' an' + (x.n > 1 ? 's' : '') + ')</span>' : '') + ' : ' + t + '</li>';
  }
  function styles() {
    if ($('v91css')) return;
    var s = document.createElement('style'); s.id = 'v91css';
    s.textContent = '.v91{margin:12px 0 18px;padding:12px 16px;border-radius:14px;border:1px solid rgba(127,140,160,.35);background:rgba(27,111,209,.06)}' +
      '.v91 h3{margin:0 0 6px;font-size:1.05rem}.v91 ul{margin:4px 0 0;padding-left:20px}.v91 li{margin:3px 0;line-height:1.45;font-size:16px;overflow-wrap:anywhere}' +
      '.v91 .v91n{opacity:.8;font-size:15px}.v91 a.v91t{display:inline-block;min-height:32px;padding-top:6px}';
    document.head.appendChild(s);
  }
  function bloc(id, m, L, max) {
    styles();
    var b = $(id) || document.createElement('div'); b.id = id; b.className = 'v91';
    b.innerHTML = '<h3>📅 Le ' + libelle(m) + ' dans l’aviation</h3>' + (L.length ? '<ul>' + L.slice(0, max).map(ligne).join('') + '</ul>' : '<p class="v91n">Aucun événement de nos données ce jour-là.</p>')
      + '<p class="v91n">Premiers vols, créations de compagnies et ouvertures d’aéroports (Wikidata, CC0). <a class="v91t" href="#calendrier">Tout le calendrier de l’aviation →</a></p>';
    return b;
  }
  function accueil() {
    var sec = document.querySelector('section[data-view="accueil"]'); if (!sec || $('v91a')) return;
    var m = md(new Date());
    charger().then(function (d) {
      var L = duJour(d, m); if (!L.length || $('v91a')) return;
      var b = bloc('v91a', m, L, 4), ap = $('v83a') || $('v62Portail');
      if (ap && ap.parentNode) ap.parentNode.insertBefore(b, ap.nextSibling); else sec.insertBefore(b, sec.firstChild);
    }).catch(function () {});
  }
  /* recherche */
  var RX = /\b(ce jour la( dans l aviation)?|ephemeride|que s est il passe (le|un) |anniversaires? (de l )?aviation|il y a \d+ ans aujourd hui)/;
  var jeton = 0, mt = 0;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function recherche() {
    var g = $('gRes'), n = N(question()), b = $('v91r'), k = ++jeton;
    if (!g || !RX.test(n) || /compagnies?|disparu/.test(n)) { if (b) b.remove(); return; }
    var m = md(new Date()), r = n.match(/\b(\d{1,2}|1er) (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/);
    if (r) m = ('0' + (MN.indexOf(r[2]) + 1)).slice(-2) + '-' + ('0' + parseInt(r[1], 10 || 1)).slice(-2).replace('NaN', '01');
    if (r && r[1] === '1er') m = m.slice(0, 3) + '01';
    charger().then(function (d) {
      if (k !== jeton) return;
      b = bloc('v91r', m, duJour(d, m), 10);
      if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
    }).catch(function () {});
  }
  function demarrer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#v91r'))) { clearTimeout(mt); mt = setTimeout(recherche, 200); return; } }).observe(g, { childList: true });
    setTimeout(accueil, 1200);
  }
  window.addEventListener('hashchange', function () { if (!location.hash || location.hash === '#accueil') setTimeout(accueil, 300); });
  window.CR91 = { recherche: recherche, accueil: accueil };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
