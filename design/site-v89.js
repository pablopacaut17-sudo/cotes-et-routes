/* Cotes & Routes – site-v89 (01/01/2027, « Regard du passionné » : « Le tour du monde d'un avion », reste : classement).
   Rubrique #voyageurs : les avions de ligne les plus voyageurs des 7 derniers jours et de chaque semaine depuis 2023
   (kilomètres, nombre de vols, pays touchés, et l'avion le plus voyageur de chaque type). Données : data/voyageurs/
   (robot voyageurs.yml, archives ADS-B ADSB.lol ODbL ; semaines figées, archivées par l'archiveur).
   Aussi : ligne « 🏅 Classement de la semaine » dans la fiche avion quand l'avion y figure, et recherche :
   « avions les plus voyageurs », « avion qui a le plus volé cette semaine », « A380 le plus voyageur », « voyageurs 2025-S10 ».
   Aussi « 🏃 Le marathonien du jour » (data/voyageurs/jours/, 30 derniers jours, records de l'année).
   Aussi « 🗺️ Carte de sa semaine » sous chaque avion du classement (trajet escale par escale, 01/01/2027).
   Rien n'est lu tant que la rubrique, la fiche ou la recherche ne le demandent pas. */
(function () {
  'use strict';
  if (window.CRVoyageurs) return;
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var nf = function (x) { return (+x || 0).toLocaleString('fr-FR'); };
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  function index() { return J('data/voyageurs/index.json'); }
  function sem(k) { return J(k ? 'data/voyageurs/semaines/' + k + '.json' : 'data/voyageurs/semaine.json'); }
  function date(j) { var p = String(j || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : E(j); }
  function imm(r, h) { var x = r || h; return x ? '<a href="#avion=' + encodeURIComponent(x) + '">' + E(r || h) + '</a>' : '?'; }
  function typ(d, t) { return E((d.noms_types || {})[t] || t || '?'); }
  function cie(d, c) { return c ? ((d.compagnies || {})[c] ? E(d.compagnies[c]) : E(c)) : '<small>sans indicatif de compagnie</small>'; }
  function ap(c) { return '<a href="#aeroport=' + E(c) + '">' + E(c) + '</a>'; }
  var css = false;
  function styles() {
    if (css) return; css = true;
    var s = document.createElement('style');
    s.textContent = '.v89{overflow-x:auto}.v89 table{width:100%;border-collapse:collapse;font-size:15px}.v89 td,.v89 th{padding:4px 6px;border-bottom:1px solid var(--line,#dde);text-align:left;vertical-align:top;overflow-wrap:anywhere}'
      + '.v89 .v89b{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;align-items:center}.v89 button{min-height:44px;padding:0 12px;border-radius:10px;border:1px solid var(--line,#ccd);background:transparent;color:inherit;font:inherit;cursor:pointer}'
      + '.v89 button[aria-pressed=true]{background:#1B6FD1;color:#fff;border-color:#1B6FD1}.v89 select{font-size:16px;min-height:44px;max-width:100%;border-radius:10px;padding:0 8px}.v89 .v89t{font-size:14px;opacity:.85}';
    document.head.appendChild(s);
  }
  function ligne(d, x, i) {  // [immat, hex, type, compagnie, vols, km, heures, aéroports, pays, étape, trajet, pays]
    var tr = (x[10] || []).map(ap).join(' → ');
    return '<tr><td>' + (i + 1) + '</td><td><b>' + imm(x[0], x[1]) + '</b><br><small>' + typ(d, x[2]) + '</small><br><small>' + cie(d, x[3]) + '</small></td>'
      + '<td><b>' + nf(x[5]) + ' km</b><br><small>' + nf(x[4]) + ' vols · ' + String(x[6]).replace('.', ',') + ' h</small></td>'
      + '<td>' + nf(x[7]) + ' aéroports, ' + nf(x[8]) + ' pays<br><small>plus longue étape ' + ap(x[9][0]) + ' → ' + ap(x[9][1]) + ' (' + nf(x[9][2]) + ' km)</small>'
      + (tr ? '<div class="v89t">' + tr + ((x[10] || []).length >= 25 ? ' …' : '') + '</div>' : '')
      + ((x[10] || []).length > 1 ? '<button type="button" class="v89m" data-v89c="' + E((x[10] || []).join(',')) + '" data-v89n="' + E(x[0] || x[1]) + '">🗺️ Carte de sa semaine</button>' : '') + '</td></tr>';
  }
  function tableau(d, L, n) {
    return '<table><tr><th>#</th><th>Avion</th><th>Parcouru</th><th>Aéroports et trajet</th></tr>' + L.slice(0, n).map(function (x, i) { return ligne(d, x, i); }).join('') + '</table>';
  }
  var etat = { k: '', vue: 'km', j: '' };
  function jix() { return J('data/voyageurs/jours/index.json'); }
  function jour(j) { return J('data/voyageurs/jours/' + j + '.json'); }
  function page(d, ix) {
    var S = (ix.semaines || []);
    var choix = '<label>Semaine : <select id="v89s"><option value="">7 derniers jours archivés</option>' + S.map(function (k) { return '<option value="' + E(k) + '"' + (k === etat.k ? ' selected' : '') + '>' + E(k.replace('-S', ', semaine ')) + '</option>'; }).join('') + '</select></label>';
    var v = etat.vue, L = v === 'vols' ? d.par_vols : v === 'pays' ? d.par_pays : d.par_km;
    var T = d.par_type || {};
    return '<div class="v89b">' + choix + '</div>'
      + '<p>Du <b>' + date(d.du) + '</b> au <b>' + date(d.au) + '</b> : ' + nf(d.avions) + ' avions de ligne suivis, ' + nf(d.vols) + ' vols, en moyenne ' + nf(d.km_moyen) + ' km par avion.</p>'
      + '<div class="v89b" role="group" aria-label="Classer par">' + [['km', '📏 Kilomètres'], ['vols', '🔁 Nombre de vols'], ['pays', '🌍 Pays touchés']].map(function (b) { return '<button type="button" data-v89v="' + b[0] + '" aria-pressed="' + (v === b[0]) + '">' + b[1] + '</button>'; }).join('') + '</div>'
      + tableau(d, L, v === 'km' ? 50 : 30)
      + '<h3>🏅 L’avion le plus voyageur de chaque type</h3><table><tr><th>Type</th><th>Avion</th><th>Parcouru</th></tr>' + Object.keys(T).map(function (t) {
        var x = T[t]; return '<tr><td>' + typ(d, t) + '<br><small>' + nf(x[7]) + ' avions vus</small></td><td>' + imm(x[0], x[1]) + '<br><small>' + cie(d, x[2]) + '</small></td><td>' + nf(x[4]) + ' km<br><small>' + nf(x[3]) + ' vols, ' + nf(x[6]) + ' pays</small></td></tr>';
      }).join('') + '</table>'
      + '<p class="note">Source : ' + E(d.source) + '. Règle : ' + E(d.regle) + '. Les avions mal captés (océans, régions sans récepteurs) ont moins d’étapes connues. Calculé le ' + E(d.maj) + '.</p>';
  }
  function marathon(ji, d) {  // « Le marathonien du jour » : l'avion qui a enchaîné le plus d'étapes, et le plus de kilomètres, en une journée UTC
    var L = ji.jours || [], R = (ji.records || {})[String(d.du).slice(0, 4)];
    var un = function (x, q) { return imm(x[0], x[1]) + ' <small>' + typ(d, x[2]) + ', ' + cie(d, x[3]) + '</small> : <b>' + (q === 'v' ? nf(x[4]) + ' vols' : nf(x[5]) + ' km') + '</b> <small>(' + (q === 'v' ? nf(x[5]) + ' km' : nf(x[4]) + ' vols') + ')</small>' + ((x[10] || []).length ? '<div class="v89t">' + x[10].map(ap).join(' → ') + '</div>' : ''); };
    var rc = function (x, q) { return x ? date(x[0]) + ' : ' + imm(x[1], x[2]) + ' <small>' + typ(d, x[3]) + (x[4] ? ', ' + E(x[4]) : '') + '</small>, ' + (q === 'v' ? nf(x[5]) + ' vols' : nf(x[6]) + ' km') : '—'; };
    return '<h3>🏃 Le marathonien du jour</h3><div class="v89b"><label>Journée (UTC) : <select id="v89j">' + L.map(function (j) { return '<option value="' + E(j) + '"' + (j === d.du ? ' selected' : '') + '>' + date(j) + '</option>'; }).join('') + '</select></label></div>'
      + '<p>Le ' + date(d.du) + ', sur ' + nf(d.avions) + ' avions de ligne :</p><ul>'
      + ((d.par_vols || [])[0] ? '<li>🔁 le plus d’étapes : ' + un(d.par_vols[0], 'v') + '</li>' : '') + ((d.par_km || [])[0] ? '<li>📏 le plus de kilomètres : ' + un(d.par_km[0], 'k') + '</li>' : '') + '</ul>'
      + '<details><summary>Les 10 suivants</summary><ol>' + (d.par_vols || []).slice(1, 11).map(function (x) { return '<li>' + un(x, 'v') + '</li>'; }).join('') + '</ol><ol>' + (d.par_km || []).slice(1, 11).map(function (x) { return '<li>' + un(x, 'k') + '</li>'; }).join('') + '</ol></details>'
      + ((d.navettes || []).length ? '<h3>🔄 Les navettes infatigables du ' + date(d.du) + '</h3><p class="note">Un même avion qui fait la navette toute la journée entre deux aéroports (au moins 6 étapes, toutes sur la même ligne).</p><ol>' + d.navettes.slice(0, 10).map(function (x) {
        return '<li>' + imm(x[0], x[1]) + ' <small>' + typ(d, x[2]) + ', ' + cie(d, x[3]) + '</small> : <b>' + nf(x[4]) + ' étapes</b> entre ' + ap(x[5]) + ' et ' + ap(x[6]) + ' <small>(' + nf(x[7]) + ' km chacune)</small></li>'; }).join('') + '</ol>' : '')
      + (R ? '<p>🏆 Records de ' + String(d.du).slice(0, 4) + ' parmi les journées calculées : le plus d’étapes ' + rc(R.vols, 'v') + ' ; le plus de kilomètres ' + rc(R.km, 'k') + '.</p>' : '');
  }
  function dessiner() {
    var b = $('vy89'); if (!b) return;
    styles(); b.className = 'v89';
    var m = jix().then(function (ji) { var j = etat.j || (ji.jours || [])[0]; return j ? jour(j).then(function (d) { return marathon(ji, d); }) : ''; }).catch(function () { return ''; });
    index().then(function (ix) {
      return Promise.all([sem(etat.k), m]).then(function (r) { b.innerHTML = r[1] + '<h3>📅 Classement de la semaine</h3>' + page(r[0], ix); });
    }).catch(function () { b.innerHTML = '<p>Classement pas encore calculé : il apparaît après le premier passage du robot.</p>'; });
  }
  /* 01/01/2027 (Regard du passionné : « La semaine d'un avion en carte ») : toucher « 🗺️ Carte de sa semaine » sous un avion du
     classement trace son trajet escale par escale (aéroports de data/airports.json, lus seulement au toucher ; Leaflet servi
     par le site ; lignes droites numérotées dans l'ordre ; 25 premiers aéroports de la semaine au plus, comme la liste). */
  var GEO = null;
  function geo() { return GEO = GEO || J('data/airports.json').then(function (d) { var m = {}; ((d && d.airports) || []).forEach(function (a) { if (a[7] != null && a[8] != null) { var g = [+a[7], +a[8], String(a[3] || a[2] || '')]; if (a[0]) m[a[0]] = g; if (a[1] && !m[a[1]]) m[a[1]] = g; } }); return m; }); }
  function leaflet() {
    return new Promise(function (ok, ko) {
      if (window.L && L.map) return ok();
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'design/vendor/leaflet/leaflet.css'; document.head.appendChild(l);
      var sc = document.createElement('script'); sc.src = 'design/vendor/leaflet/leaflet-cr.js'; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc);
    });
  }
  function carteSemaine(b) {
    var codes = (b.getAttribute('data-v89c') || '').split(',').filter(Boolean), nom = b.getAttribute('data-v89n') || '';
    var el = document.createElement('div'); el.className = 'v89carte';
    el.style.cssText = 'height:340px;border-radius:12px;border:1px solid var(--line,#C2CED8);margin:6px 0';
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Carte du trajet de la semaine de ' + nom + ' : ' + codes.join(', '));
    // carte sur toute la largeur visible, dans une ligne à part sous l'avion (la cellule du trajet est étroite au téléphone)
    var tr = b.closest('tr'), zone = b.closest('.v89') || document.body, lw = Math.max(260, Math.min(900, (zone.clientWidth || innerWidth) - 16));
    el.style.width = lw + 'px'; el.style.position = 'sticky'; el.style.left = '0';
    if (tr) { var r2 = document.createElement('tr'), c2 = document.createElement('td'); c2.colSpan = 4; c2.appendChild(el); r2.appendChild(c2); tr.parentNode.insertBefore(r2, tr.nextSibling); }
    else b.parentNode.insertBefore(el, b.nextSibling);
    b.remove();
    Promise.all([geo(), leaflet()]).then(function (r) {
      var G = r[0], pts = [], M = L.map(el, { worldCopyJump: true, minZoom: 1 });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 9, attribution: '© contributeurs OpenStreetMap' }).addTo(M);
      codes.forEach(function (c, i) {
        var g = G[c]; if (!g) return;
        var p = g.slice(0, 2);
        if (pts.length) { var q = pts[pts.length - 1]; L.polyline([q, p], { color: '#7A5AE0', weight: 2, opacity: .7 }).bindPopup('Étape ' + pts.length + ' : ' + E(codes[i - 1] || '') + ' → ' + E(c)).addTo(M); }
        pts.push(p);
        L.circleMarker(p, { radius: i === 0 ? 7 : 5, color: i === 0 ? '#2E9D62' : '#C2187A', weight: 1, fillOpacity: .8 })
          .bindPopup('<b>' + (i + 1) + '. ' + E(g[2] || c) + '</b> (' + E(c) + ')<br><a href="#aeroport=' + E(c) + '">Fiche de l’aéroport</a>').addTo(M);
      });
      if (pts.length > 1) M.fitBounds(pts, { padding: [20, 20], maxZoom: 6 }); else M.setView(pts[0] || [30, 0], pts.length ? 5 : 2);
      var n = document.createElement('p'); n.className = 'note';
      n.textContent = 'Trajet de ' + nom + ' dans l’ordre des escales (point vert : premier aéroport de la semaine' + (codes.length >= 25 ? ' ; 25 premiers aéroports' : '') + '). Lignes droites entre aéroports. Source : archives ADSB.lol (ODbL 1.0) ; fond de carte © contributeurs OpenStreetMap.';
      n.style.maxWidth = lw + 'px'; el.parentNode.insertBefore(n, el.nextSibling);
    }).catch(function () { el.textContent = 'Carte indisponible pour le moment.'; });
  }
  document.addEventListener('click', function (e) {
    var m = e.target.closest && e.target.closest('[data-v89c]'); if (m) { carteSemaine(m); return; }
    var t = e.target.closest && e.target.closest('[data-v89v]'); if (!t) return;
    etat.vue = t.getAttribute('data-v89v'); dessiner();
  });
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'v89s') { etat.k = e.target.value; dessiner(); } if (e.target && e.target.id === 'v89j') { etat.j = e.target.value; dessiner(); } });
  function vue() { return (location.hash || '').replace(/^#/, '').split(/[?&=]/)[0]; }
  /* fiche avion : une ligne quand l'avion figure dans le classement des 7 derniers jours */
  var cle = function (s) { return String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  function fiche(t) {
    var box = t.closest('.cr-av'), x; while (box && (x = box.parentElement && box.parentElement.closest('.cr-av'))) box = x;  // la carte entière, pas une partie
    var h = box && box.querySelector('h3'); if (!h || t.dataset.v89) return;
    t.dataset.v89 = '1'; if (box.querySelector('.v89f')) return;
    var ks = {}, mh = /^#avion=(.+)$/.exec(location.hash || '');  // l'immatriculation : adresse #avion=… ou titres de la fiche
    if (mh) ks[cle(decodeURIComponent(mh[1]))] = 1;
    box.querySelectorAll('h2,h3').forEach(function (z) { ks[cle(z.textContent.split(/\s/)[0])] = 1; });
    var egal = function (r) { var c = cle(r); return c.length > 2 && ks[c] === 1; };
    sem('').then(function (d) {
      var rang = null;
      [['par_km', 'kilomètres'], ['par_vols', 'nombre de vols'], ['par_pays', 'pays touchés']].some(function (p) {
        var L = d[p[0]] || []; for (var i = 0; i < L.length; i++) if (egal(L[i][0])) { rang = [i + 1, p[1], L[i]]; return true; }
      });
      var T = d.par_type || {}, tp = Object.keys(T).filter(function (y) { return egal(T[y][0]); })[0];
      if ((!rang && !tp) || box.querySelector('.v89f') || !t.isConnected) return;
      var p = document.createElement('p'); p.className = 'v89f';
      p.innerHTML = '🏅 <b>Classement de la semaine</b> (' + date(d.du) + ' → ' + date(d.au) + ') : '
        + (rang ? '<b>' + rang[0] + '<sup>' + (rang[0] === 1 ? 'er' : 'e') + '</sup></b> avion de ligne du monde par ' + rang[1] + ' (' + nf(rang[2][5]) + ' km, ' + nf(rang[2][4]) + ' vols)' : '')
        + (tp ? (rang ? ' ; ' : '') + 'le plus voyageur des ' + nf(T[tp][7]) + ' ' + typ(d, tp) + ' vus' : '') + '. <a href="#voyageurs">Voir le classement →</a>';
      t.insertAdjacentElement('afterend', p);
    }).catch(function () {});
  }
  var mo = 0;
  new MutationObserver(function () {
    if (mo) return; mo = setTimeout(function () { mo = 0;  // la partie est parfois dessinée avant d'être posée dans la fiche
      var L = document.querySelectorAll('.cr-av-tdm:not([data-v89])'); for (var i = 0; i < L.length; i++) if (L[i].isConnected) fiche(L[i]);
    }, 1200);
  }).observe(document.documentElement, { childList: true, subtree: true });
  /* recherche */
  var RX = /\b(avions? (de ligne )?les plus voyageurs?|plus voyageurs?|avions? qui (a|ont) le plus vol|avions? les plus utilises?|voyageurs 20\d\d|marathonien|navettes?|avion qui a fait le plus de vols aujourd ?hui|most travel+ed (aircraft|plane)|combien d(e|es)? ?\w[\w -]{0,20} (volent|vole|en vol|en service|encore en service|dans le ciel))\b/;
  var jeton = 0, mt = 0;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function recherche() {
    var g = $('gRes'), q = question(), n = N(q), b = $('v89r'), k = ++jeton;
    if (!g || !RX.test(n)) { if (b) b.remove(); return; }
    var ms = q.match(/\b(20\d\d)-?S(\d\d)\b/i);
    Promise.all([index(), sem('')]).then(function (r) {
      var ix = r[0], w = ms ? ms[1] + '-S' + ms[2] : '';
      return (w && (ix.semaines || []).indexOf(w) >= 0 ? sem(w) : Promise.resolve(r[1])).then(function (d) {
        if (k !== jeton) return;
        var T = d.par_type || {}, h = '';
        var tp = Object.keys(T).filter(function (t) { var nm = N((d.noms_types || {})[t] || t).replace(/^(airbus|boeing|embraer|bombardier) /, ''); return nm.length > 2 && (' ' + n + ' ').indexOf(' ' + nm + ' ') >= 0 || n.split(' ').indexOf(t.toLowerCase()) >= 0; })[0];
        // 01/01/2027 (Regard du passionné : « combien d'A380 volent encore ? ») : avions différents de ce type vus en vol dans la semaine
        var combien = /\bcombien\b/.test(n), fam = [], mot = (n.match(/\bcombien d(?:e|es)? ?(\w[\w ]{0,20}?) (?:volent|vole|en vol|en service|encore|dans le ciel)/) || [])[1] || '';
        mot = mot.replace(/^(airbus|boeing|embraer|bombardier|avions?) /, '').trim();
        if (combien && mot) fam = Object.keys(T).filter(function (t) { var nm = N((d.noms_types || {})[t] || t).replace(/^(airbus|boeing|embraer|bombardier|mcdonnell douglas) /, ''); return t.toLowerCase() === mot || nm === mot || nm.indexOf(mot + ' ') === 0 || nm.indexOf(mot + '-') === 0; });
        if (combien && !fam.length) { if ($('v89r')) $('v89r').remove(); return; }
        if (combien) tp = fam[0];
        var nomFam = fam.length > 1 ? E(((d.noms_types || {})[fam[0]] || '').split(' ')[0] + ' ' + mot.toUpperCase()).trim() : (tp ? typ(d, tp) : '');
        if (combien) h += '<p><b>' + nf(fam.reduce(function (s, t) { return s + (+T[t][7] || 0); }, 0)) + ' ' + nomFam + ' différents</b>' + (fam.length > 1 ? ' <small>(' + fam.map(function (t) { return typ(d, t) + ' : ' + nf(T[t][7]); }).join(' ; ') + ')</small>' : '') + ' ont volé du ' + date(d.du) + ' au ' + date(d.au) + ' d’après nos récepteurs ADS-B (vols entre deux aéroports reconnus ; les avions jamais captés n’y figurent pas, le vrai nombre peut être un peu plus grand).</p>';
        if (combien && !tp) return;
        if (tp) { var x = T[tp]; h += '<p>' + typ(d, tp) + ' le plus voyageur : ' + imm(x[0], x[1]) + ' (' + cie(d, x[2]) + '), ' + nf(x[4]) + ' km en ' + nf(x[3]) + ' vols.</p>'; }
        h += '<ol>' + (d.par_km || []).slice(0, 5).map(function (x) { return '<li>' + imm(x[0], x[1]) + ' <small>' + typ(d, x[2]) + ', ' + cie(d, x[3]) + '</small> : <b>' + nf(x[5]) + ' km</b>, ' + nf(x[4]) + ' vols</li>'; }).join('') + '</ol>';
        styles();
        b = $('v89r'); if (!b) { b = document.createElement('div'); b.id = 'v89r'; b.className = 'v89'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0'; }
        if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
        b.innerHTML = (combien ? '<h3 style="margin:0 0 4px">✈️ Combien ' + (/^[aeiouyéèâ]/i.test(nomFam) ? 'd’' : 'de ') + nomFam + ' volent ?</h3>' : '') + '<h3 style="margin:0 0 4px">🏅 Avions les plus voyageurs du ' + date(d.du) + ' au ' + date(d.au) + '</h3>' + h + '<p style="margin:4px 0"><a href="#voyageurs">Tout le classement et chaque semaine depuis 2023 →</a></p>';
      });
    }).catch(function () {});
  }
  function ouvrir() { if (vue() === 'voyageurs') dessiner(); }
  function demarrer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#v89r'))) { clearTimeout(mt); mt = setTimeout(recherche, 200); return; } }).observe(g, { childList: true });
    ouvrir();
  }
  window.addEventListener('hashchange', ouvrir);
  window.CRVoyageurs = { dessiner: dessiner, recherche: recherche, fiche: fiche };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
