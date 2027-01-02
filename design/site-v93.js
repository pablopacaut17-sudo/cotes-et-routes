/* Cotes & Routes — « Les avions qui dorment » (Regard du passionné, idée du 02/01/2027 ; fait le 02/01/2027).
   Données : data/dormeurs/ (robot dormeurs.yml + outils/dormeurs.py, archives ADSB.lol ODbL) : avions de ligne vus au moins
   8 semaines puis plus aucun vol capté depuis 4 semaines et plus (stockage, retrait, démantèlement, longue maintenance,
   ou vols hors de la couverture des récepteurs), avec le dernier aéroport où ils se sont posés ; chaque semaine passée
   garde ses « endormis » et ses « réveils » (semaines/AAAA-Sww.json).
   Affichage : section sous « Les avions qui changent de maillot » dans #voyageurs (filtre par type / compagnie / aéroport,
   choix de la semaine pour les archives), ligne dans la fiche avion (#avion=…), recherche « avions qui dorment »,
   « avions stockés A380 », « avions immobilisés Air France » ; en plus, « avions neufs » de chaque semaine (premier vol capté
   au départ d'une usine d'assemblage : livraisons probables), recherche « avions neufs », « livraisons Airbus ». Fichiers lus seulement quand on en a besoin. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9-]+/g, ' ').trim(); };
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  function date(j) { var p = String(j || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : E(j); }
  function imm(r, h) { var x = r || h; return x ? '<a href="#avion=' + encodeURIComponent(x) + '">' + E(x) + '</a>' : '?'; }
  function cie(d, c) { if (!c) return '<small>compagnie inconnue</small>'; var n = (d.compagnies || {})[c]; return n ? E(n) + ' <small>(' + E(c) + ')</small>' : E(c); }
  function typ(d, t) { return E((d.noms_types || {})[t] || t); }
  function apt(d, a) { if (!a) return '?'; var x = (d.aeroports || {})[a]; return x && x[0] ? E(x[0]) + ' <small>(' + E(a) + (x[1] ? ', ' + E(x[1]) : '') + ')</small>' : E(a); }
  var etat = { k: '', f: '' };
  function styles() {
    if ($('d93css')) return;
    var s = document.createElement('style'); s.id = 'd93css';
    s.textContent = '.d93{overflow-x:auto;margin-top:14px}.d93 table{width:100%;border-collapse:collapse;font-size:15px}.d93 td,.d93 th{padding:4px 6px;border-bottom:1px solid var(--line,#dde);text-align:left;vertical-align:top;overflow-wrap:anywhere}'
      + '.d93 select,.d93 input{font-size:16px;min-height:44px;max-width:100%;border-radius:10px;padding:0 8px;margin:4px 6px 4px 0}.d93 small{opacity:.8}.d93 .pl{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.d93 .pl span{border:1px solid var(--line,#ccd);border-radius:999px;padding:2px 10px}';
    document.head.appendChild(s);
  }
  function filtre(d, L, f) {
    var n = N(f); if (!n) return L;
    return L.filter(function (z) { return N([z[0], z[2], typ(d, z[2]), z[3], (d.compagnies || {})[z[3]], z[6], ((d.aeroports || {})[z[6]] || [])[0]].join(' ')).indexOf(n) >= 0; });
  }
  function tableauActuel(d, L) {
    return '<table><tr><th>Avion</th><th>Sans vol depuis</th><th>Dernier aéroport</th></tr>' + L.map(function (z) {  // [immat, hex, type, cie, dernière sem., semaines sans vol, aéroport, dernier vol, semaines vues]
      return '<tr><td>' + imm(z[0], z[1]) + '<br><small>' + typ(d, z[2]) + '</small><br>' + cie(d, z[3]) + '</td><td><b>' + z[5] + ' semaines</b><br><small>dernier vol ' + date(z[7]) + '</small></td><td>' + apt(d, z[6]) + '</td></tr>';
    }).join('') + '</table>';
  }
  function neufs(d, L) {  // [immat, hex, type, cie, premier vol, usine, arrivée de la semaine]
    if (!d.neufs) return '';
    return '<h4>🆕 Avions neufs (livraisons probables)</h4><p class="note">Premier vol jamais capté, au départ d’une usine d’assemblage, pour un type encore construit. ' + (d.nouveaux_avions || 0).toLocaleString('fr-FR') + ' adresses d’avions de ligne vues pour la première fois cette semaine au total.</p>'
      + (L.length ? '<table><tr><th>Avion</th><th>Premier vol</th><th>Usine → arrivée</th></tr>' + L.slice(0, 200).map(function (z) {
        return '<tr><td>' + imm(z[0], z[1]) + '<br><small>' + typ(d, z[2]) + '</small><br>' + cie(d, z[3]) + '</td><td>' + date(z[4]) + '</td><td>' + E((d.usines || {})[z[5]] || z[5]) + ' → ' + apt(d, z[6]) + '</td></tr>';
      }).join('') + '</table>' : '<p class="note">Aucun.</p>');
  }
  function section() {
    var v = $('m92') || $('vy89'); if (!v) return;
    var b = $('d93'); if (!b) { b = document.createElement('div'); b.id = 'd93'; b.className = 'd93'; v.parentNode.insertBefore(b, v.nextSibling); }
    styles();
    J('data/dormeurs/index.json').then(function (ix) {
      var S = ix.semaines || [];
      var tete = '<h3>😴 Les avions qui dorment</h3><p class="note">Avions de ligne vus en vol au moins 8 semaines, puis plus aucun vol capté depuis au moins 4 semaines : stockage, retrait, démantèlement, longue maintenance… ou vols loin des récepteurs ADS-B. Le dernier aéroport est celui de leur dernier atterrissage capté.</p>'
        + '<label>Semaine : <select id="d93s"><option value="">Aujourd’hui (' + E(ix.derniere) + ')</option>' + S.map(function (s) { return '<option value="' + E(s) + '"' + (s === etat.k ? ' selected' : '') + '>' + E(s) + '</option>'; }).join('') + '</select></label>'
        + '<input id="d93f" type="search" placeholder="Filtrer : A380, Air France, Teruel…" value="' + E(etat.f) + '" aria-label="Filtrer les avions qui dorment">';
      if (!etat.k) return J('data/dormeurs/actuel.json').then(function (d) {
        var L = filtre(d, d.dormeurs || [], etat.f), P = d.paliers || {};
        b.innerHTML = tete + '<p>Semaine du ' + date(d.du) + ' au ' + date(d.au) + ' : <b>' + (d.dormeurs || []).length.toLocaleString('fr-FR') + ' avions dorment</b> (absents depuis 4 à 104 semaines), pour ' + (d.avions_actifs_semaine || 0).toLocaleString('fr-FR') + ' avions de ligne en vol cette semaine.</p>'
          + '<div class="pl">' + ['4', '8', '12', '26', '52'].map(function (p) { return '<span>≥ ' + p + ' sem. : <b>' + (P[p] || 0).toLocaleString('fr-FR') + '</b></span>'; }).join('') + '</div>'
          + '<p><b>Où dorment-ils ?</b> ' + (d.par_aeroport || []).slice(0, 10).map(function (x) { return apt(d, x[0]) + ' ' + x[1]; }).join(' · ') + '</p>'
          + '<p><b>Types :</b> ' + (d.par_type || []).slice(0, 10).map(function (x) { return typ(d, x[0]) + ' ' + x[1]; }).join(' · ') + '</p>'
          + (etat.f ? '<p>' + L.length + ' avions correspondent au filtre.</p>' : '<p class="note">Les 300 plus récemment endormis (filtrez pour voir les autres) :</p>')
          + tableauActuel(d, L.slice(0, 300)) + '<p class="note">Source : ' + E(d.source) + '. Règle : ' + E(d.regle) + '. Mis à jour le ' + E(d.maj) + '.</p><div id="d93n"></div>';
        return J('data/dormeurs/semaines/' + ix.derniere + '.json').then(function (w) { var z = $('d93n'); if (z) z.innerHTML = neufs(w, filtre(w, w.neufs || [], etat.f)); }).catch(function () {});
      });
      return J('data/dormeurs/semaines/' + etat.k + '.json').then(function (d) {
        var En = filtre(d, d.endormis || [], etat.f), R = filtre(d, d.reveils || [], etat.f);
        b.innerHTML = tete + '<p>Semaine du ' + date(d.du) + ' au ' + date(d.au) + ' : <b>' + (d.endormis || []).length + ' avions se sont endormis</b> (dernier vol 4 semaines plus tôt) et <b>' + (d.reveils || []).length + ' se sont réveillés</b> après au moins 4 semaines sans vol.</p>'
          + '<h4>Réveils</h4>' + (R.length ? '<table><tr><th>Avion</th><th>Absent</th><th>Aéroports</th></tr>' + R.slice(0, 200).map(function (z) {
            return '<tr><td>' + imm(z[0], z[1]) + '<br><small>' + typ(d, z[2]) + '</small><br>' + cie(d, z[3]) + '</td><td><b>' + z[5] + ' semaines</b><br><small>depuis ' + E(z[4]) + '</small></td><td>' + apt(d, z[6]) + ' → ' + apt(d, z[7]) + '</td></tr>';
          }).join('') + '</table>' : '<p class="note">Aucun.</p>')
          + '<h4>Endormis</h4>' + (En.length ? tableauActuel(d, En.slice(0, 200)) : '<p class="note">Aucun.</p>')
          + neufs(d, filtre(d, d.neufs || [], etat.f))
          + '<p class="note">Source : ' + E(d.source) + '. Règle : ' + E(d.regle) + '.</p>';
      });
    }).catch(function () { b.innerHTML = '<h3>😴 Les avions qui dorment</h3><p class="note">Calcul en cours : la liste apparaît après le premier passage du robot.</p>'; });
  }
  /* fiche avion */
  function fiche() {
    var m = (location.hash || '').match(/^#avion=([^&?]+)/); if (!m) return;
    var im = decodeURIComponent(m[1]).toUpperCase();
    J('data/dormeurs/actuel.json').then(function (d) {
      var z = (d.dormeurs || []).filter(function (x) { return x[0] === im || x[1] === im.toLowerCase(); })[0]; if (!z) return;
      var box = document.querySelector('.cr-av-idc') || null;
      var h = Array.prototype.slice.call(document.querySelectorAll('h2,h3')).filter(function (y) { return y.offsetParent && y.textContent.indexOf(im) >= 0; })[0];
      var hote = box || (h && h.parentNode); if (!hote || hote.querySelector('.d93f')) return;
      var q = document.createElement('div'); q.className = 'd93f';
      q.innerHTML = '<h4>😴 Cet avion dort</h4><p>Aucun vol capté depuis <b>' + z[5] + ' semaines</b> (dernier vol le ' + date(z[7]) + ', posé à ' + apt(d, z[6]) + '). Stockage, maintenance, retrait… ou vols loin des récepteurs.</p>'
        + '<p class="note">D’après les archives ADSB.lol (ODbL) ; voir <a href="#voyageurs">Les avions qui dorment</a>.</p>';
      hote.appendChild(q);
    }).catch(function () {});
  }
  /* recherche */
  var RXN = /\b(avions? neufs?|nouveaux avions?|livraisons? d avions?|avions? livres?|livraisons? (airbus|boeing|embraer|atr)|premiers? vols? d un avion neuf)\b/;
  function rechercheNeufs(g, q, k) {
    var b = $('d93n2');
    if (!RXN.test(N(q))) { if (b) b.remove(); return; }
    J('data/dormeurs/index.json').then(function (ix) { return J('data/dormeurs/semaines/' + ix.derniere + '.json'); }).then(function (d) {
      if (k !== jeton) return;
      var L = d.neufs || [], mq = (N(q).match(/\b(airbus|boeing|embraer|atr)\b/) || [])[1];
      if (mq) L = L.filter(function (z) { return N((d.usines || {})[z[5]] || '').indexOf(mq) >= 0; });
      styles();
      b = $('d93n2'); if (!b) { b = document.createElement('div'); b.id = 'd93n2'; b.className = 'd93'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0'; }
      if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
      b.innerHTML = '<h3 style="margin:0 0 4px">🆕 Avions neufs de la semaine</h3><p>Semaine du ' + date(d.du) + ' au ' + date(d.au) + ' : <b>' + L.length + ' livraisons probables</b> (premier vol capté au départ d’une usine).</p><ul>'
        + L.slice(0, 8).map(function (z) { return '<li>' + imm(z[0], z[1]) + ' (' + typ(d, z[2]) + ', ' + cie(d, z[3]) + ') : ' + E((d.usines || {})[z[5]] || z[5]) + ' → ' + apt(d, z[6]) + ', le ' + date(z[4]) + '</li>'; }).join('') + '</ul>'
        + '<p style="margin:4px 0 0"><a href="#voyageurs">Semaine par semaine, dans « Les avions qui dorment » ›</a></p>';
    }).catch(function () {});
  }
  var RX = /\b(avions? qui dort|avions? qui dorment|dormeurs?|avions? (stockes?|immobilises?|au sol|gares?|parques?|remises?|retires?)|stockage d avions?|cimetieres? d avions?|avions? en stockage|avions? stockes?)\b/;
  var jeton = 0, mt = 0;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var VIDES = /\b(les?|la|des|d|du|de|qui|avions?|dort|dorment|dormeurs?|stockes?|immobilises?|au|sol|gares?|parques?|remises?|retires?|stockage|cimetieres?|en|a|chez|combien|y|il|quels?|sont)\b/g;
  function recherche() {
    var g = $('gRes'), q = question(), n = N(q), b = $('d93r'), k = ++jeton;
    if (g) rechercheNeufs(g, q, k);
    if (!g || !RX.test(n)) { if (b) b.remove(); return; }
    var reste = n.replace(VIDES, ' ').replace(/\s+/g, ' ').trim();
    J('data/dormeurs/actuel.json').then(function (d) {
      if (k !== jeton) return;
      var L = filtre(d, d.dormeurs || [], reste);
      var h = '<p>Semaine du ' + date(d.du) + ' au ' + date(d.au) + ' : <b>' + (d.dormeurs || []).length.toLocaleString('fr-FR') + ' avions de ligne dorment</b> (aucun vol capté depuis 4 semaines ou plus)'
        + (reste ? ', dont <b>' + L.length + '</b> pour « ' + E(reste) + ' »' : '') + '.</p><ul>'
        + L.slice(0, 6).map(function (z) { return '<li>' + imm(z[0], z[1]) + ' (' + typ(d, z[2]) + ', ' + cie(d, z[3]) + ') : ' + z[5] + ' semaines, à ' + apt(d, z[6]) + '</li>'; }).join('') + '</ul>';
      styles();
      b = $('d93r'); if (!b) { b = document.createElement('div'); b.id = 'd93r'; b.className = 'd93'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0'; }
      if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
      b.innerHTML = '<h3 style="margin:0 0 4px">😴 Les avions qui dorment</h3>' + h + '<p style="margin:4px 0 0"><a href="#voyageurs">Toute la liste, avec les semaines passées ›</a></p>';
    }).catch(function () {});
  }
  function vue() { return (location.hash || '').replace(/^#/, '').split(/[?&=]/)[0]; }
  function ouvrir() { if (vue() === 'voyageurs') { setTimeout(section, 600); setTimeout(section, 3000); } if (vue() === 'avion') { setTimeout(fiche, 2500); setTimeout(fiche, 7000); } }
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'd93s') { etat.k = e.target.value; section(); } });
  var ft = 0;
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'd93f') { etat.f = e.target.value; clearTimeout(ft); ft = setTimeout(function () { section(); setTimeout(function () { var f = $('d93f'); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } }, 50); }, 400); } });
  function demarrer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#d93r,#d93n2'))) { clearTimeout(mt); mt = setTimeout(recherche, 250); return; } }).observe(g, { childList: true });
    ouvrir();
  }
  window.addEventListener('hashchange', ouvrir);
  window.CRDormeurs = { section: section, recherche: recherche, fiche: fiche };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
