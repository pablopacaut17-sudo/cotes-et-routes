/* Cotes & Routes – site-v84 (31/12/2026, séance Amélioration, idée du « Regard du passionné » : « avions neufs livrés
   cette semaine »).
   « 🆕 Nouveaux avions vus en vol » : avions de ligne repérés pour la première fois dans l'archive ADSB.lol (ODbL 1.0) et
   absents jusque-là de l'annuaire du site (base OpenSky d'août 2025 + ajouts précédents) : le plus souvent des avions
   neufs tout juste livrés, parfois un avion changé de pays ou d'immatriculation. Liste tenue chaque jour par le robot
   immat-vus.yml (data/immat/nouveaux.json, archivé chaque jour par l'archiveur).
   1. Rubrique Immatriculations (#immat) : encadré en haut (7 derniers jours, par type, puis « voir les 30 derniers jours »).
   2. Recherche : « nouveaux avions », « avions neufs », « avions livrés cette semaine », « nouveaux A350 ».
   Chaque immatriculation ouvre la fiche avion du site (#avion=…). */
(function () {
  'use strict';
  if (window.CR84) return;
  window.CR84 = true;
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var F = 'data/immat/nouveaux.json', P = null;
  function charger() { return P = P || fetch(F).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { P = null; throw e; }); }
  function depuis(j) { var d = new Date(); d.setDate(d.getDate() - j); return d.toISOString().slice(0, 10); }
  function exploitant(oaci) {
    try { /* global ALX */ if (typeof ALX !== 'undefined' && ALX[oaci]) return ALX[oaci][0]; } catch (e) {}
    return '';
  }
  function styles() {
    if ($('v84css')) return;
    var st = document.createElement('style'); st.id = 'v84css';
    st.textContent = '.v84{margin:12px 0 18px;padding:12px 16px;border-radius:14px;border:1px solid rgba(127,140,160,.35);background:rgba(46,157,98,.06)}' +
      '.v84 h3{margin:0 0 6px;font-size:1.05rem}.v84 h4{margin:10px 0 4px;font-size:1rem}.v84 ul{margin:4px 0 0;padding-left:20px}' +
      '.v84 li{margin:3px 0;line-height:1.45;font-size:16px}.v84 .v84n{opacity:.8;font-size:15px}.v84 a.r{font-weight:600}' +
      '.v84 button{min-height:44px;font-size:15px;border-radius:10px;border:1px solid rgba(127,140,160,.5);background:none;color:inherit;padding:6px 12px;cursor:pointer;margin-top:6px}';
    document.head.appendChild(st);
  }
  function rendu(L, jours, filtre) {
    var min = depuis(jours), M = L.filter(function (x) { return x[0] >= min && (!filtre || filtre(x)); });
    if (!M.length) return '<p class="v84n">Aucun nouvel avion repéré ces ' + jours + ' derniers jours' + (filtre ? ' pour cette recherche' : '') + '.</p>';
    var par = {};
    M.forEach(function (x) { var k = x[5] || x[3]; (par[k] = par[k] || []).push(x); });
    var cles = Object.keys(par).sort(function (a, b) { return par[b].length - par[a].length || a.localeCompare(b); });
    return '<p class="v84n">' + M.length + ' avion' + (M.length > 1 ? 's' : '') + ' en ' + jours + ' jours.</p>' + cles.slice(0, 25).map(function (k) {
      var A = par[k];
      return '<h4>' + E(k) + ' <span class="v84n">(' + A.length + ')</span></h4><ul>' + A.slice(0, 20).map(function (x) {
        var ex = exploitant(x[4]);
        return '<li><a class="r" href="#avion=' + encodeURIComponent(x[1]) + '">' + E(x[1]) + '</a> <span class="v84n">· ' + E(ex ? ex + ' (' + x[4] + ')' : x[4]) + ' · vu le ' + E(x[0].split('-').reverse().join('/')) + '</span></li>';
      }).join('') + (A.length > 20 ? '<li class="v84n">… et ' + (A.length - 20) + ' autres</li>' : '') + '</ul>';
    }).join('') + (cles.length > 25 ? '<p class="v84n">… et ' + (cles.length - 25) + ' autres types.</p>' : '');
  }
  function bloc(id, titre, html) {
    styles();
    var b = $(id) || document.createElement('div'); b.id = id; b.className = 'v84';
    b.innerHTML = '<h3>🆕 ' + titre + '</h3>' + html +
      '<p class="v84n">Avions de ligne vus en vol pour la première fois par le site (archive ADSB.lol, ODbL 1.0), absents jusque-là de l’annuaire : le plus souvent des avions neufs tout juste livrés, parfois un avion changé d’immatriculation. Liste mise à jour chaque jour.</p>';
    return b;
  }
  /* 1. Rubrique Immatriculations */
  function rubrique() {
    var sec = document.querySelector('section[data-view="immat"]'); if (!sec || $('v84c')) return;
    charger().then(function (d) {
      var L = d.avions || []; if ($('v84c') || !L.length) return;  // liste commencée le 31/12/2026 : rien tant qu'elle est vide
      var b = bloc('v84c', 'Nouveaux avions vus en vol (7 derniers jours)', rendu(L, 7) + (L.length ? '<button type="button" id="v84p">Voir les 30 derniers jours</button>' : ''));
      var ap = sec.querySelector('p.lead') || sec.querySelector('h2');
      if (ap && ap.parentNode === sec) sec.insertBefore(b, ap.nextSibling); else if (ap && ap.parentNode) ap.parentNode.insertBefore(b, ap.nextSibling); else sec.insertBefore(b, sec.firstChild);
      var bt = $('v84p'); if (bt) bt.onclick = function () { bloc('v84c', 'Nouveaux avions vus en vol (30 derniers jours)', rendu(L, 30)); };
    }).catch(function () {});
  }
  function vue() { return (location.hash || '').replace(/^#/, '').split(/[?&=]/)[0]; }
  function ouvrir() { if (vue() === 'immat') rubrique(); }
  window.addEventListener('hashchange', ouvrir);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ouvrir); else ouvrir();

  /* 2. Recherche */
  var RX = /\b(nouveaux? avions?|avions? neufs?|nouvel avion|avions? (recemment )?livres?|livraisons? (d avions|de la semaine|cette semaine)|nouveaux? ([ab]\d{3}|a3\d\d|7[3-8]7|e1\d\d|atr))\b/;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var t = 0;
  function recherche() {
    var g = $('gRes'), n = N(question()), b = $('v84r');
    if (!g || !RX.test(n)) { if (b) b.remove(); return; }
    var m = n.match(/\b(a3\d\d|a2\d\d|7[3-8]7|e1\d\d|e2|atr ?\d\d|crj|a220|bcs)\b/), cle = m ? m[1].replace(/\s/g, '').toUpperCase() : '';
    var c3 = /^7\d7$/.test(cle) ? 'B7' + cle[1] : /^A\d{3}$/.test(cle) ? cle.slice(0, 3) : cle;
    var filtre = cle ? function (x) { var t = (x[3] + ' ' + x[5]).toUpperCase().replace(/[\s-]/g, ''); return t.indexOf(cle) >= 0 || t.indexOf(c3) >= 0; } : null;
    var jours = /\bsemaine\b/.test(n) ? 7 : 30;
    charger().then(function (d) {
      b = bloc('v84r', 'Nouveaux avions vus en vol' + (cle ? ' : ' + E(cle) : '') + ' (' + jours + ' derniers jours)', rendu(d.avions || [], jours, filtre) + '<p><a href="#immat">Rubrique Immatriculations →</a></p>');
      if (b.parentNode !== g) g.insertBefore(b, g.firstChild);
    }).catch(function () {});
  }
  document.addEventListener('input', function (e) { if (e.target && /^gq/.test(e.target.id || '')) { clearTimeout(t); t = setTimeout(recherche, 350); } }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && /^gq/.test(e.target.id || '')) setTimeout(recherche, 400); }, true);
})();
