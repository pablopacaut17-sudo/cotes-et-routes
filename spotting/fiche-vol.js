/* Cotes & Routes — FICHE D'UN AVION EN DIRECT ET NOMS DES COMPAGNIES SUR LA CARTE (29/12/2026, demande de Pablo du 25/12 :
   « Trafic en direct comme Flightradar : voir sur chaque avion quelle compagnie c'est ; en touchant un avion, d'où il vient,
   où il va, où il en est, une courbe claire, un maximum d'infos ; garder l'historique de tous les vols de l'appareil »).
   Partagé par la carte en direct du site (design/site-v69.js + design/site-v74.js) ET le radar spotting (spotting/index.html).
   - Nom de la compagnie à côté de chaque avion (préfixe OACI de l'indicatif → table des compagnies du site ; texte seulement,
     aucun logo) ; réglable ; étiquettes qui ne se chevauchent jamais, masquées quand il y a trop d'avions à l'écran.
   - Fiche rangée comme les sites de suivi : en-tête (indicatif, numéro de vol, type court, compagnie) ; départ → arrivée
     (codes, villes, fuseaux) avec barre de progression, distance orthodromique, décollage observé, arrivée estimée (calculée),
     temps de vol moyen de la ligne d'après NOS archives ; appareil (type, immatriculation, pays + drapeau, n° de série, âge) ;
     position (altitudes, vitesses, cap, coordonnées, squawk, adresse OACI) ; graphiques altitude et vitesse depuis le
     décollage ; derniers vols de l'appareil et lien vers tout son historique (toutes les années).
   - Sources (toutes ouvertes et gratuites) : routes par indicatif = base de routes d'ADSB.lol (données « standing data » de
     Virtual Radar Server, CC0) ; sinon estimation d'après nos archives (trace du robot, dernière arrivée de l'appareil) et
     marquée « estimé » ; trace = branche « traces » du site (toutes les 10 min, ADSB.lol/OpenSky) + positions vues depuis
     l'ouverture ; photo = Wikimedia Commons (licence libre) ou Planespotters (vignette avec le nom du photographe et le lien
     vers la photo, comme le demandent ses conditions) ; sinon silhouette. Rien de Flightradar24. */
