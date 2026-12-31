/* Cotes & Routes – site-v69 (21/12/2026) : CARTE EN DIRECT COMPLÈTE (demande de Pablo du 15/12/2026, 22h22 :
   « la carte en direct : on n'a pas les pays, on ne peut pas cliquer sur les avions, on n'a aucune info »).
   - Rubrique #direct (l'icône « En direct » de la barre du bas y mène désormais) : fond OpenStreetMap (pays, frontières, villes,
     tuiles chargées à la demande, crédit affiché) ; avions dessinés sur un calque (rapide même avec 10 000 avions), orientés selon
     le cap et colorés selon l'altitude, déplacés en douceur entre deux mises à jour (extrapolation) ; zone de toucher de 48 px.
   - Toucher un avion : fiche (immatriculation, type et version, compagnie, indicatif et numéro de vol probable, départ et
     arrivée quand connus, altitude m/ft, vitesse km/h/kt, cap en degrés et points cardinaux, vitesse verticale, squawk, pays
     d'immatriculation, photo libre Wikimedia Commons), liens « Fiche complète de l'avion » (#avion=…) et « Voir le trajet »
     (rubrique trajet-vol), trace parcourue depuis le décollage (branche « traces » du site + positions vues depuis l'ouverture).
   - Modes : Autour de moi, Autour du centre (mise à jour toutes les 6 s), Par type (monde entier, 8 s), Monde entier
     (photographie OpenSky du robot, 10 min). Filtres compagnie / type / altitude, compteur. Aviation militaire et drones écartés.
   - Même moteur que le radar spotting : spotting/flux.js (sources en course, délai court, politesse envers les services). */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { return Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d || 0 }); }
  var TUILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  var CREDIT_FOND = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">contributeurs OpenStreetMap</a>';
  var TR = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/traces/';
  var HC = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/fiches-avions/f/';
  var TYPES = [['A388', 'Airbus A380'], ['B748', 'Boeing 747-8'], ['B744', 'Boeing 747-400'], ['A35K', 'Airbus A350-1000'], ['A359', 'Airbus A350-900'], ['B77W', 'Boeing 777-300ER'], ['B789', 'Boeing 787-9'], ['B78X', 'Boeing 787-10'], ['A339', 'Airbus A330neo'], ['A21N', 'Airbus A321neo'], ['A20N', 'Airbus A320neo'], ['B38M', 'Boeing 737 MAX 8'], ['BCS3', 'Airbus A220-300'], ['A3ST', 'Beluga ST'], ['A337', 'Beluga XL'], ['BLCF', 'Boeing Dreamlifter'], ['A124', 'Antonov An-124'], ['CONC', 'Concorde (aucun !)']];
  function couleur(a) {
    var h = a.alt_baro;
    if (h === 'ground') return '#8C9AA8';
    h = +h || 0;
    return h < 3000 ? '#2E9D62' : h < 10000 ? '#22A7B5' : h < 25000 ? '#1B6FD1' : h < 35000 ? '#7A5AE0' : '#C2187A';
  }
  function cie(a) {
    var cs = String(a.flight || '').trim(), c = /^[A-Z]{3}\d/.test(cs) ? cs.slice(0, 3) : '', x = null;
    try { x = c && typeof ALX !== 'undefined' ? ALX[c] : null; } catch (e) { x = null; }
    return { icao: c, nom: x ? x[0] : (a.ownOp || ''), iata: x ? x[1] : '', pays: x ? x[3] : '' };
  }
  function charge(src, css) {
    return new Promise(function (ok, ko) {
      if (css) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; document.head.appendChild(l); }
      var s = document.createElement('script'); try { s.fetchPriority = 'high'; } catch (x) {} s.src = src; s.onload = ok; s.onerror = ko; document.head.appendChild(s);
    });
  }
  var pL = null, pF = null;
  function leaflet() { return window.L && L.map ? Promise.resolve() : (pL = pL || charge('design/vendor/leaflet/leaflet-cr.js', 'design/vendor/leaflet/leaflet.css')); }
  function flux() { return window.CRFlux ? Promise.resolve() : (pF = pF || charge('spotting/flux.js?v=83')); }
  var TYPEHEX = null;
  function typesHex() { return TYPEHEX = TYPEHEX || fetch('data/icao24-type.json').then(function (r) { return r.json(); }).catch(function () { return {}; }); }
  function lireGz(u) {
    return fetch(u).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      if (typeof DecompressionStream === 'undefined') throw new Error('gzip');
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    });
  }
  function jour(d) { return d.toISOString().slice(0, 10); }

  var CSS = [
    '.cd-wrap{position:relative}',
    '#cdCarte{height:min(62vh,620px);min-height:320px;border-radius:14px;border:1px solid var(--line,#D5DEE5);overflow:hidden;background:#AAD3DF}',
    '.cd-cv{position:absolute;left:0;top:0;pointer-events:none;z-index:450}',
    '.cd-f{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 6px;align-items:center}',
    '.cd-f input,.cd-f select{min-height:44px;padding:8px 10px;border:1px solid var(--line,#D5DEE5);border-radius:10px;font:inherit;background:var(--surface,#fff);color:inherit;flex:1 1 140px;min-width:0}',
    '.cd-f button{min-height:44px}', '.cd-cg{display:inline-block;padding:1px 8px;border-radius:99px;background:#C26A00;color:#fff;font-weight:700;font-size:.85rem}', '#cdCargo[aria-pressed="true"]{background:#C26A00;color:#fff;border-color:#C26A00}',
    '#dtEtat{margin:6px 0;font-size:.92rem}',
    '.cd-chips{display:flex;gap:6px;overflow-x:auto;padding:2px 0 6px;-webkit-overflow-scrolling:touch}',
    '.cd-chips button{flex:none;min-height:36px;border-radius:18px;border:1px solid var(--line,#D5DEE5);background:var(--surface,#fff);color:inherit;padding:4px 12px;font:inherit;font-size:.85rem;cursor:pointer}',
    '.cd-chips b{font-weight:700}',
    '#cdFiche{position:fixed;left:0;right:0;bottom:0;z-index:1400;max-height:58vh;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:var(--surface,#fff);color:var(--ink,#13202B);border-radius:18px 18px 0 0;box-shadow:0 -8px 30px rgba(0,0,0,.25);padding:0 16px calc(18px + env(safe-area-inset-bottom))}',
    '#cdFiche[hidden]{display:none}',
    '#cdFiche .cd-fh{position:sticky;top:0;background:inherit;display:flex;align-items:flex-start;gap:10px;padding:12px 0 8px;border-bottom:1px solid var(--line,#D5DEE5);z-index:1}',
    '#cdFiche .cd-fh h3{margin:0;font-size:1.15rem;flex:1;min-width:0}',
    '#cdFiche .cd-fh small{display:block;font-weight:400;font-size:.85rem;color:var(--muted,#5B6B7A)}',
    '#cdFiche .cd-x{flex:none;width:44px;height:44px;border-radius:22px;border:1px solid var(--line,#D5DEE5);background:var(--paper,#EEF2F4);color:inherit;font-size:1.2rem;cursor:pointer}',
    '#cdFiche table{display:table!important;width:100%!important;min-width:0!important;table-layout:fixed;border-collapse:collapse;font-size:.92rem;margin:8px 0;white-space:normal!important;overflow:visible!important}','#cdFiche tbody,#cdFiche tr{display:table-row-group}#cdFiche tr{display:table-row}#cdFiche th,#cdFiche td{display:table-cell;white-space:normal!important}',
    '#cdFiche th{text-align:left;font-weight:600;color:var(--muted,#5B6B7A);padding:6px 8px 6px 0;vertical-align:top;width:40%}',
    '#cdFiche td{padding:6px 0;border-bottom:1px solid var(--line,#E3EAF0);overflow-wrap:anywhere}',
    '#cdFiche .cd-liens{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}',
    '#cdFiche .cd-liens a,#cdFiche .cd-liens button{flex:1 1 150px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;text-align:center;border-radius:12px;border:0;background:var(--sign,#FFC72C);color:#13202B;font:inherit;font-weight:700;text-decoration:none;padding:8px 10px;cursor:pointer}',
    '#cdFiche .cd-liens .cd-sec{background:var(--paper,#EEF2F4);color:inherit;border:1px solid var(--line,#D5DEE5)}',
    '#cdFiche figure{margin:8px 0}#cdFiche figure img{width:100%;max-height:230px;object-fit:cover;border-radius:12px;display:block;background:#1B2A38}',
    '#cdFiche figcaption{font-size:.75rem;color:var(--muted,#5B6B7A);margin-top:4px}',
    '.cd-sq{color:#C2187A;font-weight:700}',
    '@media(min-width:900px){#cdFiche{left:auto;right:18px;top:88px;bottom:auto;width:390px;max-height:calc(100vh - 110px);border-radius:16px}}',
    '.cd-bandeau{display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:var(--surface,#fff);border:1px solid var(--line,#D5DEE5);border-left:5px solid #C2187A;border-radius:12px;padding:10px 12px;margin:8px 0 12px}',
    '.cd-bandeau a{min-height:44px;display:inline-flex;align-items:center;padding:6px 14px;border-radius:10px;background:var(--sign,#FFC72C);color:#13202B;font-weight:700;text-decoration:none}'
  ].join('\n');

  /* ---------------- état ---------------- */
  var S = { carte: null, cv: null, ctx: null, mode: 'zone', avions: [], vus: [], sel: null, trace: null, suivre: false, boucle: null,
            f: { cie: '', type: '', alt: '' }, info: '', maj: 0, dense: false, pret: false, monde: null, typeT: 'A388', premier: true };
  var VIS = function () { var s = document.querySelector('section[data-view="direct"]'); return !!(s && s.classList.contains('on')); };

  /* ---------------- dessin ---------------- */
  var GLYPHE = null;
  function glyphe() {
    if (GLYPHE || typeof Path2D === 'undefined') return GLYPHE;
    return GLYPHE = new Path2D('M12 2c.8 0 1.2.9 1.2 2v5.2l7.8 4.6v2l-7.8-2.4v4.8l2.2 1.6v1.6L12 20.4l-3.4 1v-1.6l2.2-1.6v-4.8L3 15.8v-2l7.8-4.6V4c0-1.1.4-2 1.2-2z');
  }
  function taille() {
    var c = S.carte.getContainer(), w = c.clientWidth, h = c.clientHeight, r = window.devicePixelRatio || 1;
    S.cv.width = Math.round(w * r); S.cv.height = Math.round(h * r); S.cv.style.width = w + 'px'; S.cv.style.height = h + 'px';
    S.ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  var rafD = 0;
  function redessiner() { if (!rafD) rafD = requestAnimationFrame(function () { rafD = 0; dessiner(); }); }
  function dessiner() {
    if (!S.carte || !S.ctx) return;
    var c = S.carte.getContainer(), w = c.clientWidth, h = c.clientHeight, x = S.ctx, now = Date.now(), G = glyphe();
    if (S.cv.style.width !== w + 'px') taille();
    x.clearRect(0, 0, w, h);
    var L0 = S.vus, dans = [], CG = window.CRCargo && CRCargo.pret() ? CRCargo : null;
    for (var i = 0; i < L0.length; i++) {
      var a = L0[i], ll = CRFlux.extrapoler(a, now, a._monde ? 60 : 90), p = S.carte.latLngToContainerPoint(ll);
      if (p.x < -20 || p.y < -20 || p.x > w + 20 || p.y > h + 20) continue;
      a._p = p; a._cg = CG ? CG.est(a) : false; dans.push(a);
    }
    S.dense = dans.length > 1800;
    dans.forEach(function (a) {
      var p = a._p, col = couleur(a), cg = a._cg;
      if (S.dense || !G) { x.fillStyle = col; x.beginPath(); if (cg) x.rect(p.x - 2.6, p.y - 2.6, 5.2, 5.2); else x.arc(p.x, p.y, a.alt_baro === 'ground' ? 1.6 : 2.4, 0, 6.2832); x.fill(); return; }
      var t = a.alt_baro === 'ground' ? 16 : 22;
      x.save(); x.translate(p.x, p.y); x.rotate((+a.track || 0) * Math.PI / 180); x.scale(t / 24, t / 24); x.translate(-12, -12);
      x.fillStyle = col; x.strokeStyle = cg ? '#C26A00' : '#fff'; x.lineWidth = cg ? 3.2 : 1.4; x.stroke(G); x.fill(G); x.restore();
      if (cg && !S.dense) { x.fillStyle = '#C26A00'; x.fillRect(p.x + 7, p.y - 12, 7, 7); x.strokeStyle = '#fff'; x.lineWidth = 1; x.strokeRect(p.x + 7, p.y - 12, 7, 7); }  // repère cargo : petit colis orange
    });
    if (window.CRFicheVol) CRFicheVol.dessinerEtiquettes(x, dans, { zoom: S.carte.getZoom(), sel: S.sel });  // 29/12 : noms des compagnies (spotting/fiche-vol.js)
    if (S.sel) {
      var s = trouver(S.sel);
      if (s && s._p) { x.strokeStyle = '#FFC72C'; x.lineWidth = 3; x.beginPath(); x.arc(s._p.x, s._p.y, 18, 0, 6.2832); x.stroke(); x.strokeStyle = '#13202B'; x.lineWidth = 1; x.beginPath(); x.arc(s._p.x, s._p.y, 20, 0, 6.2832); x.stroke(); }
    }
    S.dansVue = dans;
  }
  function trouver(hex) { for (var i = 0; i < S.avions.length; i++) if (S.avions[i].hex === hex) return S.avions[i]; return null; }
  function plusProche(pt, rayon) {
    var m = null, d = rayon * rayon;
    (S.dansVue || []).forEach(function (a) { var dx = a._p.x - pt.x, dy = a._p.y - pt.y, q = dx * dx + dy * dy; if (q <= d) { d = q; m = a; } });
    return m;
  }

  /* ---------------- filtres ---------------- */
  // gros porteurs civils (catégorie de sillage H ou J de l'OACI), même liste qu'outils/fiches-aeroports.py
  var GROS75 = /^(A388|A359|A35K|A33[2389]|A34[2356]|A306|A30B|A310|A3ST|A337|B74[1-8SRD]|BLCF|B77[23LW89]|B78[89X]|B76[234]|B703|MD11|DC10|DC8[567]|L101|A124|A225|IL62|IL76|IL86|IL96)$/;
  function filtrer() {
    var f = S.f, fc = f.cie.trim().toUpperCase(), ft = f.type.trim().toUpperCase();
    S.vus = S.avions.filter(function (a) {
      if (fc) { var c = cie(a); if (!(c.icao === fc || (c.iata && c.iata === fc) || String(c.nom).toUpperCase().indexOf(fc) >= 0 || String(a.flight || '').toUpperCase().indexOf(fc) === 0)) return false; }
      if (f.cargo && !(window.CRCargo && CRCargo.est(a))) return false;  // 29/12 : « Cargo seulement »
      if (f.gros && !GROS75.test(String(a.t || '').toUpperCase())) return false;  // 29/12 (séance 2) : « Gros porteurs seulement »
      if (ft && !(String(a.t || '').toUpperCase().indexOf(ft) === 0 || String(a.desc || '').toUpperCase().indexOf(ft) >= 0)) return false;
      if (f.rare && !(window.CRFicheVol && CRFicheVol.rare && CRFicheVol.rare(a))) return false;  // 29/12 (séance 3) : avions rares
      if (f.pays && CRFlux.pays(a) !== f.pays) return false;  // 29/12 (séance 3) : pays d'immatriculation
      if (window.CR78ligne && !CR78ligne(a)) return false;  // 30/12 (séance 4, site-v78) : départ / arrivée / ligne
      if (f.vit) { var v = +a.gs; if (!(v > 0)) return false; if (f.vit === 'lent' && v >= 200) return false; if (f.vit === 'moyen' && (v < 200 || v >= 400)) return false; if (f.vit === 'rapide' && v < 400) return false; }
      if (f.alt) {
        var h = a.alt_baro;
        if (f.alt === 'sol') return h === 'ground';
        if (h === 'ground' || typeof h !== 'number') return false;
        if (f.alt === 'bas' && h >= 10000) return false;
        if (f.alt === 'moyen' && (h < 10000 || h >= 25000)) return false;
        if (f.alt === 'haut' && h < 25000) return false;
      }
      return true;
    });
    compteur(); puces(); redessiner();
  }
  function compteur() {
    var e = $('dtEtat'); if (!e) return;
    var n = S.vus.length, tot = S.avions.length, vol = S.vus.filter(function (a) { return a.alt_baro !== 'ground'; }).length;
    e.innerHTML = '<b>' + nf(n) + '</b> avion' + (n > 1 ? 's' : '') + ' affiché' + (n > 1 ? 's' : '') + (n !== tot ? ' sur ' + nf(tot) : '') + ' (' + nf(vol) + ' en vol)' + (S.info ? ' · ' + S.info : '') + (S.maj ? ' · ' + new Date(S.maj).toLocaleTimeString('fr-FR') : '');
  }
  function puces() {
    var b = $('cdPuces'); if (!b) return;
    var T = {}, C = {};
    S.vus.forEach(function (a) { if (a.t) T[a.t] = (T[a.t] || 0) + 1; var c = cie(a); if (c.icao) C[c.icao] = (C[c.icao] || 0) + 1; });
    var top = function (o, k) { return Object.keys(o).sort(function (x, y) { return o[y] - o[x]; }).slice(0, k); };
    var RR = window.CRFicheVol && CRFicheVol.rare ? S.avions.filter(function (a) { return CRFicheVol.rare(a); }) : [];
    var html = (RR.length ? '<button type="button" data-rare="1" title="Types vus au plus 10 jours sur 60 dans nos archives">✨ À voir : ' + RR.slice(0, 3).map(function (a) { return E((CRFicheVol.rare(a)[0] || a.t).replace(/^\S+ /, '')); }).join(', ') + (RR.length > 3 ? '…' : '') + ' <b>' + RR.length + '</b></button>' : '') + top(C, 6).map(function (c) { var x = null; try { x = ALX[c]; } catch (e) {} return '<button type="button" data-cie="' + E(c) + '">✈ ' + E(x ? x[0] : c) + ' <b>' + C[c] + '</b></button>'; }).join('')
      + top(T, 6).map(function (t) { return '<button type="button" data-ty="' + E(t) + '">' + E(t) + ' <b>' + T[t] + '</b></button>'; }).join('');
    if (b._h !== html) { b._h = html; b.innerHTML = html; }
    var sp = $('cdPays'); if (sp) { var P = {}; S.avions.forEach(function (a) { var p = CRFlux.pays(a); if (p) P[p] = (P[p] || 0) + 1; }); if (S.f.pays && !P[S.f.pays]) P[S.f.pays] = 0; var op = '<option value="">Pays : tous</option>' + Object.keys(P).sort(function (x, y) { return P[y] - P[x] || x.localeCompare(y, 'fr'); }).map(function (p) { return '<option value="' + E(p) + '"' + (p === S.f.pays ? ' selected' : '') + '>' + E(p) + ' (' + P[p] + ')</option>'; }).join(''); if (sp._h !== op) { sp._h = op; sp.innerHTML = op; } }
    var dl = $('cdCies'); if (dl) { var o = top(C, 40).map(function (c) { var x = null; try { x = ALX[c]; } catch (e) {} return '<option value="' + E(c) + '">' + E(x ? x[0] : c) + '</option>'; }).join(''); if (dl._h !== o) { dl._h = o; dl.innerHTML = o; } }
  }

  /* ---------------- données ---------------- */
  function rayonNm() {
    var b = S.carte.getBounds(); return Math.round(b.getNorthEast().distanceTo(b.getSouthWest()) / 2 / 1852);
  }
  function majOk(L, info) {
    var now = Date.now();
    L.forEach(function (a) { a.hex = String(a.hex || '').toLowerCase(); if (!a._t) a._t = now - 1000 * (+a.seen_pos || 0); });
    S.avions = L; S.info = info; S.maj = now; if (window.CRFicheVol) CRFicheVol.echantillonner(L); filtrer();
    if (S.sel) { var a = trouver(S.sel); if (a) { remplirFiche(a, true); if (S.suivre) S.carte.panTo(CRFlux.extrapoler(a, now, 90), { animate: true }); } }
  }
  function tick(force) {
    if (!S.carte || (!force && !VIS())) return;
    var e = $('dtEtat');
    if (S.mode === 'monde' || (S.mode === 'zone' && rayonNm() > 250)) {
      var large = S.mode !== 'monde';
      return Promise.all([CRFlux.monde(), typesHex()]).then(function (r) {
        var M = r[0], T = r[1] || {}, b = S.carte.getBounds().pad(0.1);
        var L = M.avions.filter(function (a) { if (!a.t) a.t = T[a.hex] || ''; return !CRFlux.militaire(a) && (!large || b.contains([a.lat, a.lon])); });
        var age = Math.max(0, Math.round((Date.now() / 1e3 - M.t) / 60));
        majOk(L, 'photographie du trafic mondial (OpenSky) prise il y a ' + age + ' min, renouvelée toutes les 10 min' + (large ? ' · zoomez pour le direct seconde par seconde' : ''));
      }).catch(function (x) { if (e) e.textContent = 'Photographie mondiale indisponible : ' + (x.message || x) + '.'; });
    }
    if (S.mode === 'type') {
      return CRFlux.charger({ chemin: 'type/' + S.typeT }).then(function (r) {
        majOk(r.avions, E(nomType(S.typeT)) + ' dans le monde entier · ' + E(r.source.nom) + ' en ' + nf(r.total / 1000, 1) + ' s');
        if (S.premier && r.avions.length) { S.premier = false; S.carte.fitBounds(r.avions.map(function (a) { return [a.lat, a.lon]; }), { padding: [30, 30], maxZoom: 6 }); }
      }).catch(function (x) { if (e) e.textContent = 'Indisponible : ' + (x.message || x) + '.'; });
    }
    var c = S.carte.getCenter();
    return CRFlux.charger({ lat: c.lat, lon: c.lng, nm: Math.max(10, rayonNm()) }).then(function (r) {
      majOk(r.avions, 'rayon ' + nf(Math.max(10, rayonNm()) * 1.852) + ' km · ' + E(r.source.nom) + (r.secours ? '' : ' en ' + nf(r.total / 1000, 1) + ' s') + ' · toutes les 6 s');
    }).catch(function (x) { if (e) e.textContent = 'Indisponible pour le moment : ' + (x.message || x) + '. Nouvel essai dans quelques secondes.'; });
  }
  function nomType(t) { for (var i = 0; i < TYPES.length; i++) if (TYPES[i][0] === t) return TYPES[i][1]; return t; }
  function changerMode(m) {
    S.mode = m; S.premier = true;
    [['dtZone', 'zone'], ['dtMoi', 'moi'], ['dtType', 'type'], ['dtMonde', 'monde']].forEach(function (x) { var b = $(x[0]); if (b) b.classList.toggle('on', x[1] === m); });
    if (m === 'monde') S.carte.setView([30, 10], 2);
    if (m === 'moi') S.mode = 'zone';
    tick(true);
  }

  /* ---------------- fiche ---------------- */
  var ROUTES = {}, FICHES = {}, PHOTOS = {};
  function route(a) {
    var cs = String(a.flight || '').trim(); if (!/^[A-Z]{3}\d/.test(cs)) return Promise.resolve(null);
    if (ROUTES[cs]) return ROUTES[cs];
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null; setTimeout(function () { if (ctl) ctl.abort(); }, 5000);
    return ROUTES[cs] = fetch('https://api.adsb.lol/api/0/routeset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planes: [{ callsign: cs, lat: a.lat, lng: a.lon }] }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) { var x = Array.isArray(j) ? j[0] : null; if (!x || !x._airports || x._airports.length < 2 || x.airport_codes === 'unknown') return null; return { ap: x._airports, plausible: x.plausible !== false && x.plausible !== 0 }; })
      .catch(function () { delete ROUTES[cs]; return null; });
  }
  function ficheBase(im) {
    if (!im) return Promise.resolve(null);
    if (FICHES[im]) return FICHES[im];
    var k = (im.slice(0, 3).replace(/[^A-Z0-9]/g, '_') + '___').slice(0, 3);
    return FICHES[im] = lireGz(HC + k + '.json.gz').then(function (d) { return d && d[im] || null; }).catch(function () { return null; });
  }
  function photo(im) {
    if (!im) return Promise.resolve(null);
    if (PHOTOS[im]) return PHOTOS[im];
    var u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=categorymembers&gcmtype=file&gcmlimit=8&gcmtitle=' + encodeURIComponent('Category:' + im + ' (aircraft)') + '&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640&iiextmetadatafilter=Artist|LicenseShortName|DateTimeOriginal';
    return PHOTOS[im] = fetch(u).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var P = d && d.query && d.query.pages; if (!P) return null;
      var L = Object.keys(P).map(function (k) { return P[k]; }).filter(function (p) { var i = (p.imageinfo || [])[0]; return i && /jpeg|png|webp/.test(i.mime || '') && i.thumburl; });
      if (!L.length) return null;
      var v = function (p, n) { var t = document.createElement('div'); t.innerHTML = String((((p.imageinfo[0].extmetadata || {})[n]) || {}).value || ''); return (t.textContent || '').replace(/\s+/g, ' ').trim(); };
      L.sort(function (a, b) { return v(b, 'DateTimeOriginal').localeCompare(v(a, 'DateTimeOriginal')); });
      var i = L[0].imageinfo[0];
      return { src: i.thumburl, page: i.descriptionurl, auteur: v(L[0], 'Artist').slice(0, 80), licence: v(L[0], 'LicenseShortName') };
    }).catch(function () { return null; });
  }
  var SQ = { '7500': 'détournement', '7600': 'panne radio', '7700': 'urgence générale', '7000': 'vol à vue (Europe)', '1200': 'vol à vue (Amérique du Nord)', '2000': 'aucun code attribué', '1000': 'code attribué automatiquement (Mode S)' };
  function lignes(a) {
    var c = cie(a), cs = String(a.flight || '').trim(), h = a.alt_baro, gs = a.gs, R = [];
    var num = c.iata && /^[A-Z]{3}\d{1,4}$/.test(cs) ? c.iata + cs.slice(3).replace(/^0+/, '') : '';
    if (window.CRCargo && CRCargo.est(a)) R.push(['Vol cargo', '<span class="cd-cg">📦 Vol cargo</span>' + (CRCargo.nom(a) ? ' <small>' + E(CRCargo.nom(a)) + '</small>' : '') + ' <a href="#cargo">le cargo dans nos archives</a>']);  // 29/12 chantier Cargo (site-v72)
    R.push(['Immatriculation', a.r ? E(a.r) : '<span class="note">non transmise</span>']);
    R.push(['Type et version', E([a.t, a.desc].filter(Boolean).join(' · ') || (a._fiche && a._fiche.mod ? '' : 'inconnu')) + (a._fiche && a._fiche.mod ? '<br><small>version ' + E(a._fiche.mod) + (a._fiche.anr ? ', construit en ' + E(a._fiche.anr) : '') + (a._fiche.msn ? ', n° de série ' + E(a._fiche.msn) : '') + '</small>' : (a.year ? '<br><small>construit en ' + E(a.year) + '</small>' : ''))]);
    R.push(['Compagnie', E(c.nom || (a._fiche && a._fiche.op) || '—') + (c.icao ? ' <small>(' + E(c.icao) + (c.iata ? ' / ' + E(c.iata) : '') + ')</small>' : '')]);
    R.push(['Indicatif / vol', cs ? E(cs) + (num ? ' <small>· numéro de vol probable ' + E(num) + '</small>' : '') : '—']);
    R.push(['Départ → arrivée', a._route === undefined ? '<span class="note">recherche…</span>' : a._route ? a._route.ap.map(function (x) { return E((x.location || x.name || '') + ' (' + (x.iata || x.icao || '') + ')'); }).join(' → ') + (a._route.plausible ? '' : ' <small>(à confirmer)</small>') + '<br><small>d’après la base des routes adsb.lol</small>' : '<span class="note">non connus pour ce vol</span>']);
    R.push(['Altitude', h === 'ground' ? 'au sol' : typeof h === 'number' ? nf(h * 0.3048) + ' m (' + nf(h) + ' ft)' + (typeof a.alt_geom === 'number' ? '<br><small>géométrique ' + nf(a.alt_geom * 0.3048) + ' m</small>' : '') : '—']);
    R.push(['Vitesse', typeof gs === 'number' ? nf(gs * 1.852) + ' km/h (' + nf(gs) + ' kt)' : '—']);
    if (typeof a.track === 'number') { var k = CRFlux.cardinal(a.track); R.push(['Cap', nf(a.track) + '° · ' + k.court + ' (vers ' + (/^[eo]/.test(k.long) ? 'l’' : 'le ') + k.long + ')']); } else R.push(['Cap', '—']);
    var vz = typeof a.baro_rate === 'number' ? a.baro_rate : a.geom_rate;
    R.push(['Vitesse verticale', typeof vz === 'number' ? (Math.abs(vz) < 100 ? 'en palier' : (vz > 0 ? '↗ monte ' : '↘ descend ')) + (Math.abs(vz) >= 100 ? nf(Math.abs(vz) * 0.00508, 1) + ' m/s (' + nf(Math.abs(vz)) + ' ft/min)' : '') : '—']);
    R.push(['Squawk', a.squawk ? (SQ[a.squawk] && /^7[567]00$/.test(a.squawk) ? '<span class="cd-sq">' + E(a.squawk) + ' · ' + SQ[a.squawk] + '</span>' : E(a.squawk) + (SQ[a.squawk] ? ' <small>(' + SQ[a.squawk] + ')</small>' : '')) : '—']);
    R.push(['Pays d’immatriculation', E(CRFlux.pays(a) || '—')]);
    R.push(['Adresse OACI', E(a.hex)]);
    var age = Math.round((Date.now() - (a._t || Date.now())) / 1000);
    R.push(['Position', a.lat.toFixed(3) + ', ' + a.lon.toFixed(3) + ' <small>(reçue il y a ' + age + ' s' + (a._monde ? ', photographie mondiale' : '') + ')</small>']);
    return R;
  }
  function remplirFiche(a, maj) {
    var f = $('cdFiche'); if (!f) return;
    // 29/12 : fiche complète rangée comme les sites de suivi (spotting/fiche-vol.js, chargée par index.html)
    if (window.CRFicheVol) {
      var hx = a.hex; f.hidden = false;
      CRFicheVol.remplir(f, a, { maj: !!maj, cur: function () { return S.sel === hx ? (trouver(hx) || a) : null; }, fermer: fermer,
        suivre: { etat: function () { return S.suivre; }, basculer: function () { S.suivre = !S.suivre; if (S.suivre) S.carte.panTo(CRFlux.extrapoler(trouver(hx) || a, Date.now(), 90)); return S.suivre; } } });
      if (!maj) trace(a);
      return;
    }
    var tab = f.querySelector('table');
    if (maj && tab) { tab.innerHTML = lignes(a).map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join(''); return; }
    var c = cie(a), im = a.r || '', cle = im || a.hex, cs = String(a.flight || '').trim();
    f.innerHTML = '<div class="cd-fh"><h3>' + E(im || cs || a.hex) + '<small>' + E([cs && im ? cs : '', c.nom, a.t].filter(Boolean).join(' · ')) + '</small></h3><button type="button" class="cd-x" aria-label="Fermer la fiche">✕</button></div>'
      + '<div class="cd-ph"></div><table></table>'
      + '<div class="cd-liens"><a href="#avion=' + encodeURIComponent(cle) + '">📄 Fiche complète de l’avion</a><button type="button" class="cd-traj">🧭 Voir le trajet</button>'
      + '<button type="button" class="cd-sec cd-suiv">' + (S.suivre ? '⏸ Ne plus suivre' : '🎯 Suivre cet avion') + '</button></div>'
      + '<p class="note cd-tr">Trace parcourue : recherche…</p><p class="note">Positions ADS-B en direct (réseau communautaire, usage personnel). Les militaires sont écartés.</p>';
    f.hidden = false;
    f.querySelector('.cd-x').onclick = fermer;
    f.querySelector('.cd-traj').onclick = function () {
      if (window.CRTrajet && CRTrajet.enCours) { fermer(); CRTrajet.enCours({ hex: a.hex, im: im, cs: cs }); }
      else location.hash = '#trajet-vol?hex=' + a.hex;
    };
    f.querySelector('.cd-suiv').onclick = function () { S.suivre = !S.suivre; this.textContent = S.suivre ? '⏸ Ne plus suivre' : '🎯 Suivre cet avion'; if (S.suivre) S.carte.panTo(CRFlux.extrapoler(a, Date.now(), 90)); };
    tab = f.querySelector('table');
    tab.innerHTML = lignes(a).map(function (r) { return '<tr><th>' + r[0] + '</th><td>' + r[1] + '</td></tr>'; }).join('');
    var hex = a.hex, cur = function () { return S.sel === hex ? (trouver(hex) || a) : null; };
    // photographie mondiale (OpenSky) : ni immatriculation ni type → annuaire du site (adresse OACI → immatriculation, type)
    if (!a.t) typesHex().then(function (T) { var x = cur(); if (x && T && T[hex]) { a.t = x.t = T[hex]; remplirFiche(x, true); } });
    if (!im && window.CRAvion && CRAvion.resoudre) CRAvion.resoudre(hex).then(function (r) {
      var x = cur(); if (!x || !r || !r.k || r.k.charAt(0) === '#') return;
      a.r = x.r = r.k; remplirFiche(x, true);
      var h3 = f.querySelector('.cd-fh h3'); if (h3 && h3.firstChild) h3.firstChild.nodeValue = r.k;
      var l = f.querySelector('.cd-liens a'); if (l) l.setAttribute('href', '#avion=' + encodeURIComponent(r.k));
      ficheBase(r.k).then(function (d) { var y = cur(); if (y && d) { a._fiche = y._fiche = d; remplirFiche(y, true); } });
      photo(r.k).then(function (p) { if (cur() && p) montrerPhoto(p, r.k); });
    }).catch(function () {});
    route(a).then(function (r) { var x = cur(); if (!x) return; a._route = r; x._route = r; remplirFiche(x, true); });
    ficheBase(im).then(function (d) { var x = cur(); if (!x || !d) return; a._fiche = d; x._fiche = d; remplirFiche(x, true); });
    function montrerPhoto(p, im) {
      var z = f.querySelector('.cd-ph'); if (!z) return;
      z.innerHTML = p ? '<figure><a href="' + E(p.page) + '" target="_blank" rel="noopener"><img src="' + E(p.src) + '" alt="Photo de ' + E(im) + '" loading="lazy"></a><figcaption>Photo de ' + E(im) + ' : ' + E(p.auteur || 'auteur sur Wikimedia Commons') + (p.licence ? ' · ' + E(p.licence) : '') + ' · <a href="' + E(p.page) + '" target="_blank" rel="noopener">Wikimedia Commons</a></figcaption></figure>'
        : (im ? '<p class="note">Pas de photo libre de ' + E(im) + ' sur Wikimedia Commons.</p>' : '');
    }
    if (im) photo(im).then(function (p) { if (cur()) montrerPhoto(p, im); });
    trace(a);
  }
  function trace(a) {
    if (S.trace) { S.carte.removeLayer(S.trace); S.trace = null; }
    var hex = a.hex, cs = String(a.flight || '').trim(), maintenant = new Date(), auj = jour(maintenant), hier = jour(new Date(Date.now() - 864e5));
    var P = [];
    Promise.all([hier, auj].map(function (J) {
      return lireGz(TR + J + '/h_' + hex.slice(0, 2) + '.json.gz?t=' + Math.floor(Date.now() / 3e5)).then(function (D) {
        var t0 = Date.parse(J + 'T00:00:00Z');
        ((D && D[hex]) || []).forEach(function (p) { if (p[1] != null) P.push([t0 + p[0] * 6e4, p[1], p[2], p[5] || '']); });
      }, function () {});
    })).then(function () {
      if (S.sel !== hex) return;
      P.sort(function (x, y) { return x[0] - y[0]; });
      // vol en cours : même indicatif, sans trou de plus de 45 min, en remontant depuis maintenant
      var seg = [], fin = Date.now();
      for (var i = P.length - 1; i >= 0; i--) { if (cs && P[i][3] && P[i][3] !== cs) break; if (fin - P[i][0] > 45 * 6e4) break; seg.unshift(P[i]); fin = P[i][0]; }
      var m = CRFlux.memoire[hex], loc = m ? m.piste.filter(function (q) { return !seg.length || q[2] > seg[seg.length - 1][0]; }).map(function (q) { return [q[2], q[0], q[1]]; }) : [];
      var pts = seg.map(function (q) { return [q[1], q[2]]; }).concat(loc.map(function (q) { return [q[1], q[2]]; }));
      var x = trouver(hex) || a; pts.push(CRFlux.extrapoler(x, Date.now(), 90));
      var n = $('cdFiche') && $('cdFiche').querySelector('.cd-tr');
      if (pts.length >= 2) {
        S.trace = L.polyline(pts, { color: '#C2187A', weight: 3, opacity: 0.85, dashArray: seg.length ? null : '6 6', interactive: false }).addTo(S.carte);
        if (n) n.innerHTML = 'Trace parcourue tracée en rose : ' + (seg.length ? seg.length + ' position(s) enregistrée(s) par le robot du site (toutes les 10 min) depuis ' + new Date(seg[0][0]).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'aucune position enregistrée par le robot pour ce vol') + (loc.length ? ' + ' + loc.length + ' vue(s) depuis l’ouverture de la carte' : '') + '.';
      } else if (n) n.textContent = 'Trace parcourue : pas encore de positions enregistrées pour ce vol (elles s’ajoutent toutes les 10 minutes et pendant que la carte reste ouverte).';
    });
  }
  function ouvrir(a) { S.sel = a.hex; S.suivre = false; remplirFiche(a); redessiner(); }
  function fermer() { var f = $('cdFiche'); if (f) { f.hidden = true; f._fvHex = null; } S.sel = null; S.suivre = false; if (S.trace) { S.carte.removeLayer(S.trace); S.trace = null; } redessiner(); }

  /* ---------------- montage ---------------- */
  function monter() {
    var sec = document.querySelector('section[data-view="direct"]'); if (!sec || S.pret) return;
    var old = $('dtCarte'); if (!old) return;
    S.pret = true;
    var st = document.createElement('style'); st.id = 'v69css'; st.textContent = CSS; document.head.appendChild(st);
    // la carte de site-v9 ne se monte plus (elle cherche #dtCarte) : on prend sa place
    var w = document.createElement('div'); w.className = 'cd-wrap'; w.innerHTML = '<div id="cdCarte" role="application" aria-label="Carte des avions en direct : touchez un avion pour sa fiche"></div>';
    old.parentNode.replaceChild(w, old);
    var lead = sec.querySelector('.lead'); if (lead) lead.textContent = 'Les avions en vol en ce moment, partout dans le monde (aviation militaire écartée). Touchez un avion pour sa fiche : immatriculation, compagnie, départ et arrivée, altitude, vitesse, cap, trace.';
    var bar = sec.querySelector('.dt-bar');
    if (bar && !$('dtMonde')) { var bm = document.createElement('button'); bm.className = 'cr-btn'; bm.id = 'dtMonde'; bm.type = 'button'; bm.textContent = '🌍 Monde entier'; bar.appendChild(bm); }
    var sel = $('dtTypes'); if (sel) sel.innerHTML = TYPES.map(function (t) { return '<option value="' + t[0] + '">' + E(t[1]) + ' (' + t[0] + ')</option>'; }).join('');
    var f = document.createElement('div'); f.className = 'cd-f';
    f.innerHTML = '<input id="cdCie" list="cdCies" placeholder="Compagnie : AFR, easyJet…" aria-label="Filtrer par compagnie" autocomplete="off"><datalist id="cdCies"></datalist>'
      + '<input id="cdTy" placeholder="Type : A320, B738…" aria-label="Filtrer par type d’avion" autocomplete="off">'
      + '<select id="cdAlt" aria-label="Filtrer par altitude"><option value="">Toutes altitudes</option><option value="sol">Au sol</option><option value="bas">Sous 3 000 m</option><option value="moyen">3 000 à 7 600 m</option><option value="haut">Au-dessus de 7 600 m</option></select>'
      + '<select id="cdPays" aria-label="Filtrer par pays d’immatriculation"><option value="">Pays : tous</option></select>'
      + '<select id="cdVit" aria-label="Filtrer par vitesse"><option value="">Toutes vitesses</option><option value="lent">Lents (moins de 370 km/h)</option><option value="moyen">370 à 740 km/h</option><option value="rapide">Rapides (plus de 740 km/h)</option></select>'
      + '<button type="button" class="cr-btn" id="cdCargo" aria-pressed="false">📦 Cargo seulement</button>'
      + '<button type="button" class="cr-btn" id="cdGros" aria-pressed="false">🐋 Gros porteurs seulement</button>'
      + '<button type="button" class="cr-btn" id="cdRare" aria-pressed="false">✨ Avions rares seulement</button>'
      + '<button type="button" class="cr-btn" id="cdRaz">Effacer les filtres</button>';
    var et = $('dtEtat'); if (et) { w.after(et); }
    var pu = document.createElement('div'); pu.className = 'cd-chips'; pu.id = 'cdPuces'; (et || w).after(pu);
    pu.after(f);
    var mg = sec.querySelector('.cr-mgrid'); if (mg) mg.style.display = 'none';
    var nt = [].filter.call(sec.querySelectorAll('p.note'), function (p) { return /adsb\.lol/.test(p.textContent); })[0];
    if (nt) nt.innerHTML = 'Positions ADS-B communautaires en direct (relais Cotes & Routes, adsb.lol, adsb.fi, airplanes.live : la plus rapide répond ; en secours, photographie OpenSky du site), usage personnel non commercial. Départ et arrivée : base des routes adsb.lol. Fond de carte ' + CREDIT_FOND + '. Photos : Wikimedia Commons (licences libres).';
    var fi = document.createElement('div'); fi.id = 'cdFiche'; fi.hidden = true; fi.setAttribute('role', 'dialog'); fi.setAttribute('aria-label', 'Fiche de l’avion'); document.body.appendChild(fi);
    if (et) et.textContent = 'La carte se charge à l’ouverture de la rubrique.';
  }
  function lancer() {
    if (S.lance || !S.pret) return; S.lance = true;
    var et = $('dtEtat'), pu = $('cdPuces');
    if (et) et.innerHTML = '<span class="eco-spin"></span> Chargement de la carte…';
    Promise.all([leaflet(), flux()]).then(function () {
      var c0 = null; try { c0 = JSON.parse(localStorage.getItem('cr_dt_centre')); } catch (e) {}
      if (!c0 || !(c0[2] >= 5)) c0 = [48.86, 2.35, 8];
      S.carte = L.map('cdCarte', { worldCopyJump: true, zoomControl: true, minZoom: 2, maxZoom: 16, tap: false }).setView([c0[0], c0[1]], c0[2]);
      L.tileLayer(TUILES, { maxZoom: 16, attribution: CREDIT_FOND, crossOrigin: false }).addTo(S.carte);
      S.cv = document.createElement('canvas'); S.cv.className = 'cd-cv'; S.carte.getContainer().appendChild(S.cv); S.ctx = S.cv.getContext('2d'); taille();
      S.carte.on('move resize', redessiner);
      S.carte.on('resize', function () { taille(); redessiner(); });
      S.carte.on('zoomstart', function () { S.cv.style.opacity = '0'; });
      S.carte.on('zoomend', function () { S.cv.style.opacity = '1'; dessiner(); });
      var att;
      S.carte.on('moveend', function () {
        var c = S.carte.getCenter(); try { localStorage.setItem('cr_dt_centre', JSON.stringify([+c.lat.toFixed(3), +c.lng.toFixed(3), S.carte.getZoom()])); } catch (e) {}
        if (S.mode === 'zone') { clearTimeout(att); att = setTimeout(function () { tick(true); }, 600); }
      });
      S.carte.on('click', function (e) { var a = plusProche(e.containerPoint, 24); if (a) ouvrir(a); else if (S.sel) fermer(); });
      S.carte.on('mousemove', function (e) { S.carte.getContainer().style.cursor = plusProche(e.containerPoint, 24) ? 'pointer' : ''; });
      $('dtZone') && ($('dtZone').onclick = function () { changerMode('zone'); });
      $('dtMonde') && ($('dtMonde').onclick = function () { changerMode('monde'); });
      $('dtType') && ($('dtType').onclick = function () { S.typeT = $('dtTypes').value || 'A388'; changerMode('type'); });
      $('dtTypes') && ($('dtTypes').onchange = function () { S.typeT = this.value; changerMode('type'); });
      $('dtMoi') && ($('dtMoi').onclick = function () {
        var b = this; if (!navigator.geolocation) { $('dtEtat').textContent = 'Position indisponible sur cet appareil.'; return; }
        $('dtEtat').textContent = 'Recherche de votre position…';
        navigator.geolocation.getCurrentPosition(function (p) { S.mode = 'zone'; S.carte.setView([p.coords.latitude, p.coords.longitude], 9); changerMode('moi'); },
          function (er) { $('dtEtat').textContent = 'Position refusée ou indisponible (' + er.message + ') : la carte reste autour du centre.'; }, { maximumAge: 300000, timeout: 10000 });
      });
      var fc = $('cdCie'), ft = $('cdTy'), fa = $('cdAlt'), tm;
      var fcg = $('cdCargo'), fgr = $('cdGros'), frr = $('cdRare');
      var fp = $('cdPays'), fv = $('cdVit');
      function lire() { S.f = { cie: fc.value, type: ft.value, alt: fa.value, pays: fp ? fp.value : '', vit: fv ? fv.value : '', cargo: fcg && fcg.getAttribute('aria-pressed') === 'true', gros: fgr && fgr.getAttribute('aria-pressed') === 'true', rare: frr && frr.getAttribute('aria-pressed') === 'true' }; try { localStorage.setItem('cr_cd_filtres', JSON.stringify(S.f)); } catch (e) {} filtrer(); }
      // 29/12 (séance 3) : filtres gardés d'une visite à l'autre (sur cet appareil)
      (function () { var g = null; try { g = JSON.parse(localStorage.getItem('cr_cd_filtres')); } catch (e) {} if (!g || typeof g !== 'object') return; fc.value = g.cie || ''; ft.value = g.type || ''; fa.value = g.alt || ''; if (fv) fv.value = g.vit || ''; if (fp && g.pays) { fp.innerHTML = '<option value="">Pays : tous</option><option value="' + E(g.pays) + '" selected>' + E(g.pays) + '</option>'; fp.value = g.pays; } [[fcg, g.cargo], [fgr, g.gros], [frr, g.rare]].forEach(function (x) { if (x[0] && x[1]) { x[0].setAttribute('aria-pressed', 'true'); x[0].classList.add('j'); } }); S.f = { cie: fc.value, type: ft.value, alt: fa.value, pays: g.pays || '', vit: g.vit || '', cargo: !!g.cargo, gros: !!g.gros, rare: !!g.rare }; if (g.cargo && window.CRCargo) CRCargo.charger().then(filtrer); })();
      if (frr) frr.onclick = function () { var on = this.getAttribute('aria-pressed') !== 'true'; this.setAttribute('aria-pressed', on ? 'true' : 'false'); this.classList.toggle('j', on); if (window.CRFicheVol && CRFicheVol.chargerRares) CRFicheVol.chargerRares().then(lire); else lire(); };
      if (fgr) fgr.onclick = function () { var on = this.getAttribute('aria-pressed') !== 'true'; this.setAttribute('aria-pressed', on ? 'true' : 'false'); this.classList.toggle('j', on); lire(); };
      if (fcg) fcg.onclick = function () { var on = this.getAttribute('aria-pressed') !== 'true'; this.setAttribute('aria-pressed', on ? 'true' : 'false'); this.classList.toggle('j', on); if (window.CRCargo) CRCargo.charger().then(lire); else lire(); };
      fc.oninput = ft.oninput = function () { clearTimeout(tm); tm = setTimeout(lire, 250); }; fa.onchange = lire; if (fp) fp.onchange = lire; if (fv) fv.onchange = lire;
      $('cdRaz').onclick = function () { fc.value = ft.value = fa.value = ''; if (fp) fp.value = ''; if (fv) fv.value = ''; [fcg, fgr, frr].forEach(function (b) { if (b) { b.setAttribute('aria-pressed', 'false'); b.classList.remove('j'); } }); lire(); };
      pu.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.rare && frr) { frr.click(); return; } if (b.dataset.cie) fc.value = b.dataset.cie; if (b.dataset.ty) ft.value = b.dataset.ty; lire(); };
      changerMode('zone');
      S.boucle = CRFlux.boucle(function () { return tick(false); }, function () { return S.mode === 'monde' ? 60 : S.mode === 'type' ? 8 : 6; });
      setInterval(function () { if (VIS() && !document.hidden && !S.dense) dessiner(); }, 1000);
      setTimeout(function () { S.carte.invalidateSize(); taille(); }, 200);
    }).catch(function () { if (et) et.textContent = 'La carte ne peut pas se charger pour le moment (bibliothèque Leaflet injoignable).'; });
  }
  function surVue() {
    if (!S.pret) monter();
    if (!VIS()) return;
    if (!S.lance) lancer();
    else if (S.carte) setTimeout(function () { S.carte.invalidateSize(); taille(); tick(true); }, 120);
  }
  /* L'icône « En direct » de la barre du bas (à droite de Spotting) mène à cette carte complète ; la « Carte du ciel »
     (gros porteurs, dangers, urgences) garde un lien vers elle. */
  function liens() {
    document.querySelectorAll('.cr-tab a[href="#carteciel"]').forEach(function (a) { a.setAttribute('href', '#direct'); a.setAttribute('aria-label', 'Carte en direct'); });
    var cc = document.querySelector('section[data-view="carteciel"]');
    if (cc && !cc.querySelector('.cd-bandeau')) {
      var b = document.createElement('div'); b.className = 'cd-bandeau';
      b.innerHTML = '<span style="flex:1 1 200px">Tous les avions en direct, touchables un par un, avec leur fiche (immatriculation, compagnie, départ et arrivée, altitude, vitesse, trace) :</span><a href="#direct">🛩️ Carte en direct complète</a>';
      var h = cc.querySelector('.lead') || cc.querySelector('h2'); if (h) h.after(b);
      if (!$('v69css')) { var st = document.createElement('style'); st.id = 'v69css'; st.textContent = CSS; document.head.appendChild(st); }
    }
  }
  window.CRCarte = {
    etat: function () { return { mode: S.mode, avions: S.avions.length, affiches: S.vus.length, sel: S.sel, info: S.info }; },
    point: function () { var c = S.carte.getContainer(), w = c.clientWidth, h = c.clientHeight, r = c.getBoundingClientRect(); var L0 = (S.dansVue || []).filter(function (a) { return a._p && r.top + a._p.y > 60 && r.top + a._p.y < window.innerHeight - 90; }); if (!L0.length) return null; L0.sort(function (x, y) { return Math.hypot(x._p.x - w / 2, x._p.y - h / 2) - Math.hypot(y._p.x - w / 2, y._p.y - h / 2); }); var a = L0[0]; return { x: r.left + a._p.x, y: r.top + a._p.y, hex: a.hex }; },
    ouvrir: function (hex) { var a = trouver(hex); if (a) ouvrir(a); return !!a; },
    redessiner: function () { redessiner(); },
    carte: function () { return S.carte || null; }  // 29/12 (site-v75) : aéroports visibles → fiches aéroport
  };
  monter();
  var sec = document.querySelector('section[data-view="direct"]');
  if (sec) new MutationObserver(surVue).observe(sec, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('hashchange', function () { setTimeout(surVue, 60); setTimeout(liens, 100); });
  [0, 800, 2500, 6000].forEach(function (t) { setTimeout(function () { liens(); surVue(); }, t); });
})();
