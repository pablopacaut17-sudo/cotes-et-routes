/* Cotes & Routes – site-v83 (31/12/2026, séance Amélioration, idée du « Regard du passionné » du 14/12 au soir).
   « 🕯️ Ce jour-là, elles ont cessé de voler » : les compagnies aériennes dont la fin d'activité tombe à la date du jour
   (même jour et même mois, toutes années), d'après la date complète de dissolution de Wikidata (P576 précise au jour,
   champ « fin_date » ajouté par le robot rubriques-vivantes.yml ; Wikidata CC0 ; fichier archivé chaque jour).
   1. Accueil : petit encadré sous « Que cherchez-vous ? » (lu 4 s après l'affichage, rien si aucune compagnie ce jour-là).
   2. Compagnies disparues (#compagnies-disparues) : même encadré en haut, avec le calendrier « choisir un autre jour ».
   3. Recherche : « compagnies disparues aujourd'hui », « compagnie disparue le 31 décembre », « ce jour-là compagnies ».
   Aucun effet tant que le robot n'a pas écrit les dates (ancien fichier sans « fin_date » : rien ne s'affiche). */
(function () {
  'use strict';
  if (window.CR83) return;
  window.CR83 = true;
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MN = MOIS.map(N);
  var F = 'data/rubriques/compagnies-disparues.json', P = null;
  function charger() { return P = P || fetch(F).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { P = null; throw e; }); }
  function md(d) { return ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function wp(t) { return t ? 'https://fr.wikipedia.org/wiki/' + encodeURIComponent(String(t).replace(/ /g, '_')) : ''; }
  function lien(x) { var u = wp(x[7]); return u ? '<a href="' + E(u) + '" target="_blank" rel="noopener">' + E(x[0]) + '</a>' : E(x[0]); }
  function duJour(d, m) {   // m = « MM-JJ »
    var L = (d.compagnies || []).filter(function (x) { return x[9] && x[9].slice(5) === m; });
    return L.sort(function (a, b) { return (b[6] || 0) - (a[6] || 0); });
  }
  function libelle(m) { return +m.slice(3) + (m.slice(3) === '01' ? 'er' : '') + ' ' + MOIS[+m.slice(0, 2) - 1]; }
  function liste(L, max) {
    var an = new Date().getFullYear();
    return '<ul>' + L.slice(0, max).map(function (x) {
      return '<li>' + lien(x) + ' <span class="v83n">· ' + E(x[1] || '') + (x[4] ? ' · ' + E(x[4]) : '') + ' · ' + (x[2] ? 'fondée en ' + x[2] + ', ' : '') + 'disparue le ' + E(x[9].split('-').reverse().join('/')) + ' (il y a ' + (an - +x[9].slice(0, 4)) + ' ans)</span></li>';
    }).join('') + (L.length > max ? '<li class="v83n">… et ' + (L.length - max) + ' autres</li>' : '') + '</ul>';
  }
  function styles() {
    if ($('v83css')) return;
    var st = document.createElement('style'); st.id = 'v83css';
    st.textContent = '.v83{margin:12px 0 18px;padding:12px 16px;border-radius:14px;border:1px solid rgba(127,140,160,.35);background:rgba(120,90,224,.06)}' +
      '.v83 h3{margin:0 0 6px;font-size:1.05rem}.v83 ul{margin:4px 0 0;padding-left:20px}.v83 li{margin:3px 0;line-height:1.45;font-size:16px}' +
      '.v83 .v83n{opacity:.8;font-size:15px}.v83 input[type=date]{min-height:44px;font-size:16px;margin:6px 8px 0 0}.v83 a.v83t{display:inline-block;min-height:32px;padding-top:6px}';
    document.head.appendChild(st);
  }
  function bloc(id, m, L, max, choix) {
    styles();
    var b = $(id) || document.createElement('div'); b.id = id; b.className = 'v83';
    b.innerHTML = '<h3>🕯️ Le ' + libelle(m) + ', elles ont cessé de voler</h3>' +
      (L.length ? liste(L, max) : '<p class="v83n">Aucune compagnie de nos données n’a disparu un ' + libelle(m) + '.</p>') +
      (choix ? '<label class="v83n">Choisir un autre jour : <input type="date" id="v83d" value="' + new Date().getFullYear() + '-' + m + '"></label>' : '') +
      '<p class="v83n">Date de fin d’activité publiée par Wikidata (CC0), mise à jour chaque jour. ' + (choix ? '' : '<a class="v83t" href="#compagnies-disparues">Toutes les compagnies disparues →</a>') + '</p>';
    return b;
  }
  /* 1. Accueil */
  function accueil() {
    var sec = document.querySelector('section[data-view="accueil"]');
    if (!sec || $('v83a')) return;
    var m = md(new Date());
    charger().then(function (d) {
      var L = duJour(d, m); if (!L.length || $('v83a')) return;
      var b = bloc('v83a', m, L, 4, false), p = $('v62Portail');
      if (p && p.parentNode) p.parentNode.insertBefore(b, p.nextSibling); else sec.insertBefore(b, sec.firstChild);
    }).catch(function () {});
  }
  /* 2. Rubrique Compagnies disparues */
  function rubrique() {
    var sec = document.querySelector('section[data-view="compagnies-disparues"]'); if (!sec) return;
    var m = md(new Date());
    charger().then(function (d) {
      if (!(d.compagnies || []).some(function (x) { return x[9]; })) return;
      function poser(mm) {
        var b = bloc('v83c', mm, duJour(d, mm), 15, true);
        if (!b.parentNode) { var ap = sec.querySelector('p.lead') || sec.querySelector('h2'); if (ap && ap.parentNode === sec) sec.insertBefore(b, ap.nextSibling); else sec.insertBefore(b, sec.firstChild); }
        var i = $('v83d'); if (i) i.onchange = function () { if (/^\d{4}-\d\d-\d\d$/.test(i.value)) poser(i.value.slice(5)); };
      }
      poser(m);
    }).catch(function () {});
  }
  function vue() { return (location.hash || '#accueil').replace(/^#/, '').split(/[?&=]/)[0] || 'accueil'; }
  function ouvrir() {
    var v = vue();
    if (v === 'compagnies-disparues' && !$('v83c')) rubrique();
    if (v === 'accueil') setTimeout(function () { if (window.requestIdleCallback) requestIdleCallback(accueil, { timeout: 3000 }); else accueil(); }, 4000);
  }
  window.addEventListener('hashchange', ouvrir);
  if (document.readyState === 'complete') ouvrir(); else window.addEventListener('load', ouvrir);

  /* 3. Recherche */
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function lireJour(n) {
    if (!/\b(compagnies?|cies?)\b/.test(n) || !/\b(disparu|disparue|disparues|ferme|fermee|fermees|faillite|cesse|ce jour la)\b/.test(n)) return null;
    if (/\b(aujourd hui|ce jour la|ce jour)\b/.test(n)) return md(new Date());
    var m = n.match(/\b(\d{1,2}|1er) (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)\b/);
    if (m) { var j = parseInt(m[1], 10) || 1, mo = MN.indexOf(m[2]) + 1; if (j >= 1 && j <= 31) return ('0' + mo).slice(-2) + '-' + ('0' + j).slice(-2); }
    return null;
  }
  var t = 0;
  function recherche() {
    var g = $('gRes'), m = lireJour(N(question())), b = $('v83r');
    if (!g || !m) { if (b) b.remove(); return; }
    charger().then(function (d) {
      if (!(d.compagnies || []).some(function (x) { return x[9]; })) return;
      b = bloc('v83r', m, duJour(d, m), 12, false);
      if (b.parentNode !== g) g.insertBefore(b, g.firstChild);
    }).catch(function () {});
  }
  document.addEventListener('input', function (e) { if (e.target && /^gq/.test(e.target.id || '')) { clearTimeout(t); t = setTimeout(recherche, 350); } }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && /^gq/.test(e.target.id || '')) setTimeout(recherche, 400); }, true);
})();
