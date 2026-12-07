/* Cotes & Routes : sept rubriques enrichies (v49, 07/12/2026, marathon).
   Données déjà tenues à jour par les robots : routes.json (lignes régulières), wikidata.json (passagers),
   bts.json (ponctualité BTS, domaine public), ntsb.json (enquêtes NTSB, domaine public), fleetage.json (FAA).
   Rubriques : lignes, aeroport, cmpcie, cmpap, horaires, accidents, registre. Aviation militaire écartée. */
(function () {
  "use strict";
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x, d) { return x == null ? "–" : Number(x).toLocaleString("fr-FR", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
  function pc(x) { return x == null ? "–" : (x > 0 ? "+" : "") + nb(x, 1) + " %"; }
  function date(s) { if (!s) return ""; var p = s.split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : p.length === 2 ? MOIS[+p[1] - 1] + " " + p[0] : s; }

  function place(sec, d) {
    var vue = sec.querySelector(".ey-vue");
    var fam = Array.prototype.filter.call(sec.querySelectorAll("h2,h3,.group"), function (e) { return /Dans la même famille/.test(e.textContent) && e.parentNode === sec; })[0];
    if (vue && vue.parentNode === sec) vue.insertAdjacentElement("afterend", d);
    else if (fam) sec.insertBefore(d, fam); else sec.appendChild(d);
  }
  function cadre(v, id, titre, note) {
    var sec = document.querySelector('section[data-view="' + v + '"]');
    if (!sec || document.getElementById(id)) return null;
    var d = document.createElement("div");
    d.id = id; d.className = "group v49"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2>' + (note ? '<p class="note">' + esc(note) + '</p>' : "");
    place(sec, d);
    return d;
  }
  function bloc(v, id, titre, note, cols, source) {
    var d = cadre(v, id, titre, note);
    if (!d) return null;
    d.insertAdjacentHTML("beforeend",
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v49n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 0 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>');
    return d;
  }
  function remplir(d, L, n0) {
    if (!L || !L.length) throw new Error("vide");
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v49n");
    var cle = L.map(function (r) { return norm(r.join(" ")); }), max = n0 || 30;
    function rendre() {
      var mots = norm(q.value).split(" ").filter(Boolean), h = [], k = 0;
      L.forEach(function (r, i) {
        if (!mots.every(function (m) { return cle[i].indexOf(m) >= 0; })) return;
        k++;
        if (k <= (mots.length ? 300 : max)) h.push('<tr>' + r.map(function (x, j) { return '<td style="padding:6px;border-bottom:1px solid rgba(128,128,128,.3);text-align:' + (j > 0 ? "right;white-space:nowrap" : "left") + '">' + esc(x) + '</td>'; }).join("") + '</tr>');
      });
      tb.innerHTML = h.join("") || '<tr><td colspan="9" style="padding:6px">Aucun résultat.</td></tr>';
      n.textContent = k > (mots.length ? 300 : max) ? h.length + " premières lignes sur " + k + " ; tapez un nom pour chercher dans tout le tableau." : k + " ligne" + (k > 1 ? "s" : "") + " sur " + L.length + ".";
    }
    q.oninput = rendre;
    rendre();
  }
  function echec(d) { var n = d && d.querySelector(".v49n"); if (n) n.textContent = "Données momentanément indisponibles."; }
  function barres(L, unite) {
    var max = L.length ? L[0][1] : 1;
    return '<div style="display:grid;gap:6px;margin:10px 0">' + L.map(function (x) {
      return '<div style="display:grid;grid-template-columns:minmax(90px,32%) 1fr auto;gap:8px;align-items:center;font-size:.9em"><span>' + esc(x[0]) + '</span>' +
        '<span style="display:block;height:12px;border-radius:6px;background:currentColor;opacity:.55;width:' + Math.max(2, Math.round(100 * x[1] / max)) + '%"></span>' +
        '<span style="white-space:nowrap">' + esc(x[2]) + '</span></div>';
    }).join("") + '</div>';
  }
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  function mois(s) { var p = String(s || "").split("-"); return p.length >= 2 ? MOIS[+p[1] - 1] + " " + p[0] : s; }
  var C = {};
  function lire(f) {
    if (!C[f]) C[f] = fetch("data/" + f, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return C[f];
  }
  function tableau(v, id, titre, note, cols, source, fichiers, f, n) {
    var d = bloc(v, id, titre, note, cols, source);
    if (d) Promise.all(fichiers.map(lire)).then(function (X) { remplir(d, f.apply(null, X), n); }).catch(function () { echec(d); });
  }
  var CIE_US = { AA: "American Airlines", AS: "Alaska Airlines", B6: "JetBlue", DL: "Delta Air Lines", F9: "Frontier", G4: "Allegiant Air", HA: "Hawaiian Airlines", MQ: "Envoy Air", NK: "Spirit Airlines", OH: "PSA Airlines", OO: "SkyWest", UA: "United Airlines", WN: "Southwest", YX: "Republic Airways", "9E": "Endeavor Air", YV: "Mesa Airlines", QX: "Horizon Air", EV: "ExpressJet" };
  var OACI_US = { DAL: "Delta Air Lines", AAL: "American Airlines", UAL: "United Airlines", SWA: "Southwest", FDX: "FedEx", UPS: "UPS Airlines", SKW: "SkyWest", JBU: "JetBlue", ASA: "Alaska Airlines", NKS: "Spirit Airlines", FFT: "Frontier", AAY: "Allegiant Air", HAL: "Hawaiian Airlines", RPA: "Republic Airways", ENY: "Envoy Air", EDV: "Endeavor Air", ASH: "Mesa Airlines", PDT: "Piedmont Airlines", JIA: "PSA Airlines", GJS: "GoJet", ATN: "Air Transport International", GTI: "Atlas Air", ABX: "ABX Air", EJA: "NetJets", KFS: "Kalitta Charters", CKS: "Kalitta Air", SCX: "Sun Country", QXE: "Horizon Air", CPZ: "Compass Airlines", AWI: "Air Wisconsin", UCA: "CommuteAir", SUB: "Suburban Air Freight", MXY: "Breeze Airways", VXP: "Avelo Airlines", KEN: "Kenmore Air", GLA: "Great Lakes", LOF: "Trans States", XSR: "Executive AirShare", LXJ: "Flexjet", TMS: "Tempus Jets", BXR: "Redding Aero", CHA: "Chautauqua", SQH: "Sierra Pacific", DSU: "Delta Private Jets", MAF: "Mission Aviation Fellowship", WIG: "Wiggins Airways", AER: "Alaska Central Express", GYP: "Aerodynamics", BTQ: "Boutique Air", NHK: "Hawkeye", JTL: "Jet Linx", COO: "Cooper Aviation", ASQ: "ExpressJet", YEL: "Yellowstone", CAP: "Capitol Air Express", ERH: "Era Alaska", BHR: "Bighorn Airways", AHF: "Aspen Helicopters", GNZ: "Gulf & Caribbean Cargo", SSY: "Berry Aviation", LPC: "Lynden Pacific", GLF: "Gulf and Caribbean", LKP: "Lake Clark Air" };
  var MILI = /^(RCH|AIO|CNV|NAVY|PAT|RRR|IAM|GAF|FAF|BAF|NAF|SHF|PLF|AME|CTM|ASY|RFR|SUI|DUKE|VV|SAM|EXEC)/;
  var BTS = "Source : Bureau of Transportation Statistics (BTS), ministère américain des Transports – domaine public ; robot « BTS » (chaque mois).";
  var RTE = "Source : airline-route-data (lignes régulières publiées, données ouvertes) ; mise à jour automatique chaque semaine.";

  /* 1. Lignes : les plus longues sans escale, aéroports les plus reliés */
  function lignes() {
    tableau("lignes", "v49-longues", "📏 Les plus longues lignes régulières sans escale",
      "Lignes régulières classées par distance (orthodromie entre les deux aéroports) et durée de vol prévue. Chaque ligne n’apparaît qu’une fois, dans un sens.",
      ["Ligne", "Distance (km)", "Durée prévue", "Compagnies"], RTE, ["routes.json"],
      function (R) {
        var vu = {}, L = [], A = R.airports;
        Object.keys(R.routes).forEach(function (o) {
          R.routes[o].forEach(function (x) {
            var p = x.split(","), d = p[0], k = [o, d].sort().join("-");
            if (vu[k]) return; vu[k] = 1;
            var c = (p[3] || "").split(" ").filter(Boolean).map(function (h) { var e = R.carriers[parseInt(h, 16)]; return e ? e[1] : ""; }).filter(Boolean);
            L.push([+p[1], +p[2], o, d, c]);
          });
        });
        L.sort(function (a, b) { return b[0] - a[0]; });
        function nom(c) { var a = A[c]; return a ? a[1] + " (" + c + ")" : c; }
        return L.slice(0, 400).map(function (r) { return [nom(r[2]) + " – " + nom(r[3]), nb(r[0]), Math.floor(r[1] / 60) + " h " + String(r[1] % 60).padStart(2, "0"), r[4].slice(0, 3).join(", ")]; });
      }, 30);
    tableau("lignes", "v49-relies", "🕸️ Les aéroports les plus reliés du monde",
      "Nombre de destinations desservies sans escale par des vols réguliers, nombre de pays atteints et de compagnies présentes.",
      ["Aéroport", "Destinations", "Pays", "Compagnies"], RTE, ["routes.json"],
      function (R) {
        var A = R.airports, L = [];
        Object.keys(R.routes).forEach(function (o) {
          var pays = {}, cies = {};
          R.routes[o].forEach(function (x) { var p = x.split(","), a = A[p[0]]; if (a) pays[a[2]] = 1; (p[3] || "").split(" ").forEach(function (h) { if (h) cies[h] = 1; }); });
          var a = A[o];
          L.push([a ? a[0] + " – " + a[1] + " (" + o + ")" : o, R.routes[o].length, Object.keys(pays).length, Object.keys(cies).length]);
        });
        L.sort(function (a, b) { return b[1] - a[1]; });
        return L.slice(0, 500).map(function (r) { return [r[0], nb(r[1]), nb(r[2]), nb(r[3])]; });
      }, 30);
  }

  /* 2. Fiche aéroport : passagers année par année (Wikidata) */
  function aeroport() {
    tableau("aeroport", "v49-pax", "👥 Passagers des aéroports, année par année",
      "Dernière année connue, record et comparaison avec 2019 pour les aéroports dont Wikidata publie la fréquentation (chiffres des gestionnaires). Tapez un nom ou un code pour voir un aéroport.",
      ["Aéroport", "Dernière année", "Passagers", "Record (année)", "Par rapport à 2019", "Ouverture"],
      "Source : Wikidata (CC0), chiffres publiés par les aéroports ; robot « Wikidata » (chaque jour). Noms : airline-route-data.",
      ["wikidata.json", "routes.json"],
      function (W, R) {
        var L = [];
        Object.keys(W.airports).forEach(function (c) {
          var a = W.airports[c], p = a.pax || {}, an = Object.keys(p).sort();
          if (!an.length) return;
          var der = an[an.length - 1], rec = an.reduce(function (m, y) { return p[y] > p[m] ? y : m; }, an[0]);
          var n = R.airports[c], nom = n ? n[0] + " – " + n[1] + " (" + c + ")" : ((a.na || [])[0] || c) + " (" + c + ")";
          L.push([p[der], [nom, der, nb(p[der]), nb(p[rec]) + " (" + rec + ")", p["2019"] ? pc(100 * (p[der] / p["2019"] - 1)) : "–", (a.open || "").slice(0, 4) || "–"]]);
        });
        L.sort(function (a, b) { return b[0] - a[0]; });
        return L.map(function (x) { return x[1]; });
      }, 40);
  }

  /* 3. Comparateur de compagnies : ponctualité des compagnies américaines */
  function cmpcie() {
    tableau("cmpcie", "v49-bts-cie", "⏱️ Ponctualité des compagnies américaines (12 derniers mois)",
      "Toutes les compagnies qui déclarent leurs vols au ministère américain des Transports : part des vols arrivés à moins de 15 minutes de l’horaire, annulations, déroutements et retard moyen à l’arrivée.",
      ["Compagnie", "Vols", "À l’heure", "Annulés", "Déroutés", "Retard moyen"], BTS, ["bts.json"],
      function (B) {
        var t = document.querySelector("#v49-bts-cie h2");
        if (t && B.mois && t.textContent.indexOf(" – ") < 0) t.textContent += " – " + mois(B.mois[0]) + " à " + mois(B.mois[B.mois.length - 1]);
        return Object.keys(B.carriers).map(function (c) { return [c, B.carriers[c]]; })
          .sort(function (a, b) { return b[1].ponctualite - a[1].ponctualite; })
          .map(function (x) { var v = x[1]; return [(CIE_US[x[0]] || x[0]) + " (" + x[0] + ")", nb(v.vols), nb(v.ponctualite, 1) + " %", nb(v.annulations, 2) + " %", nb(v.deroutements, 2) + " %", nb(v.retard_moyen_min, 1) + " min"]; });
      }, 30);
  }

  /* 4. Comparateur d'aéroports : ponctualité des aéroports américains */
  function cmpap() {
    tableau("cmpap", "v49-bts-ap", "⏱️ Ponctualité des aéroports américains (12 derniers mois)",
      "Les 243 aéroports des États-Unis suivis par le ministère des Transports, classés par nombre de vols : part des vols à l’heure (moins de 15 minutes de retard), annulations et retard moyen. Tapez un code (JFK, LAX…) ou une partie de nom.",
      ["Aéroport", "Vols", "À l’heure", "Annulés", "Retard moyen", "Première cause de retard"], BTS, ["bts.json", "routes.json"],
      function (B, R) {
        var CA = { CarrierDelay: "compagnie", WeatherDelay: "météo", NASDelay: "contrôle aérien", SecurityDelay: "sûreté", LateAircraftDelay: "avion arrivé en retard" };
        return Object.keys(B.airports).map(function (c) { return [c, B.airports[c]]; })
          .sort(function (a, b) { return b[1].vols - a[1].vols; })
          .map(function (x) {
            var v = x[1], n = R.airports[x[0]], k = v.causes_min || {}, top = Object.keys(k).sort(function (a, b) { return k[b] - k[a]; })[0];
            return [(n ? n[1] + " – " + n[0] : x[0]) + " (" + x[0] + ")", nb(v.vols), nb(v.ponctualite, 1) + " %", nb(v.annulations, 2) + " %", nb(v.retard_moyen_min, 1) + " min", CA[top] || "–"];
          });
      }, 30);
  }

  /* 5. Horaires : ponctualité mois par mois */
  function horaires() {
    tableau("horaires", "v49-mois", "📅 Les horaires sont-ils tenus ? Mois par mois aux États-Unis",
      "Part des vols arrivés à moins de 15 minutes de l’horaire publié, compagnie par compagnie, sur les six derniers mois connus (seul pays à publier ces chiffres pour chaque vol).",
      ["Compagnie"], BTS, ["bts.json"],
      function (B) {
        var M = B.mois.slice(-6), th = document.querySelector("#v49-mois thead tr");
        if (th && th.children.length === 1) M.forEach(function (m) { th.insertAdjacentHTML("beforeend", '<th style="text-align:right;padding:6px;border-bottom:2px solid currentColor">' + esc(mois(m)) + "</th>"); });
        return Object.keys(B.carrier_monthly).sort(function (a, b) { return (B.carriers[b] || {}).vols - (B.carriers[a] || {}).vols; })
          .map(function (c) { return [(CIE_US[c] || c)].concat(M.map(function (m) { var x = B.carrier_monthly[c][m]; return x == null ? "–" : nb(x, 1) + " %"; })); });
      }, 30);
  }

  /* 6. Accidents : base NTSB année par année */
  function accidents() {
    tableau("accidents", "v49-ntsb-an", "📊 Enquêtes NTSB sur l’aviation commerciale, année par année",
      "Événements des vols commerciaux (règlements 121 : compagnies, 135 : taxis aériens et lignes régionales, 129 : compagnies étrangères aux États-Unis) enquêtés par le NTSB, avec leur gravité. La plupart sont des incidents sans blessé grave.",
      ["Année", "Événements", "Compagnies (121)", "Mortels", "Graves", "Morts"], "Source : National Transportation Safety Board (NTSB), domaine public ; robot « NTSB » (chaque jour).", ["ntsb.json"],
      function (N) {
        var A = {};
        N.items.forEach(function (i) {
          var y = (i[0] || "").slice(0, 4); if (!y) return;
          var a = A[y] = A[y] || [0, 0, 0, 0, 0];
          a[0]++; if (i[7] === "121") a[1]++; if (i[9] === "FATL") a[2]++; if (i[9] === "SERS") a[3]++; a[4] += +i[10] || 0;
        });
        return Object.keys(A).sort().reverse().map(function (y) { return [y].concat(A[y].map(function (x) { return nb(x); })); });
      }, 15);
  }

  /* 7. Nouveaux avions et flottes : âge des flottes américaines */
  function registre() {
    tableau("registre", "v49-age", "🗓️ Âge des flottes des exploitants américains",
      "Âge moyen et médian des avions de chaque exploitant immatriculé aux États-Unis (année de construction du registre de la FAA), plus jeune et plus vieil appareil, et part des avions de plus de 20 ans. Exploitants d’au moins 10 avions.",
      ["Exploitant", "Avions datés", "Âge moyen", "Âge médian", "Le plus jeune", "Le plus vieux", "Plus de 20 ans"],
      "Source : registre de la FAA (domaine public) croisé avec la base des appareils OpenSky ; robot « Âge des flottes ».", ["fleetage.json"],
      function (F) {
        return Object.keys(F.operators).filter(function (c) { return F.operators[c].n >= 10 && !MILI.test(c); })
          .sort(function (a, b) { return F.operators[b].n - F.operators[a].n; })
          .map(function (c) { var o = F.operators[c]; return [(OACI_US[c] ? OACI_US[c] + " (" + c + ")" : c), nb(o.n), nb(o.moy, 1) + " ans", o.med + " ans", o.min + " an" + (o.min > 1 ? "s" : ""), o.max + " ans", nb(100 * o.plus20 / o.n) + " %"]; });
      }, 30);
  }

  var F = { lignes: lignes, aeroport: aeroport, cmpcie: cmpcie, cmpap: cmpap, horaires: horaires, accidents: accidents, registre: registre };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (!F[v]) return;
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
