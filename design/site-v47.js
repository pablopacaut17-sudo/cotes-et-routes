/* Cotes & Routes : neuf rubriques enrichies (v47, 05/12/2026, séance du soir).
   Données : data/infrastructures.json (robot infrastructures.yml, OurAirports, domaine public, deux fois par semaine).
   - Pistes : les plus longues pistes des aéroports à vols réguliers, revêtements des pistes du monde.
   - Aéroports du monde : les plus hauts et les plus bas.
   - Grands classements : records géographiques des aéroports à vols réguliers.
   - Pays : infrastructures aéroportuaires de chaque pays (aéroports, hélistations, hydrobases, pistes).
   - Aérodromes de France : la France région par région, les plus hauts terrains.
   - Comment vole un avion : balises de radionavigation et fréquences radio des aérodromes.
   - Convertisseur : table de l'atmosphère type OACI (calculée).
   - Fiche pays : infrastructures du pays choisi ; Le trafic dans le monde : les aéroports continent par continent.
   Aviation militaire écartée par le robot (bases aériennes, TACAN). */
(function () {
  "use strict";
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x, d) { return Number(x).toLocaleString("fr-FR", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
  var PN = null;
  try { PN = new Intl.DisplayNames(["fr"], { type: "region" }); } catch (e) { }
  function pays(c) { if (!c) return ""; try { var n = PN && PN.of(c); return n && n !== c ? n : c; } catch (e) { return c; } }
  var cache = {};
  function charger(u) {
    if (!cache[u]) cache[u] = fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return cache[u];
  }
  var INFRA = "data/infrastructures.json";
  var SRC = "Source : OurAirports (données du domaine public, ourairports.com/data), tenues à jour par un robot deux fois par semaine ; aviation militaire écartée. Valeurs déclarées par la base : une erreur reste possible, les publications officielles (AIP) font foi.";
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
    d.id = id; d.className = "group v47"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2>' + (note ? '<p class="note">' + esc(note) + '</p>' : "");
    place(sec, d);
    return d;
  }
  function bloc(v, id, titre, note, cols, source) {
    var d = cadre(v, id, titre, note);
    if (!d) return null;
    d.insertAdjacentHTML("beforeend",
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v47n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 1 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source || SRC) + '</p>');
    return d;
  }
  function remplir(d, L, n0) {
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v47n");
    var cle = L.map(function (r) { return norm(r.join(" ")); }), max = n0 || 30;
    function rendre() {
      var mots = norm(q.value).split(" ").filter(Boolean), h = [], k = 0;
      L.forEach(function (r, i) {
        if (!mots.every(function (m) { return cle[i].indexOf(m) >= 0; })) return;
        k++;
        if (k <= (mots.length ? 300 : max)) h.push('<tr>' + r.map(function (x, j) { return '<td style="padding:6px;border-bottom:1px solid rgba(128,128,128,.3);text-align:' + (j > 1 ? "right;white-space:nowrap" : "left") + '">' + esc(x) + '</td>'; }).join("") + '</tr>');
      });
      tb.innerHTML = h.join("") || '<tr><td colspan="9" style="padding:6px">Aucun résultat.</td></tr>';
      n.textContent = k > (mots.length ? 300 : max) ? h.length + " premières lignes sur " + k + " ; tapez un nom pour chercher dans tout le tableau." : k + " ligne" + (k > 1 ? "s" : "") + " sur " + L.length + ".";
    }
    q.oninput = rendre;
    rendre();
  }
  function echec(d) { var n = d && d.querySelector(".v47n"); if (n) n.textContent = "Données momentanément indisponibles."; }
  function m(ft) { return ft == null ? "–" : nb(Math.round(ft * 0.3048)) + " m"; }
  function ou(a) { return a.n + (a.v ? " (" + a.v + ")" : ""); }
  function codes(a) { return [a.i, a.o].filter(Boolean).join(" / "); }
  function barres(o, unite) {
    var L = Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var max = L.length ? L[0][1] : 1, tot = L.reduce(function (s, x) { return s + x[1]; }, 0);
    return '<div style="display:grid;gap:6px;margin:10px 0">' + L.map(function (x) {
      return '<div style="display:grid;grid-template-columns:minmax(90px,30%) 1fr auto;gap:8px;align-items:center;font-size:.9em"><span>' + esc(x[0]) + '</span>' +
        '<span style="display:block;height:12px;border-radius:6px;background:currentColor;opacity:.55;width:' + Math.max(2, Math.round(100 * x[1] / max)) + '%"></span>' +
        '<span style="white-space:nowrap">' + nb(x[1]) + (unite ? " " + unite : "") + ' (' + Math.round(100 * x[1] / tot) + ' %)</span></div>';
    }).join("") + '</div>';
  }

  /* 1. Pistes */
  function pistes() {
    var d = bloc("pistes", "v47-longues", "📏 Les plus longues pistes des aéroports à vols réguliers",
      "La plus longue piste de chacun des grands aéroports du monde, en mètres (une seule ligne par aéroport). Les pistes très longues se trouvent surtout en altitude ou dans les pays chauds, où l’air moins dense allonge la course au décollage.",
      ["Aéroport", "Pays", "Codes", "Piste", "Longueur", "Largeur", "Revêtement"]);
    if (d) charger(INFRA).then(function (o) {
      remplir(d, o.longues.map(function (a) { return [ou(a), pays(a.p), codes(a), a.q, nb(a.m) + " m", a.l ? nb(a.l) + " m" : "–", a.s]; }), 30);
    }).catch(function () { echec(d); });
    var r = cadre("pistes", "v47-rev", "🛣️ Les revêtements des pistes du monde",
      "Toutes les pistes en service des aérodromes civils recensés (hélistations comprises), selon leur revêtement : bitume et béton pour les pistes « revêtues » ; herbe, terre, gravier, sable, neige ou eau pour les autres.");
    if (r) charger(INFRA).then(function (o) {
      r.insertAdjacentHTML("beforeend", barres(o.revetements, "pistes") + '<p class="note">' + nb(o.totaux.pistes) + " pistes en service dans " + nb(o.totaux.lieux) + " aérodromes, aéroports, hélistations et hydrobases civils. " + esc(SRC) + "</p>");
    }).catch(function () { });
  }

  /* 2. Aéroports du monde : les plus hauts et les plus bas */
  function aeroports() {
    var d = bloc("aeroports", "v47-hauts", "🏔️ Les aéroports les plus hauts du monde",
      "Les 50 aéroports à vols réguliers les plus élevés. Au-dessus de 2 500 m, l’air est si peu dense que les avions décollent moins chargés, sur de longues pistes, et les cabines reçoivent parfois de l’oxygène d’appoint.",
      ["Aéroport", "Pays", "Codes", "Altitude", "En pieds"]);
    if (d) charger(INFRA).then(function (o) {
      remplir(d, o.hauts.map(function (a) { return [ou(a), pays(a.p), codes(a), m(a.alt), nb(a.alt) + " ft"]; }), 20);
    }).catch(function () { echec(d); });
    var b = bloc("aeroports", "v47-bas", "🌊 Les aéroports les plus bas du monde",
      "Aéroports à vols réguliers situés au niveau de la mer ou en dessous, souvent au bord de la mer Caspienne (−28 m).",
      ["Aéroport", "Pays", "Codes", "Altitude", "En pieds"]);
    if (b) charger(INFRA).then(function (o) {
      remplir(b, o.bas.map(function (a) { return [ou(a), pays(a.p), codes(a), m(a.alt), nb(a.alt) + " ft"]; }), 15);
    }).catch(function () { echec(b); });
  }

  /* 3. Grands classements : records géographiques */
  function classements() {
    var d = cadre("classements", "v47-rec", "🧭 Les records des aéroports à vols réguliers",
      "Le plus au nord, le plus au sud, le plus haut, le plus bas, la plus longue piste et le plus de pistes, parmi les aéroports desservis par des vols réguliers.");
    if (!d) return;
    d.insertAdjacentHTML("beforeend", '<p class="note v47n">Chargement…</p>');
    charger(INFRA).then(function (o) {
      d.querySelector(".v47n").remove();
      d.insertAdjacentHTML("beforeend", '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;margin:10px 0">' + o.records.map(function (a) {
        return '<div style="border:1px solid rgba(128,128,128,.35);border-radius:10px;padding:10px"><div class="note" style="margin:0">' + esc(a.t) + '</div>' +
          '<div style="font-size:1.35em;font-weight:700;margin:4px 0">' + esc(a.val) + '</div><div>' + esc(ou(a)) + '</div><div class="note" style="margin:0">' + esc(pays(a.p)) + (codes(a) ? " · " + esc(codes(a)) : "") + '</div></div>';
      }).join("") + '</div><p class="note">' + nb(o.totaux.reguliers) + " aéroports à vols réguliers examinés. " + esc(SRC) + "</p>");
    }).catch(function () { var n = d.querySelector(".v47n"); if (n) n.textContent = "Données momentanément indisponibles."; });
  }

  /* 4. Pays : infrastructures */
  function lpays() {
    var d = bloc("pays", "v47-pays", "🛬 Les infrastructures aéroportuaires de chaque pays",
      "Pour chaque pays et territoire : aéroports desservis par des vols réguliers, grands et moyens aéroports, petits aérodromes, hélistations et hydrobases, pistes en service (dont revêtues) et la plus longue piste. Classement par nombre de lieux recensés ; tapez un pays pour le retrouver.",
      ["Pays", "Plus longue piste", "Vols réguliers", "Grands et moyens", "Petits aérodromes", "Hélistations", "Hydrobases", "Pistes (revêtues)"]);
    if (d) charger(INFRA).then(function (o) {
      var L = Object.keys(o.pays).map(function (c) {
        var p = o.pays[c], t = p.g + p.m + p.p + p.h + p.y + p.b;
        return [pays(c), p.lp ? nb(p.lp) + " m · " + p.lpn : "–", nb(p.r), nb(p.g + p.m), nb(p.p), nb(p.h), nb(p.y), nb(p.pi) + " (" + nb(p.pr) + ")", t];
      }).sort(function (a, b) { return b[8] - a[8]; });
      L.forEach(function (r) { r.pop(); });
      remplir(d, L, 25);
    }).catch(function () { echec(d); });
  }

  /* 5. Aérodromes de France */
  function aerodromes() {
    var d = bloc("aerodromes", "v47-fr", "🇫🇷 Les aérodromes de France, région par région",
      "Nombre d’aéroports, d’aérodromes, d’hélistations et d’hydrobases recensés dans chaque région de métropole, la plus longue piste et le terrain le plus haut (altiports et altisurfaces compris).",
      ["Région", "Plus longue piste", "Vols réguliers", "Grands et moyens", "Petits aérodromes", "Hélistations", "Hydrobases", "Terrain le plus haut"]);
    if (d) charger(INFRA).then(function (o) {
      var L = Object.keys(o.france).map(function (k) {
        var g = o.france[k];
        return [g.nom, g.lp ? nb(g.lp) + " m · " + g.lpn : "–", nb(g.r), nb(g.g + g.m), nb(g.p), nb(g.h), nb(g.y), g.haut ? nb(g.hauta) + " m · " + g.haut : "–", g.g + g.m + g.p + g.h + g.y];
      }).sort(function (a, b) { return b[8] - a[8]; });
      L.forEach(function (r) { r.pop(); });
      remplir(d, L, 20);
    }).catch(function () { echec(d); });
    var h = bloc("aerodromes", "v47-frh", "⛰️ Les terrains d’aviation les plus hauts de France",
      "Altiports et altisurfaces de montagne, où l’on se pose en montée sur des pistes courtes et en pente, parfois sur glacier : leur usage exige une qualification de vol en montagne.",
      ["Terrain", "Codes", "Altitude", "En pieds"]);
    if (h) charger(INFRA).then(function (o) {
      remplir(h, o.france_hauts.map(function (a) { return [ou(a), codes(a), m(a.alt), nb(a.alt) + " ft"]; }), 15);
    }).catch(function () { echec(h); });
  }

  /* 6. Comment vole un avion : balises et fréquences */
  var BAL = { "NDB": "Balise non directionnelle : l’aiguille du radiocompas pointe vers elle (ondes moyennes).", "VOR": "Radiophare omnidirectionnel VHF : donne le relèvement (radial) de l’avion par rapport à la balise.", "VOR-DME": "VOR couplé à un DME : relèvement et distance en un seul point.", "DME": "Équipement de mesure de distance : l’avion lit sa distance oblique à la balise, en milles nautiques.", "NDB-DME": "NDB couplé à un DME.", "VORTAC": "VOR civil installé avec une balise de distance militaire : les avions civils en utilisent le VOR et la distance." };
  var FRQ = { "CTAF": "fréquence commune d’auto-information (terrain sans contrôle)", "TWR": "tour de contrôle", "UNIC": "Unicom, information d’aérodrome", "MISC": "divers", "A/D": "aérodrome", "RDO": "radio", "APP": "approche", "GND": "sol (roulage)", "ATIS": "message d’information automatique", "CNTR": "centre de contrôle en route", "AFIS": "service d’information de vol d’aérodrome", "AWOS": "station météo automatique", "INFO": "information de vol", "CLD": "délivrance des clairances", "ASOS": "station météo automatique", "FSS": "station d’information de vol", "A/G": "air-sol", "ATF": "fréquence de trafic d’aérodrome", "DEP": "départ", "OPS": "opérations de la compagnie ou de l’aéroport", "RADIO": "radio", "RCO": "relais radio à distance", "ACC": "centre de contrôle régional", "RDR": "radar", "PMSV": "météo (service militaire, rare au civil)" };
  function comprendre() {
    var d = cadre("comprendre", "v47-bal", "📡 Les balises de radionavigation du monde",
      "Avant le GPS, les avions suivaient des routes jalonnées de balises radio au sol. Elles restent la référence de secours et servent encore aux approches. Combien en compte-t-on, de chaque type ?");
    if (d) charger(INFRA).then(function (o) {
      d.insertAdjacentHTML("beforeend", barres(o.balises, "") + '<ul style="margin:6px 0 0 18px;font-size:.92em">' + Object.keys(o.balises).map(function (k) { return '<li><b>' + esc(k) + '</b> : ' + esc(BAL[k] || "") + '</li>'; }).join("") + '</ul>');
      var P = Object.keys(o.balises_pays).map(function (c) { var q = o.balises_pays[c], t = 0; for (var k in q) t += q[k]; return [c, t, q]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 15);
      d.insertAdjacentHTML("beforeend", '<h3 style="margin-top:14px">Les pays les mieux équipés</h3><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em"><thead><tr><th style="text-align:left;padding:6px;border-bottom:2px solid currentColor">Pays</th><th style="text-align:right;padding:6px;border-bottom:2px solid currentColor">Balises</th><th style="text-align:left;padding:6px;border-bottom:2px solid currentColor">Détail</th></tr></thead><tbody>' +
        P.map(function (x) { return '<tr><td style="padding:6px;border-bottom:1px solid rgba(128,128,128,.3)">' + esc(pays(x[0])) + '</td><td style="padding:6px;text-align:right;border-bottom:1px solid rgba(128,128,128,.3)">' + nb(x[1]) + '</td><td style="padding:6px;border-bottom:1px solid rgba(128,128,128,.3);font-size:.9em">' + esc(Object.keys(x[2]).sort(function (a, b) { return x[2][b] - x[2][a]; }).map(function (k) { return k + " " + x[2][k]; }).join(", ")) + '</td></tr>'; }).join("") +
        '</tbody></table></div><p class="note">' + nb(o.totaux.balises) + " balises civiles recensées (balises TACAN militaires écartées). " + esc(SRC) + "</p>");
    }).catch(function () { });
    var f = cadre("comprendre", "v47-frq", "📻 À qui parle le pilote ? Les fréquences radio des aérodromes",
      "Chaque aérodrome publie ses fréquences : tour, sol, approche, message ATIS… Voici les plus répandues dans le monde, avec leur rôle.");
    if (f) charger(INFRA).then(function (o) {
      var L = Object.keys(o.frequences).map(function (k) { return [k + (FRQ[k] ? " – " + FRQ[k] : ""), o.frequences[k]]; });
      var obj = {}; L.forEach(function (x) { obj[x[0]] = x[1]; });
      f.insertAdjacentHTML("beforeend", barres(obj, "") + '<p class="note">' + nb(o.totaux.frequences) + " fréquences d’aérodromes civils recensées, surtout en Amérique du Nord et en Europe. " + esc(SRC) + "</p>");
    }).catch(function () { });
  }

  /* 7. Convertisseur : atmosphère type */
  function isa(ft) {
    var h = ft * 0.3048, T, P;
    if (h <= 11000) { T = 288.15 - 0.0065 * h; P = 1013.25 * Math.pow(T / 288.15, 5.25588); }
    else { T = 216.65; P = 226.321 * Math.exp(-9.80665 * 0.0289644 * (h - 11000) / (8.31447 * 216.65)); }
    return { T: T - 273.15, P: P, s: (P / 1013.25) / (T / 288.15), a: 38.9679 * Math.sqrt(T) };
  }
  function convertisseur() {
    var d = cadre("convertisseur", "v47-isa", "🌡️ L’atmosphère type de l’OACI, niveau par niveau",
      "L’atmosphère normalisée sert de référence à tous les instruments et performances : 15 °C et 1 013,25 hPa au niveau de la mer, puis −6,5 °C par 1 000 m jusqu’à 11 000 m (36 089 ft), et −56,5 °C au-dessus. Tapez une altitude pour la calculer.");
    if (!d) return;
    d.insertAdjacentHTML("beforeend", '<div class="controls"><input type="number" inputmode="numeric" min="-2000" max="60000" step="100" placeholder="Altitude en pieds, ex. 35000" aria-label="Altitude en pieds"></div><p class="v47isa" style="font-weight:600"></p>' +
      '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em"><thead><tr>' + ["Niveau", "Altitude", "Température", "Pression", "Densité de l’air", "Vitesse du son"].map(function (h, j) { return '<th style="text-align:' + (j ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + h + '</th>'; }).join("") + '</tr></thead><tbody></tbody></table></div>' +
      '<p class="note">Calcul selon l’atmosphère type OACI (Doc 7488) ; la densité est donnée en pourcentage de celle du niveau de la mer. Le niveau de vol (FL) est l’altitude-pression en centaines de pieds.</p>');
    function ligne(ft) { var x = isa(ft); return ["FL" + ("00" + Math.round(ft / 100)).slice(-3), nb(ft) + " ft · " + nb(Math.round(ft * 0.3048)) + " m", nb(x.T, 1) + " °C", nb(x.P, 1) + " hPa", nb(100 * x.s, 1) + " %", nb(x.a) + " kt"]; }
    var H = [];
    for (var ft = 0; ft <= 45000; ft += ft < 10000 ? 2000 : 5000) H.push('<tr>' + ligne(ft).map(function (c, j) { return '<td style="padding:6px;border-bottom:1px solid rgba(128,128,128,.3);text-align:' + (j ? "right;white-space:nowrap" : "left") + '">' + esc(c) + '</td>'; }).join("") + '</tr>');
    d.querySelector("tbody").innerHTML = H.join("");
    var q = d.querySelector("input"), out = d.querySelector(".v47isa");
    q.oninput = function () { var v = parseFloat(q.value); if (isNaN(v) || v < -2000 || v > 60000) { out.textContent = ""; return; } var l = ligne(v); out.textContent = l[1] + " : " + l[2] + ", " + l[3] + ", densité " + l[4] + ", vitesse du son " + l[5] + "."; };
  }

  /* 8. Fiche pays : infrastructures du pays choisi */
  function codePays(nom) {
    var n = norm(nom); if (!n) return null;
    if (/^[a-z]{2}$/.test(n)) return n.toUpperCase();
    var best = null;
    return charger(INFRA).then(function (o) {
      Object.keys(o.pays).forEach(function (c) { var x = norm(pays(c)); if (x === n || (!best && x.indexOf(n) === 0)) best = c; });
      return best;
    });
  }
  function fichepays() {
    var d = cadre("fichepays", "v47-fp", "🛬 Les infrastructures aéroportuaires du pays", "");
    if (!d) return;
    d.insertAdjacentHTML("beforeend", '<div class="v47fp"><p class="note">Choisissez un pays ci-dessus pour voir ses aéroports, hélistations, hydrobases, pistes et balises.</p></div>');
    var inp = document.getElementById("fpA"), go = document.getElementById("fpGo"), out = d.querySelector(".v47fp");
    function maj() {
      var v = inp ? inp.value : "";
      Promise.resolve(codePays(v)).then(function (c) {
        if (!c) return;
        return charger(INFRA).then(function (o) {
          var p = o.pays[c]; if (!p) { out.innerHTML = '<p class="note">Aucun aérodrome civil recensé pour ce pays.</p>'; return; }
          var b = o.balises_pays[c] || {}, nbal = 0; for (var k in b) nbal += b[k];
          var cases = [["Aéroports à vols réguliers", p.r], ["Grands et moyens aéroports", p.g + p.m], ["Petits aérodromes", p.p], ["Hélistations", p.h], ["Hydrobases", p.y], ["Pistes en service", p.pi], ["dont revêtues", p.pr], ["Balises de radionavigation", nbal]];
          out.innerHTML = '<h3 style="margin:8px 0">' + esc(pays(c)) + '</h3><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px">' + cases.map(function (x) {
            return '<div style="border:1px solid rgba(128,128,128,.35);border-radius:10px;padding:8px"><div style="font-size:1.3em;font-weight:700">' + nb(x[1]) + '</div><div class="note" style="margin:0">' + esc(x[0]) + '</div></div>';
          }).join("") + '</div>' + (p.lp ? '<p>Plus longue piste : <b>' + nb(p.lp) + ' m</b> (' + esc(p.lpn) + ').</p>' : "") + '<p class="note">' + esc(SRC) + '</p>';
        });
      }).catch(function () { });
    }
    if (go) go.addEventListener("click", function () { setTimeout(maj, 50); });
    if (inp) { inp.addEventListener("change", maj); inp.addEventListener("keydown", function (e) { if (e.key === "Enter") setTimeout(maj, 50); }); }
    maj();
  }

  /* 9. Le trafic dans le monde : continents */
  var CONT = { EU: "Europe", NA: "Amérique du Nord", SA: "Amérique du Sud", AS: "Asie", AF: "Afrique", OC: "Océanie", AN: "Antarctique" };
  function mondial() {
    var d = bloc("mondial", "v47-cont", "🗺️ Les aéroports du monde, continent par continent",
      "Combien d’aéroports desservis par des vols réguliers, de grands et moyens aéroports, de petits aérodromes, d’hélistations et d’hydrobases sur chaque continent. L’Amérique du Nord concentre à elle seule plus de la moitié des terrains d’aviation civils recensés.",
      ["Continent", "Lieux recensés", "Vols réguliers", "Grands et moyens", "Petits aérodromes", "Hélistations", "Hydrobases", "Pistes et aires"]);
    if (d) charger(INFRA).then(function (o) {
      var L = Object.keys(o.continents || {}).map(function (k) {
        var c = o.continents[k], t = c.g + c.m + c.p + c.h + c.y + c.b;
        return [CONT[k] || k, nb(t), nb(c.r), nb(c.g + c.m), nb(c.p), nb(c.h), nb(c.y), nb(c.pi), t];
      }).sort(function (a, b) { return b[8] - a[8]; });
      L.forEach(function (r) { r.pop(); });
      if (!L.length) throw new Error("vide");
      remplir(d, L, 10);
    }).catch(function () { echec(d); });
  }

  var F = { fichepays: fichepays, mondial: mondial, pistes: pistes, aeroports: aeroports, classements: classements, pays: lpays, aerodromes: aerodromes, comprendre: comprendre, convertisseur: convertisseur };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (!F[v]) return;
    /* plusieurs essais : certaines rubriques se dessinent après le chargement de leurs propres données */
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
