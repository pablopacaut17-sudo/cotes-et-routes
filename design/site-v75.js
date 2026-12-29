/* Cotes & Routes — site-v75 (29/12/2026, séance « Trafic en direct comme Flightradar » n° 2 : la fiche aéroport et les gros porteurs).
   Demande de Pablo (25/12) : sur chaque aéroport autant d'informations que les grands sites de suivi (météo METAR décodée, mouvements des
   7 derniers jours en tableau et graphique, décollages / atterrissages, aéroports et pays desservis, lignes les plus fréquentées, pistes et leur
   utilisation, codes, fuseau, altitude, lever et coucher du soleil) ; « les aéroports avec le plus de gros porteurs, et le nombre par modèle ».
   - En tête de la fiche aéroport (#aeroport=XXX, bloc #apRes) : résumé puis sections repliables, toujours dans le même ordre.
   - Page #gros-porteurs : classement mondial, classement par modèle (« le plus d'A380 par jour »), évolution mois par mois.
   - Recherche universelle : « gros porteurs », « A380 Dubaï », « gros porteurs CDG », « aéroports A380 », « DEL », « VIDP », « Delhi aéroport ».
   Données : data/aeroports/ (robot aeroports-fiches.yml, outils/fiches-aeroports.py, NOS archives ADS-B depuis 2023, BTS depuis 1987,
   trajectoires pour les pistes), data/airports.json (OurAirports, domaine public), data/weather.json (METAR NOAA), data/lignes/ (top 300),
   data/direct/aeroports.json (fuseaux). En direct : spotting/flux.js + spotting/fiche-vol.js. Aucune donnée ni photo de Flightradar24. */
