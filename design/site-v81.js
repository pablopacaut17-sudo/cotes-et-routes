/* Cotes & Routes – site-v81 (30/12/2026, journée « Finition et vitesse », séance 2 : deux nouveautés validées par Pablo).
   1. « 📍 Mon aéroport » (#mon-aeroport) : l'utilisateur choisit SON aéroport (gardé sur l'appareil, rien n'est envoyé) et voit
      d'un coup d'œil : avions qui décollent / atterrissent en ce moment (positions ADS-B observées), météo METAR décodée,
      vols et records de la dernière journée complète de nos archives, gros porteurs et avions rares présents, lignes les plus
      fréquentées, raccourci vers la fiche aéroport complète. Accès : accueil, menu (famille Aéroports), recherche (« mon aéroport »).
   2. « 🔔 Alertes » (#alertes) : « Prévenez-moi quand… » un A380, un avion rare, un avion spécial (Beluga, Dreamlifter, An-124,
      747 classique…, et les livrées notées dans le radar spotting), un type ou une immatriculation choisis passent près de mon
      aéroport ou près de moi. Notification du navigateur tant que cette page (ou le radar spotting : spotting/alertes.js) est
      ouverte ; réglages et liste des alertes gardés sur l'appareil (localStorage) ; aucun compte, aucun service payant.
      Seules les coordonnées de la zone surveillée (l'aéroport, ou votre position arrondie à ≈ 1 km) servent à demander les avions
      autour : au relais du site puis, s'il ne répond pas, aux réseaux ADS-B ouverts (comme le radar spotting). Militaires écartés.
   Données : data/aeroports/ (index, ap/<IATA>.json, records.json), branche aeroports-jours/vols/<IATA>.json (site-v80),
   data/weather.json (METAR NOAA), data/airports.json (OurAirports), data/lignes/p/index-30j.json, spotting/flux.js (direct). */