(function (g) {
  'use strict';
  if (g.CRFicheVol) return;
  var RAW = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/';
  var DANS_SPOT = /\/spotting\//.test(location.pathname);
  var BASE = DANS_SPOT ? '../' : '';
  var SITE = DANS_SPOT ? '../' : '';
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { return Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d || 0, minimumFractionDigits: d && d > 0 && Math.abs(x) < 10 ? 0 : 0 }); }
  var cache = {};
  function json(u) { if (!(u in cache)) cache[u] = fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); return cache[u]; }
  function gz(u) {
    if (!(u in cache)) cache[u] = fetch(u).then(function (r) {
      if (!r.ok || typeof DecompressionStream === 'undefined') return null;
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    }).catch(function () { return null; });
    return cache[u];
  }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------------- compagnies ---------------- */
  var CIES = null, pCies = null;
  function chargerCies() {
    if (CIES) return Promise.resolve(CIES);
    try { if (typeof ALX !== 'undefined' && ALX) { CIES = {}; for (var k in ALX) CIES[k] = [ALX[k][0], ALX[k][1] || '', ALX[k][3] || '']; return Promise.resolve(CIES); } } catch (e) {}
    return pCies = pCies || json(BASE + 'data/direct/compagnies.json').then(function (d) { CIES = d || {}; return CIES; });
  }
  chargerCies();
  /* nom court lisible sur la carte : « Air France », « easyJet », « Lufthansa » (formes juridiques retirées) */
  function court(n) {
    n = String(n || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/\b(Airlines?|Airways|Aviation|Air Lines|Linhas Aéreas|Líneas Aéreas|Company|Limited|Ltd\.?|Inc\.?|S\.?A\.?|AG|plc|Co\.?|International)\b\.?/gi, '').replace(/\s+/g, ' ').trim();
    if (!n) return '';
    return n.length > 16 ? n.slice(0, 15) + '…' : n;
  }
  function cie(a) {
    var cs = String((a && a.flight) || '').trim(), c = /^[A-Z]{3}\d/.test(cs) ? cs.slice(0, 3) : '', x = c && CIES ? CIES[c] : null;
    var nom = x ? x[0] : (c ? '' : ((a && a.ownOp) || ''));
    return { icao: c, nom: nom, court: court(nom) || (c && !x ? c : ''), iata: x ? x[1] : '', pays: x ? x[2] : '', cs: cs,
      num: x && x[1] && /^[A-Z]{3}\d{1,4}[A-Z]?$/.test(cs) ? x[1] + cs.slice(3).replace(/^0+(?=\d)/, '') : '' };
  }

  /* ---------------- étiquettes « compagnie » sur la carte ---------------- */
  var ETQ = lsGet('cr_etq_cies', true);
  var MAX_ETQ = 160;   // au-delà, seuls les avions les mieux placés (sans chevauchement) gardent leur nom
  function etiquettesActives() { return !!ETQ; }
  function basculer(v) { ETQ = v == null ? !ETQ : !!v; lsSet('cr_etq_cies', ETQ); document.dispatchEvent(new Event('cr-etiquettes')); return ETQ; }
  /* Dessin sur un calque (carte en direct) : L = [{_p:{x,y}, flight…}], sel = adresse OACI sélectionnée */
  function dessinerEtiquettes(x, L, o) {
    if (!ETQ || !L || !L.length) return 0;
    o = o || {};
    if (L.length > 1800 || (o.zoom != null && o.zoom < 5)) return 0;
    var occ = [], n = 0, dense = L.length > MAX_ETQ;
    x.save(); x.font = '600 11px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'; x.textBaseline = 'middle';
    var tri = L.slice().sort(function (p, q) { return (q.hex === o.sel) - (p.hex === o.sel) || ((q.alt_baro === 'ground') ? -1 : 0) - ((p.alt_baro === 'ground') ? -1 : 0); });
    for (var i = 0; i < tri.length && n < 260; i++) {
      var a = tri[i], c = cie(a), t = c.court; if (!t || !a._p) continue;
      if (dense && a.alt_baro === 'ground' && a.hex !== o.sel) continue;
      var w = x.measureText(t).width + 8, h = 15, bx = a._p.x + 13, by = a._p.y - 7.5;
      var bon = true;
      for (var j = 0; j < occ.length; j++) { var r = occ[j]; if (bx < r[0] + r[2] + 2 && bx + w + 2 > r[0] && by < r[1] + r[3] + 1 && by + h + 1 > r[1]) { bon = false; break; } }
      if (!bon) continue;
      occ.push([bx, by, w, h]); n++;
      x.fillStyle = a.hex === o.sel ? 'rgba(255,199,44,.96)' : 'rgba(255,255,255,.9)';
      x.strokeStyle = 'rgba(19,32,43,.35)'; x.lineWidth = 1;
      x.beginPath(); if (x.roundRect) x.roundRect(bx, by, w, h, 4); else x.rect(bx, by, w, h); x.fill(); x.stroke();
      x.fillStyle = '#13202B'; x.fillText(t, bx + 4, by + h / 2 + 0.5);
    }
    x.restore();
    return n;
  }

  /* ---------------- outils géographiques et heures ---------------- */
  function ortho(la1, lo1, la2, lo2) {
    var r = Math.PI / 180, d1 = (la2 - la1) * r, d2 = (lo2 - lo1) * r;
    var h = Math.sin(d1 / 2) * Math.sin(d1 / 2) + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(d2 / 2) * Math.sin(d2 / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }
  function decalage(tz, t) {
    if (!tz) return '';
    try {
      var p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(new Date(t || Date.now()));
      for (var i = 0; i < p.length; i++) if (p[i].type === 'timeZoneName') return p[i].value.replace('GMT', 'UTC').replace(/^UTC$/, 'UTC+0');
    } catch (e) {}
    return '';
  }
  function heure(t, tz) {
    try { return new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: tz || undefined }).replace(':', '\u00a0h\u00a0'); } catch (e) { return new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', '\u00a0h\u00a0'); }
  }
  function duree(min) { min = Math.round(min); var h = Math.floor(min / 60), m = min % 60; return h ? h + ' h ' + ('0' + m).slice(-2) : m + ' min'; }
  function ville(v) { return String(v || '').split(/[(,\/]/)[0].trim(); }
  var DN = null; try { DN = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch (e) {}
  var ISO_NOM = null;
  function isoPays(nom) {
    if (!DN || !nom) return '';
    if (!ISO_NOM) { ISO_NOM = {}; var A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; for (var i = 0; i < 26; i++) for (var j = 0; j < 26; j++) { var c = A[i] + A[j]; try { var n = DN.of(c); if (n && n !== c) ISO_NOM[n.toLowerCase().replace(/’/g, "'")] = c; } catch (e) {} } }
    var k = String(nom).toLowerCase().replace(/’/g, "'");
    return ISO_NOM[k] || { 'tchéquie': 'CZ', 'états-unis': 'US', 'royaume-uni': 'GB', 'corée du sud': 'KR', 'russie': 'RU', 'émirats arabes unis': 'AE', 'hong kong': 'HK', 'taïwan': 'TW', 'macao': 'MO' }[k] || '';
  }
  function drapeau(iso) { return iso && /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(127397 + iso.charCodeAt(0), 127397 + iso.charCodeAt(1)) : ''; }
  function nomPays(iso) { try { return DN && iso ? DN.of(iso) : iso; } catch (e) { return iso; } }

  /* ---------------- données lues à la demande ---------------- */
  var APT = null;
  function aeroports() { return APT = APT || json(BASE + 'data/direct/aeroports.json').then(function (d) { APD = d || {}; return APD; }); }
  var APD = null;  // 30/12 (séance 5) : aéroports déjà lus (carte des aéroports visités)
  function aeroportProche(A, la, lo, km) {
    var m = null, d = km || 30;
    for (var k in A) { var v = A[k]; if (Math.abs(v[3] - la) > 0.6 || Math.abs(v[4] - lo) > 0.9) continue; var x = ortho(la, lo, v[3], v[4]) - (v[6] || 0) * 2; if (x < d) { d = x; m = k; } }
    return m;
  }
  var ROUTES = {}, ROUTE_ERR = 0;
  function route(a) {
    var cs = String(a.flight || '').trim(); if (!/^[A-Z]{2,3}\d/.test(cs)) return Promise.resolve(null);
    if (ROUTES[cs]) return ROUTES[cs];
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null; setTimeout(function () { if (ctl) ctl.abort(); }, 5000);
    return ROUTES[cs] = fetch('https://api.adsb.lol/api/0/routeset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planes: [{ callsign: cs, lat: a.lat, lng: a.lon }] }), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (j) {
        var x = Array.isArray(j) ? j[0] : null; if (!x || !x._airports || x._airports.length < 2 || x.airport_codes === 'unknown') return null;
        return { ap: x._airports.map(function (p) { return { iata: p.iata || '', icao: p.icao || '', nom: p.name || '', ville: p.location || '', pays: p.countryiso2 || '', lat: +p.lat, lon: +p.lon }; }), plausible: x.plausible !== false && x.plausible !== 0, source: 'adsb' };
      })
      .catch(function () { delete ROUTES[cs]; ROUTE_ERR = Date.now(); return null; });
  }
  var FA = RAW + 'fiches-avions/f/', HA = RAW + 'historique-avions/', HC = RAW + 'historique-avions-courant/';
  function pref(k) { return (k.slice(0, 3).replace(/[^A-Z0-9]/g, '_') + '___').slice(0, 3); }
  function ficheBase(im) { return im ? gz(FA + pref(im) + '.json.gz').then(function (d) { return (d && d[im]) || null; }) : Promise.resolve(null); }
  function resoudreImmat(hex) {
    return gz(HC + 'alias/h_' + hex.slice(0, 2) + '.json.gz').then(function (al) {
      var x = al && al[hex]; if (!x) return '';
      return Object.keys(x).sort(function (p, q) { return String(x[q][1]).localeCompare(String(x[p][1])); })[0] || '';
    });
  }
  /* derniers vols de l'appareil : mois en cours (puis le précédent) de l'archive des vols de chaque avion */
  function derniersVols(im, n) {
    if (!im) return Promise.resolve([]);
    return json(HC + 'etat.json').then(function (et) {
      var M = Object.keys((et && et.mois) || {}).sort().reverse().slice(0, 2), out = [];
      function lire(i) {
        if (i >= M.length || out.length >= n) return Promise.resolve(out);
        var m = M[i], b = et.mois[m].b;
        return gz((b === 'h' ? HA : HC + 'courant/') + m + '/' + pref(im) + '.json.gz').then(function (d) {
          var val = d && d[im], L = [];
          if (val) {
            var p = val.split(';'), s = p.length >= 3 ? p.slice(2).join(';') : val, j = 0, pa = '';
            s.split('|').forEach(function (e) {
              var f = e.split(' '); if (f.length < 6) return;
              if (f[0] !== '') j = +f[0];
              var dep = f[3] === '' ? pa : (f[3] === '?' ? '' : f[3]);
              L.push({ j: m + '-' + ('0' + j).slice(-2), h: +f[1], d: +f[2], de: dep, a: f[4], cs: f[5] }); pa = f[4];
            });
          }
          // un vol coupé à minuit est rangé en deux morceaux : on les recolle (même indicatif, le 2e commence à 0 h)
          var R = [];
          L.forEach(function (v) { var z = R[R.length - 1]; if (z && v.h === 0 && v.cs === z.cs && !v.de) { z.d += v.d; z.a = v.a || z.a; } else R.push(v); });
          out = out.concat(R.reverse());
          return lire(i + 1);
        });
      }
      return lire(0).then(function (o) { return o.slice(0, n); });
    }).catch(function () { return []; });
  }
  /* 29/12 (séance 3) : avions rares = types civils (réaction ou turbopropulseurs) vus de 1 à 10 jours sur les 60 derniers de nos archives
     (data/aeroports/records.json → peu_vus, robot aeroports-fiches.yml ; types d'origine militaire exclus) */
  var RARES = null, RARES_J = 0, pRares = null;
  function chargerRares() { return pRares = pRares || json(BASE + 'data/aeroports/records.json').then(function (r) { RARES = (r && r.peu_vus) || {}; RARES_J = (r && r.peu_vus_jours) || 60; return RARES; }); }
  function rare(a) { var t = String((a && a.t) || '').toUpperCase(); return RARES && t && RARES[t] ? RARES[t] : null; }
  /* 29/12 (séance 3, « Battre Flightradar ») : la vie de l'appareil sur plusieurs années, d'après l'index des jours de vol
     (branche « index-vols », robot index-vols-annees.yml : un bit par jour et par avion, ≈ 100 Ko par préfixe et par an) */
  var VIE = {};
  function vie(im) {
    if (!im) return Promise.resolve(null);
    return VIE[im] = VIE[im] || json(RAW + 'index-vols/index.json').then(function (ix) {
      var ans = Object.keys((ix && ix.annees) || {}).sort();
      return Promise.all(ans.map(function (an) {
        return json(RAW + 'index-vols/' + an + '/a/' + pref(im) + '.json').then(function (d) {
          var b64 = d && d[im], o = { an: an, jours: 0, mois: {}, premier: '', dernier: '', sur: ix.annees[an].jours || 0 }; if (!b64) return o;
          var b; try { b = atob(b64); } catch (e) { return o; }
          var t0 = Date.UTC(+an, 0, 1);
          for (var i = 0; i < b.length * 8; i++) if (b.charCodeAt(i >> 3) >> (i & 7) & 1) {
            var j = new Date(t0 + i * 864e5).toISOString().slice(0, 10); if (j.slice(0, 4) !== an) break;
            o.jours++; o.mois[j.slice(0, 7)] = (o.mois[j.slice(0, 7)] || 0) + 1; if (!o.premier) o.premier = j; o.dernier = j;
          }
          return o;
        });
      })).then(function (L) {
        // heures de vol et aéroports année par année (branche « vie-avions », robot vie-avions.yml)
        return gz(RAW + 'vie-avions/v/' + pref(im) + '.json.gz').then(function (D) { L.detail = (D && D[im]) || null; return L; }, function () { return L; });
      });
    }).catch(function () { return null; });
  }
  function htmlVieDetail(x) {
    if (!x || !x.a) return '';
    var A = Object.keys(x.a).sort().reverse(), ap = function (c) { return '<a href="' + SITE + '#aeroport=' + encodeURIComponent(c) + '">' + E(c) + '</a>'; };
    var h = '<table class="fv-vols" style="table-layout:auto"><tr><td><b>Année</b></td><td><b>Vols</b></td><td style="text-align:right"><b>Heures de vol</b></td></tr>' + A.map(function (an) {
      var y = x.a[an]; return '<tr><td>' + E(an) + '</td><td>' + y[0].toLocaleString('fr-FR') + '<br><span class="fv-note">' + (y[3] || []).slice(0, 3).map(function (z) { return E(z[0]); }).join(', ') + '</span></td><td style="text-align:right">' + Math.round(y[1] / 60).toLocaleString('fr-FR') + ' h</td></tr>';
    }).join('') + '</table>';
    if (x.top && x.top.length) h += '<p style="margin:8px 0 2px"><b>' + (x.ap || x.top.length).toLocaleString('fr-FR') + ' aéroport' + ((x.ap || 0) > 1 ? 's' : '') + ' visité' + ((x.ap || 0) > 1 ? 's' : '') + '</b> : ' + x.top.slice(0, 10).map(function (z) { return ap(z[0]) + ' <span class="fv-note">' + z[1] + '</span>'; }).join(' · ') + (x.ap > 10 ? '…' : '') + '</p>';
    return h + carteAps(x) + '<p class="fv-note">Heures de vol : durée entre la première et la dernière position captées de chaque vol (un peu moins que les heures officielles).</p>';
  }
  /* 30/12 (séance 5, « Battre Flightradar ») : carte des aéroports où l'avion est allé depuis 2023 (vie-avions → top, jusqu'à 40),
     dessinée sans fond de carte (quadrillage des latitudes et longitudes), traits depuis sa base, taille du point = nombre de vols. */
  function carteAps(x) {
    if (!APD || !x.top || x.top.length < 2) return '';
    var P = x.top.map(function (z) { var a = APD[z[0]]; return a && a[3] != null ? { c: z[0], n: z[1], la: +a[3], lo: +a[4], v: a[1] } : null; }).filter(Boolean);
    if (P.length < 2) return '';
    var la = P.map(function (p) { return p.la; }), lo = P.map(function (p) { return p.lo; });
    var x0 = Math.min.apply(0, lo), x1 = Math.max.apply(0, lo), y0 = Math.min.apply(0, la), y1 = Math.max.apply(0, la);
    var dx = Math.max(8, x1 - x0), dy = Math.max(5, y1 - y0); x0 -= dx * 0.08; x1 = x0 + dx * 1.16; y0 -= dy * 0.1; y1 = y0 + dy * 1.2;
    var W = 320, H = Math.max(150, Math.min(260, Math.round(W * (y1 - y0) / (x1 - x0) * 1.2)));
    var X = function (v) { return ((v - x0) / (x1 - x0) * W).toFixed(1); }, Y = function (v) { return (H - (v - y0) / (y1 - y0) * H).toFixed(1); };
    var g = '', pas = (x1 - x0) > 120 ? 30 : (x1 - x0) > 40 ? 10 : 5;
    for (var a = Math.ceil(x0 / pas) * pas; a <= x1; a += pas) g += '<line x1="' + X(a) + '" x2="' + X(a) + '" y1="0" y2="' + H + '" stroke="#C2CED8" stroke-width=".5"/>';
    for (var b = Math.ceil(y0 / pas) * pas; b <= y1; b += pas) g += '<line y1="' + Y(b) + '" y2="' + Y(b) + '" x1="0" x2="' + W + '" stroke="#C2CED8" stroke-width=".5"/>' + '<text x="2" y="' + (Y(b) - 2) + '" font-size="7" fill="#5B6B7A">' + Math.abs(b) + '°' + (b >= 0 ? 'N' : 'S') + '</text>';
    var b0 = P[0], nmax = P[0].n, s = '', t = '', pts = '';
    P.slice(1).forEach(function (p) { s += '<line x1="' + X(b0.lo) + '" y1="' + Y(b0.la) + '" x2="' + X(p.lo) + '" y2="' + Y(p.la) + '" stroke="#1B6FD1" stroke-width=".8" opacity=".45"/>'; });
    P.slice().reverse().forEach(function (p, i) {
      var r = (2 + 6 * Math.sqrt(p.n / nmax)).toFixed(1);
      pts += '<a href="' + SITE + '#aeroport=' + encodeURIComponent(p.c) + '"><circle cx="' + X(p.lo) + '" cy="' + Y(p.la) + '" r="' + r + '" fill="' + (p === b0 ? '#C2187A' : '#1B6FD1') + '" stroke="#fff" stroke-width="1"><title>' + E(p.c + ' ' + (p.v || '') + ' : ' + p.n + ' vols') + '</title></circle></a>';
    });
    P.slice(0, 10).forEach(function (p) { t += '<text x="' + (+X(p.lo) + 6) + '" y="' + (+Y(p.la) - 4) + '" font-size="9" font-weight="700" fill="#13202B" stroke="#fff" stroke-width="2" paint-order="stroke">' + E(p.c) + '</text>'; });
    return '<p style="margin:10px 0 4px"><b>🗺️ Carte de ses aéroports</b> <span class="fv-note">(' + P.length + (x.ap > P.length ? ' principaux sur ' + x.ap : '') + ' ; en rose, celui où il va le plus : ' + E(b0.c) + ')</span></p><svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;background:#F4F8FB;border:1px solid #C2CED8;border-radius:10px" role="img" aria-label="Carte des aéroports visités par l’avion">' + g + s + pts + t + '</svg>';
  }
  function htmlVie(im, V) {
    if (!V) return '';
    var tot = 0, prem = '', M = {}; V.forEach(function (y) { tot += y.jours; if (y.premier && !prem) prem = y.premier; for (var k in y.mois) M[k] = y.mois[k]; });
    if (!tot) return '<p class="fv-note">Pas encore de jour de vol de ' + E(im) + ' dans l’index de nos archives (depuis février 2023).</p>';
    var K = []; V.forEach(function (y) { for (var m = 1; m <= 12; m++) { var k = y.an + '-' + ('0' + m).slice(-2); if (y.an === '2023' && m < 2) continue; K.push(k); } });
    var W = 300, H = 56, bw = W / K.length, h = '<svg viewBox="0 0 ' + W + ' ' + (H + 12) + '" style="width:100%;height:auto;display:block" role="img" aria-label="Jours de vol par mois depuis 2023">';
    K.forEach(function (k, i) { var v = M[k] || 0, hh = Math.round(H * v / 31); if (v) h += '<rect x="' + (i * bw + 0.4).toFixed(1) + '" y="' + (H - hh) + '" width="' + Math.max(1, bw - 0.8).toFixed(1) + '" height="' + hh + '" fill="#1B6FD1"><title>' + k + ' : ' + v + ' jour(s)</title></rect>'; if (k.slice(5) === '01' || i === 0) h += '<text x="' + (i * bw).toFixed(1) + '" y="' + (H + 10) + '" font-size="8" fill="currentColor" opacity=".7">' + k.slice(0, 4) + '</text>'; });
    h += '</svg>';
    var P = prem.split('-');
    return '<div class="fv-vie"><p><b>Vu en vol ' + tot.toLocaleString('fr-FR') + ' jours</b> depuis le ' + (+P[2]) + '/' + P[1] + '/' + P[0] + ' : ' + V.filter(function (y) { return y.jours; }).map(function (y) { return y.an + ' : ' + y.jours + ' j'; }).join(' · ') + '</p>' + h + '<p class="fv-note">Jours de vol par mois (index de nos archives ADS-B ; un avion mal capté peut manquer certains jours).</p>' + htmlVieDetail(V.detail) + '</div>';
  }
  var LIGNES = null;
  function lignes() {
    return LIGNES = LIGNES || Promise.all([json(BASE + 'data/lignes/top300.json'), json(BASE + 'data/lignes/p/index-30j.json')]).then(function (r) {
      var o = {};
      ((r[1] && r[1].lignes) || []).forEach(function (l) { o[l[0] + '-' + l[1]] = { n: l[4], j: l[5], min: l[8] || null }; });
      ((r[0] && r[0].lignes) || []).forEach(function (l) { o[l.a + '-' + l.b] = { n: l.n, j: l.j, min: l.min, ab: l.min_ab, ba: l.min_ba, rang: l.r }; });
      return o;
    });
  }
  function ligneMoy(L, a, b) { var k = [a, b].sort().join('-'), x = L[k]; if (!x) return null; var sensAB = a < b; return { min: (sensAB ? x.ab : x.ba) || x.min, j: x.j, rang: x.rang, n: x.n, cle: k }; }
  /* trace depuis le décollage : branche « traces » (toutes les 10 min : minute, lat, lon, altitude ft, vitesse kt, indicatif) */
  function traceRobot(hex, cs) {
    var J = [new Date(Date.now() - 864e5), new Date()].map(function (d) { return d.toISOString().slice(0, 10); }), P = [];
    return Promise.all(J.map(function (j) {
      return gz(RAW + 'traces/' + j + '/h_' + hex.slice(0, 2) + '.json.gz?t=' + Math.floor(Date.now() / 3e5)).then(function (D) {
        var t0 = Date.parse(j + 'T00:00:00Z'); ((D && D[hex]) || []).forEach(function (p) { if (p[1] != null) P.push({ t: t0 + p[0] * 6e4, lat: p[1], lon: p[2], alt: p[3], gs: p[4], cs: p[5] || '' }); });
      });
    })).then(function () {
      P.sort(function (x, y) { return x.t - y.t; });
      var seg = [], fin = Date.now();
      // même indicatif : on remonte jusqu'au changement d'indicatif (les passages du robot peuvent sauter des heures) ; sans indicatif : trou de 45 min maximum
      for (var i = P.length - 1; i >= 0; i--) { if (cs && P[i].cs && P[i].cs !== cs) break; if (fin - P[i].t > (cs && P[i].cs ? 14 * 3600e3 : 45 * 6e4)) break; if (seg.length && P[i].alt != null && P[i].alt < 300 && seg[0].alt != null && seg[0].alt < 300 && fin - P[i].t > 30 * 6e4) break; seg.unshift(P[i]); fin = P[i].t; }
      return seg;
    });
  }
  /* échantillons vus en direct (altitude, vitesse), pour compléter le graphique entre deux positions du robot */
  var VU = {};
  function echantillonner(L) {
    var now = Date.now();
    (L || []).forEach(function (a) {
      var h = String(a.hex || '').toLowerCase(); if (!h || a._monde) return;
      var v = VU[h] || (VU[h] = []), z = v[v.length - 1], alt = a.alt_baro === 'ground' ? 0 : (typeof a.alt_baro === 'number' ? a.alt_baro : null);
      if (alt == null && typeof a.gs !== 'number') return;
      if (z && now - z.t < 4000) return;
      v.push({ t: now - 1000 * (+a.seen_pos || 0), lat: a.lat, lon: a.lon, alt: alt, gs: typeof a.gs === 'number' ? a.gs : null, cs: String(a.flight || '').trim() });
      if (v.length > 900) v.shift();
    });
    for (var k in VU) if (now - VU[k][VU[k].length - 1].t > 20 * 6e4) delete VU[k];
  }
  var PHOTOS = {};
  function photo(im, hex) {
    var k = im || hex; if (!k) return Promise.resolve(null);
    if (PHOTOS[k]) return PHOTOS[k];
    var wm = !im ? Promise.resolve(null) : fetch('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=categorymembers&gcmtype=file&gcmlimit=8&gcmtitle=' + encodeURIComponent('Category:' + im + ' (aircraft)') + '&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640&iiextmetadatafilter=Artist|LicenseShortName|DateTimeOriginal')
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        var P = d && d.query && d.query.pages; if (!P) return null;
        var L = Object.keys(P).map(function (x) { return P[x]; }).filter(function (p) { var i = (p.imageinfo || [])[0]; return i && /jpeg|png|webp/.test(i.mime || '') && i.thumburl; });
        if (!L.length) return null;
        var v = function (p, n) { var t = document.createElement('div'); t.innerHTML = String((((p.imageinfo[0].extmetadata || {})[n]) || {}).value || ''); return (t.textContent || '').replace(/\s+/g, ' ').trim(); };
        L.sort(function (a, b) { return v(b, 'DateTimeOriginal').localeCompare(v(a, 'DateTimeOriginal')); });
        var i = L[0].imageinfo[0];
        return { src: i.thumburl, page: i.descriptionurl, auteur: v(L[0], 'Artist').slice(0, 80), licence: v(L[0], 'LicenseShortName'), site: 'Wikimedia Commons' };
      }).catch(function () { return null; });
    return PHOTOS[k] = wm.then(function (p) {
      if (p || !hex) return p;
      // Planespotters : vignette affichée telle quelle, avec le nom du photographe et le lien vers la photo (conditions du site)
      return fetch('https://api.planespotters.net/pub/photos/hex/' + encodeURIComponent(hex)).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        var x = d && d.photos && d.photos[0]; if (!x || !x.link) return null;
        var t = x.thumbnail_large || x.thumbnail; if (!t || !t.src) return null;
        return { src: t.src, page: x.link, auteur: x.photographer || '', licence: '', site: 'Planespotters.net', copyright: true };
      }).catch(function () { return null; });
    });
  }
  var SILH = '<svg viewBox="0 0 240 90" role="img" aria-label="Silhouette d’avion de ligne" style="width:100%;max-height:110px;display:block"><rect width="240" height="90" rx="12" fill="#E6EEF4"/><path fill="#9AAEBF" d="M30 47c0-3 3-5 7-5h118l26-25h13l-14 25h28c7 0 12 2 12 5s-5 5-12 5h-28l14 25h-13l-26-25H37c-4 0-7-2-7-5z"/><path fill="#9AAEBF" d="M34 42l-8-14h9l12 14zM34 52l-8 14h9l12-14z"/></svg>';

  /* ---------------- styles ---------------- */
  var CSS = [
    '.fv{font-size:.95rem;line-height:1.35}',
    '.fv-h{position:sticky;top:0;z-index:2;background:var(--surface,#fff);display:flex;gap:10px;align-items:flex-start;padding:12px 0 8px;border-bottom:1px solid var(--line,#D5DEE5)}',
    '.fv-h .fv-t{flex:1;min-width:0}.fv-h h3{margin:0;font-size:1.25rem;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}',
    '.fv-h h3 .fv-num{font-size:.95rem;font-weight:600;color:var(--muted,#5B6B7A)}',
    '.fv-h .fv-cie{font-weight:600}.fv-h small{display:block;color:var(--muted,#5B6B7A);font-size:.85rem}',
    '.fv-x{flex:none;width:44px;height:44px;border-radius:22px;border:1px solid var(--line,#D5DEE5);background:var(--paper,#EEF2F4);color:inherit;font-size:1.2rem;cursor:pointer}',
    '.fv-ty{display:inline-block;padding:1px 7px;border-radius:6px;background:#13202B;color:#fff;font-size:.8rem;font-weight:700;vertical-align:middle}',
    '.fv-sec{border:1px solid var(--line,#D5DEE5);border-radius:14px;padding:10px 12px;margin:10px 0;background:var(--surface,#fff)}',
    '.fv-sec>h4{margin:0 0 6px;font-size:.78rem;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#5B6B7A)}',
    '.fv-rt{display:grid;grid-template-columns:1fr auto 1fr;gap:6px;align-items:start}',
    '.fv-ap b{display:block;font-size:1.6rem;line-height:1.1;letter-spacing:.02em}.fv-ap span{display:block;font-size:.88rem;overflow-wrap:anywhere}.fv-ap small{display:block;color:var(--muted,#5B6B7A);font-size:.78rem}',
    '.fv-ap.ar{text-align:right}.fv-fl{font-size:1.4rem;padding-top:4px;color:var(--muted,#5B6B7A)}',
    '.fv-est{display:inline-block;margin-top:2px;padding:0 6px;border-radius:6px;background:#FFF1C9;color:#6A4A00;font-size:.75rem;font-weight:700}',
    '.fv-bar{position:relative;height:10px;border-radius:5px;background:var(--paper,#E6EEF4);margin:12px 0 6px;overflow:visible}',
    '.fv-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:5px;background:#1B6FD1}',
    '.fv-bar em{position:absolute;top:50%;width:22px;height:22px;margin:-11px 0 0 -11px;font-style:normal;font-size:16px;line-height:22px;text-align:center;transform:rotate(90deg)}',
    '.fv-km{display:flex;justify-content:space-between;gap:8px;font-size:.88rem;flex-wrap:wrap}',
    '.fv-g{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;margin-top:8px}',
    '.fv-g div{min-width:0}.fv-g small{display:block;color:var(--muted,#5B6B7A);font-size:.76rem;font-weight:400}.fv-g b{font-weight:600;overflow-wrap:anywhere}',
    '.fv-ph figure{margin:8px 0 0}.fv-ph img{width:100%;max-height:220px;object-fit:cover;border-radius:12px;display:block;background:#1B2A38}.fv-ph figcaption{font-size:.75rem;color:var(--muted,#5B6B7A);margin-top:4px}',
    '.fv-gr svg{width:100%;height:auto;display:block;touch-action:pan-y}.fv-gr .fv-tt{font-size:.85rem;min-height:1.3em;margin:4px 0 0}',
    '.fv-vols{width:100%;border-collapse:collapse;font-size:.88rem;table-layout:fixed}.fv-vols td{padding:6px 4px 6px 0;border-top:1px solid var(--line,#E3EAF0);vertical-align:top}.fv-vols td:first-child{width:24%}.fv-vols td:last-child{width:26%;text-align:right}',
    '.fv-liens{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}',
    '.fv-liens a,.fv-liens button{flex:1 1 150px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;text-align:center;border-radius:12px;border:0;background:var(--sign,#FFC72C);color:#13202B;font:inherit;font-weight:700;text-decoration:none;padding:8px 10px;cursor:pointer}',
    '.fv-liens .fv-2{background:var(--paper,#EEF2F4);color:inherit;border:1px solid var(--line,#D5DEE5)}',
    '.fv-sq{color:#C2187A;font-weight:700}.fv-note{font-size:.78rem;color:var(--muted,#5B6B7A)}',
    '.fv-etq{min-height:44px}'
  ].join('\n');
  function styles() { if (document.getElementById('fv-css')) return; var s = document.createElement('style'); s.id = 'fv-css'; s.textContent = CSS; document.head.appendChild(s); }

  /* ---------------- graphique altitude + vitesse (deux petits graphiques, même axe du temps) ---------------- */
  function graphique(P, tz) {
    P = P.filter(function (p) { return p.alt != null || p.gs != null; });
    if (P.length < 2) return '<p class="fv-note">Pas encore assez de positions pour tracer la courbe (elles s’ajoutent toutes les 10 minutes par le robot du site, et à chaque mise à jour tant que la carte reste ouverte).</p>';
    var W = 340, H = 92, gx = 40, gr = 8, t0 = P[0].t, t1 = P[P.length - 1].t; if (t1 - t0 < 6e4) t1 = t0 + 6e4;
    var X = function (t) { return gx + (W - gx - gr) * (t - t0) / (t1 - t0); };
    function un(cle, conv, unite, coul, titre) {
      var V = P.filter(function (p) { return p[cle] != null; }); if (V.length < 2) return '';
      var max = Math.max.apply(null, V.map(function (p) { return conv(p[cle]); })); var pas = max > 9000 ? 3000 : max > 3000 ? 1000 : max > 600 ? 200 : 100; max = Math.max(pas, Math.ceil(max / pas) * pas);
      var Y = function (v) { return 8 + (H - 22) * (1 - conv(v) / max); };
      // trou de plus de 30 min (aucune antenne, au-dessus d'un océan…) : la courbe s'interrompt, un pointillé relie les deux bouts
      var d = '', trous = '';
      V.forEach(function (p, i) { var q = V[i - 1], xy = X(p.t).toFixed(1) + ' ' + Y(p[cle]).toFixed(1); if (q && p.t - q.t > 30 * 6e4) { trous += 'M' + X(q.t).toFixed(1) + ' ' + Y(q[cle]).toFixed(1) + 'L' + xy; d += 'M' + xy; } else d += (i ? 'L' : 'M') + xy; });
      var aire = cle === 'alt' && !trous ? '<path d="' + d + 'L' + X(V[V.length - 1].t).toFixed(1) + ' ' + (H - 14) + 'L' + X(V[0].t).toFixed(1) + ' ' + (H - 14) + 'Z" fill="' + coul + '" opacity=".14"/>' : '';
      var grille = [0, max / 2, max].map(function (v) { var y = 8 + (H - 22) * (1 - v / max); return '<line x1="' + gx + '" x2="' + (W - gr) + '" y1="' + y + '" y2="' + y + '" stroke="#9AA8B5" stroke-opacity=".35" stroke-width="1"/><text x="' + (gx - 4) + '" y="' + (y + 3.5) + '" text-anchor="end" font-size="10" fill="currentColor" opacity=".7">' + nf(v) + '</text>'; }).join('');
      var hs = [t0, (t0 + t1) / 2, t1].map(function (t, i) { return '<text x="' + X(t) + '" y="' + (H - 2) + '" text-anchor="' + ['start', 'middle', 'end'][i] + '" font-size="10" fill="currentColor" opacity=".7">' + heure(t, tz).replace('\u00a0h\u00a0', ':') + '</text>'; }).join('');
      return '<div class="fv-gr1"><div style="font-weight:600;font-size:.85rem">' + titre + ' <span class="fv-note">(' + unite + ')</span></div><svg viewBox="0 0 ' + W + ' ' + H + '" data-cle="' + cle + '" aria-label="' + E(titre) + ' depuis le décollage">' + grille + aire + (trous ? '<path d="' + trous + '" fill="none" stroke="' + coul + '" stroke-width="1.5" stroke-dasharray="3 4" opacity=".7"/>' : '') + '<path d="' + d + '" fill="none" stroke="' + coul + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' + hs + '<line class="fv-cx" x1="0" x2="0" y1="6" y2="' + (H - 14) + '" stroke="#13202B" stroke-width="1" opacity="0"/><circle class="fv-pt" r="4" fill="' + coul + '" stroke="#fff" stroke-width="2" opacity="0"/></svg></div>';
    }
    return un('alt', function (v) { return v * 0.3048; }, 'm', '#1B6FD1', 'Altitude') + un('gs', function (v) { return v * 1.852; }, 'km/h', '#7A5AE0', 'Vitesse sol') + (P.some(function (p, i) { return i && p.t - P[i - 1].t > 30 * 6e4; }) ? '<p class="fv-note">Pointillés : aucune position reçue pendant ce temps (pas d’antenne ADS-B, au-dessus d’un océan par exemple).</p>' : '') + '<p class="fv-tt" aria-live="polite">Touchez ou survolez une courbe pour lire l’altitude et la vitesse à chaque instant.</p>';
  }
  function brancherGraphique(z, P, tz) {
    var svgs = z.querySelectorAll('svg[data-cle]'); if (!svgs.length) return;
    var t0 = P[0].t, t1 = Math.max(P[P.length - 1].t, t0 + 6e4), W = 340, gx = 40, gr = 8, tt = z.querySelector('.fv-tt');
    function montrer(ev, svg) {
      var r = svg.getBoundingClientRect(), cx = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) / r.width * W;
      var t = t0 + (t1 - t0) * Math.max(0, Math.min(1, (cx - gx) / (W - gx - gr))), m = null, d = 1e15;
      P.forEach(function (p) { var q = Math.abs(p.t - t); if (q < d) { d = q; m = p; } });
      if (!m) return;
      [].forEach.call(svgs, function (s) {
        var cle = s.getAttribute('data-cle'), path = s.querySelectorAll('path'), x = gx + (W - gx - gr) * (m.t - t0) / (t1 - t0);
        var l = s.querySelector('.fv-cx'); l.setAttribute('x1', x); l.setAttribute('x2', x); l.setAttribute('opacity', '.5');
        var c = s.querySelector('.fv-pt'); if (m[cle] != null) { var V = P.filter(function (p) { return p[cle] != null; }); var mx = Math.max.apply(null, V.map(function (p) { return cle === 'alt' ? p.alt * 0.3048 : p.gs * 1.852; })); var pas = mx > 9000 ? 3000 : mx > 3000 ? 1000 : mx > 600 ? 200 : 100; mx = Math.max(pas, Math.ceil(mx / pas) * pas); var v = cle === 'alt' ? m.alt * 0.3048 : m.gs * 1.852; c.setAttribute('cx', x); c.setAttribute('cy', 8 + 70 * (1 - v / mx)); c.setAttribute('opacity', '1'); } else c.setAttribute('opacity', '0');
      });
      if (tt) tt.innerHTML = '<b>' + heure(m.t, tz) + '</b> · ' + (m.alt != null ? (m.alt === 0 ? 'au sol' : nf(m.alt * 0.3048) + ' m (' + nf(m.alt) + ' ft)') : 'altitude —') + ' · ' + (m.gs != null ? nf(m.gs * 1.852) + ' km/h (' + nf(m.gs) + ' kt)' : 'vitesse —');
    }
    [].forEach.call(svgs, function (s) {
      s.addEventListener('mousemove', function (e) { montrer(e, s); });
      s.addEventListener('touchstart', function (e) { montrer(e, s); }, { passive: true });
      s.addEventListener('touchmove', function (e) { montrer(e, s); }, { passive: true });
    });
  }

  /* ---------------- la fiche ---------------- */
  var SQ = { '7500': 'détournement', '7600': 'panne radio', '7700': 'urgence générale', '7000': 'vol à vue (Europe)', '1200': 'vol à vue (Amérique du Nord)', '2000': 'aucun code attribué', '1000': 'code attribué automatiquement (Mode S)' };
  var D = {};   // données par avion (adresse OACI) : im, fiche, route, estime, ligne, vols, trace, photo
  function etat(hex) { return D[hex] || (D[hex] = { t: Date.now() }); }

  function htmlEntete(a, o) {
    var c = cie(a), d = etat(a.hex), im = a.r || d.im || '', ty = a.t || (d.fiche && d.fiche.t) || '';
    return '<div class="fv-h"><div class="fv-t"><h3><span class="fv-cs">' + E(c.cs || im || a.hex) + '</span>' + (c.num ? '<span class="fv-num">vol ' + E(c.num) + '</span>' : '') + (ty ? ' <span class="fv-ty">' + E(ty) + '</span>' : '') + '</h3>'
      + '<small><span class="fv-cie">' + E(c.nom || (d.fiche && d.fiche.op) || 'Compagnie inconnue') + '</span>' + (c.icao ? ' · ' + E(c.icao) + (c.iata ? ' / ' + E(c.iata) : '') : '') + (im ? ' · ' + E(im) : '') + '</small></div>'
      + '<button type="button" class="fv-x" aria-label="Fermer la fiche">✕</button></div>';
  }
  function htmlRoute(a) {
    var d = etat(a.hex), A = d.apt || {}, R = d.route, est = false, dep = null, arr = null;
    function info(p) {
      if (!p) return null;
      var x = A[p.iata] || null;
      return { code: p.iata || p.icao || '?', oaci: p.icao || (x && x[0]) || '', ville: ville(p.ville || (x && x[1]) || p.nom), pays: p.pays || (x && x[2]) || '', lat: isFinite(p.lat) && p.lat ? p.lat : x && x[3], lon: isFinite(p.lon) && p.lon ? p.lon : x && x[4], tz: (x && x[5]) || '' };
    }
    if (R && R.ap) { dep = info(R.ap[0]); arr = info(R.ap[R.ap.length - 1]); }
    else if (d.estime) {
      dep = info(d.estime.dep); est = true;
      // un avion qui descend tout près de l'aéroport « de départ » estimé y arrive sans doute : estimation écartée
      var vz0 = typeof a.baro_rate === 'number' ? a.baro_rate : a.geom_rate;
      if (dep && dep.lat != null && ortho(dep.lat, dep.lon, a.lat, a.lon) < 60 && typeof vz0 === 'number' && vz0 < -300) dep = null;
    }
    var arrEst = false;
    if (!R && d.apt && a.alt_baro !== 'ground' && typeof a.alt_baro === 'number' && a.alt_baro < 13000 && typeof a.track === 'number') {
      // en approche (bas et en descente) : l'aéroport le plus proche droit devant est l'arrivée probable
      var vz1 = typeof a.baro_rate === 'number' ? a.baro_rate : a.geom_rate;
      if (typeof vz1 === 'number' && vz1 < -300) {
        var best = null, bd = 70;
        for (var k in d.apt) {
          var v = d.apt[k]; if (Math.abs(v[3] - a.lat) > 0.8 || Math.abs(v[4] - a.lon) > 1.2 || !v[6]) continue;
          var dk = ortho(a.lat, a.lon, v[3], v[4]); if (dk > bd) continue;
          var y = Math.sin((v[4] - a.lon) * Math.PI / 180) * Math.cos(v[3] * Math.PI / 180), xx = Math.cos(a.lat * Math.PI / 180) * Math.sin(v[3] * Math.PI / 180) - Math.sin(a.lat * Math.PI / 180) * Math.cos(v[3] * Math.PI / 180) * Math.cos((v[4] - a.lon) * Math.PI / 180);
          var cap = (Math.atan2(y, xx) * 180 / Math.PI + 360) % 360, ec = Math.abs(((cap - a.track) + 540) % 360 - 180);
          if (ec < 50 || dk < 12) { bd = dk; best = k; }
        }
        if (best) { arr = info({ iata: best }); arrEst = true; }
      }
    }
    if (!dep && arr) dep = null;
    if (!dep && !arr && d.route === undefined) return '<div class="fv-sec"><h4>Départ → arrivée</h4><p class="fv-note">Recherche de la ligne de ce vol…</p></div>';
    if (!dep && !arr) return '<div class="fv-sec"><h4>Départ → arrivée</h4><p>Départ et arrivée non connus pour ce vol.</p><p class="fv-note">' + (Date.now() - ROUTE_ERR < 60000 ? 'La base ouverte des routes (ADSB.lol / Virtual Radar Server) ne répond pas pour le moment, et nos archives ne suffisent pas à les estimer. Nouvel essai à la prochaine ouverture de la fiche.' : 'Ni la base ouverte des routes (ADSB.lol / Virtual Radar Server) ni nos archives ne permettent de les retrouver : indicatif absent de la base (vol privé, charter, numéro récent) ou positions encore trop rares.') + '</p></div>';
    var now = Date.now(), h = '';
    function bloc(p, cote, etiq) {
      if (!p) return '<div class="fv-ap' + cote + '"><b>?</b><span>' + (cote ? 'destination inconnue' : 'provenance inconnue') + '</span><small>pas dans la base des routes</small></div>';
      return '<div class="fv-ap' + cote + '"><b>' + (/^[A-Z0-9]{3}$/.test(p.code) ? '<a href="' + SITE + '#aeroport=' + E(p.code) + '" title="Fiche complète de l’aéroport" style="color:inherit">' + E(p.code) + '</a>' : E(p.code)) + '</b><span>' + E(p.ville) + (p.pays ? ' ' + drapeau(p.pays) : '') + '</span><small>' + E(p.oaci) + (p.tz ? ' · ' + E(decalage(p.tz)) + ' · <span style="white-space:nowrap">' + heure(now, p.tz) + ' locale</span>' : '') + '</small>' + (etiq ? '<span class="fv-est">' + etiq + '</span>' : '') + '</div>';
    }
    h += '<div class="fv-rt">' + bloc(dep, '', est ? 'estimé' : (R && !R.plausible ? 'à confirmer' : '')) + '<div class="fv-fl" aria-hidden="true">✈</div>' + bloc(arr, ' ar', arrEst ? 'estimé (en approche)' : '') + '</div>';
    var tot = dep && arr && dep.lat != null && arr.lat != null ? ortho(dep.lat, dep.lon, arr.lat, arr.lon) : null;
    var fait = dep && dep.lat != null ? ortho(dep.lat, dep.lon, a.lat, a.lon) : null, reste = arr && arr.lat != null ? ortho(a.lat, a.lon, arr.lat, arr.lon) : null;
    var sol = a.alt_baro === 'ground';
    if (tot != null && fait != null && reste != null) {
      var pc = Math.max(0, Math.min(1, fait / (fait + reste)));
      if (sol && reste < 8) pc = 1; if (sol && fait < 8) pc = 0;
      h += '<div class="fv-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pc * 100) + '" aria-label="Avancement du vol"><i style="width:' + (pc * 100).toFixed(1) + '%"></i><em style="left:' + (pc * 100).toFixed(1) + '%">✈</em></div>'
        + '<div class="fv-km"><span><b>' + nf(fait) + ' km</b> parcourus</span><span>' + Math.round(pc * 100) + ' %</span><span><b>' + nf(reste) + ' km</b> restants</span></div>';
    } else if (fait != null) {
      h += '<div class="fv-km" style="margin-top:8px"><span><b>' + nf(fait) + ' km</b> depuis ' + E(dep.code) + ' (à vol d’oiseau)</span></div>';
    }
    var G = [];
    if (tot != null) G.push(['Distance orthodromique', nf(tot) + ' km <small style="display:inline">(' + nf(tot / 1.852) + ' NM)</small>']);
    var tk = d.decollage;
    var dz = (dep && dep.tz) || '', dv = dep ? dep.ville : '';
    if (tk && tk.approx) G.push(['Première position du vol', heure(tk.t, dz) + (dz ? ' <small style="display:inline">heure de ' + E(dv) + '</small>' : '') + '<small>' + (tk.alt ? 'déjà à ' + nf(tk.alt * 0.3048) + ' m : ' : '') + 'décollage plus tôt, non capté</small>']);
    else G.push(['Décollage observé', tk ? heure(tk.t, dz) + (dz ? ' <small style="display:inline">heure de ' + E(dv) + '</small>' : '') : '<span class="fv-note">non observé</span>']);
    if (arr && reste != null && !sol && typeof a.gs === 'number' && a.gs > 80) {
      var min = reste / (a.gs * 1.852) * 60 + (reste > 60 ? 12 : 4);
      G.push(['Arrivée estimée', heure(now + min * 6e4, arr.tz) + (arr.tz ? ' <small style="display:inline">heure de ' + E(arr.ville) + '</small>' : '') + '<small>dans ≈ ' + duree(min) + ' (calculée)</small>']);
    } else if (arr && sol && reste != null && reste < 8) G.push(['Arrivée', 'arrivé, au sol à ' + E(arr.ville)]);
    if (tk && !sol) G.push(['En vol depuis', duree((now - tk.t) / 6e4) + (tk.approx ? ' <small style="display:inline">au moins</small>' : '')]);
    if (dep && arr) {
      var lm = d.ligne;
      G.push(['Temps de vol moyen', lm === undefined ? '<span class="fv-note">calcul…</span>' : lm && lm.min ? duree(lm.min) + '<small>' + E(dep.code) + ' → ' + E(arr.code) + ', vols observés dans nos archives sur 30 jours' + (lm.j ? ' (' + nf(lm.j, 1) + ' vols/jour, les deux sens' + (lm.rang ? ', ' + lm.rang + '<sup>e</sup> ligne mondiale' : '') + ')' : '') + '</small>' : '<span class="fv-note">pas assez de vols de cette ligne dans nos archives des 30 derniers jours</span>']);
    }
    h += '<div class="fv-g">' + G.map(function (x) { return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div>';
    var src = R ? 'Ligne d’après la base ouverte des routes par indicatif (ADSB.lol, données Virtual Radar Server CC0)' + (R.plausible ? '' : ' : à confirmer, la position ne colle pas tout à fait') + '.' : [dep && est && d.estime ? 'Départ estimé d’après nos archives (' + E(d.estime.comment) + ')' : '', arrEst ? 'arrivée estimée : aéroport le plus proche droit devant, l’avion descend' : ''].filter(Boolean).join(' ; ') + ' : la base ouverte des routes ne connaît pas ce vol.';
    var csH = String(a.flight || '').trim();   // 02/01/2027 : « Mon avion est-il à l'heure d'habitude ? » (site-v97)
    if (dep && arr) h += '<div class="fv-liens" style="margin:8px 0 0"><a class="fv-2" href="' + SITE + '#top-lignes?l=' + encodeURIComponent([dep.code, arr.code].sort().join('-')) + '">📊 Cette ligne dans nos archives</a>'
      + (/^[A-Z]{3}\d[A-Z0-9]{0,5}$/.test(csH) ? ' <a class="fv-2" href="' + SITE + '#habitude=' + encodeURIComponent(csH) + '">🕒 Ce vol d’habitude</a>' : '') + '</div>';
    // 29/12 (séance 2) : fiches aéroport complètes (météo, mouvements, gros porteurs, pistes, en direct)
    var fa = [dep, arr].filter(function (p) { return p && /^[A-Z0-9]{3}$/.test(p.code); });
    if (fa.length) h += '<div class="fv-liens" style="margin:6px 0 0">' + fa.map(function (p) { return '<a class="fv-2" href="' + SITE + '#aeroport=' + E(p.code) + '">🛬 Fiche aéroport ' + E(p.code) + '</a>'; }).join(' ') + '</div>';
    return '<div class="fv-sec fv-route"><h4>Départ → arrivée</h4>' + h + '<p class="fv-note">' + src + '</p></div>';
  }
  function htmlAppareil(a) {
    var d = etat(a.hex), f = d.fiche || {}, im = a.r || d.im || '', paysN = (g.CRFlux && CRFlux.pays ? CRFlux.pays(a) : '') || '', iso = isoPays(paysN);
    var pv = f.wd && f.wd.pv ? String(f.wd.pv) : '', an = f.anr || (pv ? pv.slice(0, 4) : '') || a.year || '';
    var age = an && /^\d{4}/.test(String(an)) ? new Date().getFullYear() - +String(an).slice(0, 4) : null;
    if (pv && /^\d{4}-\d\d-\d\d/.test(pv)) age = Math.floor((Date.now() - Date.parse(pv.slice(0, 10))) / (365.25 * 864e5));
    var G = [
      ['Type', E([a.desc || f.nt || (f.fab ? f.fab + ' ' + (a.t || f.t || '') : ''), f.mod ? 'version ' + f.mod : ''].filter(Boolean).join(' · ') || a.t || 'inconnu') + (a.t ? ' <small style="display:inline">(' + E(a.t) + ')</small>' : '')],
      ['Immatriculation', im ? E(im) : '<span class="fv-note">non transmise</span>'],
      ['Pays d’immatriculation', paysN ? (drapeau(iso) ? drapeau(iso) + ' ' : '') + E(paysN) : '—'],
      ['Numéro de série', f.msn ? E(f.msn) : '<span class="fv-note">non connu</span>'],
      ['Âge', age != null ? age + ' an' + (age > 1 ? 's' : '') + '<small>' + (pv && /^\d{4}-\d\d-\d\d/.test(pv) ? 'premier vol le ' + pv.slice(8, 10) + '/' + pv.slice(5, 7) + '/' + pv.slice(0, 4) + ' (Wikidata)' : 'construit en ' + E(an)) + '</small>' : '<span class="fv-note">non connu</span>'],
      ['Exploitant', E(cie(a).nom || f.op || a.ownOp || '—')]
    ];
    var rr = rare(a); if (rr) G.unshift(['✨ Avion rare', 'type vu seulement ' + rr[1] + ' jour' + (rr[1] > 1 ? 's' : '') + ' sur les ' + (RARES_J || 60) + ' derniers<small>dans nos archives ADS-B</small>']);
    return '<div class="fv-sec"><h4>Appareil</h4><div class="fv-ph"></div><div class="fv-g">' + G.map(function (x) { return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div></div>';
  }
  function htmlPosition(a) {
    var h = a.alt_baro, gs = a.gs, vz = typeof a.baro_rate === 'number' ? a.baro_rate : a.geom_rate, G = [];
    G.push(['Altitude baro', h === 'ground' ? 'au sol' : typeof h === 'number' ? nf(h * 0.3048) + ' m<small>' + nf(h) + ' ft</small>' : '—']);
    G.push(['Altitude GPS', typeof a.alt_geom === 'number' ? nf(a.alt_geom * 0.3048) + ' m<small>' + nf(a.alt_geom) + ' ft</small>' : '—']);
    G.push(['Vitesse sol', typeof gs === 'number' ? nf(gs * 1.852) + ' km/h<small>' + nf(gs) + ' kt</small>' : '—']);
    G.push(['Vitesse verticale', typeof vz === 'number' ? (Math.abs(vz) < 100 ? 'en palier' : (vz > 0 ? '↗ monte ' : '↘ descend ') + nf(Math.abs(vz) * 0.00508, 1) + ' m/s') + (Math.abs(vz) >= 100 ? '<small>' + nf(Math.abs(vz)) + ' ft/min</small>' : '') : '—']);
    if (typeof a.track === 'number' && g.CRFlux) { var k = CRFlux.cardinal(a.track); G.push(['Cap', nf(a.track) + '° ' + k.court + '<small>vers ' + (/^[eo]/.test(k.long) ? 'l’' : 'le ') + k.long + '</small>']); } else G.push(['Cap', '—']);
    G.push(['Squawk', a.squawk ? (/^7[567]00$/.test(a.squawk) ? '<span class="fv-sq">' + E(a.squawk) + ' · ' + SQ[a.squawk] + '</span>' : E(a.squawk) + (SQ[a.squawk] ? '<small>' + SQ[a.squawk] + '</small>' : '')) : '—']);
    G.push(['Latitude', a.lat.toFixed(4) + '°']); G.push(['Longitude', a.lon.toFixed(4) + '°']);
    G.push(['Code ICAO 24 bits', E(String(a.hex || '').toUpperCase())]);
    var age = Math.round((Date.now() - (a._t || Date.now())) / 1000);
    G.push(['Position reçue', 'il y a ' + age + ' s' + (a._monde ? '<small>photographie mondiale</small>' : '')]);
    return '<div class="fv-sec fv-pos"><h4>Position en direct</h4><div class="fv-g">' + G.map(function (x) { return '<div><small>' + x[0] + '</small><b>' + x[1] + '</b></div>'; }).join('') + '</div>'
      + '<p class="fv-note">Région d’information de vol (FIR) : non affichée, aucune source ouverte simple ne la fournit avec la position.</p></div>';
  }
  function htmlVols(a) {
    var d = etat(a.hex), im = a.r || d.im || '', V = d.vols, A = d.apt || {};
    var lien = '<div class="fv-liens"><a href="' + SITE + '#avion=' + encodeURIComponent(im || a.hex) + '" class="fv-hist">📚 Tout l’historique de l’appareil</a><button type="button" class="fv-2 fv-traj">🧭 Voir le trajet</button></div>';
    var corps;
    if (!im) corps = '<p class="fv-note">Immatriculation inconnue : l’historique se cherche par l’adresse OACI.</p>';
    else if (V === undefined) corps = '<p class="fv-note">Lecture des derniers vols…</p>';
    else if (!V.length) corps = '<p class="fv-note">Aucun vol de ' + E(im) + ' dans nos archives des deux derniers mois (elles ont environ deux jours de retard).</p>';
    else corps = '<table class="fv-vols">' + V.map(function (v) {
      var dv = function (c) { return c ? '<b>' + E(c) + '</b>' + (A[c] ? ' <span class="fv-note">' + E(ville(A[c][1])) + '</span>' : '') : '?'; };
      return '<tr><td>' + E(v.j.slice(8, 10) + '/' + v.j.slice(5, 7)) + '<br><span class="fv-note">' + ('0' + Math.floor(v.h / 60)).slice(-2) + ':' + ('0' + v.h % 60).slice(-2) + ' UTC</span></td><td>' + dv(v.de) + ' → ' + dv(v.a) + '</td><td>' + E(v.cs || '') + '<br><span class="fv-note">' + duree(v.d) + '</span></td></tr>';
    }).join('') + '</table>';
    var vie = im ? '<h4 style="margin-top:12px">📅 Sa vie dans nos archives depuis 2023</h4><div class="fv-viez">' + (d.vie !== undefined ? htmlVie(im, d.vie) : '<p class="fv-note">Lecture de l’index des jours de vol…</p>') + '</div>' : '';
    return '<div class="fv-sec fv-vl"><h4>Derniers vols de l’appareil</h4>' + corps + vie + lien + '<p class="fv-note">Historique complet (toutes les années depuis 2023) : archives ADS-B de Cotes & Routes (ADSB.lol, ODbL 1.0).</p></div>';
  }
  function htmlGraph(a) {
    var d = etat(a.hex), P = pointsGraph(a), tz = '';
    return '<div class="fv-sec fv-gr"><h4>Altitude et vitesse depuis le décollage</h4>' + graphique(P, tz) + '</div>';
  }
  function pointsGraph(a) {
    var d = etat(a.hex), cs = String(a.flight || '').trim(), P = (d.trace || []).slice();
    var dern = P.length ? P[P.length - 1].t : 0;
    (VU[a.hex] || []).forEach(function (p) { if (p.t > dern && (!cs || !p.cs || p.cs === cs)) P.push(p); });
    return P;
  }

  /* remplir(box, a, opts) : opts = { cur(): avion à jour ou null si la fiche est fermée, fermer(), trajet(), suivre: {etat(), basculer()} } */
  function remplir(box, a, o) {
    styles(); o = o || {};
    var hex = a.hex = String(a.hex || '').toLowerCase(), d = etat(hex);
    if (o.maj && box._fvHex === hex) { majDirect(box, a); return; }
    box._fvHex = hex; box._fvO = o;
    box.classList.add('fv');
    box.innerHTML = htmlEntete(a, o) + '<div class="fv-zr">' + htmlRoute(a) + '</div><div class="fv-za">' + htmlAppareil(a) + '</div><div class="fv-zp">' + htmlPosition(a) + '</div><div class="fv-zg">' + htmlGraph(a) + '</div><div class="fv-zv">' + htmlVols(a) + '</div>'
      + (o.suivre ? '<div class="fv-liens"><button type="button" class="fv-2 fv-suiv">' + (o.suivre.etat() ? '⏸ Ne plus suivre' : '🎯 Suivre cet avion') + '</button></div>' : '')
      + '<p class="fv-note fv-tr"></p><p class="fv-note">Positions ADS-B en direct (réseau communautaire, usage personnel). Aviation militaire écartée. Aucune donnée ni photo de Flightradar24.</p>';
    brancher(box, a, o);
    var cur = function () { return box._fvHex === hex && (!o.cur || o.cur()) ? ((o.cur && o.cur()) || a) : null; };
    var re = function (zone) { var x = cur(); if (!x) return; var z = box.querySelector('.fv-z' + zone); if (!z) return; z.innerHTML = zone === 'r' ? htmlRoute(x) : zone === 'a' ? htmlAppareil(x) : zone === 'g' ? htmlGraph(x) : zone === 'v' ? htmlVols(x) : htmlPosition(x); if (zone === 'a') montrerPhoto(); if (zone === 'g') brancherG(); if (zone === 'v') brancher(box, x, o); };
    function brancherG() { var z = box.querySelector('.fv-zg'), x = cur(); if (z && x) brancherGraphique(z, pointsGraph(x), ''); }
    function entete() { var x = cur(); if (!x) return; var t = document.createElement('div'); t.innerHTML = htmlEntete(x, o); var h = box.querySelector('.fv-h'); if (h) { h.replaceWith(t.firstChild); brancher(box, x, o); } }
    function montrerPhoto() {
      var z = box.querySelector('.fv-ph'); if (!z) return;
      var p = d.photo, im = a.r || d.im || '';
      if (p === undefined) { z.innerHTML = ''; return; }
      z.innerHTML = p ? '<figure><a href="' + E(p.page) + '" target="_blank" rel="noopener"><img src="' + E(p.src) + '" alt="Photo de ' + E(im || 'l’avion') + '" loading="lazy" referrerpolicy="no-referrer"></a><figcaption>' + (p.copyright ? '© ' + E(p.auteur || 'photographe') + ' · <a href="' + E(p.page) + '" target="_blank" rel="noopener">photo sur Planespotters.net</a>' : 'Photo : ' + E(p.auteur || 'auteur sur Wikimedia Commons') + (p.licence ? ' · ' + E(p.licence) : '') + ' · <a href="' + E(p.page) + '" target="_blank" rel="noopener">Wikimedia Commons</a>') + '</figcaption></figure>'
        : '<figure>' + SILH + '<figcaption>Pas de photo libre de ' + E(im || 'cet avion') + ' : silhouette d’avion de ligne.</figcaption></figure>';
    }
    // 0. immatriculation et derniers vols (servent aussi à estimer le départ)
    var pIm = a.r ? Promise.resolve(a.r) : d.im !== undefined ? Promise.resolve(d.im) : resoudreImmat(hex).catch(function () { return ''; });
    d.pVols = d.pVols || pIm.then(function (im) { return derniersVols(im, 8); }).then(function (V) { d.vols = V; return V; });
    if (!d.pVie) d.pVie = pIm.then(function (im) { return vie(im); }).then(function (V) { d.vie = V; re('v'); }, function (e) { d.vie = null; re('v'); if (g.console) console.warn('vie', e); });
    // 1. aéroports + ligne + estimation
    var cs = String(a.flight || '').trim();
    Promise.all([aeroports(), chargerCies()]).then(function (r) { d.apt = r[0]; entete(); re('r'); re('v'); });
    function pret() { return Promise.all([aeroports(), d.pTrace]); }
    d.pTrace = d.pTrace && d.cs === cs ? d.pTrace : traceRobot(hex, cs).then(function (seg) { d.trace = seg; d.cs = cs; return seg; }, function () { d.trace = []; return []; });
    d.pTrace.then(function (seg) {
      var x = cur(); if (!x) return;
      // décollage : première position enregistrée du vol (près du sol si possible) ; sinon première vue depuis l'ouverture
      var P = pointsGraph(x), p0 = P[0];
      if (p0) {
        var bas = seg.length && p0 === seg[0] && p0.alt != null && p0.alt < 5000 && (!P[1] || P[1].alt == null || P[1].alt >= p0.alt);  // vu par le robot près du sol, en montée
        d.decollage = { t: p0.t, approx: !bas, alt: p0.alt };
      }
      re('g'); re('r');
      var tr = box.querySelector('.fv-tr'); if (tr) tr.textContent = seg.length ? 'Courbe : ' + seg.length + ' position(s) enregistrée(s) par le robot du site (toutes les 10 min) + les positions vues depuis l’ouverture.' : 'Courbe : positions vues depuis l’ouverture de la carte (le robot du site n’a pas encore enregistré ce vol).';
    });
    if (d.route === undefined || d.routeCs !== cs) {
      d.routeCs = cs; d.route = undefined;
      route(a).then(function (R) {
        d.route = R;
        if (R) return lignesPour(R.ap[0].iata, R.ap[R.ap.length - 1].iata);
        // estimation d'après nos archives : 1) trace du robot qui commence près d'un aéroport ; 2) dernière arrivée connue de l'appareil
        return pret().then(function (r) {
          var A = r[0], seg = r[1] || [], p0 = seg[0];
          if (p0 && p0.alt != null && p0.alt < 6000) { var k = aeroportProche(A, p0.lat, p0.lon, 35); if (k) { d.estime = { dep: { iata: k }, comment: 'première position du vol enregistrée près de ' + k }; return; } }
          return (d.pVols || Promise.resolve([])).then(function (V) {
            var v = (V || [])[0];
            // dernière arrivée connue : seulement si elle date de moins de 20 h (nos archives ont environ deux jours de retard)
            var fin = v ? Date.parse(v.j + 'T00:00:00Z') + (v.h + v.d) * 6e4 : 0;
            if (v && v.a && Date.now() - fin < 20 * 3600e3) d.estime = { dep: { iata: v.a }, comment: 'dernière arrivée connue de l’appareil, le ' + v.j.slice(8, 10) + '/' + v.j.slice(5, 7) };
          });
        });
      }).then(function () { re('r'); });
    } else re('r');
    function lignesPour(x, y) { return lignes().then(function (L) { d.ligne = x && y ? ligneMoy(L, x, y) : null; }); }
    // 2. immatriculation, fiche, photo, derniers vols
    pIm.then(function (im) {
      d.im = im || '';
      var x = cur(); if (x && im && !x.r) { x.r = im; entete(); }
      d.pVols.then(function () { re('v'); });
      (d.fiche !== undefined ? Promise.resolve(d.fiche) : ficheBase(im)).then(function (f) { d.fiche = f; re('a'); });
      (d.photo !== undefined ? Promise.resolve(d.photo) : photo(im, hex)).then(function (p) { d.photo = p || null; montrerPhoto(); });
    });
    montrerPhoto();
  }
  function majDirect(box, a) {
    var z = box.querySelector('.fv-zp'); if (z) z.innerHTML = htmlPosition(a);
    var r = box.querySelector('.fv-zr'); if (r && !r.contains(document.activeElement)) r.innerHTML = htmlRoute(a);
    var gz0 = box.querySelector('.fv-zg'), d = etat(a.hex);
    if (gz0 && (!d.gT || Date.now() - d.gT > 20000) && !(gz0.querySelector('.fv-cx') && gz0.querySelector('.fv-cx').getAttribute('opacity') === '.5')) { d.gT = Date.now(); gz0.innerHTML = htmlGraph(a); brancherGraphique(gz0, pointsGraph(a), ''); }
  }
  function brancher(box, a, o) {
    var x = box.querySelector('.fv-x'); if (x) x.onclick = function () { if (o.fermer) o.fermer(); else box.hidden = true; };
    var t = box.querySelector('.fv-traj'); if (t) t.onclick = function () {
      var im = a.r || etat(a.hex).im || '';
      if (o.trajet) { o.trajet(); return; }
      if (g.CRTrajet && CRTrajet.enCours) { if (o.fermer) o.fermer(); CRTrajet.enCours({ hex: a.hex, im: im, cs: String(a.flight || '').trim() }); }
      else location.href = SITE + '#trajet-vol?hex=' + a.hex;
    };
    var s = box.querySelector('.fv-suiv'); if (s && o.suivre) s.onclick = function () { var v = o.suivre.basculer(); this.textContent = v ? '⏸ Ne plus suivre' : '🎯 Suivre cet avion'; };
    var gz0 = box.querySelector('.fv-zg'); if (gz0 && !gz0._b) { gz0._b = 1; brancherGraphique(gz0, pointsGraph(a), ''); }
  }

  chargerRares();
  g.CRFicheVol = { rare: rare, chargerRares: chargerRares, cie: cie, court: court, chargerCies: chargerCies, etiquettesActives: etiquettesActives, basculer: basculer, dessinerEtiquettes: dessinerEtiquettes,
    remplir: remplir, echantillonner: echantillonner, ortho: ortho, decalage: decalage, styles: styles, donnees: D, photo: photo, route: route, derniersVols: derniersVols };
})(typeof self !== 'undefined' ? self : this);
