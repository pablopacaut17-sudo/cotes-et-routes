/* Cotes & Routes : LE TRAJET DÉTAILLÉ DE CHAQUE VOL (design/rejeu.js)
   07/12/2026 : premier rejeu dans « Archives des vols ».
   15/12/2026 (demande de Pablo du 14/12 : « les itinéraires de chaque vol, avec les points cardinaux, la vitesse, l'altitude ») :
   rubrique « Trajet d'un vol » (#trajet-vol) ouverte depuis partout :
     - carte Leaflet + OpenStreetMap (chargée à la demande), aéroports de départ et d'arrivée, tracé coloré selon l'altitude ;
     - rejeu animé (lecture, pause, ×10 / ×60 / ×300, curseur de temps) ;
     - à chaque instant : heure, position, cap en degrés et en points cardinaux, altitude (ft et m), vitesse (kt et km/h),
       vitesse verticale, phase du vol ;
     - profils d'altitude et de vitesse synchronisés avec le curseur ;
     - résumé : distance parcourue, durée, maxima, route directe (orthodromie), pays et grandes villes survolés ;
     - tableau de tous les points.
   Accès : menu (« Trajet d'un vol »), recherche (« trajet AF1234 », « trajectoire F-GKXA », un numéro de vol, une immatriculation),
   carte d'une immatriculation / fiche avion, vols du jour, archives, carte en direct ; lien partageable
   #trajet-vol?im=F-GKXA&j=2026-12-13 ou #trajet-vol?vol=AF1234.
   Données : dépôts publics cotes-et-routes-trajectoires, -2, -3, -4 (120 derniers jours) et cotes-et-routes-traj-AAAA-T (jusqu'en 2026) puis cotes-et-routes-traj-AAAA-MM (à partir de 2027)
   (depuis 2023), écrits par outils/kit-trajectoires/robot.py :
   jours/AAAA-MM-JJ/<2 car. icao24>.json.gz = {icao24: {r, t, v: [[indicatif, [[minute UTC, lat, lon, alt ft, vitesse kt(, cap)], …]], …]}}
   jours/AAAA-MM-JJ/indicatifs.json.gz = {indicatif: [icao24, …]} (depuis le 15/12/2026 ; sinon lecture des 256 morceaux).
   Source : ADSB.lol (ODbL 1.0) ; aviation militaire écartée par le robot. Pays : Natural Earth (domaine public) ;
   villes : GeoNames (CC BY 4.0) → data/trajet/. */