(function () {
  'use strict';
  if (window.CR81) return;
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { if (x == null || isNaN(x)) return '—'; return Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d == null ? 0 : d }); }
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  function Jo(u) { return J(u).catch(function () { return null; }); }
  var RAW = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/aeroports-jours/';
  var DN = null; try { DN = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch (e) {}
  function pays(iso) { try { return DN && iso ? DN.of(iso) : iso; } catch (e) { return iso || ''; } }
  function drap(iso) { return iso && /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(127397 + iso.charCodeAt(0), 127397 + iso.charCodeAt(1)) : ''; }
  function court(v) { return String(v || '').split(/[(,\/]/)[0].trim(); }
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  function jourFr(j) { if (!j) return ''; var d = new Date(j + 'T12:00:00Z'); return d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()]; }
  function km(a, b, c, d) { var p = Math.PI / 180, h = Math.pow(Math.sin((c - a) * p / 2), 2) + Math.cos(a * p) * Math.cos(c * p) * Math.pow(Math.sin((d - b) * p / 2), 2); return 12742 * Math.asin(Math.sqrt(h)); }
  function cap(a, b, c, d) { var p = Math.PI / 180, y = Math.sin((d - b) * p) * Math.cos(c * p), x = Math.cos(a * p) * Math.sin(c * p) - Math.sin(a * p) * Math.cos(c * p) * Math.cos((d - b) * p); return (Math.atan2(y, x) / p + 360) % 360; }
  function ecart(a, b) { return Math.abs((a - b + 540) % 360 - 180); }
  function lire(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function vue() { return (location.hash || '#accueil').slice(1).split(/[=?&]/)[0]; }
  var K_AP = 'cr_mon_ap', K_AL = 'cr_alertes', K_J = 'cr_alertes_journal';

  /* gros porteurs et avions « spéciaux » (codes de type OACI) */
  var GROS = /^(A388|A35[0-9K]|A33[0-9]|A34[0-9]|A30[0-9B]|A310|B74[0-9RS]|B77[0-9LWX]|B78[0-9X]|B76[0-9]|MD11|DC10|IL96|A124|A337|A3ST|BLCF)$/;
  var SPECIAUX = { A337: 'Airbus BelugaXL', A3ST: 'Airbus Beluga', BLCF: 'Boeing 747 Dreamlifter', A124: 'Antonov An-124 Rouslan', A225: 'Antonov An-225',
    B74S: 'Boeing 747SP', B741: 'Boeing 747-100', B742: 'Boeing 747-200', B743: 'Boeing 747-300', DC10: 'McDonnell Douglas DC-10', IL62: 'Iliouchine Il-62',
    IL96: 'Iliouchine Il-96', T154: 'Tupolev Tu-154', T204: 'Tupolev Tu-204', DC87: 'Douglas DC-8', DC3: 'Douglas DC-3', CONI: 'Lockheed Constellation', B712: 'Boeing 717', L101: 'Lockheed TriStar' };
  function livrees() { return lire('cr_spot_livrees', {}) || {}; }

  /* ---------- styles ---------- */
  function styles() {
    if ($('st81')) return;
    var s = document.createElement('style'); s.id = 'st81';
    s.textContent = '.v81{--c81:#0E8F7E}.v81 .v81-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin:10px 0}' +
      '.v81 .v81-c{border:1px solid var(--line,#C2CED8);border-radius:14px;padding:12px 14px;background:var(--card,#fff);min-width:0}' +
      '.v81 .v81-c h3{margin:0 0 8px;font-size:1.05rem}.v81 .v81-c h3 small{font-weight:400;opacity:.75}' +
      '.v81 .v81-tete{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;border-left:5px solid var(--c81);padding:6px 12px;margin:6px 0 8px}' +
      '.v81 .v81-tete h3{margin:0;font-size:1.3rem}.v81 .v81-b{display:inline-flex;align-items:center;min-height:44px;padding:4px 14px;border-radius:99px;border:1px solid var(--c81);color:var(--c81);background:transparent;font:inherit;font-weight:600;text-decoration:none;cursor:pointer}' +
      '.v81 .v81-b.pri{background:var(--c81);color:#fff}.v81 .v81-choix{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}' +
      '.v81 .v81-choix input[type=search]{flex:1 1 220px;min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid var(--line,#C2CED8);font:inherit;box-sizing:border-box;min-width:0}' +
      '.v81 table{width:100%;border-collapse:collapse}.v81 td,.v81 th{padding:5px 4px;border-bottom:1px solid var(--line,#E3E8EE);text-align:left;vertical-align:top}.v81 .n{text-align:right;white-space:nowrap}' +
      '.v81 .v81-tag{display:inline-block;border-radius:99px;padding:1px 8px;font-size:.85em;font-weight:700;color:#fff;background:#5A6B7A}.v81 .v81-tag.d{background:#1F7A4D}.v81 .v81-tag.a{background:#C25E12}' +
      '.v81 .v81-note{opacity:.8;font-size:.92em;margin:6px 0 0}.v81 .v81-chiffres{display:flex;flex-wrap:wrap;gap:8px 18px;margin:4px 0 8px}.v81 .v81-chiffres b{font-size:1.4rem;display:block;line-height:1.1}' +
      '.v81 .v81-sug{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.v81 .v81-sug button{min-height:44px;border-radius:99px;border:1px solid var(--line,#C2CED8);background:transparent;font:inherit;padding:4px 12px;cursor:pointer;color:inherit}' +
      '.v81 .v81-met{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;margin:0}.v81 .v81-met dt{font-weight:600}.v81 .v81-met dd{margin:0}.v81 .v81-raw{font-family:ui-monospace,monospace;font-size:.9em;opacity:.8;overflow-wrap:anywhere}' +
      '.v81 .v81-regl label{display:flex;gap:10px;align-items:center;min-height:44px}.v81 .v81-regl input[type=checkbox]{width:22px;height:22px}.v81 .v81-regl input[type=text],.v81 .v81-regl select{min-height:44px;padding:6px 10px;border-radius:10px;border:1px solid var(--line,#C2CED8);font:inherit;box-sizing:border-box;max-width:100%}' +
      '.v81 .v81-j li{margin:0 0 6px}.v81 .v81-on{color:#1F7A4D;font-weight:700}.v81 .v81-off{color:#8A4B00;font-weight:700}' +
      '#al81t{position:fixed;left:8px;right:8px;top:8px;z-index:9999;background:#0E8F7E;color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 6px 24px rgba(0,0,0,.3);font:600 16px/1.35 system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:8px;align-items:center;max-width:560px;margin:0 auto}' +
      '#al81t a,#al81t button{min-height:44px;display:inline-flex;align-items:center;border-radius:99px;border:1px solid rgba(255,255,255,.7);background:rgba(255,255,255,.15);color:#fff;font:inherit;padding:4px 14px;text-decoration:none;cursor:pointer}#al81t small{font-weight:400;display:block;opacity:.92}#al81t .t{flex:1 1 100%;min-width:0;overflow-wrap:anywhere}#al81t{box-sizing:border-box}';
    document.head.appendChild(s);
  }

  /* ---------- aéroports : liste, coordonnées, fuseaux ---------- */
  var AP = null;
  function aeroports() {
    return AP ? Promise.resolve(AP) : Promise.all([J('data/aeroports/index.json'), Jo('data/direct/aeroports.json')]).then(function (r) {
      var I = r[0], D = r[1] || {}, L = (I.aeroports || []).map(function (x) {
        var d = D[x[0]] || []; return { c: x[0], o: x[1], v: x[2], p: x[3], m: x[4], gp: x[5], la: d[3], lo: d[4], tz: d[5] || '' };
      });
      AP = { liste: L, par: {} }; L.forEach(function (a) { AP.par[a.c] = a; });
      return AP;
    });
  }
  function trouver(q) {
    var n = N(q), u = String(q || '').trim().toUpperCase();
    if (!AP || !n) return null;
    if (AP.par[u]) return AP.par[u];
    var o = AP.liste.filter(function (a) { return a.o === u; })[0]; if (o) return o;
    var L = AP.liste.filter(function (a) { return N(a.v).indexOf(n) === 0; }); if (L.length) return L[0];
    L = AP.liste.filter(function (a) { return N(a.v).indexOf(n) >= 0; }); return L[0] || null;
  }
  function choisir(code) { ecrire(K_AP, code); var al = reglages(); if (!al.ap || al.ap !== code) { al.ap = code; ecrire(K_AL, al); } }

  /* ---------- METAR décodé (décodeur de site-v75) ---------- */
  function meteo(code, tz) {
    return Jo('data/weather.json').then(function (W) {
      var w = (((W || {}).airports || {})[code] || {}).last;
      if (!w || !w.raw) return '<p class="v81-note">Pas de bulletin METAR récent pour cet aéroport.</p>';
      var M = window.CR75 && window.CR75.metar ? window.CR75.metar(w.raw) : null, age = w.time ? Math.round((Date.now() / 1000 - w.time) / 60) : null, L = [];
      if (M) {
        L.push(['Ciel', M.ico + ' ' + M.cond]);
        if (M.t != null) L.push(['Température', M.t + ' °C' + (M.hr != null ? ' · humidité ' + M.hr + ' %' : '')]);
        if (M.vv != null) L.push(['Vent', M.vv === 0 ? 'calme' : (M.vd == null ? 'variable' : 'du ' + window.CR75.cardinal(M.vd) + ' (' + M.vd + '°)') + ', ' + nf(M.vv * 1.852) + ' km/h' + (M.vg ? ', rafales ' + nf(M.vg * 1.852) + ' km/h' : '')]);
        if (M.vis != null) L.push(['Visibilité', M.vis >= 9999 ? '10 km ou plus' : nf(M.vis / 1000, 1) + ' km']);
        if (M.nu && M.nu.length) L.push(['Nuages', M.nu.map(function (x) { return ({ FEW: 'quelques', SCT: 'épars', BKN: 'nombreux', OVC: 'couvert' }[x[0]] || x[0]) + ' à ' + nf(Math.round(x[1] / 10) * 10) + ' m' + (x[2] === 'CB' ? ' (cumulonimbus)' : ''); }).join(' ; ')]);
        if (M.p) L.push(['Pression', M.p + ' hPa']);
      } else if (w.temp != null) L.push(['Température', w.temp + ' °C']);
      var cat = { VFR: 'vol à vue (bon temps)', MVFR: 'vol à vue limité', IFR: 'vol aux instruments', LIFR: 'vol aux instruments, très bas plafond' }[w.cat] || '';
      if (cat) L.push(['Catégorie', w.cat + ' : ' + cat]);
      return '<dl class="v81-met">' + L.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + E(x[1]) + '</dd>'; }).join('') + '</dl><p class="v81-raw">' + E(w.raw) + '</p><p class="v81-note">METAR' + (age != null ? ' d’il y a ' + (age < 90 ? age + ' min' : Math.round(age / 60) + ' h') : '') + ' · aviationweather.gov (NOAA), décodé par Cotes & Routes. <a href="#metar">Décoder un autre METAR →</a></p>';
    });
  }

  /* ---------- en ce moment : positions ADS-B autour de l'aéroport ---------- */
  function flux() { return window.CRFlux ? Promise.resolve(window.CRFlux) : new Promise(function (ok, ko) { var s = document.createElement('script'); s.src = 'spotting/flux.js?v=70'; s.onload = function () { ok(window.CRFlux); }; s.onerror = ko; document.head.appendChild(s); }); }
  function autour(la, lo, nm) { return flux().then(function (F) { return F.charger({ lat: la, lon: lo, nm: nm || 30 }); }).then(function (res) { var M = window.CRFlux && window.CRFlux.militaire; res.avions = (res.avions || []).filter(function (a) { return !(M && M(a)); }); return res; }); }
  function classer(res, a0) {
    var el = 0, L = [];
    (res.avions || []).forEach(function (a) {
      var dk = km(a0.la, a0.lo, a.lat, a.lon), sol = a.alt_baro === 'ground', h = sol ? 0 : (+a.alt_baro || +a.alt_geom || 0) - el, vr = +a.baro_rate || +a.geom_rate || 0, gs = +a.gs || 0, st = null;
      if ((sol || h < 150) && dk < 6) st = gs > 50 ? ['d', 'décolle'] : ['s', 'au sol'];
      else if (h < 12000 && vr > 250 && ecart(cap(a0.la, a0.lo, a.lat, a.lon), +a.track || 0) < 75 && dk < 55) st = ['d', 'vient de décoller'];
      else if (h < 12000 && vr < -250 && ecart(cap(a.lat, a.lon, a0.la, a0.lo), +a.track || 0) < 60) st = ['a', 'en approche'];
      else if (h < 3000 && dk < 12 && ecart(cap(a.lat, a.lon, a0.la, a0.lo), +a.track || 0) < 40) st = ['a', 'en approche'];
      L.push({ a: a, st: st, dk: dk });
    });
    return L;
  }
  function nomType(a) { var t = String(a.t || '').toUpperCase(); return SPECIAUX[t] || a.desc || t; }
  function idVol(a) { return String(a.flight || '').trim() || a.r || a.hex; }
  function direct(a0) {
    var z = $('ma81live'), zg = $('ma81gros'); if (!z) return;
    if (a0.la == null) { z.innerHTML = '<p class="v81-note">Position de l’aéroport inconnue : pas de direct.</p>'; return; }
    autour(a0.la, a0.lo, 30).then(function (res) {
      if (!$('ma81live') || DIR.code !== a0.c) return;
      var L = classer(res, a0), M = L.filter(function (x) { return x.st && x.st[0] !== 's'; }), o = { d: 0, a: 1 }, nb = { d: 0, a: 0 }, sol = L.filter(function (x) { return x.st && x.st[0] === 's'; }).length;
      M.forEach(function (x) { nb[x.st[0]]++; }); M.sort(function (x, y) { return o[x.st[0]] - o[y.st[0]] || x.dk - y.dk; });
      var FV = window.CRFicheVol;
      z.innerHTML = '<div class="v81-chiffres"><span><b>' + nb.d + '</b>au décollage</span><span><b>' + nb.a + '</b>en approche</span><span><b>' + sol + '</b>au sol</span><span><b>' + L.length + '</b>dans un rayon de 55 km</span></div>' +
        (M.length ? '<table><tr><th>Statut</th><th>Vol</th><th>Avion</th><th class="n">Alt.</th></tr>' + M.slice(0, 12).map(function (x) {
          var a = x.a, c = FV && FV.cie ? FV.cie(a) : { court: '' };
          return '<tr><td><span class="v81-tag ' + x.st[0] + '">' + x.st[1] + '</span></td><td><b>' + E(idVol(a)) + '</b><br><small>' + E(c.court || '') + '</small></td><td>' + E(a.t || '—') + '<br><small>' + (a.r ? '<a href="#avion=' + E(a.r) + '">' + E(a.r) + '</a>' : '') + '</small></td><td class="n">' + (a.alt_baro === 'ground' ? 'sol' : nf(+a.alt_baro || 0) + ' ft') + '</td></tr>';
        }).join('') + '</table>' : '<p class="v81-note">Aucun avion ne décolle ou n’approche en ce moment (ou nos récepteurs ne le voient pas).</p>') +
        '<p class="v81-note">Observé d’après les positions ADS-B (' + E(res.source && res.source.nom || 'réseau communautaire') + '), mis à jour toutes les 20 s. Horaires prévus et retards : impossibles sans données payantes. <a href="#aeroport=' + E(a0.c) + '">Tous les mouvements en direct dans la fiche →</a></p>';
      if (zg) {
        var G = L.filter(function (x) { return GROS.test(String(x.a.t || '').toUpperCase()); }), R = L.filter(function (x) { return (FV && FV.rare && FV.rare(x.a)) || SPECIAUX[String(x.a.t || '').toUpperCase()]; });
        var li = function (x) { var r = FV && FV.rare ? FV.rare(x.a) : null; return '<li><b>' + E(nomType(x.a)) + '</b> · ' + E(idVol(x.a)) + (x.a.r ? ' <a href="#avion=' + E(x.a.r) + '">' + E(x.a.r) + '</a>' : '') + ' <small>(' + (x.st ? x.st[1] : 'à ' + nf(x.dk) + ' km') + (r ? ', type vu ' + r[1] + ' j sur 60' : '') + ')</small></li>'; };
        zg.innerHTML = (R.length ? '<h4 style="margin:0 0 4px">✨ Rares ou spéciaux autour en ce moment</h4><ul>' + R.slice(0, 8).map(li).join('') + '</ul>' : '') +
          '<h4 style="margin:0 0 4px">🐋 Gros porteurs autour en ce moment (' + G.length + ')</h4>' + (G.length ? '<ul>' + G.slice(0, 10).map(li).join('') + '</ul>' : '<p class="v81-note">Aucun gros porteur dans un rayon de 55 km en ce moment.</p>') + (zg.dataset.jours || '');
      }
      verifier(L.map(function (x) { return { a: x.a, km: x.dk, ou: court(a0.v) || a0.c }; }));
    }).catch(function () { var y = $('ma81live'); if (y) y.innerHTML = '<p class="v81-note">Les sources de positions en direct ne répondent pas pour le moment : nouvel essai dans 20 s.</p>'; });
  }
  var DIR = { code: '', t: 0 };
  function directBoucle(a0) {
    clearInterval(DIR.t); DIR.code = a0.c;
    direct(a0);
    DIR.t = setInterval(function () { if (vue() !== 'mon-aeroport') { clearInterval(DIR.t); DIR.code = ''; return; } if (!document.hidden) direct(a0); }, 20000);
  }

  /* ---------- vols et records de la dernière journée complète ---------- */
  function volsJour(a0, F, P, REC) {
    var V = P[0], T = P[1], AL = P[2], code = a0.c, h = '', CO = {};
    ((AL || {}).airports || []).forEach(function (x) { CO[x[0]] = [x[7], x[8], x[3]]; });
    if (V && V.departs) {
      var D = V.departs, A = V.arrivees, cie = {}, typ = {}, dest = {};
      D.concat(A).forEach(function (x) { var p = String(x[1]).slice(0, 3); if (/^[A-Z]{3}\d/.test(x[1])) cie[p] = (cie[p] || 0) + 1; if (x[3]) typ[x[3]] = (typ[x[3]] || 0) + 1; });
      D.forEach(function (x) { if (x[4]) dest[x[4]] = (dest[x[4]] || 0) + 1; });
      var top = function (o, n) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).slice(0, n); };
      var tout = D.concat(A).filter(function (x) { return x[0]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
      h += '<div class="v81-chiffres"><span><b>' + nf(V.n[0]) + '</b>départs</span><span><b>' + nf(V.n[1]) + '</b>arrivées</span><span><b>' + nf(Object.keys(typ).length) + '</b>types d’avion</span><span><b>' + nf(Object.keys(cie).length) + '</b>compagnies</span></div>' +
        '<p>Compagnies : ' + top(cie, 5).map(function (p) { return E(court((V.cies || {})[p]) || p) + ' ' + nf(cie[p]); }).join(', ') + '.</p>' +
        '<p>Destinations les plus servies : ' + top(dest, 5).map(function (c) { return '<a href="#aeroport=' + E(c) + '">' + E(c) + '</a> ' + nf(dest[c]); }).join(', ') + '.</p>' +
        (tout.length ? '<p>Premier mouvement capté : ' + E(tout[0][0]) + ' UTC (' + E(tout[0][1]) + ') · dernier : ' + E(tout[tout.length - 1][0]) + ' UTC (' + E(tout[tout.length - 1][1]) + ').</p>' : '');
      /* records du jour de l'aéroport */
      var R = [], o = CO[code], loin = null;
      if (o) D.forEach(function (x) { var c = CO[x[4]]; if (c) { var d = km(o[0], o[1], c[0], c[1]); if (!loin || d > loin[0]) loin = [d, x]; } });
      if (loin) R.push('✈️ Plus long départ : <b>' + E(loin[1][1]) + '</b> vers <a href="#aeroport=' + E(loin[1][4]) + '">' + E(court(CO[loin[1][4]][2]) || loin[1][4]) + '</a> (' + nf(loin[0]) + ' km, ' + E(loin[1][3] || 'type ?') + ')');
      var big = D.concat(A).filter(function (x) { return x[3] === 'A388'; }).length; if (big) R.push('🐋 ' + big + ' mouvement' + (big > 1 ? 's' : '') + ' d’A380');
      var pv = (REC || {}).peu_vus || {}, ra = Object.keys(typ).filter(function (t) { return pv[t]; }).sort(function (a, b) { return pv[a][1] - pv[b][1]; });
      if (ra.length) R.push('✨ Type le plus rare : <b>' + E(pv[ra[0]][0]) + '</b> (vu ' + pv[ra[0]][1] + ' jour' + (pv[ra[0]][1] > 1 ? 's' : '') + ' sur 60 dans le monde)' + (ra.length > 1 ? ' · autres : ' + ra.slice(1, 4).map(function (t) { return E(t); }).join(', ') : ''));
      var gt = top(typ, 1)[0]; if (gt) R.push('🛩️ Avion le plus vu : <b>' + E(gt) + '</b> (' + nf(typ[gt]) + ' mouvements)');
      h = '<h4 style="margin:0 0 4px">Journée du ' + E(jourFr(V.jour)) + ' (dernière complète)</h4>' + h + (R.length ? '<h4 style="margin:10px 0 4px">🏆 Records du jour à ' + E(court(a0.v) || code) + '</h4><ul>' + R.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '');
    } else if (F && F.jours && F.jours.length) {
      var j = F.jours[F.jours.length - 1];
      h += '<h4 style="margin:0 0 4px">Journée du ' + E(jourFr(j[0])) + '</h4><div class="v81-chiffres"><span><b>' + nf(j[1]) + '</b>départs</span><span><b>' + nf(j[2]) + '</b>arrivées</span><span><b>' + nf(j[3]) + '</b>gros porteurs</span></div><p class="v81-note">Le tableau vol par vol de cet aéroport n’est pas encore calculé (robot « Fiches aéroport », chaque jour).</p>';
    } else h += '<p class="v81-note">Pas encore de journée archivée pour cet aéroport.</p>';
    /* records mondiaux du jour qui concernent cet aéroport */
    if (REC) {
      var G = [], rg = (REC.aeroports || []).findIndex(function (x) { return x[0] === code; });
      if (rg >= 0) G.push('🌍 ' + (rg + 1) + '<sup>e</sup> aéroport le plus fréquenté du monde ce jour-là (' + nf(REC.aeroports[rg][3]) + ' mouvements)');
      var af = (REC.affluence || []).filter(function (x) { return x[0] === code; })[0]; if (af) G.push('📈 Affluence inhabituelle : +' + nf(af[5]) + ' % par rapport à d’habitude');
      var lg = (REC.plus_longs || []).filter(function (x) { return x[5] === code || x[7] === code; })[0]; if (lg) G.push('🌐 Un des plus longs vols du monde : ' + E(lg[1]) + ' ' + E(lg[5]) + ' → ' + E(lg[7]) + ' (' + nf(lg[0]) + ' km, ' + E(lg[4]) + ')');
      var a3 = (REC.a380_vols || []).filter(function (x) { return x[2] === code || x[3] === code; }).length; if (a3) G.push('🐋 ' + a3 + ' vol' + (a3 > 1 ? 's' : '') + ' d’A380 parmi les ' + nf(REC.a380) + ' du monde');
      if (G.length) h += '<h4 style="margin:10px 0 4px">Dans les records du monde du ' + E(jourFr(REC.jour)) + '</h4><ul>' + G.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    }
    return h + '<p class="v81-note">Vols réellement observés (ADS-B, nos archives, minuit à minuit UTC). <a href="#aeroport=' + E(code) + '">Tableau vol par vol et 7 derniers jours dans la fiche →</a> · <a href="#gros-porteurs">Tous les records du jour →</a></p>';
  }
  function lignes(IX, code) {
    var L = []; ((IX || {}).lignes || []).forEach(function (x, i) { if ((x[0] === code || x[1] === code) && L.length < 8) L.push([i + 1, x]); });
    if (!L.length) return '<p class="v81-note">Aucune ligne de cet aéroport dans le top 300 mondial des 30 derniers jours.</p>';
    return '<table><tr><th>Ligne</th><th class="n">Rang</th><th class="n">Vols / jour</th></tr>' + L.map(function (r) {
      var x = r[1], autre = x[0] === code ? [x[1], x[3]] : [x[0], x[2]];
      return '<tr><td><a href="#aeroport=' + E(autre[0]) + '">' + E(court(autre[1]) || autre[0]) + '</a> <small>' + E(autre[0]) + '</small><br><small>' + E(String(x[6] || '').split(',').slice(0, 2).join(',')) + '</small></td><td class="n">' + r[0] + '<sup>e</sup></td><td class="n"><b>' + nf(x[5], 1) + '</b></td></tr>';
    }).join('') + '</table><p class="v81-note">Top 300 des lignes du monde, 30 derniers jours (décollages dans les deux sens). <a href="#top-lignes">Toutes les lignes →</a></p>';
  }

  /* ---------- page « Mon aéroport » ---------- */
  function choixHtml(val) {
    return '<div class="v81-choix"><input type="search" id="ma81q" list="ma81dl" value="' + E(val || '') + '" placeholder="Code (CDG, NCE…) ou ville" aria-label="Choisir mon aéroport : code ou ville" autocomplete="off"><datalist id="ma81dl"></datalist>' +
      '<button type="button" class="v81-b pri" data-ma81="ok">Choisir</button><button type="button" class="v81-b" data-ma81="geo">📍 Le plus proche de moi</button></div><p class="v81-note" id="ma81e">Votre choix reste sur cet appareil (rien n’est envoyé). « Le plus proche » calcule sur l’appareil, avec votre accord.</p>';
  }
  function page() {
    var box = $('ma81'); if (!box) return;
    if (vue() !== 'mon-aeroport') return;
    styles(); box.className = 'v81';
    var code = lire(K_AP, '');
    aeroports().then(function () {
      var a0 = code && AP.par[code];
      if (!a0) {
        box.innerHTML = '<h3>Quel est votre aéroport ?</h3>' + choixHtml('') + '<div class="v81-sug">' + ['CDG', 'ORY', 'NCE', 'LYS', 'MRS', 'TLS', 'BOD', 'NTE', 'GVA', 'BRU', 'LHR', 'FRA', 'AMS', 'MAD', 'JFK', 'DXB', 'YUL', 'RUN'].filter(function (c) { return AP.par[c]; }).map(function (c) { return '<button type="button" data-ma81c="' + c + '">' + drap(AP.par[c].p) + ' ' + E(court(AP.par[c].v)) + ' <small>' + c + '</small></button>'; }).join('') + '</div>';
        remplirListe(); box.dataset.c = ''; return;
      }
      if (box.dataset.c === code && $('ma81live')) { directBoucle(a0); return; }
      box.dataset.c = code;
      var heure = ''; try { heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: a0.tz || 'UTC' }).replace(':', ' h ') + (a0.tz ? ' heure locale' : ' UTC'); } catch (e) {}
      box.innerHTML = '<div class="v81-tete"><h3>' + drap(a0.p) + ' ' + E(court(a0.v)) + ' <small>' + E(a0.c) + ' · ' + E(a0.o) + '</small></h3><span>' + E(pays(a0.p)) + (heure ? ' · ' + E(heure) : '') + ' · ≈ ' + nf(a0.m) + ' mouvements par jour</span></div>' +
        '<p class="v81-choix"><a class="v81-b pri" href="#aeroport=' + E(a0.c) + '">Fiche complète de l’aéroport →</a><a class="v81-b" href="#alertes">🔔 Mes alertes</a><button type="button" class="v81-b" data-ma81="changer">Changer d’aéroport</button></p><div id="ma81ch" hidden>' + choixHtml('') + '</div>' +
        '<div class="v81-grid">' +
        '<div class="v81-c"><h3>🛫 En ce moment <small>observé</small></h3><div id="ma81live"><p class="v81-note">Lecture des positions en direct…</p></div></div>' +
        '<div class="v81-c"><h3>🌦️ Météo <small>METAR décodé</small></h3><div id="ma81met"><p class="v81-note">Chargement…</p></div></div>' +
        '<div class="v81-c"><h3>🐋 Gros porteurs et avions rares</h3><div id="ma81gros"><p class="v81-note">Lecture des positions en direct…</p></div></div>' +
        '<div class="v81-c"><h3>📅 Vols et records du jour</h3><div id="ma81jour"><p class="v81-note">Chargement…</p></div></div>' +
        '<div class="v81-c"><h3>🔝 Lignes les plus fréquentées</h3><div id="ma81lig"><p class="v81-note">Chargement…</p></div></div>' +
        '<div class="v81-c"><h3>🔔 Mes alertes</h3><div id="ma81al"></div></div>' +
        '</div>';
      try { document.title = '📍 Mon aéroport : ' + court(a0.v) + ' – Cotes & Routes'; } catch (e) {}
      remplirListe(); resumeAlertes();
      meteo(a0.c, a0.tz).then(function (h) { var z = $('ma81met'); if (z) z.innerHTML = h; });
      Promise.all([Jo('data/aeroports/ap/' + a0.c + '.json'), Jo(RAW + 'vols/' + a0.c + '.json'), Jo('data/aeroports/records.json'), Jo('data/lignes/p/index-30j.json')]).then(function (r) {
        if (box.dataset.c !== code) return;
        var F = r[0];
        var fin = function (AL) { var z = $('ma81jour'); if (z) z.innerHTML = volsJour(a0, F, [r[1], null, AL], r[2]); };
        if (r[1]) Jo('data/airports.json').then(fin); else fin(null);
        var zl = $('ma81lig'); if (zl) zl.innerHTML = lignes(r[3], a0.c);
        var zg = $('ma81gros');
        if (zg && F) {
          var gp = (F.gros_porteurs || []).slice(0, 5), rs = F.rares7 || [];
          zg.dataset.jours = '<h4 style="margin:8px 0 4px">Ces 7 derniers jours</h4><p>' + nf(F.r7 && F.r7.gp_par_jour, 1) + ' gros porteurs par jour' + (gp.length ? ' : ' + gp.map(function (g) { return E(g.t) + ' ' + nf(g.j7, 1); }).join(', ') : '') + '.</p>' +
            (rs.length ? '<p>✨ Rares vus : ' + rs.slice(0, 6).map(function (x) { return '<b>' + E(x[2]) + '</b> (' + E(jourFr(x[0])) + ')'; }).join(', ') + '.</p>' : '') + '<p class="v81-note"><a href="#gros-porteurs?ap=' + E(a0.c) + '">Gros porteurs de ' + E(a0.c) + ' en détail →</a></p>';
          if (!/Lecture/.test(zg.textContent)) zg.insertAdjacentHTML('beforeend', zg.dataset.jours);
        }
      });
      directBoucle(a0);
    }).catch(function () { box.innerHTML = '<p>La liste des aéroports ne répond pas. Réessayez dans un instant.</p>'; });
  }
  function remplirListe() {
    var dl = $('ma81dl'); if (!dl || dl.dataset.ok || !AP) return; dl.dataset.ok = 1;
    dl.innerHTML = AP.liste.slice(0, 900).map(function (a) { return '<option value="' + E(a.c) + '">' + E(court(a.v) + ' (' + pays(a.p) + ')') + '</option>'; }).join('');
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-ma81],[data-ma81c]'); if (!t || !t.closest('#ma81')) return;
    var c = t.getAttribute('data-ma81c'), k = t.getAttribute('data-ma81'), box = $('ma81');
    if (c) { choisir(c); box.dataset.c = ''; page(); return; }
    if (k === 'changer') { var ch = $('ma81ch'); ch.hidden = !ch.hidden; if (!ch.hidden) { remplirListe(); $('ma81q').focus(); } return; }
    if (k === 'ok') { var q = $('ma81q'), a = trouver(q && q.value); if (a) { choisir(a.c); box.dataset.c = ''; page(); } else { var m = $('ma81e'); if (m) m.textContent = 'Aéroport introuvable : tapez son code (ex. CDG) ou sa ville.'; } return; }
    if (k === 'geo') {
      var m2 = $('ma81e');
      if (!navigator.geolocation) { if (m2) m2.textContent = 'La position n’est pas disponible sur cet appareil.'; return; }
      if (m2) m2.textContent = 'Recherche de l’aéroport le plus proche…';
      navigator.geolocation.getCurrentPosition(function (p) {
        var best = null; AP.liste.forEach(function (a) { if (a.la == null || a.m < 20) return; var d = km(p.coords.latitude, p.coords.longitude, a.la, a.lo); if (!best || d < best[0]) best = [d, a]; });
        if (best) { choisir(best[1].c); box.dataset.c = ''; page(); }
      }, function () { if (m2) m2.textContent = 'Position refusée ou indisponible : tapez le code de votre aéroport.'; }, { maximumAge: 600000, timeout: 15000 });
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'ma81q') { e.preventDefault(); e.stopPropagation(); var b = e.target.closest('.v81-choix').querySelector('[data-ma81="ok"]'); if (b) b.click(); } }, true);

  /* ---------- alertes ---------- */
  function reglages() { return Object.assign({ actif: false, a380: true, rare: true, special: true, types: [], immats: [], ap: lire(K_AP, ''), rayonAp: 30, moi: false, rayonMoi: 20, pos: null }, lire(K_AL, {}) || {}); }
  function journal() { return lire(K_J, []) || []; }
  function raisons(a, R) {
    var t = String(a.t || '').toUpperCase(), im = String(a.r || '').toUpperCase().replace(/\s/g, ''), L = [], FV = window.CRFicheVol, lv = livrees();
    if (R.a380 && t === 'A388') L.push('A380');
    if (R.special && SPECIAUX[t]) L.push('avion spécial : ' + SPECIAUX[t]);
    if (R.special && im && lv[im]) L.push('livrée spéciale : ' + lv[im]);
    if (R.rare && FV && FV.rare) { var r = FV.rare(a); if (r && t !== 'A388' && !SPECIAUX[t]) L.push('avion rare : ' + r[0] + ' (vu ' + r[1] + ' j sur 60)'); }
    if (t && (R.types || []).indexOf(t) >= 0) L.push('type choisi : ' + t);
    if (im && (R.immats || []).map(function (x) { return x.replace(/[\s-]/g, ''); }).indexOf(im.replace(/-/g, '')) >= 0) L.push('immatriculation choisie : ' + a.r);
    return L;
  }
  function vusAuj() { var k = 'cr_alertes_vu_' + new Date().toISOString().slice(0, 10), v = lire(k, {}) || {}; return { k: k, v: v }; }
  function verifier(liste) {
    var R = reglages(); if (!R.actif || !liste || !liste.length) return;
    if (window.CRFicheVol && window.CRFicheVol.chargerRares && R.rare) window.CRFicheVol.chargerRares();
    var V = vusAuj(), J0 = journal(), neuf = 0;
    liste.forEach(function (o) {
      var a = o.a || {}; if (!a.hex || V.v[a.hex]) return;
      var L = raisons(a, R); if (!L.length) return;
      V.v[a.hex] = 1; neuf++;
      var x = { t: Date.now(), hex: a.hex, id: idVol(a), r: a.r || '', ty: a.t || '', nom: nomType(a), pq: L.join(' · '), km: o.km != null ? Math.round(o.km) : null, ou: o.ou || '', src: 'site' };
      J0.unshift(x); if (neuf === 1) prevenir(x);
    });
    if (neuf) { ecrire(V.k, V.v); ecrire(K_J, J0.slice(0, 80)); resumeAlertes(); if (vue() === 'alertes') pageAlertes(true); }
  }
  function texte(x) { return x.nom + ' · ' + x.id + (x.r && x.r !== x.id ? ' (' + x.r + ')' : '') + (x.km != null ? ' · à ' + x.km + ' km' + (x.ou ? ' de ' + x.ou : '') : ''); }
  function prevenir(x) {
    styles();
    var b = $('al81t'); if (!b) { b = document.createElement('div'); b.id = 'al81t'; b.setAttribute('role', 'alert'); document.body.appendChild(b); }
    b.innerHTML = '<div class="t">🔔 ' + E(x.pq.split(' · ')[0]) + '<small>' + E(texte(x)) + '</small></div>' + (x.r ? '<a href="#avion=' + E(x.r) + '">Voir l’avion</a>' : '') + '<a href="#alertes">Alertes</a><button type="button" aria-label="Fermer">✕</button>';
    b.onclick = function (e) { if (e.target.closest('a,button')) b.remove(); };
    clearTimeout(prevenir.t); prevenir.t = setTimeout(function () { var y = $('al81t'); if (y) y.remove(); }, 45000);
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      var titre = '🔔 ' + x.pq.split(' · ')[0], o = { body: texte(x), tag: 'cr-alerte-' + x.hex, icon: 'icones/icon-192.png' };
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) navigator.serviceWorker.getRegistration().then(function (r) { if (r && r.showNotification) r.showNotification(titre, o); else new Notification(titre, o); }).catch(function () { try { new Notification(titre, o); } catch (e) {} });
      else new Notification(titre, o);
    } catch (e) {}
  }
  /* surveillance tant que la page est ouverte (toutes les rubriques ; « Mon aéroport » le fait déjà toutes les 20 s) */
  var SURV = 0;
  function surveiller() {
    clearInterval(SURV); var R = reglages(); if (!R.actif) return;
    function tour() {
      var R2 = reglages(); if (!R2.actif) { clearInterval(SURV); return; }
      var zones = [];
      if (R2.ap && vue() !== 'mon-aeroport') zones.push(['ap', R2.ap, R2.rayonAp]);
      if (R2.moi && R2.pos) zones.push(['moi', 'vous', R2.rayonMoi]);
      if (!zones.length) return;
      aeroports().then(function () {
        zones.forEach(function (z) {
          var la, lo, ou;
          if (z[0] === 'ap') { var a = AP.par[z[1]]; if (!a || a.la == null) return; la = a.la; lo = a.lo; ou = court(a.v) || a.c; } else { la = R2.pos[0]; lo = R2.pos[1]; ou = 'vous'; }
          autour(la, lo, Math.max(5, Math.round(z[2] / 1.852))).then(function (res) {
            verifier((res.avions || []).map(function (x) { var d = km(la, lo, x.lat, x.lon); return d <= z[2] ? { a: x, km: d, ou: ou } : null; }).filter(Boolean));
          }).catch(function () {});
        });
      });
    }
    setTimeout(tour, 6000); SURV = setInterval(tour, 60000);
  }
  function resumeAlertes() {
    var z = $('ma81al'); if (!z) return;
    var R = reglages(), J0 = journal().slice(0, 4), quoi = [];
    if (R.a380) quoi.push('A380'); if (R.rare) quoi.push('avions rares'); if (R.special) quoi.push('avions spéciaux'); if (R.types.length) quoi.push(R.types.join(', ')); if (R.immats.length) quoi.push(R.immats.join(', '));
    z.innerHTML = '<p>' + (R.actif ? '<span class="v81-on">Activées</span> : ' + E(quoi.join(', ') || 'rien de choisi') + (R.ap ? ' à moins de ' + R.rayonAp + ' km de ' + E(R.ap) : '') + (R.moi ? ', et près de vous' : '') : '<span class="v81-off">Désactivées</span> : touchez « Régler » pour être prévenu quand un A380, un avion rare ou celui que vous attendez passe.') + '</p>' +
      (J0.length ? '<ul class="v81-j">' + J0.map(function (x) { return '<li><small>' + new Date(x.t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</small> ' + E(texte(x)) + '</li>'; }).join('') + '</ul>' : '') +
      '<p><a class="v81-b" href="#alertes">🔔 Régler mes alertes</a></p>';
  }
  function pageAlertes(liste) {
    var box = $('al81'); if (!box || vue() !== 'alertes') return;
    styles(); box.className = 'v81';
    var R = reglages(), perm = 'Notification' in window ? Notification.permission : 'absent';
    var J0 = journal();
    var jh = '<h3>Alertes récentes (' + J0.length + ')</h3>' + (J0.length ? '<ul class="v81-j">' + J0.slice(0, 40).map(function (x) {
      return '<li><small>' + new Date(x.t).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + (x.src === 'radar' ? ' · radar spotting' : '') + '</small><br><b>' + E(x.pq) + '</b><br>' + E(texte(x)) + (x.r ? ' · <a href="#avion=' + E(x.r) + '">fiche de l’avion</a>' : '') + '</li>';
    }).join('') + '</ul><p><button type="button" class="v81-b" data-al81="vider">Effacer la liste</button></p>' : '<p class="v81-note">Aucune alerte pour l’instant.</p>');
    if (liste && $('al81j')) { $('al81j').innerHTML = jh; return; }
    box.innerHTML = '<div class="v81-c v81-regl"><h3>Prévenez-moi quand…</h3>' +
      '<label><input type="checkbox" id="al81on"' + (R.actif ? ' checked' : '') + '> <b>Alertes activées</b></label>' +
      '<label><input type="checkbox" id="al81a380"' + (R.a380 ? ' checked' : '') + '> un Airbus A380 passe</label>' +
      '<label><input type="checkbox" id="al81rare"' + (R.rare ? ' checked' : '') + '> un avion rare passe (type vu au plus 10 jours sur 60 dans nos archives)</label>' +
      '<label><input type="checkbox" id="al81spe"' + (R.special ? ' checked' : '') + '> un avion spécial passe (Beluga, Dreamlifter, An-124, 747 classique, DC-10… et mes livrées spéciales du radar)</label>' +
      '<p style="margin:8px 0 2px"><b>Types d’avion</b> (codes OACI, séparés par des virgules : B748, A346, B77L…)</p><input type="text" id="al81types" value="' + E(R.types.join(', ')) + '" placeholder="ex. B748, A346" aria-label="Types d’avion à surveiller" style="width:100%">' +
      '<p style="margin:8px 0 2px"><b>Immatriculations</b> (ex. F-HPJA, A6-EUA)</p><input type="text" id="al81im" value="' + E(R.immats.join(', ')) + '" placeholder="ex. F-HPJA" aria-label="Immatriculations à surveiller" style="width:100%">' +
      '<h3 style="margin-top:14px">Où ?</h3>' +
      '<label>Près de mon aéroport : <b>' + (R.ap ? E(R.ap) : 'aucun choisi') + '</b>, à moins de <select id="al81ra" aria-label="Rayon autour de mon aéroport">' + [10, 20, 30, 50, 80].map(function (k) { return '<option' + (k === +R.rayonAp ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select> km</label>' +
      (R.ap ? '' : '<p><a class="v81-b" href="#mon-aeroport">📍 Choisir mon aéroport</a></p>') +
      '<label><input type="checkbox" id="al81moi"' + (R.moi ? ' checked' : '') + '> Près de moi, à moins de <select id="al81rm" aria-label="Rayon autour de moi">' + [5, 10, 20, 40].map(function (k) { return '<option' + (k === +R.rayonMoi ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select> km</label>' +
      '<p class="v81-choix"><button type="button" class="v81-b pri" data-al81="sauver">Enregistrer</button>' +
      (perm === 'default' ? '<button type="button" class="v81-b" data-al81="notif">🔔 Autoriser les notifications</button>' : '') + '<button type="button" class="v81-b" data-al81="test">Tester une alerte</button></p>' +
      '<p class="v81-note" id="al81e">Notifications : ' + (perm === 'granted' ? '<span class="v81-on">autorisées</span>' : perm === 'denied' ? '<span class="v81-off">bloquées</span> (à rouvrir dans les réglages du navigateur pour ce site)' : perm === 'absent' ? 'non prises en charge par ce navigateur (le bandeau en haut de l’écran reste)' : 'pas encore autorisées') + '.</p>' +
      '<p class="v81-note">Comment ça marche : tant que le site (n’importe quelle page) ou le <a href="spotting/">radar spotting</a> est ouvert, même en arrière-plan, les avions autour de la zone choisie sont relus chaque minute (toutes les 20 s sur « Mon aéroport ») ; chaque avion ne prévient qu’une fois par jour. Page fermée : pas d’alerte (aucun serveur ne vous suit). ' +
      'Vos réglages, votre position (arrondie à ≈ 1 km) et la liste des alertes restent sur cet appareil ; seules les coordonnées de la zone servent à demander les avions autour, au relais du site puis aux réseaux ADS-B ouverts (comme le radar). Gratuit, sans compte. Aviation militaire écartée.</p></div>' +
      '<div class="v81-c" id="al81j" style="margin-top:12px">' + jh + '</div>';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-al81]'); if (!t) return;
    var k = t.getAttribute('data-al81'), m = $('al81e');
    if (k === 'vider') { if (confirm('Effacer la liste des alertes ?')) { ecrire(K_J, []); pageAlertes(true); resumeAlertes(); } return; }
    if (k === 'notif') { try { Notification.requestPermission().then(function () { pageAlertes(); }); } catch (x) {} return; }
    if (k === 'test') { prevenir({ t: Date.now(), hex: 'test', id: 'TEST123', r: '', ty: 'A388', nom: 'Airbus A380 (essai)', pq: 'Essai d’alerte', km: 12, ou: 'votre aéroport' }); return; }
    if (k === 'sauver') {
      var R = reglages(), sp = function (v) { return String(v || '').toUpperCase().split(/[\s,;]+/).map(function (x) { return x.trim(); }).filter(function (x) { return /^[A-Z0-9-]{2,8}$/.test(x); }).slice(0, 40); };
      R.actif = $('al81on').checked; R.a380 = $('al81a380').checked; R.rare = $('al81rare').checked; R.special = $('al81spe').checked;
      R.types = sp($('al81types').value).filter(function (x) { return /^[A-Z0-9]{2,4}$/.test(x); }); R.immats = sp($('al81im').value);
      R.rayonAp = +$('al81ra').value; R.rayonMoi = +$('al81rm').value; R.ap = lire(K_AP, '') || R.ap;
      var moi = $('al81moi').checked, fin = function () { ecrire(K_AL, R); pageAlertes(); var m2 = $('al81e'); if (m2) m2.insertAdjacentHTML('afterbegin', '<b>Enregistré.</b> '); surveiller(); resumeAlertes(); };
      if (R.actif && 'Notification' in window && Notification.permission === 'default') { try { Notification.requestPermission(); } catch (x) {} }
      if (moi && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(function (p) { R.moi = true; R.pos = [Math.round(p.coords.latitude * 100) / 100, Math.round(p.coords.longitude * 100) / 100]; fin(); },
          function () { R.moi = false; R.pos = null; fin(); var m3 = $('al81e'); if (m3) m3.insertAdjacentHTML('afterbegin', 'Position refusée : « près de moi » reste éteint. '); }, { maximumAge: 600000, timeout: 15000 });
      } else { R.moi = false; R.pos = null; fin(); }
    }
  });

  /* ---------- recherche universelle : « mon aéroport », « alertes », « prévenez-moi A380 » ---------- */
  var RX = /\b(mon aeroport|mon aero|my airport|alertes?|prevenez moi|prevenir|me prevenir|notifications?|notifie)\b/;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function recherche() {
    var g = $('gRes'), n = ' ' + N(question()) + ' ', b = $('ma81r');
    if (!g || !RX.test(n)) { if (b) b.remove(); return; }
    styles();
    if (!b) { b = document.createElement('div'); b.id = 'ma81r'; b.className = 'v81 v81-c'; b.style.margin = '0 0 12px'; }
    if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
    var al = /alerte|preven|notif/.test(n), code = lire(K_AP, '');
    b.innerHTML = al ? '<h3 style="margin:0 0 4px">🔔 Alertes : prévenez-moi quand…</h3><p style="margin:0">un A380, un avion rare ou spécial, un type ou une immatriculation passent près de mon aéroport ou de moi.</p><p style="margin:6px 0 0"><a class="v81-b pri" href="#alertes">Régler mes alertes →</a></p>'
      : '<h3 style="margin:0 0 4px">📍 Mon aéroport' + (code ? ' : ' + E(code) : '') + '</h3><p style="margin:0">Décollages et atterrissages en ce moment, météo, vols et records du jour, gros porteurs et avions rares, lignes les plus fréquentées.</p><p style="margin:6px 0 0"><a class="v81-b pri" href="#mon-aeroport">Ouvrir Mon aéroport →</a></p>';
  }

  function surVue() { var v = vue(); if (v === 'mon-aeroport') setTimeout(page, 30); else if (v === 'alertes') setTimeout(pageAlertes, 30); }
  function demarrer() {
    window.addEventListener('hashchange', surVue);
    ['mon-aeroport', 'alertes'].forEach(function (v) { var s = document.querySelector('section[data-view="' + v + '"]'); if (s) new MutationObserver(function () { if (s.classList.contains('on')) surVue(); }).observe(s, { attributes: true, attributeFilter: ['class'] }); });
    var mt = 0; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 400); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#ma81r'))) { clearTimeout(mt); mt = setTimeout(recherche, 170); return; } }).observe(g, { childList: true });
    surVue(); surveiller();
  }
  window.CR81 = { page: page, alertes: pageAlertes, verifier: verifier, reglages: reglages, raisons: raisons };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
