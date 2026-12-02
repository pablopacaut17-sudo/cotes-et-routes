/* Cotes & Routes : trois rubriques nourries par les robots (v43).
   - Les aéroports européens : classement Eurostat de tous les aéroports déclarants (data/eurostat.json, robot eurostat.yml).
   - Flux touristiques : les liaisons entre aéroports les plus fréquentées d’Europe (même fichier, liaisons aéroport à aéroport).
   - Avions-cargos et fret aérien : le fret aérien pays par pays (data/officiel/pays-banque-mondiale.json, robot donnees-monde.yml,
     chiffres OACI publiés par la Banque mondiale).
   Les tableaux se mettent à jour tout seuls quand les robots renouvellent les fichiers. Champ de recherche dans chaque tableau. */
(function () {
  "use strict";
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x) { return Math.round(x).toLocaleString("fr-FR"); }
  function evo(a, b) {
    if (!a || !b) return "–";
    var p = (a / b - 1) * 100;
    return (p >= 0 ? "+" : "−") + Math.abs(p).toLocaleString("fr-FR", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + " %";
  }
  var DN = null;
  try { DN = new Intl.DisplayNames(["fr"], { type: "region" }); } catch (e) { }
  function pays(c) { try { var n = DN && DN.of(c); return n && n !== c ? n : ""; } catch (e) { return ""; } }
  var cache = {};
  function charger(u) {
    if (!cache[u]) cache[u] = fetch(u, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return cache[u];
  }
  var AP = null;
  function aeroports() {
    if (!AP) AP = charger("data/airports.json").then(function (d) {
      var m = {};
      (d.airports || []).forEach(function (a) { if (a && a[0]) m[a[0]] = { nom: a[2], ville: String(a[3] || "").replace(/\s*\(.*?\)\s*/g, " ").trim(), pays: a[4] }; });
      return m;
    }).catch(function () { return {}; });
    return AP;
  }
  var FR = {"London": "Londres", "Barcelona": "Barcelone", "Lisbon": "Lisbonne", "Tehran": "Téhéran", "Frankfurt am Main": "Francfort", "München": "Munich", "Munich": "Munich", "Venice": "Venise", "Athens": "Athènes", "Spata-Artemida": "Athènes", "Brussels": "Bruxelles", "Vienna": "Vienne", "Copenhagen": "Copenhague", "Seville": "Séville", "Sevilla": "Séville", "Gran Canaria Island": "Grande Canarie", "Palma de Mallorca": "Palma de Majorque", "Geneva": "Genève", "Warsaw": "Varsovie", "Moscow": "Moscou", "Naples": "Naples", "Gaziemir": "Izmir", "Pendik, Istanbul": "Istanbul", "Nice, Alpes-Maritimes": "Nice", "Milan": "Milan", "Ferno": "Milan", "Cologne": "Cologne", "Köln": "Cologne", "Thessaloniki": "Thessalonique", "Lanzarote Island": "Lanzarote", "Fuerteventura Island": "Fuerteventura", "Dusseldorf": "Düsseldorf", "Bucharest": "Bucarest", "Cairo": "Le Caire", "Edinburgh": "Édimbourg", "Malaga": "Malaga", "Málaga": "Malaga", "Krakow": "Cracovie", "Kraków": "Cracovie", "Hamburg": "Hambourg", "Valletta": "La Valette", "Luqa": "Malte", "Heraklion": "Héraklion", "Larnaca": "Larnaca", "Tel Aviv": "Tel-Aviv", "Dubai": "Dubaï", "Rhodes": "Rhodes", "Mykonos Island": "Mykonos", "Santorini Island": "Santorin", "Corfu": "Corfou", "Las Palmas de Gran Canaria": "Grande Canarie", "Santa Cruz de Tenerife": "Tenerife", "Basel": "Bâle", "Mulhouse": "Bâle-Mulhouse", "Saint-Louis": "Bâle-Mulhouse"};
  function nomAp(m, c) { var a = m[c]; if (!a) return c; var v = a.ville || a.nom; return (FR[v] || v) + " (" + c + ")"; }

  function bloc(v, id, titre, note, cols, source) {
    var sec = document.querySelector('section[data-view="' + v + '"]');
    if (!sec || document.getElementById(id)) return null;
    var d = document.createElement("div");
    d.id = id; d.className = "group"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2><p class="note">' + esc(note) + '</p>' +
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v43n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 1 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>';
    var vue = sec.querySelector(".ey-vue");
    var fam = Array.prototype.filter.call(sec.querySelectorAll("h2,h3,.group"), function (e) { return /Dans la même famille/.test(e.textContent) && e.parentNode === sec; })[0];
    if (vue && vue.parentNode === sec) vue.insertAdjacentElement("afterend", d);
    else if (fam) sec.insertBefore(d, fam); else sec.appendChild(d);
    return d;
  }
  function remplir(d, L, n0) {
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v43n");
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
    q.addEventListener("input", rendre);
    rendre();
  }
  function echec(d) { var n = d && d.querySelector(".v43n"); if (n) n.textContent = "Données momentanément indisponibles."; }

  /* 1. Les aéroports européens : classement Eurostat */
  function europe() {
    var d = bloc("europe", "v43-europe", "📊 Tous les aéroports européens, classés (Eurostat)",
      "Passagers embarqués et débarqués dans chaque aéroport déclarant à Eurostat (Union européenne, AELE, pays candidats), dernière année complète, avec l’évolution sur un an et par rapport à 2019, avant la pandémie.",
      ["Rang", "Aéroport", "Passagers", "Sur un an", "Depuis 2019"],
      "Source : Eurostat, statistiques du transport aérien (avia_pa), données ouvertes. Tableau mis à jour automatiquement chaque semaine par le robot Eurostat.");
    if (!d) return;
    Promise.all([charger("data/eurostat.json"), aeroports()]).then(function (x) {
      var A = x[0].annual || {}, m = x[1], cpt = {};
      Object.keys(A).forEach(function (c) { Object.keys(A[c]).forEach(function (y) { cpt[y] = (cpt[y] || 0) + 1; }); });
      var an = Object.keys(cpt).filter(function (y) { return cpt[y] >= 50; }).sort().pop();
      if (!an) return echec(d);
      var prec = String(+an - 1);
      var L = Object.keys(A).filter(function (c) { return A[c][an] > 0; }).sort(function (a, b) { return A[b][an] - A[a][an]; }).map(function (c, i) {
        var p = m[c] && pays(m[c].pays);
        return [String(i + 1), nomAp(m, c) + (p ? " – " + p : ""), nb(A[c][an]), evo(A[c][an], A[c][prec]), evo(A[c][an], A[c]["2019"])];
      });
      d.querySelector("h2").textContent = "📊 Tous les aéroports européens, classés (Eurostat " + an + ")";
      remplir(d, L, 40);
    }).catch(function () { echec(d); });
  }

  /* 2. Flux touristiques : liaisons les plus fréquentées d’Europe */
  function tourisme() {
    var d = bloc("tourisme", "v43-tourisme", "🧳 Les liaisons aéroport à aéroport les plus fréquentées d’Europe (Eurostat)",
      "Passagers transportés dans les deux sens entre deux aéroports, d’après les déclarations des aéroports européens à Eurostat. On y lit les grands flux touristiques : soleil de la Méditerranée et des Canaries, capitales, îles.",
      ["Rang", "Liaison", "Passagers", "Sur un an", "Depuis 2019"],
      "Source : Eurostat, trafic de passagers entre aéroports (avia_par), données ouvertes. Quand les deux aéroports déclarent la même liaison, le chiffre le plus élevé est retenu. Mise à jour automatique chaque semaine.");
    if (!d) return;
    Promise.all([charger("data/eurostat.json"), aeroports()]).then(function (x) {
      var R = x[0].routes || {}, m = x[1], P = {}, cpt = {};
      Object.keys(R).forEach(function (k) {
        var c = k.split("-"); if (c.length !== 2) return;
        var cl = c.slice().sort().join("-");
        var o = P[cl] = P[cl] || {};
        Object.keys(R[k]).forEach(function (y) { if (R[k][y] > (o[y] || 0)) o[y] = R[k][y]; });
      });
      Object.keys(P).forEach(function (k) { Object.keys(P[k]).forEach(function (y) { cpt[y] = (cpt[y] || 0) + 1; }); });
      var an = Object.keys(cpt).filter(function (y) { return cpt[y] >= 200; }).sort().pop();
      if (!an) return echec(d);
      var prec = String(+an - 1);
      var L = Object.keys(P).filter(function (k) { return P[k][an] > 0; }).sort(function (a, b) { return P[b][an] - P[a][an]; }).map(function (k, i) {
        var c = k.split("-");
        return [String(i + 1), nomAp(m, c[0]) + " ⇄ " + nomAp(m, c[1]), nb(P[k][an]), evo(P[k][an], P[k][prec]), evo(P[k][an], P[k]["2019"])];
      });
      d.querySelector("h2").textContent = "🧳 Les liaisons aéroport à aéroport les plus fréquentées d’Europe (Eurostat " + an + ")";
      remplir(d, L, 30);
    }).catch(function () { echec(d); });
  }

  /* 3. Avions-cargos et fret aérien : le fret pays par pays */
  function cargo() {
    var d = bloc("cargo", "v43-cargo", "🌍 Le fret aérien pays par pays (OACI, Banque mondiale)",
      "Fret transporté par les compagnies immatriculées dans chaque pays, en millions de tonnes-kilomètres (une tonne transportée sur un kilomètre), avec la part du total des pays et l’évolution depuis 2019.",
      ["Rang", "Pays", "Millions de t-km", "Part", "Depuis 2019"],
      "Source : Organisation de l’aviation civile internationale (OACI), statistiques publiées par la Banque mondiale (indicateur IS.AIR.GOOD.MT.K1, licence CC BY 4.0). Mise à jour automatique chaque semaine.");
    if (!d) return;
    charger("data/officiel/pays-banque-mondiale.json").then(function (o) {
      var P = o.pays || {}, cpt = {};
      var C = Object.keys(P).filter(function (c) { return c !== "EU" && pays(c) && P[c].fret_mtkm; });
      C.forEach(function (c) { Object.keys(P[c].fret_mtkm).forEach(function (y) { cpt[y] = (cpt[y] || 0) + 1; }); });
      var an = Object.keys(cpt).filter(function (y) { return cpt[y] >= 50; }).sort().pop();
      if (!an) return echec(d);
      var V = C.filter(function (c) { return P[c].fret_mtkm[an] > 0; }), tot = 0;
      V.forEach(function (c) { tot += P[c].fret_mtkm[an]; });
      var L = V.sort(function (a, b) { return P[b].fret_mtkm[an] - P[a].fret_mtkm[an]; }).map(function (c, i) {
        var v = P[c].fret_mtkm[an], f = P[c].fret_mtkm;
        return [String(i + 1), pays(c), nb(v), (v / tot * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + " %", evo(v, f["2019"])];
      });
      d.querySelector("h2").textContent = "🌍 Le fret aérien pays par pays (OACI, " + an + ")";
      remplir(d, L, 30);
    }).catch(function () { echec(d); });
  }

  var F = { europe: europe, tourisme: tourisme, cargo: cargo };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&]/)[0];
    if (F[v]) setTimeout(function () { try { F[v](); } catch (e) { } }, 300);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