(function () {
  'use strict';
  if (window.CR75) return;
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { if (x == null || isNaN(x)) return '—'; return Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d == null ? 0 : d }); }
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  function Jo(u) { return J(u).catch(function () { return null; }); }
  var DN = null; try { DN = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch (e) {}
  function pays(iso) { try { return DN && iso ? DN.of(iso) : iso; } catch (e) { return iso || ''; } }
  function drap(iso) { return iso && /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(127397 + iso.charCodeAt(0), 127397 + iso.charCodeAt(1)) : ''; }
  function court(v) { return String(v || '').split(/[(,\/]/)[0].trim(); }
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function jourFr(j) { var d = new Date(j + 'T12:00:00Z'); return d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; }
  function moisFr(m) { return MOIS[+m.slice(5, 7) - 1] + ' ' + m.slice(2, 4); }
  function jsem(j) { return ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'][new Date(j + 'T12:00:00Z').getUTCDay()]; }

  /* ---------------- styles ---------------- */
  function styles() {
    if ($('cr75css')) return;
    var s = document.createElement('style'); s.id = 'cr75css';
    s.textContent = '#apRes>#a75{order:3!important}#apRes>#a75plus{order:4!important}.a75{margin:6px 0 26px;min-width:0;max-width:100%;width:100%;flex:1 1 100%;box-sizing:border-box}.a75-plus{width:100%;flex:1 1 100%}.a75 .a75-top{border:1px solid var(--line,#C2CED8);border-radius:16px;padding:14px;background:var(--surface,#F6F8FA)}' +
      '.a75 .a75-t{margin:0 0 4px;font-size:1.3rem;line-height:1.3;font-weight:800}.a75-plus{font-size:1.2rem;font-weight:800;margin:30px 0 8px}.a75-codes{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}.a75-codes span{border:1px solid var(--line,#C2CED8);border-radius:99px;padding:3px 10px;font-size:.88rem;background:var(--bg,#fff)}' +
      '.a75-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:10px 0}.a75-k div{background:var(--bg,#fff);border:1px solid var(--line,#C2CED8);border-radius:12px;padding:8px 10px}.a75-k b{display:block;font-size:1.25rem}.a75-k span{font-size:.82rem;opacity:.8}' +
      '.a75-met{display:grid;grid-template-columns:auto 1fr;gap:4px 12px;font-size:.95rem;margin:8px 0}.a75-met dt{opacity:.75}.a75-met dd{margin:0;font-weight:600}.a75-raw{font-family:ui-monospace,Menlo,monospace;font-size:.8rem;opacity:.75;word-break:break-word}' +
      '.a75-som{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}.a75-som a{font-size:.86rem;padding:6px 10px;border-radius:99px;border:1px solid var(--line,#C2CED8);text-decoration:none;min-height:32px;display:inline-flex;align-items:center}' +
      '.a75 details{border:1px solid var(--line,#C2CED8);border-radius:14px;margin:10px 0;background:var(--bg,#fff)}.a75 details>summary{cursor:pointer;padding:12px 14px;font-weight:700;font-size:1.02rem;list-style:none;min-height:24px}.a75 details>summary::-webkit-details-marker{display:none}' +
      '.a75 details>summary::after{content:"▾";float:right;opacity:.6}.a75 details[open]>summary::after{content:"▴"}.a75 details>summary small{font-weight:400;opacity:.75}.a75-in{padding:0 14px 14px;overflow-x:auto}' +
      '.a75 table{border-collapse:collapse;width:100%;font-size:.9rem}.a75 td,.a75 th{padding:5px 6px;border-bottom:1px solid var(--line,#C2CED8);text-align:left;vertical-align:top}.a75 td.n,.a75 th.n{text-align:right;white-space:nowrap}' +
      '.a75-note{font-size:.82rem;opacity:.75;margin:6px 0}.a75-seg{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.a75-seg button{border:1px solid var(--line,#C2CED8);background:var(--bg,#fff);border-radius:99px;padding:6px 12px;min-height:36px;cursor:pointer;color:inherit;font:inherit;font-size:.88rem}.a75-seg button.on{background:#1B6FD1;color:#fff;border-color:#1B6FD1}' +
      '.a75-svg{width:100%;height:auto;display:block;margin:6px 0}.a75-svg text{font-size:10px;fill:currentColor;opacity:.75}.a75-lec{font-size:.85rem;min-height:1.2em;margin:2px 0 8px}.a75-leg{display:flex;gap:12px;flex-wrap:wrap;font-size:.82rem;margin:4px 0}.a75-leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}' +
      '.a75-bar{height:8px;border-radius:4px;background:#1B6FD1;display:block;min-width:2px}.a75-up{color:#2E9D62;font-weight:700}.a75-down{color:#C2187A;font-weight:700}.a75-ph img{max-width:100%;border-radius:12px;display:block}.a75-ph small{display:block;opacity:.75;margin-top:4px}' +
      '.a75-live tr{cursor:pointer}.a75-live tr:hover{background:var(--surface,#F6F8FA)}.a75-fv{margin:10px 0}.a75-tag{display:inline-block;padding:1px 8px;border-radius:99px;font-size:.78rem;font-weight:700;color:#fff}.a75-tag.d{background:#2E9D62}.a75-tag.a{background:#1B6FD1}.a75-tag.s{background:#8C9AA8}' +
      '.gp75{overflow-x:auto;max-width:100%}.gp75 table{min-width:0}.gp75 td small{word-break:break-word}.gp75 .a75-seg{margin:10px 0}.gp75 .gp-x{font-size:.82rem;opacity:.8}@media (max-width:520px){.a75 td,.a75 th{padding:4px 4px;font-size:.84rem}.a75-k b{font-size:1.1rem}}';
    document.head.appendChild(s);
  }

  /* ---------------- graphiques SVG (sans bibliothèque externe, lisibles hors ligne) ---------------- */
  var COUL = ['#1B6FD1', '#F2853A', '#2E9D62', '#7A5AE0', '#C2187A', '#22A7B5', '#8C9AA8', '#B58B00'];
  /* barres empilées : X = libellés, S = [{nom, v:[...], c}] */
  function barres(id, X, S, unite) {
    var W = 640, H = 210, g = 30, b = 24, n = X.length, max = 1;
    for (var i = 0; i < n; i++) { var t = 0; S.forEach(function (s) { t += s.v[i] || 0; }); if (t > max) max = t; }
    var pas = Math.pow(10, Math.floor(Math.log10(max))), m2 = Math.ceil(max / pas) * pas; if (m2 / pas <= 2) pas /= 2; max = m2;
    var bw = (W - g - 6) / n, h = '<svg class="a75-svg" id="' + id + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Graphique">';
    for (var y = 0; y <= max; y += pas) { var yy = H - b - (H - b - 8) * y / max; h += '<line x1="' + g + '" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="currentColor" stroke-opacity=".12"/><text x="' + (g - 4) + '" y="' + (yy + 3) + '" text-anchor="end">' + nf(y) + '</text>'; }
    var etq = Math.ceil(n / 12);
    for (i = 0; i < n; i++) {
      var base = 0, x = g + 3 + i * bw, txt = X[i] + ' : ';
      S.forEach(function (s, k) {
        var v = s.v[i] || 0, hh = (H - b - 8) * v / max, y0 = H - b - (H - b - 8) * (base + v) / max;
        if (v) h += '<rect x="' + (x + bw * 0.1).toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + (bw * 0.8).toFixed(1) + '" height="' + Math.max(0.5, hh).toFixed(1) + '" fill="' + (s.c || COUL[k]) + '"/>';
        base += v; txt += (k ? ', ' : '') + s.nom + ' ' + nf(v, v < 10 && v % 1 ? 1 : 0);
      });
      h += '<rect x="' + x.toFixed(1) + '" y="0" width="' + bw.toFixed(1) + '" height="' + (H - b) + '" fill="transparent" data-t="' + E(txt + (S.length > 1 ? ' (total ' + nf(base, base % 1 ? 1 : 0) + ')' : '') + (unite || '')) + '"><title>' + E(txt) + '</title></rect>';
      if (i % etq === 0) h += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + E(X[i]) + '</text>';
    }
    return h + '</svg><div class="a75-lec" data-for="' + id + '">Touchez une barre pour lire la valeur.</div>' +
      (S.length > 1 ? '<div class="a75-leg">' + S.map(function (s, k) { return '<span><i style="background:' + (s.c || COUL[k]) + '"></i>' + E(s.nom) + '</span>'; }).join('') + '</div>' : '');
  }
  /* courbes : X = libellés, S = [{nom, v:[...]}] (valeurs nulles = trou) */
  function courbes(id, X, S, unite) {
    var W = 640, H = 210, g = 34, b = 24, n = X.length, max = 0;
    S.forEach(function (s) { s.v.forEach(function (v) { if (v != null && v > max) max = v; }); }); if (!max) max = 1;
    var pas = Math.pow(10, Math.floor(Math.log10(max))), m2 = Math.ceil(max / pas) * pas; if (m2 / pas <= 2) pas /= 2; max = m2;
    var dx = (W - g - 10) / Math.max(1, n - 1), h = '<svg class="a75-svg" id="' + id + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Courbe">';
    for (var y = 0; y <= max; y += pas) { var yy = H - b - (H - b - 8) * y / max; h += '<line x1="' + g + '" x2="' + W + '" y1="' + yy + '" y2="' + yy + '" stroke="currentColor" stroke-opacity=".12"/><text x="' + (g - 4) + '" y="' + (yy + 3) + '" text-anchor="end">' + nf(y, y % 1 ? 1 : 0) + '</text>'; }
    S.forEach(function (s, k) {
      var d = '', on = false;
      s.v.forEach(function (v, i) { if (v == null) { on = false; return; } var X1 = g + 5 + i * dx, Y1 = H - b - (H - b - 8) * v / max; d += (on ? 'L' : 'M') + X1.toFixed(1) + ' ' + Y1.toFixed(1); on = true; });
      h += '<path d="' + d + '" fill="none" stroke="' + (s.c || COUL[k]) + '" stroke-width="2.2" stroke-linejoin="round"/>';
    });
    var etq = Math.ceil(n / 10);
    for (var i = 0; i < n; i++) {
      var txt = X[i] + ' : ' + S.map(function (s) { return s.nom + ' ' + (s.v[i] == null ? '—' : nf(s.v[i], s.v[i] % 1 ? 1 : 0)); }).join(', ');
      h += '<rect x="' + (g + 5 + i * dx - dx / 2).toFixed(1) + '" y="0" width="' + Math.max(2, dx).toFixed(1) + '" height="' + (H - b) + '" fill="transparent" data-t="' + E(txt + (unite || '')) + '"><title>' + E(txt) + '</title></rect>';
      if (i % etq === 0) h += '<text x="' + (g + 5 + i * dx).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + E(X[i]) + '</text>';
    }
    return h + '</svg><div class="a75-lec" data-for="' + id + '">Touchez la courbe pour lire la valeur.</div>' +
      '<div class="a75-leg">' + S.map(function (s, k) { return '<span><i style="background:' + (s.c || COUL[k]) + '"></i>' + E(s.nom) + '</span>'; }).join('') + '</div>';
  }
  document.addEventListener('click', function (e) {
    var r = e.target.closest && e.target.closest('svg.a75-svg [data-t]'); if (!r) return;
    var svg = r.closest('svg'), l = svg && svg.parentNode.querySelector('.a75-lec[data-for="' + svg.id + '"]'); if (l) l.textContent = r.getAttribute('data-t');
  });

  /* ---------------- météo METAR en clair ---------------- */
  var CARD = ['nord', 'nord-nord-est', 'nord-est', 'est-nord-est', 'est', 'est-sud-est', 'sud-est', 'sud-sud-est', 'sud', 'sud-sud-ouest', 'sud-ouest', 'ouest-sud-ouest', 'ouest', 'ouest-nord-ouest', 'nord-ouest', 'nord-nord-ouest'];
  function cardinal(d) { return CARD[Math.round(((d % 360) + 360) % 360 / 22.5) % 16]; }
  var NU = { FEW: 'quelques nuages', SCT: 'nuages épars', BKN: 'nuageux', OVC: 'couvert' };
  var PH = { RA: 'pluie', SN: 'neige', DZ: 'bruine', TS: 'orage', FG: 'brouillard', BR: 'brume', HZ: 'brume sèche', SH: 'averses', GR: 'grêle', GS: 'grésil', FZ: 'verglaçant(e)', FU: 'fumée', SA: 'sable', DU: 'poussière', VC: 'au voisinage', MI: 'mince', BC: 'bancs', BL: 'chasse', DR: 'chasse basse', SQ: 'grains', PL: 'granules de glace', SG: 'neige en grains', IC: 'cristaux de glace' };
  function metar(raw) {
    var o = { raw: raw }, T = String(raw || '').replace(/=$/, '').split(/\s+/), nu = [];
    for (var i = 0; i < T.length; i++) {
      var t = T[i], m;
      if (t === 'RMK' || /^(BECMG|TEMPO|NOSIG)$/.test(t)) break;
      if ((m = t.match(/^(\d{2})(\d{2})(\d{2})Z$/))) o.obs = [+m[1], +m[2], +m[3]];
      else if ((m = t.match(/^(\d{3}|VRB)(\d{2,3})(G(\d{2,3}))?(KT|MPS)$/))) { var k = m[5] === 'MPS' ? 1.944 : 1; o.vd = m[1] === 'VRB' ? null : +m[1]; o.vv = Math.round(+m[2] * k); o.vg = m[4] ? Math.round(+m[4] * k) : null; }
      else if (t === 'CAVOK') { o.vis = 10000; o.cavok = true; }
      else if ((m = t.match(/^(\d{4})$/)) && o.vis == null) o.vis = +m[1];
      else if ((m = t.match(/^(\d+)SM$/))) o.vis = Math.round(+m[1] * 1609);
      else if ((m = t.match(/^(FEW|SCT|BKN|OVC)(\d{3})(CB|TCU)?$/))) nu.push([m[1], +m[2] * 30.48, m[3]]);
      else if ((m = t.match(/^VV(\d{3})$/))) nu.push(['OVC', +m[1] * 30.48, 'VV']);
      else if ((m = t.match(/^(M?\d{2})\/(M?\d{2})?$/))) { o.t = +m[1].replace('M', '-'); if (m[2]) o.td = +m[2].replace('M', '-'); }
      else if ((m = t.match(/^Q(\d{4})$/))) o.p = +m[1];
      else if ((m = t.match(/^A(\d{4})$/))) o.p = Math.round(+m[1] / 100 * 33.8639);
      else if ((m = t.match(/^([-+]?)((?:VC|MI|BC|BL|DR|SH|TS|FZ)?)((?:RA|SN|DZ|FG|BR|HZ|GR|GS|PL|SG|FU|SA|DU|SQ|IC)+)$/))) {
        o.wx = (o.wx ? o.wx + ', ' : '') + (m[1] === '-' ? 'faible ' : m[1] === '+' ? 'forte ' : '') + (m[2] ? PH[m[2]] + ' ' : '') + m[3].match(/../g).map(function (x) { return PH[x] || x; }).join(' et ');
      }
    }
    o.nu = nu;
    if (o.t != null && o.td != null) { var a = 17.62, b = 243.12, g = function (x) { return a * x / (b + x); }; o.hr = Math.round(100 * Math.exp(g(o.td) - g(o.t))); }
    var pire = nu.reduce(function (p, x) { var r = { FEW: 1, SCT: 2, BKN: 3, OVC: 4 }[x[0]]; return r > p ? r : p; }, 0);
    o.cond = o.wx ? o.wx : o.cavok ? 'ciel dégagé, très bonne visibilité (CAVOK)' : pire === 4 ? 'ciel couvert' : pire === 3 ? 'nuageux' : pire === 2 ? 'nuages épars' : pire === 1 ? 'quelques nuages' : /NSC|SKC|CLR|NCD/.test(raw) ? 'ciel dégagé' : 'conditions non précisées';
    o.ico = /orage/.test(o.cond) ? '⛈️' : /neige/.test(o.cond) ? '🌨️' : /pluie|bruine|averse/.test(o.cond) ? '🌧️' : /brouillard|brume/.test(o.cond) ? '🌫️' : pire >= 4 ? '☁️' : pire === 3 ? '🌥️' : pire >= 1 ? '⛅' : '☀️';
    return o;
  }
  function htmlMeteo(w, tz) {
    if (!w || !w.raw) return '<p class="a75-note">Pas de bulletin METAR récent pour cet aéroport dans nos données météo.</p>';
    var o = metar(w.raw), age = w.time ? Math.round((Date.now() / 1000 - w.time) / 60) : null;
    var L = [['Conditions', o.ico + ' ' + o.cond]];
    if (o.t != null) L.push(['Température', o.t + ' °C']);
    if (o.vv != null) L.push(['Vent', o.vv === 0 ? 'calme' : (o.vd == null ? 'variable' : (/^[eo]/.test(cardinal(o.vd)) ? 'de l’' : 'du ') + cardinal(o.vd) + ' (' + o.vd + '°)') + ', ' + nf(o.vv * 1.852) + ' km/h (' + o.vv + ' kt)' + (o.vg ? ', rafales ' + nf(o.vg * 1.852) + ' km/h' : '')]);
    if (o.p) L.push(['Pression', nf(o.p) + ' hPa']);
    if (o.td != null) L.push(['Point de rosée', o.td + ' °C']);
    if (o.hr != null) L.push(['Humidité', o.hr + ' %']);
    if (o.vis != null) L.push(['Visibilité', o.vis >= 9999 ? '10 km ou plus' : nf(o.vis) + ' m']);
    if (o.nu.length) L.push(['Nuages', o.nu.map(function (x) { return (NU[x[0]] || x[0]) + ' à ' + nf(Math.round(x[1] / 10) * 10) + ' m' + (x[2] === 'CB' ? ' (cumulonimbus)' : ''); }).join(' ; ')]);
    if (w.cat) L.push(['Catégorie de vol', { VFR: 'VFR (vue)', MVFR: 'VFR marginal', IFR: 'IFR (instruments)', LIFR: 'IFR bas' }[w.cat] || w.cat]);
    var quand = w.time ? new Date(w.time * 1000) : null, hq = '';
    if (quand) { try { hq = quand.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: tz || 'UTC' }); } catch (e) { hq = quand.toISOString().slice(11, 16) + ' UTC'; } }
    return '<dl class="a75-met">' + L.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + E(x[1]) + '</dd>'; }).join('') + '</dl><p class="a75-raw">' + E(w.raw) + '</p><p class="a75-note">Bulletin METAR' + (hq ? ' de ' + hq + ' (heure locale)' : '') + (age != null ? ', il y a ' + (age < 90 ? age + ' min' : Math.round(age / 60) + ' h') : '') + ' · aviationweather.gov (NOAA), décodé par Cotes & Routes.</p>';
  }
  /* lever et coucher du soleil (algorithme de l'équation du temps, précision ≈ 1 min) */
  function soleil(la, lo, d) {
    var r = Math.PI / 180, n = Math.floor(d.getTime() / 864e5 - 0.5 + 2440588) - 2451545 + 8e-4 - lo / 360,
      M = (357.5291 + 0.98560028 * n) % 360, Cc = 1.9148 * Math.sin(M * r) + 0.02 * Math.sin(2 * M * r) + 3e-4 * Math.sin(3 * M * r),
      L = (M + Cc + 180 + 102.9372) % 360, Jt = 2451545 + n + 0.0053 * Math.sin(M * r) - 0.0069 * Math.sin(2 * L * r),
      de = Math.asin(Math.sin(L * r) * Math.sin(23.44 * r)), c = (Math.sin(-0.833 * r) - Math.sin(la * r) * Math.sin(de)) / (Math.cos(la * r) * Math.cos(de));
    if (c < -1) return 'jour'; if (c > 1) return 'nuit';
    var w = Math.acos(c) / r / 360, f = function (j) { return new Date(864e5 * (j + 0.5 - 2440588)); };
    return [f(Jt - w), f(Jt + w)];
  }
  function hl(t, tz) { try { return t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: tz || 'UTC' }).replace(':', ' h '); } catch (e) { return t.toISOString().slice(11, 16) + ' UTC'; } }
  function decal(tz) {
    try { var p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(new Date()); for (var i = 0; i < p.length; i++) if (p[i].type === 'timeZoneName') return p[i].value.replace('GMT', 'UTC').replace(/^UTC$/, 'UTC+0'); } catch (e) {}
    return '';
  }

  /* ---------------- la fiche ---------------- */
  var B = 'data/aeroports/';
  function codeFiche(res) {
    var h = res.querySelector('h3'); if (!h) return '';
    var m = h.textContent.match(/\b([A-Z0-9]{3})\s*·\s*([A-Z0-9]{4})\b/) || h.textContent.match(/\b([A-Z]{3})\b/);
    return m ? m[1] : '';
  }
  function sec(id, titre, sous, corps, ouvert) {
    return '<details id="a75-' + id + '"' + (ouvert ? ' open' : '') + '><summary>' + titre + (sous ? ' <small>' + sous + '</small>' : '') + '</summary><div class="a75-in">' + corps + '</div></details>';
  }
  var SOMMAIRE = [['mvt', '📈 Mouvements'], ['direct', '🛫 En direct'], ['gp', '🐋 Gros porteurs'], ['dest', '🗺️ Destinations'], ['lignes', '🔝 Lignes'], ['cies', '🏢 Compagnies'], ['types', '🛩️ Avions'], ['pistes', '🛬 Pistes'], ['usa', '🇺🇸 Depuis 1987'], ['photo', '📷 Photo'], ['limites', 'ℹ️ Ce qui manque']];

  function rendre(res, code) {
    styles();
    var old = $('a75'); if (old) old.remove();
    var box = document.createElement('div'); box.id = 'a75'; box.className = 'a75'; box.dataset.code = code;
    box.innerHTML = '<p class="a75-note">Fiche complète de ' + E(code) + ' en cours de chargement…</p>';
    res.insertBefore(box, res.firstChild); // en tête de la fiche (apRes est une boîte flex : pleine largeur)
    var plus = document.createElement('div'); plus.id = 'a75plus'; plus.className = 'a75-plus'; plus.setAttribute('role', 'heading'); plus.setAttribute('aria-level', '3'); plus.textContent = '📚 Encore plus sur cet aéroport (trafic officiel, retards, accès, cargo, spotting…)';
        Promise.all([Jo(B + 'ap/' + code + '.json'), Jo('data/airports.json'), Jo('data/weather.json'), Jo('data/direct/aeroports.json'), Jo('data/lignes/p/index-30j.json'), Jo(B + 'gros-porteurs.json')]).then(function (r) {
      if (box.dataset.code !== code || !box.isConnected) return;
      var F = r[0], AP = ((r[1] || {}).airports || []).filter(function (x) { return x[0] === code; })[0], W = (((r[2] || {}).airports || {})[code] || {}).last, DA = (r[3] || {})[code], IX = r[4], GP = r[5];
      if (!AP && !F && !DA) { box.innerHTML = ''; return; }
      var tz = DA && DA[5] || '', oaci = (AP && AP[1]) || (F && F.oaci) || (DA && DA[0]) || '', iso = (AP && AP[4]) || (F && F.pays) || (DA && DA[2]) || '';
      var nom = (AP && AP[2]) || (F && F.nom) || '', ville = (AP && AP[3]) || (F && F.ville) || (DA && DA[1]) || '';
      var la = AP ? AP[7] : DA ? DA[3] : null, lo = AP ? AP[8] : DA ? DA[4] : null, alt = AP ? AP[9] : null, now = new Date(), so = la != null ? soleil(la, lo, now) : null;
      var html = '<div class="a75-top"><div class="a75-t" role="heading" aria-level="3">' + drap(iso) + ' ' + E(nom || ville) + '</div><div>' + E(court(ville)) + (iso ? ', ' + E(pays(iso)) : '') + '</div>' +
        '<div class="a75-codes"><span>IATA <b>' + E(code) + '</b></span>' + (oaci ? '<span>OACI <b>' + E(oaci) + '</b></span>' : '') +
        (tz ? '<span>🕐 ' + E(hl(now, tz)) + ' · ' + E(decal(tz)) + '</span>' : '') + (alt != null ? '<span>⛰️ ' + nf(alt) + ' m (' + nf(alt / 0.3048) + ' ft)</span>' : '') +
        (Array.isArray(so) ? '<span>🌅 ' + E(hl(so[0], tz)) + ' · 🌇 ' + E(hl(so[1], tz)) + '</span>' : so ? '<span>' + (so === 'jour' ? '☀️ jour polaire' : '🌑 nuit polaire') + '</span>' : '') + '</div>';
      if (F) {
        var r30 = F.r30, r7 = F.r7, evo = F.yoy && F.yoy.evo, evoX = evo != null && (Math.abs(evo) > 60 || r30.par_jour < 80), evoE = evoX ? evo : null; if (evoX) evo = null; var rang = GP ? GP.aeroports.findIndex(function (x) { return x[0] === code; }) : -1;
        html += '<div class="a75-k"><div><b>' + nf(r30.par_jour, 0) + '</b><span>mouvements par jour (30 j)' + (evo != null ? ' · <span class="' + (evo >= 0 ? 'a75-up' : 'a75-down') + '">' + (evo > 0 ? '+' : '') + nf(evo, 1) + ' % sur un an</span>' : evoE != null ? ' · comparaison sur un an non significative (couverture)' : '') + '</span></div>' +
          '<div><b>' + nf(r7.dep) + ' / ' + nf(r7.arr) + '</b><span>décollages / atterrissages (7 j)</span></div>' +
          '<div><b>' + (r30.sans_type ? 'au moins ' : '') + nf(r30.gp_par_jour, 0) + '</b><span>gros porteurs par jour' + (rang >= 0 ? ' · ' + (rang + 1) + '<sup>e</sup> du monde' : '') + '</span></div>' +
          '<div><b>' + nf(r30.destinations) + '</b><span>aéroports desservis · ' + nf(r30.pays) + ' pays</span></div></div>';
      }
      if (F && AP && AP[10] >= 2 && F.r30.par_jour < 80) html += '<p class="a75-note" style="opacity:1;border-left:4px solid #F2853A;padding:6px 10px;background:var(--bg,#fff);border-radius:8px">⚠️ Couverture faible : nos récepteurs ADS-B communautaires captent mal les décollages et atterrissages de ce grand aéroport' + (iso === 'IN' ? ' (c’est le cas de Delhi et d’une grande partie de l’Inde : les avions sont vus en vol, rarement près du sol)' : '') + '. Les chiffres de mouvements, de gros porteurs et de destinations ci-dessous sont donc très incomplets (minimums observés).</p>';
      html += '<h4 style="margin:10px 0 0">Météo maintenant</h4>' + htmlMeteo(W, tz) + '</div>';
      html += '<nav class="a75-som" aria-label="Sections de la fiche">' + SOMMAIRE.map(function (s) { return '<a href="#a75-' + s[0] + '" data-a75s="' + s[0] + '">' + s[1] + '</a>'; }).join('') + '</nav>';
      html += F ? secMouvements(F, tz) : sec('mvt', '📈 Mouvements', '', '<p>Cet aéroport n’apparaît pas (encore) dans nos archives de vols : nos récepteurs ADS-B communautaires captent trop peu de décollages et d’atterrissages ici' + (code === 'DEL' || iso === 'IN' ? ' (c’est le cas de Delhi et d’une grande partie de l’Inde : les avions sont vus en vol, rarement près du sol)' : '') + '. Les autres sections restent valables.</p>', true);
      html += sec('direct', '🛫 En direct : décollages et approches observés', 'positions ADS-B', '<p class="a75-note">Ouvrez cette section pour voir les avions qui décollent, approchent ou roulent en ce moment autour de ' + E(court(ville) || code) + '.</p><div id="a75live"></div>');
      html += F ? secGros(F, GP, code) : '';
      html += F ? secDest(F) : '';
      html += secLignes(IX, code);
      html += F ? secCies(F) : '';
      html += F ? secTypes(F) : '';
      html += secPistes(AP, F);
      html += F && F.usa ? secUsa(F.usa) : '';
      html += sec('photo', '📷 Photo de l’aéroport', 'Wikimedia Commons', '<div id="a75ph" class="a75-ph"><p class="a75-note">Ouvrez pour chercher une photo libre.</p></div>');
      html += sec('limites', 'ℹ️ Ce que cette fiche ne montre pas', '', '<p>Pas d’horaires prévus, de retards ni d’annulations en temps réel : ces données sont payantes chez les fournisseurs (le site n’utilise aucune API payante). Les mouvements viennent de NOS archives de vols ADS-B : un vol sans transpondeur ADS-B ou mal capté près du sol n’est pas compté. Les ponctualités officielles (Eurocontrol, BTS) sont plus bas dans « Encore plus ».</p>' +
        (F ? '<p class="a75-note">' + E(F.source) + ' Dernière journée : ' + E(jourFr(F.dernier_jour)) + ' · mise à jour ' + E(F.maj) + ' UTC.</p>' : ''));
      html = html.replace(/<a href="#a75-(\w+)" data-a75s="\w+">[^<]*<\/a>/g, function (x, id) { return html.indexOf('id="a75-' + id + '"') >= 0 ? x : ''; });
      box.innerHTML = html;
      if (!$('a75plus')) res.insertBefore(plus, box.nextSibling);
      brancher(box, F, AP, code, la, lo, alt, ville);
    });
  }

  function secMouvements(F, tz) {
    var js = F.jours.slice(-30), j7 = F.jours.slice(-7);
    var t7 = '<table><tr><th>Jour</th><th class="n">Décollages</th><th class="n">Atterrissages</th><th class="n">Total</th><th class="n">Gros porteurs</th></tr>' +
      j7.slice().reverse().map(function (x) { return '<tr><td>' + jsem(x[0]) + ' ' + jourFr(x[0]) + '</td><td class="n">' + nf(x[1]) + '</td><td class="n">' + nf(x[2]) + '</td><td class="n"><b>' + nf(x[1] + x[2]) + '</b></td><td class="n">' + nf(x[3]) + '</td></tr>'; }).join('') +
      '<tr><td><b>Moyenne</b></td><td class="n">' + nf(F.r7.dep / F.r7.jours) + '</td><td class="n">' + nf(F.r7.arr / F.r7.jours) + '</td><td class="n"><b>' + nf(F.r7.par_jour) + '</b></td><td class="n">' + nf(F.r7.gp_par_jour) + '</td></tr></table>';
    var M = Object.keys(F.mois).sort(), A = Object.keys(F.annees).sort();
    var yo = F.yoy ? '<p>Sur un an : <b>' + nf(F.r30.par_jour) + '</b> mouvements par jour ces 30 derniers jours contre <b>' + nf(F.yoy.par_jour) + '</b> du ' + jourFr(F.yoy.debut) + ' ' + F.yoy.debut.slice(0, 4) + ' au ' + jourFr(F.yoy.fin) + ' ' + F.yoy.fin.slice(0, 4) +
      ' (<span class="' + (F.yoy.evo >= 0 ? 'a75-up' : 'a75-down') + '">' + (F.yoy.evo > 0 ? '+' : '') + nf(F.yoy.evo, 1) + ' %</span>) ; gros porteurs : ' + nf(F.r30.gp_par_jour) + ' contre ' + nf(F.yoy.gp_par_jour) + ' par jour.</p><p class="a75-note">Une partie de l’écart peut venir de la couverture de nos récepteurs, qui s’améliore avec le temps.</p>' : '';
    var corps = '<div class="a75-seg" data-a75p="mvt"><button type="button" class="on" data-p="7">7 jours</button><button type="button" data-p="30">30 jours</button><button type="button" data-p="m">Mois par mois</button><button type="button" data-p="a">Année par année</button></div>' +
      '<div data-a75v="7">' + barres('a75g7', j7.map(function (x) { return jsem(x[0]) + ' ' + jourFr(x[0]); }), [{ nom: 'Décollages', v: j7.map(function (x) { return x[1]; }) }, { nom: 'Atterrissages', v: j7.map(function (x) { return x[2]; }), c: '#F2853A' }]) + t7 + '</div>' +
      '<div data-a75v="30" hidden>' + barres('a75g30', js.map(function (x) { return jourFr(x[0]); }), [{ nom: 'Décollages', v: js.map(function (x) { return x[1]; }) }, { nom: 'Atterrissages', v: js.map(function (x) { return x[2]; }), c: '#F2853A' }]) +
      '<p>30 derniers jours : <b>' + nf(F.r30.dep) + '</b> décollages et <b>' + nf(F.r30.arr) + '</b> atterrissages, soit <b>' + nf(F.r30.par_jour) + '</b> par jour.</p></div>' +
      '<div data-a75v="m" hidden>' + courbes('a75gm', M.map(moisFr), [{ nom: 'Mouvements par jour', v: M.map(function (m) { var x = F.mois[m]; return x[3] ? Math.round((x[0] + x[1]) / x[3]) : null; }) }, { nom: 'Gros porteurs par jour', v: M.map(function (m) { var x = F.mois[m]; return x[3] ? Math.round(x[2] / x[3]) : null; }), c: '#7A5AE0' }]) +
      '<table><tr><th>Mois</th><th class="n">Décollages</th><th class="n">Atterrissages</th><th class="n">Par jour</th><th class="n">Jours archivés</th></tr>' + M.slice().reverse().map(function (m) { var x = F.mois[m]; return '<tr><td>' + moisFr(m) + '</td><td class="n">' + nf(x[0]) + '</td><td class="n">' + nf(x[1]) + '</td><td class="n"><b>' + nf((x[0] + x[1]) / x[3]) + '</b></td><td class="n">' + x[3] + '</td></tr>'; }).join('') + '</table></div>' +
      '<div data-a75v="a" hidden><table><tr><th>Année</th><th class="n">Décollages</th><th class="n">Atterrissages</th><th class="n">Par jour</th><th class="n">Gros porteurs / jour</th><th class="n">Jours</th></tr>' + A.slice().reverse().map(function (a) { var x = F.annees[a]; return '<tr><td>' + a + '</td><td class="n">' + nf(x[0]) + '</td><td class="n">' + nf(x[1]) + '</td><td class="n"><b>' + nf((x[0] + x[1]) / x[3]) + '</b></td><td class="n">' + nf(x[2] / x[3]) + '</td><td class="n">' + x[3] + '</td></tr>'; }).join('') + '</table><p class="a75-note">Moyennes sur les jours présents dans nos archives (certains jours manquent).</p></div>' + yo;
    // 29/12 (séance 3) : heures de pointe, en heure locale (moyenne des derniers jours qui ont les heures)
    if (F.heures && F.heures.jours >= 3) {
      var dz = decal(tz || ''), mm = /UTC([+-])(\d+)(?::(\d+))?/.exec(dz), off = mm ? (mm[1] === '-' ? -1 : 1) * Math.round(+mm[2] + (+mm[3] || 0) / 60) : 0;
      var H = [], Dp = [], Ar = [];
      for (var h = 0; h < 24; h++) { var u = ((h - off) % 24 + 24) % 24; H.push(h + ' h'); Dp.push(F.heures.dep[u] || 0); Ar.push(F.heures.arr[u] || 0); }
      var tot = Dp.map(function (v, i) { return v + Ar[i]; }), pic = tot.indexOf(Math.max.apply(null, tot)), creux = [];
      corps += '<h4 style="margin:16px 0 4px">🕐 Heures de pointe <small style="font-weight:400">(heure locale' + (tz ? ', ' + E(dz) : ', UTC') + ')</small></h4>' +
        barres('a75gh', H, [{ nom: 'Décollages', v: Dp }, { nom: 'Atterrissages', v: Ar, c: '#F2853A' }]) +
        '<p>Heure la plus chargée : <b>' + pic + ' h – ' + (pic + 1) + ' h</b> (' + nf(tot[pic], 0) + ' mouvements en moyenne). Moyenne de ' + nf(F.heures.jours) + ' jour(s) : heure de la première position captée au décollage et de la dernière à l’atterrissage.</p>';
    }
    return sec('mvt', '📈 Mouvements : décollages et atterrissages', nf(F.r30.par_jour) + ' par jour', corps, true);
  }
  function secGros(F, GP, code) {
    var L = F.gros_porteurs || [];
    if (!L.length) return sec('gp', '🐋 Gros porteurs', 'aucun vu', '<p>Aucun gros porteur (A380, A350, 777, 787, 747, A330…) vu ici dans nos archives.</p><p><a href="#gros-porteurs">Classement mondial des gros porteurs →</a></p>');
    var rang = GP ? GP.aeroports.findIndex(function (x) { return x[0] === code; }) : -1, s = F.r30.sans_type;
    var t = '<table><tr><th>Modèle</th><th class="n">7 j</th><th class="n">30 j</th><th class="n">Année</th><th>Compagnies (30 j)</th></tr>' + L.map(function (g) {
      return '<tr><td><b class="code" data-type="' + E(g.t) + '">' + E(g.t) + '</b> ' + E(g.nom) + '</td><td class="n">' + nf(g.j7, 1) + '</td><td class="n"><b>' + nf(g.j30, 1) + '</b></td><td class="n">' + nf(g.an, 1) + '</td><td><small>' + g.cies.slice(0, 3).map(function (c) { return E(court(c[1])) + ' ' + nf(c[2]); }).join(', ') + '</small></td></tr>';
    }).join('') + '</table>';
    var top = L.filter(function (g) { return Object.keys(g.mois).length; }).slice(0, 4), M = {};
    top.forEach(function (g) { Object.keys(g.mois).forEach(function (m) { M[m] = 1; }); }); M = Object.keys(M).sort();
    var corps = '<p><b>' + (s ? 'Au moins ' : '') + nf(F.r30.gp_par_jour, 0) + '</b> gros porteurs par jour (décollages + atterrissages, moyenne des 30 derniers jours)' + (rang >= 0 ? ', <b>' + (rang + 1) + '<sup>e</sup></b> aéroport du monde dans nos archives' : '') + '.</p>' +
      t + '<p class="a75-note">Nombre de mouvements par jour (moyenne). « Au moins » : ' + nf(s / Math.max(1, F.r30.jours)) + ' vols par jour n’ont pas de type d’avion transmis. Gros porteurs = catégorie de sillage « H » ou « J » de l’OACI, aviation militaire exclue.</p>' +
      (M.length > 1 ? '<h4>Évolution mois par mois (par jour)</h4>' + courbes('a75ggp', M.map(moisFr), top.map(function (g) { return { nom: g.t, v: M.map(function (m) { return g.mois[m] == null ? null : g.mois[m]; }) }; })) : '') +
      '<p><a href="#gros-porteurs?ap=' + E(code) + '">Classement mondial et par modèle →</a></p>';
    return sec('gp', '🐋 Gros porteurs par modèle', (s ? 'au moins ' : '') + nf(F.r30.gp_par_jour) + ' par jour', corps);
  }
  function secDest(F) {
    var D = F.destinations || [], P = F.pays_desservis || [], tot = P.reduce(function (a, x) { return a + x[1]; }, 0) || 1;
    var corps = '<p><b>' + nf(F.r30.destinations) + '</b> aéroports et <b>' + nf(F.r30.pays) + '</b> pays reliés ces 30 derniers jours (vols observés dans les deux sens).</p>' +
      '<input type="search" class="cr-mq" id="a75dq" placeholder="Filtrer : ville, pays, code…" style="width:100%;margin:6px 0;padding:8px;border-radius:10px;border:1px solid var(--line,#C2CED8)">' +
      '<table id="a75dt"><tr><th>Aéroport</th><th class="n">Vols / jour</th><th class="n">Départs</th><th class="n">Arrivées</th><th class="n">Temps moyen</th></tr>' + D.map(function (x) {
        return '<tr data-q="' + E(N(x[0] + ' ' + x[1] + ' ' + pays(x[2]))) + '"><td>' + drap(x[2]) + ' <a href="#aeroport=' + E(x[0]) + '">' + E(court(x[1]) || x[0]) + '</a> <small>' + E(x[0]) + '</small></td><td class="n"><b>' + nf(x[5], 1) + '</b></td><td class="n">' + nf(x[3]) + '</td><td class="n">' + nf(x[4]) + '</td><td class="n">' + (x[6] ? (x[6] >= 60 ? Math.floor(x[6] / 60) + ' h ' + ('0' + x[6] % 60).slice(-2) : x[6] + ' min') : '—') + '</td></tr>';
      }).join('') + '</table>' +
      '<h4>Pays desservis</h4><table>' + P.slice(0, 30).map(function (x) { var p = 100 * x[1] / tot; return '<tr><td>' + drap(x[0]) + ' ' + E(pays(x[0])) + '</td><td style="width:45%"><span class="a75-bar" style="width:' + Math.max(1, p).toFixed(1) + '%"></span></td><td class="n">' + nf(p, 1) + ' %</td></tr>'; }).join('') + '</table>' +
      '<p class="a75-note">Temps moyen = durée observée du décollage à l’atterrissage, dans les deux sens.</p>';
    return sec('dest', '🗺️ Aéroports et pays desservis', nf(F.r30.destinations) + ' aéroports · ' + nf(F.r30.pays) + ' pays', corps);
  }
  function secLignes(IX, code) {
    if (!IX || !IX.lignes) return '';
    var L = []; IX.lignes.forEach(function (x, i) { if ((x[0] === code || x[1] === code) && L.length < 15) L.push([i + 1, x]); });
    if (!L.length) return '';
    var corps = '<table><tr><th>Ligne</th><th class="n">Rang mondial</th><th class="n">Vols / jour</th><th>Compagnies</th><th class="n">Temps moyen</th></tr>' + L.map(function (r) {
      var x = r[1], o = x[0] === code ? 1 : 0, cle = x[0] + '-' + x[1];
      return '<tr><td>' + (r[0] <= 300 ? '<a href="#top-lignes?l=' + E(cle) + '">' : '<a href="#aeroport=' + E(x[o]) + '">') + E(court(x[2 + o])) + '</a> <small>' + E(x[o]) + '</small></td><td class="n">' + r[0] + '<sup>e</sup></td><td class="n"><b>' + nf(x[5], 1) + '</b></td><td><small>' + E(x[6]) + '</small></td><td class="n">' + (x[8] ? (x[8] >= 60 ? Math.floor(x[8] / 60) + ' h ' + ('0' + x[8] % 60).slice(-2) : x[8] + ' min') : '—') + '</td></tr>';
    }).join('') + '</table><p class="a75-note">Vols de compagnies sur avions de ligne, deux sens additionnés, 30 derniers jours. <a href="#top-lignes">Les 300 lignes les plus fréquentées du monde →</a></p>';
    return sec('lignes', '🔝 Ses lignes les plus fréquentées', L.length + ' lignes', corps);
  }
  function secCies(F) {
    var corps = '<table><tr><th>Compagnie</th><th class="n">Mouvements (30 j)</th><th class="n">Part</th></tr>' + F.compagnies.map(function (c) {
      return '<tr><td><a href="#compagnie" data-cie="' + E(c[0]) + '">' + E(c[1]) + '</a> <small>' + E(c[0]) + '</small></td><td class="n">' + nf(c[2]) + '</td><td class="n"><b>' + nf(c[3], 1) + ' %</b></td></tr>';
    }).join('') + '</table><p class="a75-note">D’après le préfixe OACI de l’indicatif radio (un vol en partage de code compte pour la compagnie qui l’opère).</p>';
    return sec('cies', '🏢 Compagnies les plus présentes', F.compagnies[0] ? E(court(F.compagnies[0][1])) + ' ' + nf(F.compagnies[0][3]) + ' %' : '', corps);
  }
  function secTypes(F) {
    var corps = '<table><tr><th>Type</th><th class="n">Mouvements (30 j)</th><th class="n">Part</th></tr>' + F.types.map(function (t) {
      return '<tr><td>' + (t[0] === '?' ? 'type non transmis' : '<b class="code" data-type="' + E(t[0]) + '">' + E(t[0]) + '</b>') + '</td><td class="n">' + nf(t[1]) + '</td><td class="n">' + nf(t[2], 1) + ' %</td></tr>';
    }).join('') + '</table>';
    // 29/12 (séance 3) : avions rares vus ici ces 7 derniers jours (types civils vus de 1 à 10 jours sur 60 dans nos archives)
    if (F.rares7 && F.rares7.length) corps = '<h4 style="margin:4px 0 6px">✨ Avions rares vus ici ces 7 derniers jours</h4><ul style="margin:0 0 12px;padding-left:18px">' + F.rares7.slice(0, 12).map(function (r) { return '<li>' + jsem(r[0]) + ' ' + jourFr(r[0]) + ' : <b>' + E(r[2]) + '</b> <small>(' + E(r[1]) + ')</small> · ' + (r[3] ? r[3] + ' décollage' + (r[3] > 1 ? 's' : '') : '') + (r[3] && r[4] ? ', ' : '') + (r[4] ? r[4] + ' atterrissage' + (r[4] > 1 ? 's' : '') : '') + ' <small>— type vu ' + r[5] + ' j sur 60 dans le monde</small></li>'; }).join('') + '</ul>' + corps;
    return sec('types', '🛩️ Types d’avions les plus vus' + (F.rares7 && F.rares7.length ? ' · ✨ rares' : ''), F.types[0] ? E(F.types[0][0]) : '', corps, !!(F.rares7 && F.rares7.length));
  }
  function secPistes(AP, F) {
    var P = AP && AP[11] || [];
    if (!P.length && !(F && F.pistes)) return '';
    var t = '<table><tr><th>Piste</th><th class="n">Longueur</th><th class="n">Largeur</th><th>Revêtement</th><th>Balisage</th></tr>' + P.map(function (p) {
      return '<tr><td><b>' + E(p[0]) + '</b></td><td class="n">' + nf(p[1]) + ' m<br><small>' + nf(p[1] / 0.3048) + ' ft</small></td><td class="n">' + nf(p[2]) + ' m</td><td>' + E(p[3] || '—') + '</td><td>' + (p[4] ? 'oui' : 'non') + '</td></tr>';
    }).join('') + '</table><p class="a75-note">OurAirports (domaine public).</p>';
    var u = '';
    var totP = F && F.pistes ? F.pistes.pistes.reduce(function (a, x) { return a + x[1] + x[2]; }, 0) : 0;
    if (F && F.pistes && totP < 60) u = '<p class="a75-note">Utilisation des pistes : trop peu de vols captés près du sol ces derniers jours (' + totP + ') pour une estimation fiable.</p>';
    if (F && F.pistes && totP >= 60) {
      var L = F.pistes.pistes, tot = totP;
      u = '<h4>Utilisation des pistes (estimation)</h4>' + barres('a75gp', L.map(function (x) { return x[0]; }), [{ nom: 'Décollages', v: L.map(function (x) { return x[1]; }) }, { nom: 'Atterrissages', v: L.map(function (x) { return x[2]; }), c: '#F2853A' }]) +
        '<table><tr><th>Sens de piste</th><th class="n">Décollages</th><th class="n">Atterrissages</th><th class="n">Part</th></tr>' + L.map(function (x) { return '<tr><td><b>' + E(x[0]) + '</b></td><td class="n">' + nf(x[1]) + '</td><td class="n">' + nf(x[2]) + '</td><td class="n">' + nf(100 * (x[1] + x[2]) / tot, 1) + ' %</td></tr>'; }).join('') + '</table>' +
        '<p class="a75-note">Estimation sur ' + F.pistes.jours.length + ' jours (' + jourFr(F.pistes.jours[0]) + ' – ' + jourFr(F.pistes.jours[F.pistes.jours.length - 1]) + ') : cap du premier point capté au décollage et du dernier à l’atterrissage, comparé à l’axe des pistes (nos trajectoires). Seuls les vols captés près du sol comptent.</p>';
    }
    return sec('pistes', '🛬 Pistes', P.length ? P.length + ' piste' + (P.length > 1 ? 's' : '') : '', u + '<h4>Détails des pistes</h4>' + t);
  }
  function secUsa(U) {
    var A = Object.keys(U).sort();
    var corps = courbes('a75gu', A, [{ nom: 'Départs', v: A.map(function (a) { return U[a][0]; }) }, { nom: 'Arrivées', v: A.map(function (a) { return U[a][1]; }), c: '#F2853A' }]) +
      '<table><tr><th>Année</th><th class="n">Départs</th><th class="n">Arrivées</th><th class="n">À l’heure</th><th class="n">Annulés</th></tr>' + A.slice().reverse().map(function (a) { var x = U[a]; return '<tr><td>' + a + (x[5] && x[5] < 12 ? ' <small>(' + x[5] + ' mois)</small>' : '') + '</td><td class="n">' + nf(x[0]) + '</td><td class="n">' + nf(x[1]) + '</td><td class="n">' + (x[2] == null ? '—' : nf(x[2], 1) + ' %') + '</td><td class="n">' + nf(x[3]) + '</td></tr>'; }).join('') + '</table>' +
      '<p class="a75-note">Vols réguliers des grandes compagnies américaines déclarés au Bureau of Transportation Statistics (On-Time Performance, domaine public), archivés par Cotes & Routes. « À l’heure » = arrivée moins de 15 min après l’horaire.</p>';
    return sec('usa', '🇺🇸 Trafic depuis ' + A[0] + ' (BTS)', A.length + ' années', corps);
  }

  /* ---------------- interactions ---------------- */
  function brancher(box, F, AP, code, la, lo, alt, ville) {
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.a75-seg button');
      if (b) {
        var seg = b.parentNode, p = b.dataset.p;
        Array.prototype.forEach.call(seg.children, function (x) { x.classList.toggle('on', x === b); });
        Array.prototype.forEach.call(seg.parentNode.querySelectorAll('[data-a75v]'), function (v) { v.hidden = v.dataset.a75v !== p; });
        return;
      }
      var s = e.target.closest('[data-a75s]');
      if (s) { e.preventDefault(); var d = $('a75-' + s.dataset.a75s); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
      var c = e.target.closest('[data-cie]');
      if (c && box.contains(c)) { e.preventDefault(); try { CR_PAGES.compagnie(c.dataset.cie); } catch (x) { location.hash = '#compagnie'; } }
    });
    var dq = $('a75dq');
    if (dq) dq.addEventListener('input', function () { var q = N(dq.value); Array.prototype.forEach.call($('a75dt').querySelectorAll('tr[data-q]'), function (r) { r.hidden = q && r.dataset.q.indexOf(q) < 0; }); });
    var dl = $('a75-direct'); if (dl) dl.addEventListener('toggle', function () { if (dl.open) direct(code, la, lo, alt || 0, ville); });
    var dp = $('a75-photo'); if (dp) dp.addEventListener('toggle', function () { if (dp.open) photo(AP); });
  }

  /* photo libre de l'aéroport : image principale de l'article Wikipédia, auteur et licence lus sur Wikimedia Commons */
  function photo(AP) {
    var z = $('a75ph'); if (!z || z.dataset.fait) return; z.dataset.fait = 1;
    var titre = AP && AP[13]; if (!titre) { z.innerHTML = '<p class="a75-note">Pas d’article Wikipédia connu pour cet aéroport.</p>'; return; }
    z.innerHTML = '<p class="a75-note">Recherche d’une photo libre…</p>';
    fetch('https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=name|thumbnail&pithumbsize=800&format=json&formatversion=2&origin=*&titles=' + encodeURIComponent(titre))
      .then(function (r) { return r.json(); }).then(function (j) {
        var p = ((j.query || {}).pages || [])[0] || {}; if (!p.pageimage || !p.thumbnail) throw 0;
        return fetch('https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url|extmetadata&iiextmetadatafilter=Artist|LicenseShortName&format=json&formatversion=2&origin=*&titles=File:' + encodeURIComponent(p.pageimage))
          .then(function (r) { return r.json(); }).then(function (c) {
            var q = ((c.query || {}).pages || [])[0] || {}, ii = (q.imageinfo || [])[0]; if (!ii) throw 0; // image locale de Wikipédia (non libre) : refusée
            var m = ii.extmetadata || {}, lic = (m.LicenseShortName || {}).value || '';
            if (!/CC|Public domain|domaine public|GFDL|PD/i.test(lic)) throw 0;
            z.innerHTML = '<a href="' + E(ii.descriptionurl) + '" target="_blank" rel="noopener"><img src="' + E(p.thumbnail.source) + '" alt="Photo de l’aéroport" loading="lazy"></a><small>' + E(((m.Artist || {}).value || '').replace(/<[^>]+>/g, '').trim().slice(0, 80)) + ' · ' + E(lic) + ' · Wikimedia Commons</small>';
          });
      }).catch(function () { z.innerHTML = '<p class="a75-note">Aucune photo libre trouvée (ou Wikimedia ne répond pas pour le moment).</p>'; delete z.dataset.fait; });
  }

  /* départs et arrivées observés en direct : positions ADS-B autour de l'aéroport (moteur partagé spotting/flux.js) */
  var LIVE = null;
  function chargeScript(u) { return new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
  function km(a, b, c, d) { var p = Math.PI / 180, h = Math.sin((c - a) * p / 2) ** 2 + Math.cos(a * p) * Math.cos(c * p) * Math.sin((d - b) * p / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }
  function cap(a, b, c, d) { var p = Math.PI / 180, y = Math.sin((d - b) * p) * Math.cos(c * p), x = Math.cos(a * p) * Math.sin(c * p) - Math.sin(a * p) * Math.cos(c * p) * Math.cos((d - b) * p); return (Math.atan2(y, x) / p + 360) % 360; }
  function ecart(a, b) { return Math.abs((a - b + 540) % 360 - 180); }
  function direct(code, la, lo, altm, ville) {
    var z = $('a75live'); if (!z || la == null) return;
    if (LIVE && LIVE.code === code) { LIVE.go(); return; }
    if (LIVE) clearInterval(LIVE.t);
    var el = altm / 0.3048, choisi = null;
    z.innerHTML = '<p class="a75-note">Lecture des positions en direct…</p>';
    var prets = (window.CRFlux ? Promise.resolve() : chargeScript('spotting/flux.js?v=70'));
    function go() {
      var d = $('a75-direct'); if (!d || !d.open || document.hidden || $('a75').dataset.code !== code) return;
      prets.then(function () { return window.CRFlux.charger({ lat: la, lon: lo, nm: 30 }); }).then(function (res) {
        var L = [];
        (res.avions || []).forEach(function (a) {
          var dk = km(la, lo, a.lat, a.lon), sol = a.alt_baro === 'ground', h = sol ? 0 : (+a.alt_baro || +a.alt_geom || 0) - el, vr = +a.baro_rate || +a.geom_rate || 0, gs = +a.gs || 0;
          var st = null;
          if ((sol || h < 150) && dk < 6) st = gs > 50 ? ['d', 'décolle'] : ['s', 'au sol'];
          else if (h < 12000 && vr > 250 && ecart(cap(la, lo, a.lat, a.lon), +a.track || 0) < 75 && dk < 55) st = ['d', 'vient de décoller'];
          else if (h < 12000 && vr < -250 && ecart(cap(a.lat, a.lon, la, lo), +a.track || 0) < 60) st = ['a', 'en approche'];
          else if (h < 3000 && dk < 12 && ecart(cap(a.lat, a.lon, la, lo), +a.track || 0) < 40) st = ['a', 'en approche'];
          if (st) L.push({ a: a, st: st, dk: dk, h: h });
        });
        var o = { d: 0, a: 1, s: 2 }; L.sort(function (x, y) { return o[x.st[0]] - o[y.st[0]] || x.dk - y.dk; });
        var FV = window.CRFicheVol, nb = { d: 0, a: 0, s: 0 }; L.forEach(function (x) { nb[x.st[0]]++; });
        var rows = L.slice(0, 60).map(function (x, i) {
          var a = x.a, c = FV ? FV.cie(a) : { court: '' }, cs = String(a.flight || '').trim() || (a.r || a.hex);
          return '<tr data-i="' + i + '"><td><span class="a75-tag ' + x.st[0] + '">' + x.st[1] + '</span></td><td><b>' + E(cs) + '</b><br><small>' + E(c.court || '') + '</small></td><td>' + E(a.t || '—') + '<br><small>' + E(a.r || '') + '</small></td><td class="n">' + (a.alt_baro === 'ground' ? 'sol' : nf(+a.alt_baro || 0) + ' ft') + '<br><small>' + nf(x.dk, 0) + ' km</small></td><td><small data-rt="' + i + '"></small></td></tr>';
        }).join('');
        z.innerHTML = '<p><b>' + nb.d + '</b> au décollage ou en montée · <b>' + nb.a + '</b> en approche · <b>' + nb.s + '</b> au sol (rayon ≈ 55 km, mis à jour toutes les 15 s).</p>' +
          (rows ? '<table class="a75-live"><tr><th>Statut</th><th>Vol</th><th>Avion</th><th class="n">Alt. / dist.</th><th>Provenance / destination</th></tr>' + rows + '</table>' : '<p class="a75-note">Aucun avion ne décolle ou n’approche en ce moment (ou nos récepteurs ne le voient pas).</p>') +
          '<div class="a75-fv" id="a75fv"></div><p class="a75-note">Statuts « observés » d’après les positions ADS-B (réseau communautaire, ' + E(res.source && res.source.nom || '') + '). Pas d’horaires prévus ni de retards (données payantes). Touchez un vol pour sa fiche complète.</p>';
        z._L = L;
        if (FV && FV.route) L.slice(0, 25).forEach(function (x, i) {
          FV.route(x.a).then(function (r) {
            var s = z.querySelector('[data-rt="' + i + '"]'); if (!s || !r || !r.ap) return;
            var A = r.ap, de = A[0], ve = A[A.length - 1], ici = function (p) { return p.iata === code; };
            s.textContent = ici(de) ? '→ ' + (court(ve.ville) || ve.iata) + ' (' + ve.iata + ')' : ici(ve) ? '← ' + (court(de.ville) || de.iata) + ' (' + de.iata + ')' : de.iata + ' → ' + ve.iata;
          });
        });
        if (choisi) { var x = L.filter(function (y) { return y.a.hex === choisi; })[0]; if (x && FV) FV.remplir($('a75fv'), x.a, { maj: true }); }
      }).catch(function () { z.innerHTML = '<p class="a75-note">Les sources de positions en direct ne répondent pas pour le moment. Réessayez dans une minute.</p>'; });
    }
    z.addEventListener('click', function (e) {
      var r = e.target.closest('tr[data-i]'); if (!r || !z._L) return;
      var x = z._L[+r.dataset.i]; if (!x || !window.CRFicheVol) return;
      choisi = x.a.hex; var b = $('a75fv'); window.CRFicheVol.remplir(b, x.a, {}); b.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    LIVE = { code: code, go: go, t: setInterval(go, 15000) };
    go();
  }

  /* ---------------- page #gros-porteurs ---------------- */
  function vue() { return (location.hash || '#accueil').slice(1).split(/[?&]/)[0]; }
  /* adresse directe #gros-porteurs?t=A388 ou ?ap=CDG : le routeur du site ne connaît que #gros-porteurs → paramètre gardé ici */
  var GPP = { t: '', ap: '' }, GPI = false;
  function adresseGP() {
    var m = /^#gros-porteurs[?&\/](.*)$/.exec(location.hash || '');
    if (!m) { if (location.hash === '#gros-porteurs' && !GPI) GPP = { t: '', ap: '' }; GPI = false; return false; }
    GPP = { t: '', ap: '' };
    m[1].split('&').forEach(function (kv) { var q = kv.split('='); if (q[0] === 't' || q[0] === 'ap') GPP[q[0]] = decodeURIComponent(q[1] || ''); });
    GPI = true;
    try { history.replaceState(null, '', '#gros-porteurs'); } catch (e) {}
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    return true;
  }
  var FAMS = [['tous', 'Tous'], ['A388', 'A380'], ['A350', 'A350'], ['777', '777'], ['787', '787'], ['747', '747'], ['A330', 'A330'], ['A340', 'A340'], ['767', '767'], ['MD-11', 'MD-11']];
  function duree(m) { return m == null ? '—' : Math.floor(m / 60) + ' h ' + ('0' + m % 60).slice(-2); }
  /* records du jour (chantier « Battre Flightradar ») : data/aeroports/records.json, dernière journée complète de nos archives */
  function htmlRecords(R) {
    if (!R) return '';
    var L = R.plus_longs || [];
    return '<div class="a75-top" id="rec75"><div class="a75-t" role="heading" aria-level="3">🏅 Records du ' + E(jourFr(R.jour)) + ' ' + E(R.jour.slice(0, 4)) + '</div>' +
      '<div class="a75-k"><div><b>' + nf(R.vols) + '</b><span>vols archivés ce jour-là</span></div><div><b>' + nf(R.gros_porteurs) + '</b><span>vols de gros porteurs</span></div><div><b>' + nf(R.a380) + '</b><span>vols d’A380</span></div><div><b>' + nf(R.types_vus) + '</b><span>types d’avions différents</span></div></div>' +
      (L.length ? '<h4>Les vols les plus longs</h4><table><tr><th>Vol et ligne</th><th class="n">Distance · durée</th></tr>' + L.slice(0, 6).map(function (x) {
        return '<tr><td><b>' + E(x[1]) + '</b> <a href="#aeroport=' + E(x[5]) + '">' + E(court(x[6]) || x[5]) + '</a> → <a href="#aeroport=' + E(x[7]) + '">' + E(court(x[8]) || x[7]) + '</a><br><small>' + E(x[2] || '') + (x[4] ? ' · ' + E(x[4]) : '') + (x[3] ? ' · <a href="#avion=' + E(x[3]) + '">' + E(x[3]) + '</a>' : '') + '</small></td><td class="n"><b>' + nf(x[0]) + ' km</b><br><small>' + duree(x[9]) + '</small></td></tr>';
      }).join('') + '</table>' : '') +
      (R.aeroports && R.aeroports.length ? '<h4>Les aéroports les plus fréquentés ce jour-là</h4><p>' + R.aeroports.slice(0, 6).map(function (x, i) { return (i + 1) + '. ' + drap(x[2]) + ' <a href="#aeroport=' + E(x[0]) + '">' + E(court(x[1])) + '</a> ' + nf(x[3]); }).join(' · ') + ' mouvements</p>' : '') +
      (R.affluence && R.affluence.length ? '<h4>📣 Affluence inhabituelle</h4><p>' + R.affluence.slice(0, 6).map(function (x) { return drap(x[2]) + ' <a href="#aeroport=' + E(x[0]) + '">' + E(court(x[1]) || x[0]) + '</a> <span class="a75-up">+' + nf(x[5], 0) + ' %</span> <small>(' + nf(x[3]) + ' mouvements contre ' + nf(x[4], 0) + ' en moyenne)</small>'; }).join(' · ') + '</p><p class="a75-note">Comparé aux 30 jours précédents. Un grand écart peut venir de vacances, d’un événement… ou de récepteurs ADS-B ajoutés près de l’aéroport.</p>' : '') +
      (R.a380_vols && R.a380_vols.length ? (function () { var C = {}; R.a380_vols.forEach(function (v) { var cs = String(v[0] || ''), p = cs.slice(0, 3); if (/^[A-Z]{3}\d/.test(cs)) C[p] = (C[p] || 0) + 1; }); var K = Object.keys(C).sort(function (a, b) { return C[b] - C[a]; }); return K.length ? '<h4>🐋 Les A380 du jour par compagnie</h4><p>' + K.map(function (p) { var n = ''; try { n = (window.CRFicheVol && CRFicheVol.cie({ flight: p + '1' }).nom) || ''; } catch (e) {} return '<a href="#compagnie?c=' + E(p) + '">' + E(n || p) + '</a> ' + C[p]; }).join(' · ') + '</p><p class="a75-note">' + (R.a380_vols.length < R.a380 ? 'Parmi les ' + nf(R.a380_vols.length) + ' premiers vols d’A380 gardés (' + nf(R.a380) + ' en tout). ' : nf(R.a380) + ' vols d’A380 ce jour-là. ') + 'Indicatif sans préfixe de compagnie : non compté.</p>' : ''; })() : '') +
      (R.types_rares && R.types_rares.length ? '<h4>✨ Avions rares vus ce jour-là</h4><p>' + R.types_rares.slice(0, 10).map(function (x) { return '<b class="code" data-type="' + E(x[0]) + '">' + E(x[0]) + '</b> ' + E(x[1]) + ' (' + nf(x[2]) + ' vol' + (x[2] > 1 ? 's' : '') + (x[3] != null ? ', vu ' + x[3] + ' j sur 60' : '') + ')'; }).join(' · ') + '</p><p class="a75-note">Types vus au plus 5 jours sur les 60 jours précédents de nos archives (avions à réaction et turbopropulseurs moyens et lourds).</p>' : '') +
      '<p class="a75-note">' + E(R.source) + ' Chaque avion a son historique complet de vols depuis 2023 : <a href="#immat">recherche par immatriculation</a>.</p></div>';
  }
  function pageGros() {
    var z = $('gp75'); if (!z) return; styles(); z.className = 'gp75 a75';
    Promise.all([J(B + 'gros-porteurs.json'), Jo(B + 'records.json'), window.CRFicheVol && CRFicheVol.chargerCies ? CRFicheVol.chargerCies().catch(function () {}) : null]).then(function (rr) {
      var G = rr[0], REC = rr[1];
      var choix = GPP.t || 'tous', ap = GPP.ap;
      var fam = function (t) { return choix === 'tous' || t === choix || G.familles[t] === choix; };
      var types = Object.keys(G.noms).filter(function (t) { return G.par_type[t] && G.par_type[t].length; }).sort(function (a, b) { return (G.par_type[b][0] || [])[3] - (G.par_type[a][0] || [])[3]; });
      var h = '<p>Moyenne des 30 derniers jours de nos archives (' + jourFr(G.periode[0]) + ' – ' + jourFr(G.periode[1]) + ' ' + G.periode[1].slice(0, 4) + ') : environ <b>' + nf(G.total_monde_j30) + '</b> vols de gros porteurs par jour dans le monde (chaque vol compte au départ et à l’arrivée dans les aéroports).</p>' +
        '<p><a href="#rec75" onclick="var r=document.getElementById(\'rec75\');if(r){event.preventDefault();r.scrollIntoView({behavior:\'smooth\'})}">🏅 Records du jour (vols les plus longs, A380, avions rares) ↓</a></p>' +
        '<div class="a75-seg" id="gp75f">' + FAMS.map(function (f) { return '<button type="button" data-t="' + f[0] + '"' + (f[0] === choix ? ' class="on"' : '') + '>' + f[1] + '</button>'; }).join('') + '</div>';
      if (choix === 'tous') {
        h += '<h3>🏆 Aéroports qui reçoivent le plus de gros porteurs</h3><table><tr><th>#</th><th>Aéroport et principaux modèles (par jour)</th><th class="n">Par jour</th></tr>' + G.aeroports.slice(0, 100).map(function (x, i) {
          return '<tr' + (x[0] === ap ? ' style="background:rgba(27,111,209,.12)"' : '') + '><td>' + (i + 1) + '</td><td>' + drap(x[2]) + ' <a href="#aeroport=' + E(x[0]) + '">' + E(court(x[1])) + '</a> <small>' + E(x[0]) + '</small><br><small>' + x[5].slice(0, 5).map(function (t) { return E(t[0]) + ' ' + nf(t[1], t[1] < 10 ? 1 : 0); }).join(' · ') + '</small></td><td class="n"><b>' + (x[6] ? '≥ ' : '') + nf(x[3]) + '</b><br><small>sur ' + nf(x[4]) + '</small></td></tr>';
        }).join('') + '</table><p class="a75-note">« ≥ » : au moins (une partie des vols n’a pas de type transmis). « sur » : tous les mouvements de l’aéroport par jour.</p>';
        h += '<h3>Par modèle : l’aéroport qui en reçoit le plus</h3><table><tr><th>Modèle</th><th>Aéroports (par jour)</th></tr>' + types.map(function (t) {
          var L = G.par_type[t]; return '<tr><td><a href="#gros-porteurs?t=' + E(G.familles[t] === 'A380' ? 'A388' : (G.familles[t] || t)) + '"><b>' + E(t) + '</b></a><br><small>' + E(G.noms[t]) + '</small></td><td>' + drap(L[0][2]) + ' ' + E(court(L[0][1])) + ' <b>' + nf(L[0][3], 1) + '</b><br><small>' + L.slice(1, 4).map(function (x) { return E(court(x[1])) + ' ' + nf(x[3], 1); }).join(' · ') + '</small></td></tr>';
        }).join('') + '</table>';
      } else {
        var T = types.filter(fam);
        T.forEach(function (t) {
          h += '<h3>' + E(G.noms[t]) + ' <small>(' + E(t) + ')</small> : aéroports qui en reçoivent le plus</h3><table><tr><th>#</th><th>Aéroport</th><th class="n">Par jour (30 j)</th><th class="n">7 j</th></tr>' + G.par_type[t].slice(0, 25).map(function (x, i) {
            return '<tr><td>' + (i + 1) + '</td><td>' + drap(x[2]) + ' <a href="#aeroport=' + E(x[0]) + '">' + E(court(x[1])) + '</a> <small>' + E(x[0]) + '</small></td><td class="n"><b>' + nf(x[3], 1) + '</b></td><td class="n">' + nf(x[4], 1) + '</td></tr>';
          }).join('') + '</table>';
          var Y = G.par_type_annees[t] || {}, ys = Object.keys(Y).sort();
          if (ys.length > 1) h += '<p class="gp-x">Année par année (par jour, 1<sup>er</sup> aéroports) : ' + ys.map(function (y) { return '<b>' + y + '</b> ' + Y[y].slice(0, 3).map(function (x) { return E(court(x[1])) + ' ' + nf(x[2], 1); }).join(', '); }).join(' · ') + '</p>';
        });
      }
      var MM = Object.keys(G.monde_mois.A388 || {}).sort(), ev = (choix === 'tous' ? ['A388', 'B744', 'B748', 'B77W', 'A359', 'B789'] : types.filter(fam).slice(0, 6)).filter(function (t) { return G.monde_mois[t]; });
      if (MM.length > 1) h += '<h3>📉 Évolution dans le temps (vols par jour dans le monde)</h3>' + courbes('gp75e', MM.map(moisFr), ev.map(function (t) { return { nom: t, v: MM.map(function (m) { return G.monde_mois[t][m]; }) }; })) +
        '<p class="a75-note">Fin des 747 de passagers, baisse puis retour des A380, montée des A350 et 787 : à lire avec prudence, la couverture de nos récepteurs ADS-B augmente au fil des années.</p>';
      h += '<p class="a75-note">' + E(G.note) + ' ' + E(G.source) + ' Mise à jour ' + E(G.maj) + ' UTC.</p>';
      z.innerHTML = h + (choix === 'tous' ? htmlRecords(REC) : '');
      $('gp75f').onclick = function (e) { var b = e.target.closest('button'); if (b) { GPP.t = b.dataset.t === 'tous' ? '' : b.dataset.t; pageGros(); } };
    }).catch(function () { z.innerHTML = '<p class="a75-note">Le classement des gros porteurs n’est pas encore calculé (robot « Fiches aéroport et gros porteurs »). Revenez dans quelques minutes.</p>'; });
  }

  /* ---------------- recherche universelle ---------------- */
  var TYPES_Q = { a380: 'A388', 'a 380': 'A388', a350: 'A350', 'a350 1000': 'A35K', 'a350 900': 'A359', '777': '777', b777: '777', '787': '787', b787: '787', dreamliner: '787', '747': '747', b747: '747', jumbo: '747', a330: 'A330', a340: 'A340', '767': '767', md11: 'MD-11', 'md 11': 'MD-11', '777x': '777X', '777 300er': 'B77W', '747 8': 'B748' };
  var VILLES = { londres: 'london', pekin: 'beijing', moscou: 'moscow', 'le caire': 'cairo', varsovie: 'warsaw', venise: 'venice', rome: 'rome', lisbonne: 'lisbon', 'new york': 'new york', seoul: 'seoul', singapour: 'singapore', francfort: 'frankfurt', munich: 'munich', milan: 'milan', bombay: 'mumbai', 'la nouvelle delhi': 'delhi', 'new delhi': 'delhi', geneve: 'geneva', copenhague: 'copenhagen', vienne: 'vienna', athenes: 'athens', bruxelles: 'brussels', 'le cap': 'cape town', mexico: 'mexico city', doha: 'doha', 'abou dhabi': 'abu dhabi' };
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var mt = 0, jet = 0;
  function recherche() {
    var g = $('gRes'), q = question(), n = N(q), b = $('gp75r');
    if (!g || q.length < 3) { if (b) b.remove(); return; }
    if (/\b(records? du jour|vols? le plus long|plus long vol|avions? rares?|a380 du jour|record du jour)\b/.test(n)) {
      var kk = ++jet;
      Jo(B + 'records.json').then(function (R) {
        if (kk !== jet || !R) return; styles(); var bb = $('gp75r'); if (!bb) { bb = document.createElement('div'); bb.id = 'gp75r'; bb.className = 'a75'; }
        if (bb.nextElementSibling !== g) g.parentNode.insertBefore(bb, g);
        bb.innerHTML = htmlRecords(R) + '<p><a href="#gros-porteurs">Gros porteurs et records →</a></p>';
      });
      return;
    }
    var k = ++jet, gros = /\b(gros porteurs?|long courriers?|widebody|wide body|heavy|heavies)\b/.test(n), tq = null;
    Object.keys(TYPES_Q).forEach(function (x) { if ((' ' + n + ' ').indexOf(' ' + x + ' ') >= 0) tq = TYPES_Q[x]; });
    var reste = n.replace(/\b(gros porteurs?|long courriers?|aeroports?|aeroport|avec|le|la|les|plus|de|d|du|des|a|au|aux|en|par|jour|combien|nombre|fiche|vols?|ou|qui|recoit|recoivent)\b/g, ' ');
    Object.keys(TYPES_Q).forEach(function (x) { reste = (' ' + reste + ' ').replace(' ' + x + ' ', ' '); }); reste = reste.replace(/\s+/g, ' ').trim();
    var apQ = /\baeroports?\b/.test(n);
    Promise.all([Jo(B + 'index.json'), Jo('data/direct/aeroports.json'), (gros || tq) ? Jo(B + 'gros-porteurs.json') : null]).then(function (r) {
      if (k !== jet) return;
      var IX = r[0], DA = r[1] || {}, G = r[2], ap = null;
      if (reste) {
        var R = reste.toUpperCase();
        if (/^[A-Z0-9]{3}$/.test(R) && DA[R]) ap = R;
        else if (/^[A-Z]{4}$/.test(R)) { for (var c in DA) if (DA[c][0] === R) { ap = c; break; } }
        if (!ap && reste.length >= 4 && IX) { var rq0 = VILLES[reste] || reste, h = IX.aeroports.filter(function (x) { return N(court(x[2])) === rq0 || N(x[2]).indexOf(rq0) === 0; })[0]; if (h) ap = h[0]; }
        if (!ap && reste.length >= 4) {
          var rq = VILLES[reste] || reste, best = -1;
          for (var c2 in DA) { var v = ' ' + N(DA[c2][1]) + ' '; if (v.indexOf(' ' + rq + ' ') >= 0 && (DA[c2][6] || 0) > best) { best = DA[c2][6] || 0; ap = c2; } }
          if (IX && ap) { var gros1 = IX.aeroports.filter(function (x) { return (' ' + N(x[2]) + ' ').indexOf(' ' + rq + ' ') >= 0; })[0]; if (gros1) ap = gros1[0]; }
        }
      }
      // un code seul (DEL, VIDP) tapé en majuscules, ou « aéroport » dans la question ; sinon « Nice » seul garde la recherche habituelle
      if (ap && !gros && !tq && !apQ && !/^[A-Z0-9]{3,4}$/.test(q.trim())) ap = null;
      if (!ap && !gros && !tq) { if (b) b.remove(); return; }
      styles(); b = $('gp75r'); if (!b) { b = document.createElement('div'); b.id = 'gp75r'; b.className = 'a75'; }
      if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
      var html = '<div class="a75-top">';
      var ix = ap && IX ? IX.aeroports.filter(function (x) { return x[0] === ap; })[0] : null, da = ap ? DA[ap] : null;
      if (G && (gros || tq)) {
        if (tq && tq !== 'tous') {
          var ts = Object.keys(G.noms).filter(function (t) { return (t === tq || G.familles[t] === tq) && G.par_type[t]; });
          ts.forEach(function (t) {
            var L = G.par_type[t], ici = ap ? L.filter(function (x) { return x[0] === ap; })[0] : null;
            html += '<h3 style="margin-top:0">' + E(G.noms[t]) + ' (' + E(t) + ')</h3>' + (ap ? '<p>' + (ici ? '<b>' + nf(ici[3], 1) + '</b> par jour à ' + E(court(ici[1])) + ' (' + E(ap) + '), ' + (L.indexOf(ici) + 1) + '<sup>e</sup> aéroport du monde.' : 'Aucun vu à ' + E(ap) + ' ces 30 derniers jours.') + '</p>' : '') +
              '<p>Le plus par jour : ' + L.slice(0, 5).map(function (x) { return E(court(x[1])) + ' <b>' + nf(x[3], 1) + '</b>'; }).join(' · ') + '</p>';
          });
          html += '<p><a href="#gros-porteurs?t=' + E(tq) + '">Classement complet par modèle →</a></p>';
        } else if (ap) {
          var x2 = G.aeroports.filter(function (x) { return x[0] === ap; })[0];
          html += '<h3 style="margin-top:0">Gros porteurs à ' + E(court(x2 ? x2[1] : da ? da[1] : ap)) + ' (' + E(ap) + ')</h3>' + (x2 ? '<p>' + (x2[6] ? 'Au moins ' : '') + '<b>' + nf(x2[3]) + '</b> par jour, ' + (G.aeroports.indexOf(x2) + 1) + '<sup>e</sup> du monde : ' + x2[5].map(function (t) { return E(t[0]) + ' ' + nf(t[1], 1); }).join(' · ') + '</p>' : '<p>Aucun gros porteur vu ici dans nos archives.</p>') +
            '<p><a href="#aeroport=' + E(ap) + '">Fiche complète de l’aéroport →</a> · <a href="#gros-porteurs">classement mondial →</a></p>';
        } else {
          html += '<h3 style="margin-top:0">Aéroports qui reçoivent le plus de gros porteurs</h3><ol>' + G.aeroports.slice(0, 5).map(function (x) { return '<li><a href="#aeroport=' + E(x[0]) + '">' + E(court(x[1])) + '</a> : ' + nf(x[3]) + ' par jour (' + x[5].slice(0, 3).map(function (t) { return E(t[0]) + ' ' + nf(t[1]); }).join(', ') + ')</li>'; }).join('') + '</ol><p><a href="#gros-porteurs">Classement complet et par modèle (A380, 747, 777…) →</a></p>';
        }
      } else if (ap) {
        html += '<h3 style="margin-top:0">✈️ ' + E(court((ix && ix[2]) || (da && da[1]) || ap)) + ' (' + E(ap) + (da && da[0] ? ' · ' + E(da[0]) : '') + ')</h3>' +
          (ix ? '<p><b>' + nf(ix[4]) + '</b> mouvements par jour dans nos archives, dont ' + nf(ix[5]) + ' gros porteurs.</p>' : '') +
          '<p><a href="#aeroport=' + E(ap) + '">Fiche complète : météo, mouvements, gros porteurs, destinations, pistes, en direct →</a></p>';
      }
      b.innerHTML = html + '</div>';
    });
  }

  /* ---------------- carte en direct : fiches des aéroports visibles ---------------- */
  var bandeT = 0;
  function bande() {
    if (vue() !== 'direct') return;
    var m = window.CRCarte && CRCarte.carte && CRCarte.carte(), c = $('cdCarte'); if (!m || !c) return;
    var bar = $('a75cd');
    if (!bar) { styles(); bar = document.createElement('div'); bar.id = 'a75cd'; bar.className = 'a75-som'; bar.style.margin = '8px 0'; var w = c.closest('.cd-wrap') || c; w.parentNode.insertBefore(bar, w.nextSibling); }
    Promise.all([Jo(B + 'index.json'), Jo('data/direct/aeroports.json')]).then(function (r) {
      var IX = r[0], DA = r[1] || {}, b = m.getBounds(), z = m.getZoom(), L = [];
      (IX ? IX.aeroports : []).forEach(function (x) { var d = DA[x[0]]; if (d && b.contains([d[3], d[4]])) L.push(x); });
      bar.innerHTML = L.length && z >= 5 ? '<span style="align-self:center;font-size:.86rem">🛬 Fiches des aéroports visibles :</span>' + L.slice(0, z >= 8 ? 8 : 6).map(function (x) { return '<a href="#aeroport=' + E(x[0]) + '">' + E(court(x[2])) + ' ' + E(x[0]) + ' <small style="opacity:.7">&nbsp;' + nf(x[4]) + '/j</small></a>'; }).join('')
        : '<span style="font-size:.86rem">🛬 Zoomez sur une région pour ouvrir la fiche complète de ses aéroports (météo, mouvements, gros porteurs, pistes).</span>';
    });
  }
  function bandeBoucle() { clearInterval(bandeT); if (vue() === 'direct') { bande(); bandeT = setInterval(bande, 6000); } }

  /* ---------------- démarrage ---------------- */
  function surveiller() {
    var res = $('apRes'); if (!res) return;
    var t = 0;
    function voir() {
      if (!res.querySelector('h3') || res.querySelector('.eco-load')) return;
      var code = codeFiche(res); if (!code) return;
      var x = $('a75'); if (x && x.dataset.code === code && res.contains(x)) return;
      rendre(res, code);
    }
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(voir, 250); }).observe(res, { childList: true });
    voir();
  }
  function demarrer() {
    surveiller();
    var s = document.querySelector('section[data-view="gros-porteurs"]');
    var sv = function () { if (vue() === 'gros-porteurs') pageGros(); };
    window.addEventListener('hashchange', function () { if (adresseGP()) return; setTimeout(sv, 40); setTimeout(bandeBoucle, 1500); });
    adresseGP();
    setTimeout(bandeBoucle, 2500);
    if (s) new MutationObserver(function () { if (s.classList.contains('on')) sv(); }).observe(s, { attributes: true, attributeFilter: ['class'] });
    sv();
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 420); }); });
    var g = $('gRes'); if (g) new MutationObserver(function () { clearTimeout(mt); mt = setTimeout(recherche, 160); }).observe(g, { childList: true });
  }
  window.CR75 = { metar: metar, soleil: soleil, rendre: rendre, cardinal: cardinal };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
