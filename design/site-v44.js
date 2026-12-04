/* Cotes & Routes : trois rubriques nourries par les robots (v44, 04/12/2026).
   - Moteurs : tous les turboréacteurs certifiés de la base OACI des émissions des moteurs (data/engine-emissions.json, robot opendata.yml, EASA).
   - Calendrier : éphéméride de l'aviation civile, premiers vols, créations de compagnies, ouvertures d'aéroports
     (data/calendrier-histoire.json, robot histoire-wikidata.yml, Wikidata CC0).
   - Constructeurs : nombre d'exemplaires construits, modèle par modèle (même fichier).
   Les tableaux se mettent à jour tout seuls quand les robots renouvellent les fichiers. */
(function () {
  "use strict";
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x, d) { return Number(x).toLocaleString("fr-FR", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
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
      '<p class="note v44n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 1 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>';
    var vue = sec.querySelector(".ey-vue");
    var fam = Array.prototype.filter.call(sec.querySelectorAll("h2,h3,.group"), function (e) { return /Dans la même famille/.test(e.textContent) && e.parentNode === sec; })[0];
    if (vue && vue.parentNode === sec) vue.insertAdjacentElement("afterend", d);
    else if (fam) sec.insertBefore(d, fam); else sec.appendChild(d);
    return d;
  }
  function remplir(d, L, n0) {
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v44n");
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
  function echec(d) { var n = d && d.querySelector(".v44n"); if (n) n.textContent = "Données momentanément indisponibles."; }

  function remplirAvecCle(d, L, n0, plus) {
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v44n");
    var cle = L.map(function (r, i) { return norm(r.join(" ") + " " + (plus ? plus[i] : "")); }), max = n0 || 40;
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

  /* 1. Moteurs : base OACI des émissions des moteurs */
  function moteurs() {
    var d = bloc("moteurs", "v44-moteurs", "🔧 Tous les turboréacteurs certifiés (base OACI, EASA)",
      "Chaque moteur à réaction de plus de 26,7 kN certifié selon les normes OACI d’émissions : poussée maximale au décollage, taux de dilution (air qui contourne le cœur), taux de compression global, consommation de carburant au décollage et oxydes d’azote émis sur un cycle d’atterrissage et de décollage.",
      ["Moteur", "Motoriste", "Poussée (kN)", "Dilution", "Compression", "Carburant au décollage (kg/s)", "NOx par cycle (kg)"],
      "Source : base de données OACI des émissions des moteurs d’avion, publiée par l’EASA ; fichier tenu à jour chaque semaine par un robot.");
    if (!d) return;
    charger("data/engine-emissions.json").then(function (j) {
      var E = j.engines || {}, L = [];
      Object.keys(E).forEach(function (k) {
        var e = E[k];
        if (!e || !e.thr) return;
        L.push([k, String(e.m || "").replace(/ plc$| Company$| S\.A\.$/, ""), nb(e.thr, 1), e.bpr != null ? nb(e.bpr, 1) : "–", e.opr != null ? nb(e.opr, 1) : "–", e.ff && e.ff["t/o"] ? nb(e.ff["t/o"], 2) : "–", e.noxlto ? nb(e.noxlto / 1000, 1) : "–", e.thr]);
      });
      L.sort(function (a, b) { return b[7] - a[7]; });
      L.forEach(function (r) { r.pop(); });
      d.querySelector("h2").textContent = "🔧 Les " + L.length + " turboréacteurs certifiés, du plus puissant au plus petit (base OACI)";
      remplir(d, L, 40);
    }).catch(function () { echec(d); });
  }

  /* 2. Calendrier : éphéméride */
  var MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var NAT = { vol: "Premier vol : ", cie: "Création de la compagnie ", ap: "Ouverture de l’aéroport " };
  function calendrier() {
    var d = bloc("calendrier", "v44-cal", "📅 Ce jour-là dans l’aviation civile",
      "Premiers vols des avions de ligne, créations de compagnies aériennes et ouvertures d’aéroports, jour par jour, à partir d’aujourd’hui. Tapez un nom, une année ou un mois (« juillet ») pour chercher dans toute l’année.",
      ["Date", "Événement", "Année", "Il y a"],
      "Source : Wikidata (licence libre CC0), dates connues au jour près ; aviation militaire exclue ; fichier tenu à jour chaque semaine par un robot.");
    if (!d) return;
    charger("data/calendrier-histoire.json").then(function (j) {
      var now = new Date(), an = now.getFullYear();
      var auj = ("0" + (now.getMonth() + 1)).slice(-2) + "-" + ("0" + now.getDate()).slice(-2);
      var MOISL = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
      var ev = (j.evenements || []).filter(function (e) { return e && e[0] && e[1] <= an; });
      var avant = ev.filter(function (e) { return e[0] < auj; }), apres = ev.filter(function (e) { return e[0] >= auj; });
      var L = apres.concat(avant).map(function (e) {
        var m = +e[0].slice(0, 2) - 1, jr = +e[0].slice(3, 5);
        var txt = (NAT[e[2]] || "") + e[3] + (e[4] ? " (" + e[4] + ")" : "");
        return [jr + " " + MOIS[m], txt, String(e[1]), an === e[1] ? "cette année" : (an - e[1]) + " an" + (an - e[1] > 1 ? "s" : "")];
      });
      var nbj = ev.filter(function (e) { return e[0] === auj; }).length;
      d.querySelector("h2").textContent = "📅 Ce jour-là dans l’aviation civile (" + nb(ev.length) + " dates)" + (nbj ? " : " + nbj + " anniversaire" + (nbj > 1 ? "s" : "") + " aujourd’hui" : "");
      /* recherche par nom de mois : ajouté au texte cherché sans être affiché */
      var cle = L.map(function (r, i) { var e = (apres.concat(avant))[i]; return MOISL[+e[0].slice(0, 2) - 1]; });
      remplirAvecCle(d, L, 40, cle);
    }).catch(function () { echec(d); });
  }

  /* 3. Constructeurs : exemplaires construits */
  function constructeurs() {
    var d = bloc("constructeurs", "v44-prod", "🏭 Combien d’exemplaires construits, modèle par modèle",
      "Nombre d’avions de ligne construits pour chaque modèle et ses versions, du plus produit au plus rare, avec l’année du premier vol. Les chiffres des avions encore en production sont ceux de la dernière mise à jour connue.",
      ["Modèle", "Constructeur", "Premier vol", "Exemplaires construits"],
      "Source : Wikidata (licence libre CC0) ; aviation militaire exclue ; fichier tenu à jour chaque semaine par un robot. Les chiffres d’un modèle et de ses versions peuvent se recouper.");
    if (!d) return;
    charger("data/calendrier-histoire.json").then(function (j) {
      var L = (j.production || []).map(function (r) { return [r[0], r[1] || "–", r[2], nb(r[3])]; });
      if (!L.length) throw new Error("vide");
      remplir(d, L, 30);
    }).catch(function () { echec(d); });
  }

  var F = { moteurs: moteurs, calendrier: calendrier, constructeurs: constructeurs };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&]/)[0];
    if (F[v]) setTimeout(function () { try { F[v](); } catch (e) { } }, 300);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