(function () {
  "use strict";
  var DEP = ["", "-2", "-3", "-4"], GH = "https://raw.githubusercontent.com/pablopacaut17-sudo/";
  var IND = GH + "cotes-et-routes/indicatifs/iata.json";
  var MILT = /^(C17|C5M?|C130|C30J|C160|C295|CN35|A400|K35R|K35E|KC10|KC46|E3TF|E3CF|E6|E8|P3|P8|F15|F16|F18|F22|F35|FA18|EUFI|RFAL|MIR2|TOR|HAWK|B52|B1|B2|H60|UH1|V22|CH47|Q4|Q9|MQ9|HRON)$/;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x, d) { return x == null || isNaN(x) ? "–" : (+x).toLocaleString("fr-FR", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
  function hm(min) { var m = Math.round(((min % 1440) + 1440) % 1440); return String(Math.floor(m / 60)).padStart(2, "0") + " h " + String(m % 60).padStart(2, "0") + (min >= 1440 ? " (J+1)" : min < 0 ? " (J-1)" : ""); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function jfr(j) { return j ? new Date(j + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : ""; }
  function decale(j, n) { return iso(new Date(Date.parse(j + "T12:00:00Z") + n * 864e5)); }
  function hier() { return iso(new Date(Date.now() - 864e5)); }
  function depot(j) {
    var n = Math.floor(Date.parse(j + "T00:00:00Z") / 864e5);
    // Archives permanentes : par trimestre jusqu'au 31/12/2026 (traj-AAAA-T), par MOIS à partir du 01/01/2027 (traj-AAAA-MM).
    if (Date.now() / 864e5 - n > 118) return GH + "cotes-et-routes-traj-" + j.slice(0, 4) + "-" + (j >= "2027-01-01" ? j.slice(5, 7) : Math.ceil(+j.slice(5, 7) / 3)) + "/main/";
    return GH + "cotes-et-routes-trajectoires" + DEP[n % 4] + "/main/";
  }
  var C = {};
  function lire(u, gz) {
    if (!C[u]) C[u] = fetch(u).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      if (!gz || typeof DecompressionStream === "undefined") return r.json();
      return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json();
    });
    C[u].catch(function () { delete C[u]; });
    return C[u];
  }
  var PREMIER = "2023-02-17"; // ADSB.lol n'a rien publié de complet avant (01/01 → 16/02/2023)
  function dispo(j) { return lire(depot(j) + "avancement.json").then(function (d) { return !!(d && d.jours && d.jours[j]); }, function () { return null; }); }
  function voisins(j) {
    var L = []; [-1, 1, -2, 2, -3, 3, -4, 4].forEach(function (k) { var x = decale(j, k); if (x >= PREMIER && x <= hier()) L.push(x); });
    return Promise.all(L.map(function (x) { return dispo(x).then(function (ok) { return ok !== false ? x : null; }); })).then(function (R) { return R.filter(Boolean).slice(0, 6).sort(); });
  }
  function boutonsJours(L, txt) {
    return L.length ? '<div style="margin-top:8px">' + txt + '</div><div class="tv-jours" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">' + L.map(function (x) { return '<button type="button" class="tv-b" data-j="' + x + '">' + esc(new Date(x + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" })) + "</button>"; }).join("") + "</div>" : "";
  }
  function pourquoiAbsent(j) {
    if (j > hier()) return "les trajectoires d’une journée sont publiées le lendemain (vol en cours : bouton « Vol en cours » de la carte en direct).";
    if (j < PREMIER) return "ADSB.lol n’a publié aucun historique complet avant le 17 février 2023.";
    return "journée pas encore traitée par le robot, ou mise de côté (source ADSB.lol absente ou incomplète ce jour-là).";
  }
  var TZ = null;
  function heuresLocales(vue, j, d0, d1, ad, aa, F) {
    var base = Date.parse(j + "T00:00:00Z");
    var suite = d1.t >= 1380 && (d1.alt || 0) > 3000 && decale(j, 1) > hier() ? " · suite du vol publiée demain" : "";
    (TZ = TZ || lire("data/routes.json").then(function (d) { return (d && d.tz) || {}; }).catch(function () { return {}; })).then(function (T) {
      if (F !== ETAT.F) return;
      var f = function (a, t) {
        var z = a && T[a[0]]; if (!z) return "";
        try { return new Date(base + t * 6e4).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: z }).replace(":", " h ") + " à " + esc(String(a[3] || a[0]).split(/[(,\/]/)[0].trim()); } catch (e) { return ""; }
      };
      var x = [f(ad, d0.t) && "départ " + f(ad, d0.t), f(aa, d1.t) && "arrivée " + f(aa, d1.t)].filter(Boolean);
      var de = vue.querySelector(".tv-de"); if (!de) return;
      var p = de.parentNode.querySelector(".tv-loc") || de.parentNode.insertBefore(document.createElement("p"), de.nextSibling);
      p.className = "tv-loc note"; p.style.margin = "0 0 4px";
      p.innerHTML = (x.length ? "🕒 Heure locale : " + x.join(" · ") : "") + suite;
    });
  }
  function morceau(j, p) { return lire(depot(j) + "jours/" + j + "/" + p + ".json.gz", true); }

  /* ---------- Géographie ---------- */
  var RAD = Math.PI / 180;
  function dist(a, b, c, d) { var x = Math.sin((c - a) * RAD / 2), y = Math.sin((d - b) * RAD / 2); return 2 * 6371 * Math.asin(Math.sqrt(x * x + Math.cos(a * RAD) * Math.cos(c * RAD) * y * y)); }
  function cap(a, b, c, d) {
    var y = Math.sin((d - b) * RAD) * Math.cos(c * RAD), x = Math.cos(a * RAD) * Math.sin(c * RAD) - Math.sin(a * RAD) * Math.cos(c * RAD) * Math.cos((d - b) * RAD);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  }
  var CARD = ["nord", "nord-nord-est", "nord-est", "est-nord-est", "est", "est-sud-est", "sud-est", "sud-sud-est", "sud", "sud-sud-ouest", "sud-ouest", "ouest-sud-ouest", "ouest", "ouest-nord-ouest", "nord-ouest", "nord-nord-ouest"];
  var ABR = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
  function card(c) { return CARD[Math.round(c / 22.5) % 16]; }
  function vers(c) { var n = card(c); return (/^[eo]/.test(n) ? "vers l’" : "vers le ") + n; }
  function abr(c) { return ABR[Math.round(c / 22.5) % 16]; }
  function posTxt(la, lo) { return nb(Math.abs(la), 3) + "° " + (la >= 0 ? "N" : "S") + ", " + nb(Math.abs(lo), 3) + "° " + (lo >= 0 ? "E" : "O"); }
  /* grand cercle entre deux points (tracé lissé : pas de ligne droite trompeuse sur la carte quand les points sont espacés) */
  function arc(a, b, n) {
    var o = [], la1 = a[0] * RAD, lo1 = a[1] * RAD, la2 = b[0] * RAD, lo2 = b[1] * RAD;
    var d = 2 * Math.asin(Math.sqrt(Math.pow(Math.sin((la2 - la1) / 2), 2) + Math.cos(la1) * Math.cos(la2) * Math.pow(Math.sin((lo2 - lo1) / 2), 2)));
    if (d < 1e-6) return [a, b];
    for (var i = 0; i <= n; i++) {
      var f = i / n, A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
      var x = A * Math.cos(la1) * Math.cos(lo1) + B * Math.cos(la2) * Math.cos(lo2), y = A * Math.cos(la1) * Math.sin(lo1) + B * Math.cos(la2) * Math.sin(lo2), z = A * Math.sin(la1) + B * Math.sin(la2);
      o.push([Math.atan2(z, Math.sqrt(x * x + y * y)) / RAD, Math.atan2(y, x) / RAD]);
    }
    for (var k = 1; k < o.length; k++) { while (o[k][1] - o[k - 1][1] > 180) o[k][1] -= 360; while (o[k][1] - o[k - 1][1] < -180) o[k][1] += 360; }
    return o;
  }
  function couleur(alt) { return alt == null ? "#8C9AA8" : alt <= 0 ? "#8C9AA8" : alt < 3000 ? "#2E9D62" : alt < 10000 ? "#22A7B5" : alt < 25000 ? "#1B6FD1" : alt < 35000 ? "#7A5AE0" : "#C2187A"; }

  /* ---------- Aéroports, pays, villes (chargés à la demande) ---------- */
  var APT = null, PAYS = null, VILLES = null;
  function aeroports() { return APT = APT || lire("data/airports.json").then(function (d) { return (d && d.airports) || []; }).catch(function () { return []; }); }
  function proche(L, la, lo, max) { var m = null, dm = max; L.forEach(function (a) { if (a[7] == null || Math.abs(a[7] - la) > 1 || Math.abs(a[8] - lo) > 1.5) return; var x = dist(la, lo, a[7], a[8]); if (x < dm) { dm = x; m = a; } }); return m; }
  function nomApt(a) { return a ? String(a[3] || a[2]).split(/[(,\/]/)[0].trim() + " (" + (a[0] || a[1]) + ")" : ""; }
  function dans(pt, r) { var x = pt[1], y = pt[0], ok = false; for (var i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { var xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ok = !ok; } return ok; }
  function paysDe(pt) {
    var P = PAYS || [];
    for (var i = 0; i < P.length; i++) for (var k = 0; k < P[i][2].length; k++) { var poly = P[i][2][k]; if (dans(pt, poly[0])) { var trou = false; for (var h = 1; h < poly.length; h++) if (dans(pt, poly[h])) trou = true; if (!trou) return P[i][0]; } }
    return null;
  }

  /* ---------- Calcul du vol ---------- */
  function enrichir(v) {
    var P = v[1].filter(function (p) { return p[1] != null && p[2] != null; }).map(function (p) { return { t: p[0], la: p[1], lo: p[2], alt: p[3], gs: p[4], capR: p.length > 5 ? p[5] : null }; });
    P.sort(function (a, b) { return a.t - b.t; });
    var n = P.length, amax = 0;
    P.forEach(function (p, i) {
      var a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
      if (i < n - 1) p.capS = cap(p.la, p.lo, b.la, b.lo); else if (n > 1) p.capS = cap(a.la, a.lo, p.la, p.lo); else p.capS = null;
      p.cap = p.capR != null ? p.capR : p.capS;
      var dt = b.t - a.t; p.vs = dt > 0 && a.alt != null && b.alt != null ? (b.alt - a.alt) / dt : null; // ft/min
      if (p.alt > amax) amax = p.alt;
      p.d = i ? P[i - 1].d + dist(P[i - 1].la, P[i - 1].lo, p.la, p.lo) : 0;
    });
    var ipic = 0; P.forEach(function (p, i) { if (p.alt === amax && !ipic) ipic = i; });
    P.forEach(function (p, i) { p.ph = phase(p, i, ipic, amax, n); });
    return { cs: (v[0] || "").trim(), P: P, amax: amax };
  }
  function phase(p, i, ipic, amax, n) {
    var a = p.alt, vs = p.vs || 0, avant = i <= ipic;
    if (a == null) return "inconnue";
    if (a <= 0) return (p.gs || 0) < 50 ? "roulage" : avant ? "décollage" : "atterrissage";
    if (a < 1500) return avant ? "décollage" : "atterrissage";
    if (vs > 400) return "montée";
    if (vs < -400) return a < 10000 && !avant ? "approche" : "descente";
    if (a >= amax * 0.85 || a >= 20000) return "croisière";
    return avant ? "montée" : a < 10000 ? "approche" : "descente";
  }
  var PH_IC = { "roulage": "🛞", "décollage": "🛫", "montée": "↗️", "croisière": "➡️", "descente": "↘️", "approche": "🎯", "atterrissage": "🛬", "inconnue": "❔" };
  function etat(F, t) { // état interpolé à la minute t
    var P = F.P, n = P.length; if (!n) return null;
    if (t <= P[0].t) return Object.assign({}, P[0], { i: 0 });
    if (t >= P[n - 1].t) return Object.assign({}, P[n - 1], { i: n - 1 });
    var i = 0; while (i < n - 2 && P[i + 1].t < t) i++;
    var a = P[i], b = P[i + 1], k = (t - a.t) / Math.max(1e-6, b.t - a.t), m = arc([a.la, a.lo], [b.la, b.lo], 20)[Math.round(k * 20)];
    var r = function (x, y) { return x == null || y == null ? (k < 0.5 ? x : y) : x + (y - x) * k; };
    var lo = m[1]; while (lo > 180) lo -= 360; while (lo < -180) lo += 360;
    var c = a.capR != null && b.capR != null ? b.capR : cap(a.la, a.lo, b.la, b.lo);
    return { t: t, la: m[0], lo: lo, alt: r(a.alt, b.alt), gs: r(a.gs, b.gs), cap: c, vs: (b.alt != null && a.alt != null) ? (b.alt - a.alt) / (b.t - a.t) : a.vs, ph: k < 0.5 ? a.ph : b.ph, d: a.d + (b.d - a.d) * k, i: i };
  }

  /* ---------- Leaflet (chargé à la demande) ---------- */
  var leafletP = null;
  function leaflet() {
    if (window.L && window.L.map) return Promise.resolve(window.L);
    if (!leafletP) leafletP = new Promise(function (ok, ko) {
      var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(l);
      var s = document.createElement("script"); s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; s.onload = function () { ok(window.L); }; s.onerror = function () { leafletP = null; ko(new Error("leaflet")); }; document.head.appendChild(s);
    });
    return leafletP;
  }

  /* ---------- Recherche de l'avion ou du vol ---------- */
  function hexDe(q) {
    q = String(q || "").trim().toUpperCase();
    if (/^[0-9A-F]{6}$/.test(q) && !/^[A-Z]-/.test(q) && /\d/.test(q)) return Promise.resolve({ hex: q.toLowerCase(), r: "" });
    var cands = [q, q.replace(/^([A-Z]{1,2})([A-Z0-9]{3,4})$/, "$1-$2"), q.replace(/^([A-Z])([A-Z]{4})$/, "$1-$2"), q.replace("-", "")];
    var prefs = {}; cands.forEach(function (c) { prefs[(c + "-").slice(0, 2).replace(/[^A-Z0-9]/g, "_")] = 1; });
    return Promise.all(Object.keys(prefs).map(function (p) { return lire("data/immat/" + p + ".json").catch(function () { return {}; }); })).then(function (T) {
      for (var i = 0; i < T.length; i++) for (var j = 0; j < cands.length; j++) if (T[i] && T[i][cands[j]]) return { hex: String(T[i][cands[j]][0]).toLowerCase(), r: cands[j] };
      return null;
    });
  }
  function estImmat(q) { q = String(q || "").trim().toUpperCase(); return /^[A-Z0-9]{1,2}-[A-Z0-9]{2,5}$/.test(q) || /^N\d{1,5}[A-Z]{0,2}$/.test(q) || /^[0-9A-F]{6}$/.test(q) && /\d/.test(q) && /[A-F]/.test(q) && !/^[A-Z]{2}\d{3,4}$/.test(q); } // « AF1234 » est un numéro de vol, pas une adresse OACI
  /* numéro de vol → indicatif OACI (AF1234 → AFR1234) */
  function indicatifs(q) {
    var u = String(q || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    var m = /^([A-Z]{3})(\d{1,4}[A-Z]{0,2})$/.exec(u), n = /^([A-Z][A-Z0-9]|[0-9][A-Z])(\d{1,4}[A-Z]?)$/.exec(u);
    var vari = function (c, num) { var o = [c + num]; if (/^0/.test(num)) o.push(c + num.replace(/^0+(?=\d)/, "")); return o; };
    if (m) return Promise.resolve(vari(m[1], m[2]));
    if (!n) return Promise.resolve([]);
    return lire(IND).then(function (I) { var c = I && I.iata && I.iata[n[1]]; return c ? vari(c, n[2]) : []; }).catch(function () { return []; });
  }
  var HEX = "0123456789abcdef";
  function derniersJours(css) {
    var cies = {}; css.forEach(function (c) { cies[c.slice(0, 3)] = 1; });
    return Promise.all(Object.keys(cies).map(function (c) { return lire(GH + "cotes-et-routes/indicatifs/" + c + ".json"); })).then(function (T) {
      var J = {}, vu = "";
      T.forEach(function (t) { var V = (t && t.vols) || {}; css.forEach(function (c) { var v = V[c]; if (v) (v.d || []).concat(v.a || []).forEach(function (x) { var d = x[5]; if (/^\d{4}-\d\d-\d\d$/.test(d) && d <= hier()) { J[d] = 1; J[decale(d, -1)] = 1; if (d > vu) vu = d; } }); }); });
      var L = Object.keys(J).sort().reverse().slice(0, 4);
      // la branche a souvent un jour de retard : si le vol y est connu, on essaie d'abord les jours publiés depuis
      if (L.length) for (var x = hier(), k = 0; x > vu && k < 2; x = decale(x, -1), k++) L.unshift(x);
      return L.filter(function (d, i) { return L.indexOf(d) === i; }).sort().reverse().slice(0, 6);
    }, function () { return null; });
  }
  function chercherIndicatif(css, j, prog) {
    return lire(depot(j) + "jours/" + j + "/indicatifs.json.gz", true).then(function (I) {
      for (var k = 0; k < css.length; k++) if (I[css[k]]) return { hex: I[css[k]][0], cs: css[k] };
      return null;
    }, function () { // journée écrite avant l'index : lecture des 256 morceaux, 12 à la fois
      var pref = []; for (var a = 0; a < 16; a++) for (var b = 0; b < 16; b++) pref.push(HEX[a] + HEX[b]);
      var pri = { AFR: "39", EZY: "40", BAW: "40", DLH: "3c", KLM: "48", RYR: "4c", IBE: "34", AZA: "30", SWR: "4b", EJU: "44", TAP: "49", VLG: "34", AAL: "a", DAL: "a", UAL: "a", SWA: "a" }[css[0].slice(0, 3)];
      if (pri) pref.sort(function (x, y) { return (y.indexOf(pri) === 0) - (x.indexOf(pri) === 0); });
      var trouve = null, fait = 0;
      function lot(i) {
        if (trouve || i >= pref.length) return Promise.resolve(trouve);
        return Promise.all(pref.slice(i, i + 12).map(function (p) {
          return morceau(j, p).then(function (D) {
            fait++; if (prog) prog(fait, pref.length);
            if (trouve) return;
            for (var h in D) { var v = D[h].v || []; for (var x = 0; x < v.length; x++) if (css.indexOf((v[x][0] || "").trim()) >= 0) { trouve = { hex: h, cs: v[x][0].trim() }; return; } }
          }, function () { fait++; });
        })).then(function () { return lot(i + 12); });
      }
      return lot(0);
    });
  }

  /* ---------- Rubrique #trajet-vol ---------- */
  var CSS = ".tv-acc{margin:10px 0 4px;padding:10px 12px;border:1px solid var(--line,#ccd);border-left:4px solid #1B6FD1;border-radius:12px;background:var(--card,#fff)}.tv-acc .tv-f input{flex:1 1 180px}" + ".tv-f{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.tv-f input{font-size:16px;min-height:44px;padding:6px 10px;border-radius:10px;border:1px solid var(--line,#ccd);background:var(--card,#fff);color:inherit;max-width:100%}" +
    ".tv-f .tv-q{flex:1 1 200px}.tv-b{min-height:44px;padding:6px 14px;border-radius:10px;border:1px solid var(--line,#ccd);background:var(--card,#fff);color:inherit;font:inherit;cursor:pointer}.tv-b.on,.tv-b.pri{background:#1B6FD1;color:#fff;border-color:#1B6FD1}" +
    ".tv-carte{height:min(56vh,460px);min-height:280px;border-radius:12px;margin:10px 0;background:#dfe7ee}.tv-ctl{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}.tv-ctl input[type=range]{flex:1 1 100%;min-height:36px}" +
    ".tv-info{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px;margin:8px 0}.tv-info div{background:var(--card,#f4f7fa);border:1px solid var(--line,#dde3ea);border-radius:10px;padding:8px 10px;min-width:0}.tv-info small{display:block;opacity:.7;font-size:.82rem}.tv-info b{font-size:1.05rem;overflow-wrap:anywhere}" +
    ".tv-prof svg{width:100%;height:auto;display:block;touch-action:none;cursor:pointer}.tv-prof h4{margin:10px 0 2px;font-size:.95rem}.tv-vols{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.tv-vols .tv-b{font-size:.92rem}" +
    ".tv-res{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:6px}.tv-res div{border-left:4px solid #1B6FD1;padding:4px 8px}.tv-res small{display:block;opacity:.75}.tv-tab{overflow-x:auto;max-width:100%}.tv-tab table{border-collapse:collapse;font-size:.88rem;width:100%}.tv-tab td,.tv-tab th{padding:4px 6px;border-bottom:1px solid var(--line,#e3e8ee);white-space:nowrap;text-align:right}.tv-tab td:first-child,.tv-tab th:first-child{text-align:left}" +
    ".tv-avion{background:none;border:0}.tv-avion svg{filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}.tv-go{display:inline-flex;align-items:center;gap:4px;min-height:36px;padding:4px 10px;margin:4px 4px 4px 0;border-radius:999px;border:1px solid #1B6FD1;color:#1B6FD1;background:transparent;font:inherit;font-size:.9rem;cursor:pointer;text-decoration:none}.tv-go.mini{min-height:28px;padding:2px 8px;font-size:.82rem}" +
    ".tv-prog{height:6px;background:var(--line,#e3e8ee);border-radius:3px;overflow:hidden;margin:6px 0}.tv-prog i{display:block;height:100%;background:#1B6FD1;width:0}";
  function style() { if (document.getElementById("tv-css")) return; var s = document.createElement("style"); s.id = "tv-css"; s.textContent = CSS; document.head.appendChild(s); }

  function section() {
    var sec = document.querySelector('section[data-view="trajet-vol"]');
    if (!sec) return null;
    var box = sec.querySelector(".tv-box");
    if (!box.querySelector(".tv-f")) {
      style();
      box.innerHTML = '<div class="tv-f"><input class="tv-q" placeholder="Numéro de vol ou immatriculation (AF1234, F-GKXA)" aria-label="Numéro de vol ou immatriculation" autocomplete="off">' +
        '<input class="tv-d" type="date" min="2023-02-17" max="' + hier() + '" value="" aria-label="Date du vol (vide : le plus récent)"><button type="button" class="tv-b pri tv-ok">Voir le trajet</button></div>' +
        '<p class="note">Sans date : le vol le plus récent des 7 derniers jours. Les trajectoires sont publiées le lendemain du vol (archives depuis 2023).</p><div class="tv-msg note" aria-live="polite"></div><div class="tv-vols"></div><div class="tv-vue"></div>';
      var go = function () { var q = box.querySelector(".tv-q").value.trim(); if (q) ouvrir({ q: q, j: box.querySelector(".tv-d").value || "" }, true); };
      box.querySelector(".tv-ok").onclick = go;
      box.querySelector(".tv-q").onkeydown = function (e) { if (e.key === "Enter") go(); };
      box.querySelector(".tv-msg").onclick = function (e) { var b = e.target.closest && e.target.closest("[data-j]"); if (b && ETAT.opts) { var o = {}; for (var k in ETAT.opts) o[k] = ETAT.opts[k]; o.j = b.dataset.j; o.i = null; ouvrir(o, true); } };
      box.querySelector(".tv-vols").onclick = function (e) { var b = e.target.closest && e.target.closest("[data-i]"); if (b && ETAT.a) montrer(ETAT.a, ETAT.j, +b.dataset.i); };
    }
    return box;
  }
  var ETAT = { a: null, j: "", jeton: 0, carte: null, anim: null };
  function msg(t, html) { var b = section(); if (b) b.querySelector(".tv-msg")[html ? "innerHTML" : "textContent"] = t; }

  /* opts : {q, im, hex, cs, j, i} ; q = texte libre (numéro de vol ou immatriculation) */
  function ouvrir(opts, dejaLa) {
    opts = opts || {};
    if (!dejaLa) {
      try { if (location.hash !== "#trajet-vol") history.pushState(null, "", "#trajet-vol"); } catch (e) {}
      if (typeof window.show === "function") window.show("trajet-vol"); else location.hash = "#trajet-vol";
    }
    var box = section(); if (!box) return;
    var jeton = ++ETAT.jeton;
    var q = opts.q || opts.im || opts.hex || opts.cs || "";
    box.querySelector(".tv-q").value = opts.im || (opts.cs && !opts.hex ? opts.cs : "") || opts.q || opts.hex || "";
    box.querySelector(".tv-d").value = opts.j || "";
    box.querySelector(".tv-vols").innerHTML = ""; arreter();
    if (ETAT.carte) { try { ETAT.carte.remove(); } catch (e) {} ETAT.carte = null; }
    ETAT.F = null; box.querySelector(".tv-vue").innerHTML = "";
    var jours = opts.j ? [opts.j] : [0, 1, 2, 3, 4, 5, 6].map(function (k) { return decale(hier(), -k); });
    var parAvion = opts.hex || opts.im || (!opts.cs && estImmat(q));
    msg("Recherche du vol…");
    ETAT.opts = opts;
    var essai = function (k, cible) {
      if (jeton !== ETAT.jeton) return;
      if (k >= jours.length) {
        if (opts.j) { var qui = parAvion ? "Cet avion n’a pas été capté" : "Ce vol n’a pas été capté", t0 = qui + " le " + esc(jfr(opts.j)) + " (antennes bénévoles : couverture incomplète hors Europe et Amérique du Nord, ou pas de vol ce jour-là).";
          msg(t0, true); voisins(opts.j).then(function (L) { if (jeton === ETAT.jeton) msg(t0 + boutonsJours(L, "Essayer un jour voisin :"), true); }); return; }
        msg( "Aucun vol trouvé ces 7 derniers jours. Indiquez une date : les archives remontent à 2023. Un vol d’aujourd’hui apparaîtra demain.");
        return;
      }
      var j = jours[k];
      var suite;
      if (parAvion) suite = morceau(j, cible.hex.slice(0, 2)).then(function (D) { var a = D[cible.hex]; return a && a.v && a.v.length ? { a: a, hex: cible.hex } : null; });
      else suite = chercherIndicatif(cible, j, function (f, t) { if (jeton === ETAT.jeton) msg('Recherche du vol ' + esc(cible[0]) + ' le ' + esc(jfr(j)) + ' (journée sans index : lecture des ' + t + ' morceaux)… <div class="tv-prog"><i style="width:' + Math.round(100 * f / t) + '%"></i></div>', true); })
        .then(function (r) { if (!r) return null; return morceau(j, r.hex.slice(0, 2)).then(function (D) { var a = D[r.hex]; return a ? { a: a, hex: r.hex, cs: r.cs } : null; }); });
      suite.then(function (r) {
        if (jeton !== ETAT.jeton) return;
        if (!r) return essai(k + 1, cible);
        if (MILT.test(r.a.t || "")) { msg("Appareil militaire : non affiché."); return; }
        r.a.hex = r.hex; ETAT.a = r.a; ETAT.j = j;
        var i = r.a.v.length - 1, cs = opts.cs || r.cs;
        if (cs) for (var x = r.a.v.length - 1; x >= 0; x--) if ((r.a.v[x][0] || "").trim() === cs) { i = x; break; }
        if (opts.i != null && r.a.v[opts.i]) i = +opts.i;
        montrer(r.a, j, i);
      }, function () { if (jeton === ETAT.jeton) essai(k + 1, cible); });
    };
    var lancerEssai = function (cible) {
      if (!opts.j) return essai(0, cible);
      if (opts.j > hier() || opts.j < PREMIER) return absent();
      dispo(opts.j).then(function (ok) {
        if (jeton !== ETAT.jeton) return;
        if (ok === false) return absent();
        if (ok === null && /cotes-et-routes-traj-/.test(depot(opts.j))) {  // archive du mois/trimestre pas encore ouverte (15/12/2026)
          var nomD = depot(opts.j).split("/")[4], moisA = new Date(opts.j + "T12:00:00Z").toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" });
          var t1 = "Les trajectoires de " + esc(moisA) + " ne sont pas encore en ligne : leur archive (" + esc(nomD) + ") n’est pas encore ouverte ou ne répond pas pour le moment. Réessayez plus tard.";
          msg(t1, true); voisins(opts.j).then(function (L) { if (jeton === ETAT.jeton && L.length) msg(t1 + boutonsJours(L, "Jours disponibles à côté :"), true); }); return;
        }
        essai(0, cible);
      });
    };
    var absent = function () {
      var t = "La journée du " + esc(jfr(opts.j)) + " n’est pas dans les archives : " + esc(pourquoiAbsent(opts.j));
      msg(t, true);
      voisins(opts.j > hier() ? decale(hier(), 1) : opts.j < PREMIER ? decale(PREMIER, -1) : opts.j).then(function (L) { if (jeton === ETAT.jeton) msg(t + boutonsJours(L, "Journées disponibles les plus proches :"), true); });
    };
    if (parAvion) {
      (opts.hex ? Promise.resolve({ hex: String(opts.hex).toLowerCase().replace(/^~/, ""), r: opts.im || "" }) : hexDe(opts.im || q)).then(function (h) {
        if (!h) { msg("Immatriculation inconnue. Essayez avec le tiret (F-GKXA) ou l’adresse OACI à 6 caractères."); return; }
        lancerEssai(h);
      });
    } else {
      indicatifs(opts.cs || q).then(function (css) {
        if (!css.length) { msg("Numéro de vol ou immatriculation non reconnu. Exemples : AF1234, AFR1234, U24812, F-GKXA."); return; }
        if (opts.j) return lancerEssai(css);
        // sans date : la branche « indicatifs » (horaires-vols.yml) sait quel jour chaque indicatif a été vu pour la dernière fois
        derniersJours(css).then(function (r) {
          if (jeton !== ETAT.jeton) return;
          if (r === null) return essai(0, css);
          if (!r.length) { msg("Le vol " + esc(css.join(" / ")) + " n’a pas été capté ces dernières semaines (ou il vole sous un autre indicatif radio : Air France utilise souvent des indicatifs comme AFR12AB). Indiquez une date pour chercher dans les archives depuis 2023, ou essayez l’immatriculation de l’avion.", true); return; }
          jours = r; essai(0, css);
        });
      });
    }
  }

  /* ---------- Vol en cours (carte en direct) : positions archivées d'heure en heure aujourd'hui (data/trafic, robot archive-trafic.yml)
     + dernière photographie du trafic mondial (branche direct, monde.json) ; le tracé complet arrive le lendemain ---------- */
  function enCours(o) {
    try { if (location.hash !== "#trajet-vol") history.pushState(null, "", "#trajet-vol"); } catch (e) {}
    if (typeof window.show === "function") window.show("trajet-vol"); else location.hash = "#trajet-vol";
    var box = section(); if (!box) return;
    var jeton = ++ETAT.jeton, hex = String(o.hex || "").toLowerCase();
    box.querySelector(".tv-q").value = o.im || o.cs || hex; box.querySelector(".tv-d").value = "";
    box.querySelector(".tv-vols").innerHTML = ""; arreter();
    if (ETAT.carte) { try { ETAT.carte.remove(); } catch (e) {} ETAT.carte = null; }
    ETAT.F = null; box.querySelector(".tv-vue").innerHTML = ""; ETAT.opts = { hex: hex, im: o.im };
    msg("Vol en cours : lecture des positions enregistrées aujourd’hui…");
    var auj = iso(new Date()), veille = hier(), base = Date.parse(auj + "T00:00:00Z");
    var lecture = lire("data/trafic/index.json").then(function (I) {
      var U = []; [veille, auj].forEach(function (J) { ((I && I.jours && I.jours[J]) || []).forEach(function (H) { if (Date.parse(J + "T" + H + ":00:00Z") > Date.now() - 20 * 36e5) U.push([J, H]); }); });
      return Promise.all(U.map(function (x) { return lire("data/trafic/" + x[0] + "/" + x[1] + ".json.gz", true).then(function (D) { return [x, D]; }, function () { return null; }); }));
    }, function () { return []; }).then(function (R) {
      var P = [];
      // 15/12 : traces toutes les 10 minutes (branche « traces » tenue par monde-direct.yml), hier et aujourd'hui ; absentes = ignorées
      var TR = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/traces/";
      var tr = Promise.all([veille, auj].map(function (J) {
        return lire(TR + J + "/h_" + hex.slice(0, 2) + ".json.gz?t=" + Math.floor(Date.now() / 3e5), true).then(function (D) {
          var d0 = (Date.parse(J + "T00:00:00Z") - base) / 6e4;
          ((D && D[hex]) || []).forEach(function (p) { if (p[1] != null) P.push([p[0] + d0, p[1], p[2], p[3], p[4], p[5] || ""]); });
        }, function () { });
      }));
      return tr.then(function () { return suite(R, P); });
    }).then(function (P) { return P; });
    function suite(R, P) {
      R = R || [];
      R.forEach(function (r) { if (!r) return; var t = (Date.parse(r[0][0] + "T" + r[0][1] + ":00:00Z") - base) / 6e4; (r[1].avions || []).forEach(function (a) { if (a[0] === hex && a[2] != null) P.push([t, a[2], a[3], a[4] == null ? null : Math.round(a[4] / 0.3048), a[5] == null ? null : Math.round(a[5] / 1.852), (a[1] || "").trim()]); }); });
      return lire("https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/direct/monde.json?t=" + Math.floor(Date.now() / 3e5)).then(function (M) {
        var t = (M.t * 1000 - base) / 6e4; (M.avions || []).forEach(function (a) { if (a[0] === hex && a[2] != null && !a[5]) P.push([t, a[2], a[3], a[4] == null ? null : Math.round(a[4] / 0.3048), a[6] == null ? null : Math.round(a[6] / 1.852), (a[1] || "").trim()]); });
        return P;
      }, function () { return P; });
    }
    Promise.resolve().then(function () { return lecture; }).then(function (P) {
      if (jeton !== ETAT.jeton) return;
      P.sort(function (a, b) { return a[0] - b[0]; });
      // une photographie horaire peut recopier la même position que la suivante : on garde l'heure la plus tardive (la vraie)
      P = P.filter(function (p, k) { for (var x = k + 1; x < P.length; x++) if (P[x][1] === p[1] && P[x][2] === p[2]) return false; return true; });
      var cs = o.cs || (P.length ? P[P.length - 1][5] : "");
      // même indicatif, et on coupe au dernier trou de plus de 3 h (vol précédent)
      P = P.filter(function (p) { return !cs || !p[5] || p[5] === cs; });
      for (var k = P.length - 1; k > 0; k--) if (P[k][0] - P[k - 1][0] > 180) { P = P.slice(k); break; }
      if (P.length < 2) {
        msg("Vol en cours : sa trace depuis le décollage n’est pas encore disponible (positions enregistrées toutes les 10 minutes quand le robot tourne ; tracé complet publié demain). Voici ses derniers vols complets :");
        var t0 = jeton; setTimeout(function () { if (t0 === ETAT.jeton) ouvrir({ hex: hex, im: o.im }, true); }, 2500); return;
      }
      var a = { hex: hex, r: o.im || "", t: "", v: [[cs, P.map(function (p) { return p.slice(0, 5); })]] };
      ETAT.a = a; ETAT.j = auj;
      dessiner(a, auj, 0, a.v[0]);
      [].forEach.call(box.querySelectorAll(".tv-vue p.note"), function (n) { if (/^Précision/.test(n.textContent)) n.innerHTML = n.innerHTML.replace(/^Précision : [^.]*\./, "Précision : vol en cours, une position toutes les 10 minutes quand le robot tourne (sinon une par heure archivée) et la dernière photographie du trafic mondial (source OpenSky Network) ; entre deux points, le tracé est lissé le long du grand cercle."); });
      msg("✈️ Vol en cours : " + P.length + " positions depuis " + hm(P[0][0]) + " UTC (une toutes les 10 minutes quand le robot tourne, sinon une par heure + la dernière photographie du trafic mondial). Le tracé fin complet sera publié demain.");
    });
  }
  function arreter() { if (ETAT.anim) { cancelAnimationFrame(ETAT.anim); ETAT.anim = null; } var b = document.querySelector(".tv-play"); if (b) b.textContent = "▶ Lecture"; }

  /* Vol à cheval sur minuit UTC : la fin (ou le début) est dans la journée voisine, recollée ici. */
  function completer(a, j, i) {
    var v = a.v[i], P = v[1], cs = (v[0] || "").trim(), der = P[P.length - 1], pre = P[0], taches = [];
    var cherche = function (jj, prem) {
      return morceau(jj, a.hex.slice(0, 2)).then(function (D) {
        var b = D[a.hex], L = (b && b.v) || [];
        var w = prem ? L.filter(function (x) { return (x[0] || "").trim() === cs && x[1][0][0] <= 120; })[0] : L.filter(function (x) { return (x[0] || "").trim() === cs && x[1][x[1].length - 1][0] >= 1320; }).pop();
        return w ? w[1] : null;
      }).catch(function () { return null; });
    };
    if (der[0] >= 1380 && (der[3] || 0) > 3000 && j < hier()) taches.push(cherche(decale(j, 1), true).then(function (Q) { if (Q) P = P.concat(Q.map(function (p) { var q = p.slice(); q[0] += 1440; return q; })); }));
    if (pre[0] <= 60 && (pre[3] || 0) > 3000 && j > "2023-01-01") taches.push(cherche(decale(j, -1), false).then(function (Q) { if (Q) P = Q.map(function (p) { var q = p.slice(); q[0] -= 1440; return q; }).concat(P); }));
    return Promise.all(taches).then(function () { return [v[0], P]; });
  }
  function montrer(a, j, i) {
    var jeton = ETAT.jeton;
    completer(a, j, i).then(function (v) { if (jeton === ETAT.jeton) dessiner(a, j, i, v); });
  }
  function dessiner(a, j, i, vol) {
    var box = section(); if (!box) return;
    arreter();
    var F = enrichir(vol);
    var vols = box.querySelector(".tv-vols");
    vols.innerHTML = a.v.length > 1 ? '<span class="note" style="align-self:center">Ses ' + a.v.length + " vols ce jour-là :</span>" + a.v.map(function (v, k) {
      var p = v[1]; return '<button type="button" class="tv-b' + (k === i ? " on" : "") + '" data-i="' + k + '">' + esc((v[0] || "").trim() || "vol " + (k + 1)) + " · " + hm(p[0][0]) + " → " + hm(p[p.length - 1][0]) + "</button>";
    }).join("") : "";
    if (F.P.length < 2) { msg("Trop peu de points pour ce vol."); box.querySelector(".tv-vue").innerHTML = ""; return; }
    msg("");
    var fin = F.P.some(function (p) { return p.capR != null; });
    var P = F.P, d0 = P[0], d1 = P[P.length - 1], duree = d1.t - d0.t;
    var vmax = Math.max.apply(null, P.map(function (p) { return p.gs || 0; }));
    var direct = dist(d0.la, d0.lo, d1.la, d1.lo);
    var vue = box.querySelector(".tv-vue");
    var titre = (F.cs || "Vol") + " · " + (a.r || a.hex.toUpperCase()) + (a.t ? " (" + a.t + ")" : "");
    vue.innerHTML = '<h3 class="tv-titre" style="margin:12px 0 2px">' + esc(titre) + '</h3><p class="tv-de" style="margin:0 0 4px">' + esc(jfr(j)) + " · " + hm(d0.t) + " → " + hm(d1.t) + ' UTC</p>' +
      '<div class="tv-carte" role="img" aria-label="Carte du trajet"></div>' +
      '<div class="tv-ctl"><button type="button" class="tv-b pri tv-play">▶ Lecture</button><span class="note">Vitesse :</span>' +
      [10, 60, 300].map(function (x) { return '<button type="button" class="tv-b tv-x' + (x === 60 ? " on" : "") + '" data-x="' + x + '">×' + x + "</button>"; }).join("") +
      '<input class="tv-sl" type="range" min="0" max="1000" value="0" aria-label="Instant du vol"></div>' +
      '<div class="tv-info" aria-live="off"></div>' +
      '<div class="tv-prof"><h4>Altitude</h4><div class="tv-pa"></div><h4>Vitesse sol</h4><div class="tv-pv"></div></div>' +
      '<h4 style="margin:14px 0 6px">Résumé du vol</h4><div class="tv-res"></div><p class="tv-geo note"></p>' +
      '<details style="margin-top:10px"><summary>Tous les points (' + P.length + ")</summary><div class=\"tv-tab\"></div></details>" +
      '<p class="note">Précision : ' + (fin ? "tracé fin (un point toutes les 2 minutes sous 10 000 ft, à chaque virage et toutes les 10 minutes en croisière ; cap mesuré par l’avion)" : "un point toutes les 10 minutes ; entre deux points, le tracé est lissé le long de la route la plus courte (grand cercle) et le cap est calculé entre deux points") +
      ". Phase du vol déduite de l’altitude et de la vitesse verticale. Source : ADSB.lol (licence ODbL 1.0), antennes bénévoles : un vol peut commencer ou finir hors couverture ; aviation militaire écartée. Fond de carte © contributeurs OpenStreetMap. Pays : Natural Earth (domaine public) ; villes : GeoNames (CC BY 4.0).</p>";
    /* Résumé */
    var R = vue.querySelector(".tv-res");
    var ecart = direct > 1 ? Math.round(100 * (d1.d / direct - 1)) : 0;
    R.innerHTML = [["Distance parcourue", nb(d1.d) + " km", nb(d1.d / 1.852) + " NM"], ["Durée suivie", Math.floor(duree / 60) + " h " + String(Math.round(duree % 60)).padStart(2, "0"), "de " + hm(d0.t) + " à " + hm(d1.t) + " UTC"],
      ["Altitude maximale", nb(F.amax) + " ft", nb(F.amax * 0.3048) + " m"], ["Vitesse maximale", nb(vmax) + " kt", nb(vmax * 1.852) + " km/h (vitesse sol)"],
      ["Route directe", nb(direct) + " km", ecart > 0 ? "trajet réel " + ecart + " % plus long" : "trajet réel au plus court"], ["Cap général", Math.round(cap(d0.la, d0.lo, d1.la, d1.lo)) + "°", vers(cap(d0.la, d0.lo, d1.la, d1.lo))]]
      .map(function (x) { return "<div><small>" + x[0] + "</small><b>" + x[1] + "</b><small>" + esc(x[2]) + "</small></div>"; }).join("");
    vue.querySelector(".tv-tab").innerHTML = "<table><thead><tr><th>Heure UTC</th><th>Phase</th><th>Cap</th><th>Altitude</th><th>Vitesse</th><th>Vert.</th><th>Position</th></tr></thead><tbody>" + P.map(function (p) {
      return "<tr><td>" + hm(p.t) + "</td><td>" + esc(p.ph) + "</td><td>" + (p.cap == null ? "–" : Math.round(p.cap) + "° " + abr(p.cap)) + "</td><td>" + (p.alt == null ? "–" : nb(p.alt) + " ft / " + nb(p.alt * 0.3048) + " m") + "</td><td>" + (p.gs == null ? "–" : nb(p.gs) + " kt / " + nb(p.gs * 1.852) + " km/h") + "</td><td>" + (p.vs == null ? "–" : (p.vs > 0 ? "+" : "") + nb(p.vs) + " ft/min") + "</td><td>" + posTxt(p.la, p.lo) + "</td></tr>";
    }).join("") + "</tbody></table>";
    /* Aéroports, pays, villes (en tâche de fond) */
    Promise.all([aeroports(), PAYS ? 0 : lire("data/trajet/pays.json").then(function (d) { PAYS = d.pays; }).catch(function () { PAYS = []; }), VILLES ? 0 : lire("data/trajet/villes.json").then(function (d) { VILLES = d.villes; }).catch(function () { VILLES = []; })]).then(function (x) {
      if (F !== ETAT.F) return;
      var A = x[0], ad = (d0.alt || 0) < 6000 ? proche(A, d0.la, d0.lo, 25) : null, aa = (d1.alt || 0) < 6000 ? proche(A, d1.la, d1.lo, 25) : null;
      ETAT.apt = [ad, aa];
      vue.querySelector(".tv-de").textContent = jfr(j) + " · " + (ad ? nomApt(ad) : "départ hors couverture (avion déjà en vol, " + nb(d0.alt) + " ft)") + " " + hm(d0.t) + " → " + (aa ? nomApt(aa) : "arrivée hors couverture (" + nb(d1.alt) + " ft)") + " " + hm(d1.t) + " UTC";
      heuresLocales(vue, j, d0, d1, ad, aa, F);
      if (ETAT.marqueApt) ETAT.marqueApt(ad, aa);
      // échantillon le long du tracé : un point tous les ≈ 20 km
      var S = []; for (var k = 0; k < P.length - 1; k++) { var n = Math.max(1, Math.round(dist(P[k].la, P[k].lo, P[k + 1].la, P[k + 1].lo) / 20)); arc([P[k].la, P[k].lo], [P[k + 1].la, P[k + 1].lo], n).forEach(function (q) { S.push(q); }); }
      var vus = [], dejaP = {}; S.forEach(function (q, k) { if (k % 2) return; var lo = ((q[1] + 540) % 360) - 180, n = paysDe([q[0], lo]); if (n && !dejaP[n]) { dejaP[n] = 1; vus.push(n); } });
      var villes = [], dejaV = {}; (VILLES || []).forEach(function (c) { if (villes.length > 40) return; for (var k = 0; k < S.length; k++) { var lo = ((S[k][1] + 540) % 360) - 180; if (Math.abs(S[k][0] - c[1]) < 0.3 && Math.abs(lo - c[2]) < 0.45 && dist(S[k][0], lo, c[1], c[2]) < 25 && !dejaV[c[0]]) { dejaV[c[0]] = 1; villes.push([c[0], k]); break; } } });
      vue.querySelector(".tv-geo").innerHTML = "<b>Pays survolés" + (vus.length ? " (" + vus.length + ")" : "") + " :</b> " + (vus.length ? esc(vus.join(" → ")) : "aucun (au-dessus de la mer)") +
        "<br><b>Grandes villes survolées ou frôlées, dans l’ordre du vol (moins de 25 km, plus de 300 000 habitants) :</b> " + (villes.length ? esc(villes.sort(function (x, y) { return x[1] - y[1]; }).slice(0, 25).map(function (c) { return c[0]; }).join(" → ")) : "aucune");
    });
    ETAT.F = F; ETAT.T = d0.t;
    var sl = vue.querySelector(".tv-sl"), vit = 60;
    function info(s) {
      if (!s) return;
      var I = vue.querySelector(".tv-info");
      I.innerHTML = [["Heure", hm(s.t) + " UTC", "+" + Math.floor((s.t - d0.t) / 60) + " h " + String(Math.round((s.t - d0.t) % 60)).padStart(2, "0") + " de vol"],
        ["Phase du vol", (PH_IC[s.ph] || "") + " " + s.ph, nb(s.d) + " km parcourus"],
        ["Cap", s.cap == null ? "–" : Math.round(s.cap) + "° (" + abr(s.cap) + ")", s.cap == null ? "" : vers(s.cap)],
        ["Altitude", s.alt == null ? "–" : nb(s.alt) + " ft", s.alt == null ? "" : nb(s.alt * 0.3048) + " m"],
        ["Vitesse sol", s.gs == null ? "–" : nb(s.gs) + " kt", s.gs == null ? "" : nb(s.gs * 1.852) + " km/h"],
        ["Vitesse verticale", s.vs == null ? "–" : (Math.abs(s.vs) < 150 ? "en palier" : s.vs > 0 ? "montée" : "descente"), s.vs == null ? "" : (s.vs > 0 ? "+" : "") + nb(s.vs) + " ft/min · " + (s.vs > 0 ? "+" : "") + nb(s.vs * 0.3048 / 60, 1) + " m/s"],
        ["Position", posTxt(s.la, s.lo), ""]]
        .map(function (x) { return "<div><small>" + x[0] + "</small><b>" + esc(x[1]) + "</b>" + (x[2] ? "<small>" + esc(x[2]) + "</small>" : "") + "</div>"; }).join("");
    }
    /* Profils SVG */
    function profil(el, cle, unite, conv, coul) {
      var W = 600, H = 120, mx = Math.max(1, Math.max.apply(null, P.map(function (p) { return p[cle] || 0; })));
      var X = function (t) { return 34 + (W - 40) * (t - d0.t) / Math.max(1, duree); }, Y = function (v) { return H - 16 - (H - 26) * (v || 0) / mx; };
      var pts = P.map(function (p) { return X(p.t).toFixed(1) + "," + Y(p[cle]).toFixed(1); }).join(" ");
      el.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Profil ' + unite + '"><line x1="34" y1="' + (H - 16) + '" x2="' + W + '" y2="' + (H - 16) + '" stroke="currentColor" stroke-opacity=".25"/>' +
        '<polygon points="' + X(d0.t) + "," + (H - 16) + " " + pts + " " + X(d1.t) + "," + (H - 16) + '" fill="' + coul + '" fill-opacity=".18"/><polyline points="' + pts + '" fill="none" stroke="' + coul + '" stroke-width="2"/>' +
        '<text x="2" y="14" font-size="11" fill="currentColor" opacity=".75">' + nb(mx) + " " + unite + '</text><text x="2" y="' + (H - 18) + '" font-size="11" fill="currentColor" opacity=".75">0</text>' +
        '<text x="34" y="' + (H - 2) + '" font-size="11" fill="currentColor" opacity=".75">' + hm(d0.t) + '</text><text x="' + W + '" y="' + (H - 2) + '" font-size="11" text-anchor="end" fill="currentColor" opacity=".75">' + hm(d1.t) + " UTC</text>" +
        '<text x="' + (W - 2) + '" y="14" font-size="11" text-anchor="end" fill="currentColor" opacity=".6">' + conv(mx) + '</text><line class="tv-cur" x1="34" x2="34" y1="4" y2="' + (H - 16) + '" stroke="#C0392B" stroke-width="2"/><circle class="tv-pt" r="4" fill="#C0392B" cx="34" cy="' + (H - 16) + '"/></svg>';
      var svg = el.querySelector("svg");
      var viser = function (e) { var r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W; aller(d0.t + Math.max(0, Math.min(1, (x - 34) / (W - 40))) * duree, true); };
      svg.addEventListener("pointerdown", function (e) { arreter(); viser(e); svg.setPointerCapture && svg.setPointerCapture(e.pointerId); svg.onpointermove = viser; });
      svg.addEventListener("pointerup", function () { svg.onpointermove = null; });
      return function (s) { var x = X(s.t); svg.querySelector(".tv-cur").setAttribute("x1", x); svg.querySelector(".tv-cur").setAttribute("x2", x); svg.querySelector(".tv-pt").setAttribute("cx", x); svg.querySelector(".tv-pt").setAttribute("cy", Y(s[cle])); };
    }
    var majA = profil(vue.querySelector(".tv-pa"), "alt", "ft", function (m) { return nb(m * 0.3048) + " m"; }, "#7A5AE0");
    var majV = profil(vue.querySelector(".tv-pv"), "gs", "kt", function (m) { return nb(m * 1.852) + " km/h"; }, "#1B6FD1");
    var avion = null, carte = null;
    function aller(t, depuisCurseur) {
      ETAT.T = t; var s = etat(F, t); if (!s) return;
      info(s); majA(s); majV(s);
      sl.value = Math.round(1000 * (t - d0.t) / Math.max(1, duree));
      if (avion) { avion.setLatLng([s.la, s.lo]); var g = avion.getElement && avion.getElement(); if (g && s.cap != null) g.querySelector("svg").style.transform = "rotate(" + Math.round(s.cap) + "deg)"; }
    }
    sl.oninput = function () { arreter(); aller(d0.t + duree * sl.value / 1000, true); };
    vue.querySelectorAll(".tv-x").forEach(function (b) { b.onclick = function () { vit = +b.dataset.x; vue.querySelectorAll(".tv-x").forEach(function (c) { c.classList.toggle("on", c === b); }); }; });
    vue.querySelector(".tv-play").onclick = function () {
      if (ETAT.anim) { arreter(); return; }
      if (ETAT.T >= d1.t) ETAT.T = d0.t;
      this.textContent = "⏸ Pause"; var prec = performance.now();
      (function pas(now) { var t = Math.min(d1.t, ETAT.T + (now - prec) / 60000 * vit); prec = now; aller(t); ETAT.anim = t < d1.t ? requestAnimationFrame(pas) : null; if (!ETAT.anim) arreter(); })(prec);
    };
    aller(d0.t);
    /* Carte */
    leaflet().then(function (L) {
      if (F !== ETAT.F) return;
      if (ETAT.carte) { try { ETAT.carte.remove(); } catch (e) {} }
      carte = ETAT.carte = L.map(vue.querySelector(".tv-carte"), { worldCopyJump: true, zoomControl: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 13, attribution: "© contributeurs <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a> · trajectoire ADSB.lol (ODbL)" }).addTo(carte);
      var tout = [];
      for (var k = 0; k < P.length - 1; k++) {
        var n = Math.max(1, Math.min(30, Math.round(dist(P[k].la, P[k].lo, P[k + 1].la, P[k + 1].lo) / 25))), seg = arc([P[k].la, P[k].lo], [P[k + 1].la, P[k + 1].lo], n);
        if (tout.length) { var dec = tout[tout.length - 1][1] - seg[0][1]; seg = seg.map(function (q) { return [q[0], q[1] + Math.round(dec / 360) * 360]; }); }
        L.polyline(seg, { color: couleur(Math.max(P[k].alt || 0, P[k + 1].alt || 0)), weight: 4, opacity: 0.9 }).addTo(carte);
        tout = tout.concat(seg);
      }
      P.forEach(function (p, k) {
        L.circleMarker([p.la, p.lo], { radius: 3, color: "#fff", weight: 1, fillColor: couleur(p.alt), fillOpacity: 1 }).addTo(carte)
          .bindTooltip(hm(p.t) + " UTC · " + (p.cap == null ? "" : Math.round(p.cap) + "° " + vers(p.cap) + " · ") + nb(p.alt) + " ft · " + nb(p.gs) + " kt · " + p.ph);
      });
      L.circleMarker([d0.la, d0.lo], { radius: 7, color: "#2E9D62", weight: 3, fillOpacity: 0.3 }).addTo(carte).bindTooltip("Début du suivi " + hm(d0.t) + " UTC");
      L.circleMarker([d1.la, d1.lo], { radius: 7, color: "#C0392B", weight: 3, fillOpacity: 0.3 }).addTo(carte).bindTooltip("Fin du suivi " + hm(d1.t) + " UTC");
      ETAT.marqueApt = function (ad, aa) {
        [[ad, "🛫 Départ : "], [aa, "🛬 Arrivée : "]].forEach(function (x) { if (x[0]) L.marker([x[0][7], x[0][8]], { title: x[1] + nomApt(x[0]) }).addTo(carte).bindTooltip(x[1] + nomApt(x[0]), { permanent: P.length < 400, direction: "top" }); });
      };
      if (ETAT.apt && F === ETAT.F) ETAT.marqueApt(ETAT.apt[0], ETAT.apt[1]);
      avion = L.marker([d0.la, d0.lo], { zIndexOffset: 1000, icon: L.divIcon({ className: "tv-avion", iconSize: [28, 28], iconAnchor: [14, 14], html: '<svg viewBox="0 0 24 24" width="28" height="28" style="transform-origin:50% 50%"><path fill="#C0392B" stroke="#fff" stroke-width=".8" d="M12 2c.8 0 1.2.9 1.2 2v5.2l7.8 4.6v2l-7.8-2.4v4.8l2.2 1.6v1.6L12 20.4l-3.4 1v-1.6l2.2-1.6v-4.8L3 15.8v-2l7.8-4.6V4c0-1.1.4-2 1.2-2z"/></svg>' }) }).addTo(carte);
      setTimeout(function () { carte.invalidateSize(); carte.fitBounds(tout, { padding: [24, 24] }); aller(ETAT.T); }, 60);
    }).catch(function () { var c = vue.querySelector(".tv-carte"); c.style.height = "auto"; c.style.minHeight = "0"; c.innerHTML = '<p class="note" style="padding:10px">La carte n’a pas pu se charger (connexion) : les informations du vol restent ci-dessous.</p>'; });
    /* lien partageable */
    try { history.replaceState(null, "", "#trajet-vol"); } catch (e) {}
    vue.insertAdjacentHTML("beforeend", '<p class="note">Lien de ce trajet : <a href="#trajet-vol?hex=' + a.hex + "&j=" + j + "&i=" + i + '">' + esc(titre) + " le " + j.split("-").reverse().join("/") + "</a></p>");
  }

  /* ---------- Bloc dans « Archives des vols » (ancien rejeu) ---------- */
  function blocArchives() {
    var sec = document.querySelector('section[data-view="archives"]'); if (!sec || document.getElementById("rejeu-vol")) return;
    style();
    var d = document.createElement("div"); d.id = "rejeu-vol"; d.className = "group"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>🧭 Trajet détaillé d’un vol (depuis 2023)</h2><p class="note">Carte, cap et points cardinaux, altitude, vitesse, phases du vol et rejeu animé, pour chaque vol capté. Indiquez un numéro de vol ou une immatriculation, et éventuellement la date.</p>' +
      '<div class="tv-f"><input class="rv-q" placeholder="AF1234 ou F-GKXA" aria-label="Numéro de vol ou immatriculation"><input class="rv-d" type="date" min="2023-02-17" max="' + hier() + '" aria-label="Date"><button type="button" class="tv-b pri rv-ok">Voir le trajet</button></div>';
    var vue = sec.querySelector(".ey-vue"); if (vue && vue.parentNode === sec) vue.insertAdjacentElement("afterend", d); else sec.insertBefore(d, sec.children[2] || null);
    var go = function () { var q = d.querySelector(".rv-q").value.trim(); if (q) ouvrir({ q: q, j: d.querySelector(".rv-d").value }); };
    d.querySelector(".rv-ok").onclick = go; d.querySelector(".rv-q").onkeydown = function (e) { if (e.key === "Enter") go(); };
  }

  /* ---------- Boutons « Voir le trajet » partout ---------- */
  function bouton(txt, o, mini) {
    var b = document.createElement("button"); b.type = "button"; b.className = "tv-go" + (mini ? " mini" : ""); b.textContent = txt;
    b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); ouvrir(o); }; return b;
  }
  var RE_CS = /^[A-Z]{3}\d[0-9A-Z]{0,4}$/;
  function dateDe(sec) {
    var x = sec.querySelector('input[type="date"]:not(.rv-d)'), s = sec.querySelector("select#voJ");
    var v = (s && s.value) || (x && x.value) || ""; return /^\d{4}-\d\d-\d\d$/.test(v) && v < iso(new Date()) ? v : "";
  }
  function decorer() {
    style();
    // 0. accueil : encart visible sous la grande recherche (demande de Pablo du 14/12 : « je n'ai rien vu »)
    var bs = document.querySelector('section[data-view="accueil"] .bigsearch');
    if (bs && !document.getElementById("tv-accueil")) {
      var d = document.createElement("div"); d.id = "tv-accueil"; d.className = "tv-acc";
      d.innerHTML = '<b>🧭 Trajet détaillé d’un vol</b> <span class="note">carte, cap et points cardinaux, altitude, vitesse, rejeu · depuis 2023</span>' +
        '<div class="tv-f" style="margin-top:6px"><input class="tv-aq" placeholder="AF1234, AFR159 ou F-GKXA" aria-label="Numéro de vol ou immatriculation pour voir son trajet" autocomplete="off"><button type="button" class="tv-b pri tv-ao">Voir le trajet</button></div>';
      var go = function () { var v = d.querySelector(".tv-aq").value.trim(); if (v) ouvrir({ q: v }); else if (typeof window.show === "function") window.show("trajet-vol"); else location.hash = "#trajet-vol"; };
      d.querySelector(".tv-ao").onclick = go; d.querySelector(".tv-aq").onkeydown = function (e) { if (e.key === "Enter") { e.stopPropagation(); go(); } };
      var ap = bs; while (ap.parentElement && /flex|grid/.test(getComputedStyle(ap.parentElement).display) && ap.parentElement.tagName !== "SECTION") ap = ap.parentElement; // sous la ligne de recherche, jamais dedans
      ap.parentNode.insertBefore(d, ap.nextSibling);
    }
    // 1. carte d'une immatriculation / fiche avion (recherche)
    document.querySelectorAll(".rp-immat").forEach(function (c) {
      if (c.querySelector(".tv-go")) return;
      var p = c.querySelector(".rp-photo-im"), im = p && p.getAttribute("data-im"); if (!im) return;
      var old = c.querySelector(".rj-go"); if (old) old.remove();
      (c.firstElementChild || c).appendChild(bouton("🧭 Voir le trajet de ses derniers vols", { im: im }));
    });
    // 2. tableaux des vols du jour et des archives : une ligne = un vol (indicatif dans une cellule)
    ["vols", "archives", "aeroport"].forEach(function (v) {
      var sec = document.querySelector('section[data-view="' + v + '"]'); if (!sec) return;
      sec.querySelectorAll("tbody tr").forEach(function (tr) {
        if (tr.dataset.tv) return; tr.dataset.tv = 1;
        var td = [].slice.call(tr.children).filter(function (x) { return RE_CS.test(x.textContent.trim()); })[0]; if (!td) return;
        var cs = td.textContent.trim();
        var b = bouton("🧭", null, true); b.title = "Voir le trajet du vol " + cs; b.setAttribute("aria-label", "Voir le trajet du vol " + cs);
        b.onclick = function (e) { e.preventDefault(); e.stopPropagation(); ouvrir({ cs: cs, j: dateDe(sec) }); };
        td.appendChild(document.createTextNode(" ")); td.appendChild(b);
      });
    });
    // 3. carte en direct et carte du ciel : bulle d'un avion
    document.querySelectorAll(".leaflet-popup-content").forEach(function (c) {
      if (c.querySelector(".tv-go") || c.closest(".tv-carte")) return;
      var t = c.textContent, hx = /\b([0-9a-f]{6})\b/.exec(t), im = /\b([A-Z0-9]{1,2}-[A-Z0-9]{3,5}|N\d{1,5}[A-Z]{0,2})\b/.exec(t), cs = /\b([A-Z]{3}\d[0-9A-Z]{0,4})\b/.exec(t);
      if (!hx && !im && !cs) return;
      var o = hx ? { hex: hx[1], im: im ? im[1] : "" } : im ? { im: im[1] } : { cs: cs[1] };
      var w = document.createElement("div");
      if (hx) { var bc = document.createElement("button"); bc.type = "button"; bc.className = "tv-b pri tv-go"; bc.textContent = "✈️ Vol en cours : trace depuis le décollage"; bc.style.marginBottom = "4px"; bc.onclick = function (e) { e.preventDefault(); e.stopPropagation(); enCours({ hex: hx[1], im: im ? im[1] : "", cs: cs ? cs[1] : "" }); }; w.appendChild(bc); }
      w.appendChild(bouton("🧭 Ses derniers vols complets", o, true));
      c.appendChild(w);
    });
  }
  /* ---------- Recherche universelle : « trajet AF1234 », « trajectoire de F-GKXA », un numéro de vol ---------- */
  function question() { var q = ""; ["gq", "gq2", "gq3"].forEach(function (id) { var x = document.getElementById(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var derniere = "";
  function recherche() {
    var ans = document.getElementById("gAns"), q = question();
    if (!ans || !q || (q === derniere && document.getElementById("tv-zone"))) return;
    derniere = q;
    var old = document.getElementById("tv-zone"); if (old) old.remove();
    var n = q.toUpperCase().replace(/[’']/g, " ");
    // 15/12/2026 (robot de contrôle « questions ») : date du vol dans la question (« trajet AFR159 15/06/2024 »)
    var jj = "", dm = n.match(/\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})\b/) || n.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (dm) { jj = dm[3].length === 4 ? dm[3] + "-" + ("0" + dm[2]).slice(-2) + "-" + ("0" + dm[1]).slice(-2) : dm[1] + "-" + dm[2] + "-" + dm[3]; n = n.replace(dm[0], " "); }
    var mot = /\b(TRAJET|TRAJETS|TRAJECTOIRE|TRAJECTOIRES|ITIN[EÉ]RAIRE|PARCOURS|ROUTE|REJEU|REJOUER|CAP|O[UÙ] (EST|[EÉ]TAIT) PASS[EÉ])\b/.test(n);
    var mots = n.replace(/\b(TRAJET|TRAJETS|TRAJECTOIRE|TRAJECTOIRES|ITIN[EÉ]RAIRE|PARCOURS|ROUTE|REJEU|REJOUER|DU|DE|D|LA|LE|VOL|AVION|L)\b/g, " ").trim().split(/\s+/).filter(Boolean);
    var cible = mots.join("");
    var im = mots.filter(function (m) { return estImmat(m); })[0], vol = /^([A-Z]{3}|[A-Z][A-Z0-9]|[0-9][A-Z])\s?\d{1,4}[A-Z]{0,2}$/.test(mots.join(" ")) ? cible : "";
    if (!im && !vol) return;
    if (!mot && vol && !/^([A-Z]{3}\d{1,4}[A-Z]{0,2}|[A-Z0-9]{2}\d{3,4}[A-Z]?)$/.test(vol)) return; // « A320 » n'est pas un vol
    var o = im ? { im: im } : { q: vol };
    if (jj) o.j = jj;
    var z = document.createElement("div"); z.id = "tv-zone"; z.className = "sheet"; z.style.cssText = "grid-template-columns:1fr;margin:12px 0";
    z.innerHTML = '<div style="min-width:0"><p class="note">Trajet détaillé · ADSB.lol</p><h3 style="font-size:1.15rem;margin:2px 0">🧭 Trajet ' + (im ? (jj ? "de " : "des derniers vols de ") : "du vol ") + esc(im || vol) + (jj ? " le " + jj.split("-").reverse().join("/") : "") + '</h3><p class="note">Carte, cap et points cardinaux, altitude, vitesse, phases du vol et rejeu animé.</p></div>';
    z.firstChild.appendChild(bouton("🧭 Voir le trajet détaillé", o));
    ans.insertBefore(z, ans.firstChild);
    if (mot) { var g = document.getElementById("gRes"); if (g && /Aucun résultat/.test(g.textContent)) g.innerHTML = ""; }
  }

  /* ---------- Lancement ---------- */
  function lienDirect() {
    var h = location.hash || ""; if (h.indexOf("#trajet-vol?") !== 0) return false;
    var o = {}; h.slice(12).split("&").forEach(function (kv) { var x = kv.split("="); if (x[0]) o[decodeURIComponent(x[0])] = decodeURIComponent(x[1] || ""); });
    var opts = { hex: o.hex, im: o.im, cs: o.cs, j: o.j, i: o.i != null && o.i !== "" ? +o.i : null, q: o.vol || o.q };
    try { history.replaceState(null, "", "#trajet-vol"); } catch (e) {}
    if (typeof window.show === "function") window.show("trajet-vol");
    ouvrir(opts, true); return true;
  }
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (v === "archives") [300, 1500, 4000].forEach(function (t) { setTimeout(blocArchives, t); });
    if (v === "trajet-vol") { if (!lienDirect()) section(); }
  }
  function lancer() {
    if (!lienDirect()) vue();
    window.addEventListener("hashchange", function () { if (!lienDirect()) vue(); });
    window.addEventListener("popstate", function () { setTimeout(vue, 30); });
    var t = null; new MutationObserver(function () { clearTimeout(t); t = setTimeout(function () { decorer(); recherche(); }, 350); }).observe(document.body, { childList: true, subtree: true });
  }
  window.CRTrajet = { ouvrir: ouvrir, enCours: enCours, enrichir: enrichir, card: card, vers: vers };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lancer); else lancer();
})();
