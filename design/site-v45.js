/* Cotes & Routes : trois rubriques nourries par les robots (v45, 05/12/2026).
   - Météo : climat moyen des 348 plus grands aéroports, mois par mois (data/climate.json, robot opendata.yml, Meteostat).
   - Catalogue OACI des types : niveaux de bruit certifiés de chaque version d'avion et d'hélicoptère (data/noise.json, robot opendata.yml, EASA).
   - Catalogue : âge moyen des avions en service, type par type (data/fleetage-world.json, robot mise-a-jour.yml, base OpenSky).
   Les tableaux se mettent à jour tout seuls quand les robots renouvellent les fichiers. */
(function () {
  "use strict";
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x, d) { return Number(x).toLocaleString("fr-FR", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
  function val(x, d) { return x == null || isNaN(x) ? "–" : nb(x, d); }
  var cache = {};
  function charger(u) {
    if (!cache[u]) cache[u] = fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return cache[u];
  }
  function bloc(v, id, titre, note, cols, source) {
    var sec = document.querySelector('section[data-view="' + v + '"]');
    if (!sec || document.getElementById(id)) return null;
    var d = document.createElement("div");
    d.id = id; d.className = "group"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2><p class="note">' + esc(note) + '</p>' +
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v45n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 1 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>';
    var vue = sec.querySelector(".ey-vue");
    var fam = Array.prototype.filter.call(sec.querySelectorAll("h2,h3,.group"), function (e) { return /Dans la même famille/.test(e.textContent) && e.parentNode === sec; })[0];
    if (vue && vue.parentNode === sec) vue.insertAdjacentElement("afterend", d);
    else if (fam) sec.insertBefore(d, fam); else sec.appendChild(d);
    return d;
  }
  function remplir(d, L, n0) {
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v45n");
    var cle = L.map(function (r) { return norm(r.join(" ")); }), max = n0 || 40;
    function rendre() {
      var mots = norm(q.value).split(" ").filter(Boolean), h = [], k = 0;
      L.forEach(function (r, i) {
        if (!mots.every(function (m) { return cle[i].indexOf(m) >= 0; })) return;
        k++;
        if (k <= (mots.length ? 300 : max)) h.push('<tr>' + r.map(function (x, j) { return '<td style="padding:6px;border-bottom:1px solid rgba(128,128,128,.3);text-align:' + (j > 1 ? "right;white-space:nowrap" : "left") + '">' + esc(x) + '</td>'; }).join("") + '</tr>');
      });
      tb.innerHTML = h.join("") || '<tr><td colspan="9" style="padding:6px">Aucun résultat.</td></tr>';
      n.textContent = k > (mots.length ? 300 : max) ? h.length + " premiers sur " + k + " ; tapez un nom pour chercher dans tout le tableau." : k + " ligne" + (k > 1 ? "s" : "") + " sur " + L.length + ".";
    }
    q.oninput = rendre;
    rendre();
  }
  function echec(d) { var n = d && d.querySelector(".v45n"); if (n) n.textContent = "Données momentanément indisponibles."; }

  /* 1. Météo : climat moyen des aéroports, mois par mois */
  var MOISL = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  function meteo() {
    var d = bloc("meteo", "v45-climat", "🌡️ Le climat des grands aéroports, mois par mois",
      "Moyennes des dix dernières années mesurées par la station météo de chaque aéroport : température moyenne, minimale et maximale, pluie du mois, vent moyen et heures de soleil. Choisissez un mois ; l’ordre suit la taille des aéroports. Pratique pour savoir quel temps attend les voyageurs à l’arrivée.",
      ["Aéroport", "Ville (pays)", "Temp. moy. (°C)", "Min. (°C)", "Max. (°C)", "Pluie (mm)", "Vent (km/h)", "Soleil (h)"],
      "Source : Meteostat (licence CC BY-NC 4.0), moyennes mensuelles ; noms d’aéroports OurAirports (domaine public) ; fichier tenu à jour chaque semaine par un robot.");
    if (!d) return;
    var sel = document.createElement("select");
    sel.setAttribute("aria-label", "Mois");
    sel.innerHTML = MOISL.map(function (m, i) { return '<option value="' + (i + 1) + '">' + m + '</option>'; }).join("");
    sel.value = String(new Date().getMonth() + 1);
    sel.style.marginLeft = "8px";
    d.querySelector(".controls").appendChild(sel);
    Promise.all([charger("data/climate.json"), charger("data/airports.json").catch(function () { return {}; })]).then(function (r) {
      var C = r[0].airports || {}, N = {};
      ((r[1] && r[1].airports) || []).forEach(function (a) { N[a[0]] = a; });
      var codes = Object.keys(C);
      if (!codes.length) throw new Error("vide");
      function construire() {
        var m = sel.value, L = [];
        codes.forEach(function (k) {
          var x = (C[k].mois || {})[m];
          if (!x) return;
          var a = N[k];
          L.push([k + (a ? " – " + a[2].replace(/ (International )?Airport$/, "") : ""), a ? a[3] + " (" + a[4] + ")" : "–",
            val(x[0], 1), val(x[1], 1), val(x[2], 1), val(x[3]), val(x[4]), x[5] == null ? "–" : nb(x[5] / 60)]);
        });
        d.querySelector("h2").textContent = "🌡️ Le climat de " + L.length + " grands aéroports en " + MOISL[+m - 1];
        remplir(d, L, 40);
      }
      sel.onchange = construire;
      construire();
    }).catch(function () { echec(d); });
  }

  /* 2. Types OACI : niveaux de bruit certifiés (EASA) */
  var MILI = /A400M|C-27J|C-295|LUH|C-29A|U125|EC635|MRTT|KC-|Tanker/i;
  function bruit() {
    var d = bloc("typesoaci", "v45-bruit", "🔊 Le bruit certifié de chaque version d’avion",
      "Niveaux de bruit mesurés lors de la certification, en EPNdB (décibels perçus, corrigés de la durée et des sons aigus), aux trois points fixés par l’OACI : latéral (le long de la piste au décollage), survol (6,5 km après le lâcher des freins) et approche (2 km avant le seuil). Plus le total est bas, plus l’avion est discret ; 10 EPNdB de moins, c’est un bruit perçu deux fois plus faible.",
      ["Version (n° de fiche EASA)", "Masse max. (t)", "Latéral", "Survol", "Approche", "Total"],
      "Source : EASA, niveaux de bruit certifiés (fiches TCDSN) ; versions militaires écartées ; fichier tenu à jour chaque semaine par un robot.");
    if (!d) return;
    charger("data/noise.json").then(function (j) {
      var R = j.rows || {}, L = [];
      Object.keys(R).forEach(function (k) {
        var r = R[k];
        if (!r || MILI.test(k) || (r.lat == null && r.fo == null && r.app == null)) return;
        var t = r.lat != null && r.fo != null && r.app != null ? r.lat + r.fo + r.app : null;
        L.push([k, r.mtom ? nb(r.mtom / 1000, 1) : "–", val(r.lat, 1), val(r.fo, 1), val(r.app, 1), t == null ? "–" : nb(t, 1), r.mtom || 0]);
      });
      if (!L.length) throw new Error("vide");
      L.sort(function (a, b) { return b[6] - a[6]; });
      L.forEach(function (r) { r.pop(); });
      d.querySelector("h2").textContent = "🔊 Le bruit certifié de " + nb(L.length) + " versions d’avions et d’hélicoptères (EASA), de la plus lourde à la plus légère";
      remplir(d, L, 40);
    }).catch(function () { echec(d); });
  }

  /* 3. Catalogue : âge moyen des avions en service, type par type */
  var MILT = { C130: 1, P3: 1, H46: 1, K35R: 1, C17: 1, C5M: 1, E3TF: 1, E3CF: 1, P8: 1, A400: 1, C30J: 1, F16: 1, F18: 1, H60: 1 };
  var MAUVAIS = /^(C|KC|KDC|HH|VC|VH|AUH|EP|AC|UH|CH|MH|HC|RC|E|P|T|U|CC|CT|CE|L)-\d|BBJ|ACJ|Prestige|VIP|Corporate|Polaris|Voyager|Shavit|Orion|Spectre|Aya\b|Extender|Eagle|Lifter|Guardian/;
  var MARQUE = { AICSA: "Piper", "AIRFRAMES-DAKOTA CUB": "Piper", ATR: "ATR", "AGUSTAWESTLAND": "AgustaWestland" };
  function nomType(code, T) {
    var E = T[code];
    if (!E || !E.length) return code;
    var f = {};
    E.forEach(function (e) { f[e[0]] = (f[e[0]] || 0) + 1; });
    var mk = Object.keys(f).sort(function (a, b) { return f[b] - f[a]; })[0];
    var c = E.filter(function (e) { return e[0] === mk && !MAUVAIS.test(e[1]); });
    if (!c.length) return code;
    var dg = code.replace(/\D/g, "").slice(0, 2);
    function rang(e) { return dg && e[1].replace(/\D/g, "").indexOf(dg) >= 0 ? 0 : 1; }
    c.sort(function (a, b) { return rang(a) - rang(b) || a[1].length - b[1].length; });
    var m = MARQUE[mk] || mk.replace(/ \(.*$/, "").toLowerCase().replace(/(^|[ -])([a-z])/g, function (x, a, b) { return a + b.toUpperCase(); });
    return code + " – " + m + " " + c[0][1];
  }
  function ages() {
    var d = bloc("catalogue", "v45-age", "🕰️ L’âge des avions en service, type par type",
      "Âge moyen, âge médian et doyen des avions repérés en vol, d’après l’année de construction enregistrée dans la base publique des appareils d’OpenSky. Le classement va du type le plus représenté au plus rare ; la dernière colonne compte les avions de plus de 20 ans. Échantillon : seuls les avions dont l’année de construction est connue sont comptés.",
      ["Type", "Avions datés", "Âge moyen", "Âge médian", "Le plus jeune", "Le plus vieux", "Plus de 20 ans"],
      "Source : base des appareils OpenSky Network (année de construction), croisée avec les avions observés ; noms des types : registre OACI (doc. 8643) ; aviation militaire écartée ; fichier tenu à jour par un robot.");
    if (!d) return;
    Promise.all([charger("data/fleetage-world.json"), charger("data/types-all.json").catch(function () { return {}; })]).then(function (r) {
      var A = r[0].types || {}, T = (r[1] && r[1].types) || {}, L = [];
      Object.keys(A).forEach(function (k) {
        var a = A[k];
        if (!a || MILT[k] || !a.n) return;
        L.push([nomType(k, T), nb(a.n), nb(a.moy, 1) + " ans", a.med + " ans", a.min + " an" + (a.min > 1 ? "s" : ""), a.max + " ans", nb(a.plus20) + " (" + Math.round(100 * a.plus20 / a.n) + " %)", a.n]);
      });
      if (!L.length) throw new Error("vide");
      L.sort(function (a, b) { return b[7] - a[7]; });
      L.forEach(function (r) { r.pop(); });
      var w = r[0].monde;
      if (w && w.n) d.querySelector("h2").textContent = "🕰️ L’âge des avions en service : " + nb(w.moy, 1) + " ans en moyenne sur " + nb(w.n) + " avions datés";
      remplir(d, L, 40);
    }).catch(function () { echec(d); });
  }

  var F = { meteo: meteo, typesoaci: bruit, catalogue: ages };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&]/)[0];
    if (F[v]) setTimeout(function () { try { F[v](); } catch (e) { } }, 300);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
