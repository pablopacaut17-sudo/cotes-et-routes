/* Lignes les plus fréquentées (demande de Pablo du 28/12/2026, fait le 29/12).
   Données : data/lignes/ (robot lignes-top300.yml, programmes outils/top-lignes.py et outils/bts-t100.py) =
   nos archives de vols ADS-B (ADSB.lol, ODbL) : vols de compagnies entre deux aéroports reconnus, militaires écartés.
   Onglet #top-lignes : les 300 lignes (deux sens regroupés, chaque sens visible) sur 7 jours, 30 jours, l'année en cours
   ou l'année précédente ; vols par jour et par semaine, compagnies et types d'avion avec leur part, distance orthodromique,
   temps de vol moyen, évolution sur un an, passagers (BTS réels pour les États-Unis, ESTIMATION ailleurs), filtres,
   tri, carte Leaflet + OpenStreetMap chargée à la demande. Adresse directe : #top-lignes?l=CDG-NCE.
   Recherche universelle : « lignes les plus fréquentées », « top lignes », « CDG NCE », « Paris Nice ». */
(function () {
  'use strict';
  var B = 'data/lignes/';
  var $ = function (id) { return document.getElementById(id); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var nf = function (n, d) { return Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: d == null ? 0 : d }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var dateFr = function (j) { return j ? +j.slice(8, 10) + ' ' + MOIS[+j.slice(5, 7) - 1] + ' ' + j.slice(0, 4) : ''; };
  var moisFr = function (m) { return m ? MOIS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4) : ''; };
  var CONT = { EU: 'Europe', NA: 'Amérique du Nord', SA: 'Amérique du Sud', AS: 'Asie', AF: 'Afrique', OC: 'Océanie', AN: 'Antarctique' };
  var PER = { '7j': '7 jours', '30j': '30 jours', 'annee': 'Année en cours', 'annee-prec': 'Année précédente' };
  var pays = (function () { var d = null; try { d = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch (e) {} return function (c) { try { return (d && c && d.of(c)) || c || ''; } catch (e) { return c || ''; } }; })();
  var cache = {};
  function J(u) {
    if (!cache[u]) cache[u] = fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete cache[u]; throw e; });
    return cache[u];
  }
  var periode = function (p) { return J(B + (p === '30j' ? 'top300.json' : 'p/' + p + '.json')); };
  var court = function (v) { return String(v || '').split(/[,(]/)[0].trim(); };
  var nomAp = function (code, ville) { return E(court(ville) || code) + ' <small>' + E(code) + '</small>'; };
  var duree = function (m) { return m ? (m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : m + ' min') : '—'; };

  function styles() {
    if ($('tl73css')) return;
    var s = document.createElement('style'); s.id = 'tl73css';
    s.textContent = '.tl73-bar{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}.tl73-bar select,.tl73-bar input{font:inherit;padding:7px 8px;border-radius:8px;border:1px solid var(--line,#ccc);background:var(--bg,#fff);color:inherit;min-width:0;max-width:100%}' +
      '.tl73-per{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.tl73-per button,.tl73b{font:inherit;padding:7px 12px;border-radius:999px;border:1px solid var(--line,#bbb);background:transparent;color:inherit;cursor:pointer}.tl73-per button[aria-pressed=true]{background:var(--ink,#111);color:var(--bg,#fff)}' +
      '.tl73-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(330px,100%),1fr));gap:10px}@media(max-width:600px){.tl73-list{grid-template-columns:1fr}}' +
      '.tl73-c{border:1px solid var(--line,#ddd);border-radius:12px;padding:10px 12px;min-width:0;overflow-wrap:anywhere}.tl73-c.tl73-hl{outline:3px solid #e8a33d}.tl73-h{display:flex;gap:8px;align-items:baseline}.tl73-r{font-weight:700;font-size:1.25rem;min-width:2.2em;opacity:.7}' +
      '.tl73-t{font-weight:600;font-size:1.05rem;line-height:1.3}.tl73-k{display:flex;flex-wrap:wrap;gap:4px 14px;margin:6px 0;font-size:.92rem}.tl73-k b{font-size:1.05rem}' +
      '.tl73-p{display:flex;align-items:center;gap:6px;font-size:.86rem;margin:2px 0}.tl73-p span:first-child{flex:0 0 46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tl73-p i{display:block;height:7px;border-radius:4px;background:#3b82c4;min-width:2px}.tl73-p em{font-style:normal;opacity:.75;min-width:3.6em;text-align:right;white-space:nowrap}' +
      '.tl73-g{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px 12px}.tl73-g>div,.tl73-p span{min-width:0}@media(max-width:420px){.tl73-g{grid-template-columns:minmax(0,1fr)}}.tl73-c h4{margin:6px 0 2px;font-size:.8rem;text-transform:uppercase;letter-spacing:.04em;opacity:.7}' +
      '.tl73-est{display:inline-block;font-size:.72rem;padding:1px 6px;border-radius:6px;background:#fde7c4;color:#6b4200}.tl73-reel{display:inline-block;font-size:.72rem;padding:1px 6px;border-radius:6px;background:#d5f0dc;color:#0b5a23}' +
      '.tl73-up{color:#11803a}.tl73-dn{color:#c0392b}.tl73-c details{margin-top:6px;font-size:.88rem}.tl73-c a{cursor:pointer}#tl73map{height:460px;border-radius:12px;margin:10px 0}@media(max-width:600px){#tl73map{height:360px}}' +
      '#tl73r{border:1px solid var(--line,#ddd);border-radius:12px;padding:12px 14px;margin:10px 0}.tl73-note{font-size:.85rem;opacity:.85}';
    document.head.appendChild(s);
  }

  /* ---------------- état ---------------- */
  var ST = { p: '30j', tri: 'vols', pays: '', cont: '', genre: '', cie: '', type: '', q: '', voir: 50, carte: false };
  try { var m = JSON.parse(localStorage.getItem('tl73') || '{}'); if (m.p && PER[m.p]) ST.p = m.p; } catch (e) {}
  var PARAM = null, DOC = null, EN_COURS = false;

  function filtrer(L) {
    var q = N(ST.q);
    var r = L.filter(function (x) {
      if (ST.pays && x.pa !== ST.pays && x.pb !== ST.pays) return false;
      if (ST.cont && x.ca !== ST.cont && x.cb !== ST.cont) return false;
      if (ST.genre === 'int' && x.pa === x.pb) return false;
      if (ST.genre === 'dom' && x.pa !== x.pb) return false;
      if (ST.cie && !x.cies.some(function (c) { return c[0] === ST.cie; })) return false;
      if (ST.type && !x.types.some(function (t) { return t[0] === ST.type; })) return false;
      if (q) { var t = N([x.a, x.b, x.va, x.vb, x.na, x.nb, pays(x.pa), pays(x.pb)].join(' ')); if (q.split(' ').some(function (w) { return t.indexOf(w) < 0; })) return false; }
      return true;
    });
    var cle = ST.tri === 'pax' ? function (x) { return -pax(x).j; } : ST.tri === 'km' ? function (x) { return -(x.km || 0); } : function (x) { return -x.n; };
    return r.sort(function (a, b) { return cle(a) - cle(b) || a.r - b.r; });
  }
  function pax(x) { return x.bts ? { j: x.bts.pax_j, reel: true } : { j: x.pax_est_j, reel: false }; }

  function barres(L, nom) {
    return L.map(function (z) { return '<div class="tl73-p"><span title="' + E(nom(z)) + '">' + nom(z) + '</span><i style="width:' + Math.max(2, Math.min(100, z[1] !== undefined && typeof z[1] === 'number' ? z[1] : z[3])) * 0.5 + '%"></i><em>' + nf(typeof z[1] === 'number' ? z[1] : z[3], 1) + ' %</em></div>'; }).join('');
  }
  function evo(x) {
    if (x.evo === 'nouvelle') return '<span class="tl73-up">nouvelle (absente il y a un an)</span>';
    if (x.evo == null) return '<span class="tl73-note" title="données d’il y a un an absentes ou incomplètes pour cette ligne">pas de comparaison sur un an</span>';
    return '<span class="' + (x.evo >= 0 ? 'tl73-up">▲ +' : 'tl73-dn">▼ ') + nf(x.evo, 1) + ' %</span> <small>sur un an</small>';
  }
  function lienCie(c) { return '<a data-tl73ci="' + E(c[0]) + '" title="Fiche de la compagnie">' + E(c[1]) + '</a> <small>' + E(c[2] || c[0]) + '</small>'; }
  function carte(x) {
    var p = pax(x), dom = x.pa === x.pb;
    var px = x.bts
      ? '<b>' + nf(x.bts.pax_j) + '</b> passagers/jour <span class="tl73-reel" title="Bureau of Transportation Statistics, T-100">réel BTS</span><br><small>' + nf(x.bts.pax) + ' passagers en 12 mois publiés' + (x.bts.remplissage ? ', remplissage ' + nf(x.bts.remplissage, 1) + ' %' : '') + '</small>'
      : '<b>≈ ' + nf(x.pax_est_j) + '</b> passagers/jour <span class="tl73-est" title="vols × sièges typiques × ' + Math.round(100 * (DOC.remplissage || 0.8)) + ' %">estimation</span>';
    return '<article class="tl73-c' + (PARAM && PARAM === x.a + '-' + x.b ? ' tl73-hl' : '') + '" id="tl73-' + E(x.a + '-' + x.b) + '">' +
      '<div class="tl73-h"><span class="tl73-r">' + x.r + '</span><div class="tl73-t">' + nomAp(x.a, x.va) + ' ↔ ' + nomAp(x.b, x.vb) +
      '<br><small>' + E(dom ? 'intérieure · ' + pays(x.pa) : pays(x.pa) + ' – ' + pays(x.pb)) + (x.cargo >= 15 ? ' · <a href="#cargo">📦 ' + nf(x.cargo, 0) + ' % cargo</a>' : '') + '</small></div></div>' +
      '<div class="tl73-k"><span><b>' + nf(x.j, 1) + '</b> vols/jour</span><span><b>' + nf(x.s) + '</b>/semaine</span><span>' + evo(x) + '</span></div>' +
      '<div class="tl73-k"><span>📏 ' + (x.km ? nf(x.km) + ' km' : '—') + '</span><span>⏱️ ' + duree(x.min) + ' en vol</span></div>' +
      '<div class="tl73-k"><span>' + px + '</span></div>' +
      '<div class="tl73-g"><div><h4>Compagnies</h4>' + barres(x.cies, function (c) { return lienCie(c); }) + '</div>' +
      '<div><h4>Types d’avion</h4>' + barres(x.types, function (t) { return E(t[2] || t[0]) + ' <small>' + E(t[0] === '?' ? '' : t[0]) + '</small>'; }) + '</div></div>' +
      '<details><summary>Chaque sens, fiches</summary><p>' + E(x.a) + ' → ' + E(x.b) + ' : <b>' + nf(x.ab) + '</b> vols' + (x.min_ab ? ', ' + duree(x.min_ab) + ' en moyenne' : '') + '<br>' +
      E(x.b) + ' → ' + E(x.a) + ' : <b>' + nf(x.ba) + '</b> vols' + (x.min_ba ? ', ' + duree(x.min_ba) + ' en moyenne' : '') + '</p>' +
      (x.mois ? '<p><small>Mois par mois : ' + Object.keys(x.mois).map(function (m) { return MOIS[+m.slice(5, 7) - 1] + ' ' + nf(x.mois[m]); }).join(' · ') + '</small></p>' : '') +
      '<p>Fiches : <a href="#aeroport=' + E(x.a) + '">aéroport ' + E(court(x.va) || x.a) + '</a> · <a href="#aeroport=' + E(x.b) + '">aéroport ' + E(court(x.vb) || x.b) + '</a>' +
      x.cies.slice(0, 3).map(function (c) { return ' · <a data-tl73ci="' + E(c[0]) + '">' + E(c[1]) + '</a>'; }).join('') + '</p>' +
      '<p class="tl73-note">' + (x.bts ? '' : 'Passagers estimés : ' + nf(x.n) + ' vols × sièges typiques de chaque type × ' + Math.round(100 * (DOC.remplissage || 0.8)) + ' % de remplissage (vols cargo exclus). ') + 'Temps de vol : moyenne des vols observés de l’atterrissage au décollage.</p></details></article>';
  }

  function options(L) {
    var P = {}, C = {}, T = {}, K = {};
    L.forEach(function (x) {
      [x.pa, x.pb].forEach(function (p) { if (p) P[p] = (P[p] || 0) + 1; }); [x.ca, x.cb].forEach(function (c) { if (c) K[c] = 1; });
      x.cies.forEach(function (c) { if (!C[c[0]]) C[c[0]] = [c[1], 0]; C[c[0]][1]++; });
      x.types.forEach(function (t) { if (t[0] !== '?') { if (!T[t[0]]) T[t[0]] = [t[2] || t[0], 0]; T[t[0]][1]++; } });
    });
    var sel = function (id, titre, o, val) {
      return '<select id="' + id + '" aria-label="' + titre + '"><option value="">' + titre + '</option>' + o.map(function (z) { return '<option value="' + E(z[0]) + '"' + (z[0] === val ? ' selected' : '') + '>' + E(z[1]) + '</option>'; }).join('') + '</select>';
    };
    return sel('tl73pays', 'Tous les pays', Object.keys(P).map(function (p) { return [p, pays(p) + ' (' + P[p] + ')']; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'fr'); }), ST.pays) +
      sel('tl73cont', 'Tous les continents', Object.keys(K).map(function (c) { return [c, CONT[c] || c]; }), ST.cont) +
      sel('tl73genre', 'Intérieures et internationales', [['dom', 'Intérieures'], ['int', 'Internationales']], ST.genre) +
      sel('tl73cie', 'Toutes les compagnies', Object.keys(C).map(function (c) { return [c, C[c][0] + ' (' + C[c][1] + ')']; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'fr'); }), ST.cie) +
      sel('tl73type', 'Tous les types d’avion', Object.keys(T).map(function (t) { return [t, T[t][0] + ' (' + T[t][1] + ')']; }).sort(function (a, b) { return a[1].localeCompare(b[1], 'fr'); }), ST.type) +
      sel('tl73tri', 'Trier par vols', [['pax', 'Trier par passagers'], ['km', 'Trier par distance']], ST.tri === 'vols' ? '' : ST.tri) +
      '<input type="search" id="tl73q" placeholder="Aéroport, ville : CDG, Nice…" value="' + E(ST.q) + '" aria-label="Filtrer par aéroport ou ville">';
  }

  function rendre() {
    var z = $('tl73'); if (!z) return; styles();
    z.innerHTML = '<p><span class="eco-spin"></span> Chargement des lignes…</p>'; EN_COURS = true;
    periode(ST.p).then(function (d) {
      DOC = d; EN_COURS = false;
      if (PARAM && !d.lignes.some(function (x) { return x.a + '-' + x.b === PARAM; }) && ST.p !== '30j') { ST.p = '30j'; return rendre(); }
      var bts = d.bts || {};
      z.innerHTML = '<div class="tl73-per" role="group" aria-label="Période">' + Object.keys(PER).map(function (p) { return '<button type="button" data-tl73p="' + p + '" aria-pressed="' + (p === ST.p) + '">' + PER[p] + '</button>'; }).join('') + '</div>' +
        '<p class="tl73-note">' + E(d.titre.charAt(0).toUpperCase() + d.titre.slice(1)) + ' : du ' + dateFr(d.debut) + ' au ' + dateFr(d.fin) + ' (' + d.jours + ' jours d’archives)' +
        (d.comparaison ? ' ; évolution comparée au ' + dateFr(d.comparaison[0]) + ' – ' + dateFr(d.comparaison[1]) + ' (moyennes par jour)' : '') + '. Mis à jour chaque jour.</p>' +
        '<details class="tl73-note"><summary>Comment sont comptés les vols et les passagers ?</summary><p>Vols : nos archives des vols captés par ADS-B (ADSB.lol, licence ODbL), vols de compagnies entre deux aéroports reconnus, deux sens additionnés ; aviation militaire exclue. Un vol que les récepteurs n’ont pas suivi jusqu’à un aéroport n’est pas compté (océans, Afrique et Asie centrale moins bien couverts) : ce sont des vols observés, pas les horaires officiels.</p>' +
        '<p><span class="tl73-reel">réel BTS</span> Lignes qui touchent les États-Unis : passagers réellement transportés déclarés par les compagnies au Bureau of Transportation Statistics (T-100, domaine public), 12 derniers mois publiés' + (bts.mois_premier ? ' (' + moisFr(bts.mois_premier) + ' – ' + moisFr(bts.mois_dernier) + ')' : '') + ' ; le BTS publie avec quelques mois de retard.' + (bts.mois_dernier ? '' : ' <i>Chiffres du BTS pas encore récupérés : estimation affichée en attendant.</i>') + '</p>' +
        '<p><span class="tl73-est">estimation</span> Autres lignes : ce n’est PAS un chiffre réel. Nombre de vols × sièges typiques de chaque type d’avion (configuration usuelle des constructeurs : A320 174, 737-800 175, A350-900 315…) × ' + Math.round(100 * (d.remplissage || 0.8)) + ' % de remplissage moyen ; vols cargo exclus.</p></details>' +
        '<div class="tl73-bar">' + options(d.lignes) + '</div>' +
        '<p><button type="button" class="tl73b" id="tl73cb">🗺️ ' + (ST.carte ? 'Masquer la carte' : 'Carte des lignes') + '</button> <span id="tl73n" class="tl73-note"></span></p><div id="tl73mapz"></div><div id="tl73l" class="tl73-list"></div><p id="tl73plus"></p>' +
        '<p class="tl73-note">' + E(d.note || '') + ' Lignes cargo : <a href="#cargo">top 100 du cargo</a>. Source : ' + E(d.source || '') + '</p>';
      z.querySelectorAll('[data-tl73p]').forEach(function (b) { b.onclick = function () { ST.p = b.dataset.tl73p; ST.voir = 50; try { localStorage.setItem('tl73', JSON.stringify({ p: ST.p })); } catch (e) {} rendre(); }; });
      [['tl73pays', 'pays'], ['tl73cont', 'cont'], ['tl73genre', 'genre'], ['tl73cie', 'cie'], ['tl73type', 'type'], ['tl73tri', 'tri']].forEach(function (k) { $(k[0]).onchange = function () { ST[k[1]] = this.value || (k[1] === 'tri' ? 'vols' : ''); ST.voir = 50; liste(); }; });
      var tq = 0; $('tl73q').oninput = function () { var v = this.value; clearTimeout(tq); tq = setTimeout(function () { ST.q = v; ST.voir = 50; liste(); }, 250); };
      $('tl73cb').onclick = function () { ST.carte = !ST.carte; this.textContent = '🗺️ ' + (ST.carte ? 'Masquer la carte' : 'Carte des lignes'); liste(); };
      liste();
    }).catch(function () { EN_COURS = false; z.innerHTML = '<p class="note">Le classement des lignes n’est pas encore prêt : le robot le calcule chaque jour à partir de nos archives de vols. Revenez dans quelques minutes.</p>'; });
  }

  function liste() {
    var L = filtrer(DOC.lignes), l = $('tl73l'); if (!l) return;
    if (PARAM) { var i = L.findIndex(function (x) { return x.a + '-' + x.b === PARAM; }); if (i >= ST.voir) ST.voir = i + 10; }
    $('tl73n').textContent = L.length + ' ligne' + (L.length > 1 ? 's' : '') + (L.length < DOC.lignes.length ? ' sur ' + DOC.lignes.length : '');
    l.innerHTML = L.length ? L.slice(0, ST.voir).map(carte).join('') : '<p class="note">Aucune ligne du top 300 ne correspond à ces filtres.</p>';
    $('tl73plus').innerHTML = L.length > ST.voir ? '<button type="button" class="tl73b" id="tl73pb">Afficher ' + Math.min(50, L.length - ST.voir) + ' lignes de plus</button>' : '';
    if ($('tl73pb')) $('tl73pb').onclick = function () { ST.voir += 50; liste(); };
    if (ST.carte) dessiner(L); else { var mz = $('tl73mapz'); if (mz) mz.innerHTML = ''; MAP = null; }
    if (PARAM) { var el = $('tl73-' + PARAM); if (el) { var dd = el.querySelector('details'); if (dd) dd.open = true; var id = el.id; [150, 900].forEach(function (t) { setTimeout(function () { var el = $(id); if (el) el.scrollIntoView({ behavior: t > 500 ? 'auto' : 'smooth', block: 'center' }); }, t); }); } PARAM = null; }
  }

  /* ---------------- carte (Leaflet + OpenStreetMap, chargée à la demande) ---------------- */
  var pL = null, MAP = null;
  function charge(js, css) {
    return new Promise(function (ok, ko) {
      if (css) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; document.head.appendChild(l); }
      var s = document.createElement('script'); s.src = js; s.onload = ok; s.onerror = ko; document.head.appendChild(s);
    });
  }
  function leaflet() { return window.L && L.map ? Promise.resolve() : (pL = pL || charge('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css').catch(function (e) { pL = null; throw e; })); }
  function arc(g) {  // orthodromie en 24 points
    var r = Math.PI / 180, la1 = g[0] * r, lo1 = g[1] * r, la2 = g[2] * r, lo2 = g[3] * r, P = [];
    var d = 2 * Math.asin(Math.sqrt(Math.pow(Math.sin((la2 - la1) / 2), 2) + Math.cos(la1) * Math.cos(la2) * Math.pow(Math.sin((lo2 - lo1) / 2), 2)));
    if (!d) return [[g[0], g[1]], [g[2], g[3]]];
    for (var i = 0; i <= 24; i++) {
      var f = i / 24, A = Math.sin((1 - f) * d) / Math.sin(d), Bb = Math.sin(f * d) / Math.sin(d);
      var x = A * Math.cos(la1) * Math.cos(lo1) + Bb * Math.cos(la2) * Math.cos(lo2), y = A * Math.cos(la1) * Math.sin(lo1) + Bb * Math.cos(la2) * Math.sin(lo2), zz = A * Math.sin(la1) + Bb * Math.sin(la2);
      P.push([Math.atan2(zz, Math.sqrt(x * x + y * y)) / r, Math.atan2(y, x) / r]);
    }
    for (var k = 1; k < P.length; k++) { while (P[k][1] - P[k - 1][1] > 180) P[k][1] -= 360; while (P[k][1] - P[k - 1][1] < -180) P[k][1] += 360; }
    return P;
  }
  function dessiner(LL) {
    var mz = $('tl73mapz'); if (!mz) return;
    if (!$('tl73map')) mz.innerHTML = '<div id="tl73map"><p class="note" style="padding:12px">Chargement de la carte…</p></div>';
    leaflet().then(function () {
      var el = $('tl73map'); if (!el) return;
      if (!MAP || MAP._container !== el) {
        el.innerHTML = '';
        MAP = L.map(el, { worldCopyJump: true, minZoom: 1 }).setView([30, 10], 2);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 9, attribution: '© contributeurs OpenStreetMap' }).addTo(MAP);
        MAP._tl = L.layerGroup().addTo(MAP);
      }
      MAP._tl.clearLayers();
      var max = Math.max.apply(null, LL.map(function (x) { return x.n; }).concat([1])), bornes = [];
      LL.forEach(function (x) {
        if (!x.g) return;
        var p = arc(x.g); bornes.push(p[0], p[p.length - 1]);
        L.polyline(p, { color: '#d9480f', weight: 1 + 5 * x.n / max, opacity: .7 }).bindPopup('<b>' + x.r + '. ' + E(court(x.va)) + ' ↔ ' + E(court(x.vb)) + '</b><br>' + nf(x.j, 1) + ' vols/jour · ' + (x.km ? nf(x.km) + ' km' : '') + '<br><a href="#top-lignes?l=' + E(x.a + '-' + x.b) + '">Voir la ligne</a>').addTo(MAP._tl);
      });
      if (bornes.length) try { MAP.fitBounds(bornes, { padding: [20, 20], maxZoom: 6 }); } catch (e) {}
      setTimeout(function () { try { MAP.invalidateSize(); } catch (e) {} }, 150);
    }).catch(function (e) { if (window.console) console.warn('carte des lignes', e); mz.innerHTML = '<p class="note">La carte n’a pas pu être chargée (réseau).</p>'; });
  }

  /* ---------------- fiche compagnie (le site n'a pas d'adresse directe : on remplit le champ) ---------------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-tl73ci]'); if (!a) return;
    e.preventDefault();
    var c = a.getAttribute('data-tl73ci');
    try { history.pushState(null, '', '#compagnie'); } catch (x) {}
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    setTimeout(function () { var i = $('ciA'), b = $('ciGo'); if (i && b) { i.value = c; b.click(); } }, 250);
  });

  /* ---------------- adresse directe #top-lignes?l=CDG-NCE ---------------- */
  function adresse() {
    var m = /^#top-lignes[?&\/]l=([A-Za-z0-9]{3,4})-([A-Za-z0-9]{3,4})$/.exec(location.hash || '');
    if (!m) return false;
    var a = m[1].toUpperCase(), b = m[2].toUpperCase(); PARAM = a < b ? a + '-' + b : b + '-' + a;
    ST.pays = ST.cont = ST.genre = ST.cie = ST.type = ST.q = '';
    try { history.replaceState(null, '', '#top-lignes'); } catch (e) {}
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return true;
  }
  function vue() { return (location.hash || '#accueil').slice(1).split(/[?&]/)[0]; }

  /* ---------------- recherche universelle ---------------- */
  var RX = /\b(lignes? (aeriennes? )?(les )?plus (frequentees?|volees?|chargees?)|top ?(300|100)? lignes?|lignes? top|top 300|classement des lignes|liaisons? (aeriennes? )?(les )?plus frequentees?|routes? (les )?plus frequentees?|busiest routes?)\b/;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function paire(idx, q) {
    var n = N(q).replace(/\b(vols?|ligne|lignes|liaison|liaisons|de|du|des|a|au|aux|et|entre|vers|frequentation|frequentee)\b/g, ' ').trim();
    var mots = n.split(/\s+/).filter(Boolean); if (mots.length < 2 || mots.length > 5) return null;
    var res = [];
    function ok(code, ville, w) { return code.toLowerCase() === w || (w.length >= 4 && N(ville).split(' ')[0] === w) || (w.length >= 4 && N(court(ville)) === w); }
    for (var i = 0; i < idx.lignes.length && res.length < 3; i++) {
      var x = idx.lignes[i], hitA = -1, hitB = -1;
      mots.forEach(function (w, k) { if (hitA < 0 && ok(x[0], x[2], w)) hitA = k; else if (hitB < 0 && ok(x[1], x[3], w)) hitB = k; });
      if (hitA >= 0 && hitB >= 0 && mots.length <= 3) res.push([i + 1, x]);
    }
    return res.length ? res : null;
  }
  var jet = 0, mt = 0;
  function recherche() {
    var g = $('gRes'), q = question(), n = N(q), b = $('tl73r');
    if (!g || q.length < 5) { if (b) b.remove(); return; }
    var general = RX.test(n), k = ++jet;
    J(B + 'p/index-30j.json').then(function (idx) {
      if (k !== jet) return;
      var P = general ? null : paire(idx, q);
      if (!general && !P) { if (b) b.remove(); return; }
      styles(); b = $('tl73r'); if (!b) { b = document.createElement('div'); b.id = 'tl73r'; }
      if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
      if (general) {
        b.innerHTML = '<h3 style="margin-top:0">Lignes les plus fréquentées</h3><p>Sur les 30 derniers jours de nos archives (' + dateFr(idx.debut) + ' – ' + dateFr(idx.fin) + ') :</p><ol>' +
          idx.lignes.slice(0, 5).map(function (x) { return '<li><a href="#top-lignes?l=' + E(x[0] + '-' + x[1]) + '">' + E(court(x[2]) + ' ↔ ' + court(x[3])) + '</a> <small>' + E(x[0] + '–' + x[1]) + '</small> : ' + nf(x[5], 1) + ' vols/jour (' + E(x[6]) + ')</li>'; }).join('') +
          '</ol><p><a href="#top-lignes">Les 300 lignes, compagnies, avions, passagers et carte →</a></p>';
        return;
      }
      b.innerHTML = P.map(function (r) {
        var x = r[1], cle = x[0] + '-' + x[1];
        return '<h3 style="margin-top:0">' + E(court(x[2]) + ' ↔ ' + court(x[3])) + ' <small>' + E(x[0] + '–' + x[1]) + '</small></h3><p><b>' + nf(x[5], 1) + '</b> vols par jour (deux sens, 30 derniers jours), ' +
          (r[0] <= 300 ? '<b>' + r[0] + '<sup>e</sup></b> ligne la plus fréquentée du monde dans nos archives' : r[0] + '<sup>e</sup> ligne du monde dans nos archives (hors du top 300)') + ' ; compagnies principales : ' + E(x[6]) + ' ; avion le plus courant : ' + E(x[7]) + '.</p>' +
          (r[0] <= 300 ? '<p><a href="#top-lignes?l=' + E(cle) + '">Compagnies, types d’avion, passagers, temps de vol →</a></p>' : '<p><a href="#top-lignes">Les 300 lignes les plus fréquentées →</a></p>');
      }).join('');
    }).catch(function () { if (b) b.remove(); });
  }

  function demarrer() {
    var sec = document.querySelector('section[data-view="top-lignes"]'); if (!sec) return;
    var surVue = function () { if (vue() === 'top-lignes' && sec.offsetParent !== null && !EN_COURS) { if (!DOC || PARAM || !$('tl73l')) rendre(); } };
    window.addEventListener('hashchange', function () { if (adresse()) return; setTimeout(surVue, 30); });
    new MutationObserver(function () { if (sec.classList.contains('on')) surVue(); }).observe(sec, { attributes: true, attributeFilter: ['class'] });
    adresse(); setTimeout(surVue, 50);
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 400); }); });
    var g = $('gRes'); if (g) new MutationObserver(function () { clearTimeout(mt); mt = setTimeout(recherche, 150); }).observe(g, { childList: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
