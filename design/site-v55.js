/* Cotes & Routes : sept rubriques enrichies (v55, 07/12/2026, marathon).
   Données déjà tenues à jour : faq/, fleet.json (OpenSky) et types-all.json (OACI), routes.json, logs/enrichissement-claude.json, counter.json.
   Rubriques : faq, avions, trajet, trajets, comparer, plan, apropos. Aviation militaire écartée. */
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
    d.id = id; d.className = "group v55"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2>' + (note ? '<p class="note">' + esc(note) + '</p>' : "");
    place(sec, d);
    return d;
  }
  function bloc(v, id, titre, note, cols, source) {
    var d = cadre(v, id, titre, note);
    if (!d) return null;
    d.insertAdjacentHTML("beforeend",
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v55n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 0 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>');
    return d;
  }
  function remplir(d, L, n0) {
    if (!L || !L.length) throw new Error("vide");
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v55n");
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
  function echec(d) { var n = d && d.querySelector(".v55n"); if (n) n.textContent = "Données momentanément indisponibles."; }
  function barres(L, unite) {
    var max = L.length ? L[0][1] : 1;
    return '<div style="display:grid;gap:6px;margin:10px 0">' + L.map(function (x) {
      return '<div style="display:grid;grid-template-columns:minmax(90px,32%) 1fr auto;gap:8px;align-items:center;font-size:.9em"><span>' + esc(x[0]) + '</span>' +
        '<span style="display:block;height:12px;border-radius:6px;background:currentColor;opacity:.55;width:' + Math.max(2, Math.round(100 * x[1] / max)) + '%"></span>' +
        '<span style="white-space:nowrap">' + esc(x[2]) + '</span></div>';
    }).join("") + '</div>';
  }
  var C = {};
  function lire(f) {
    if (!C[f]) C[f] = fetch("data/" + f, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return C[f];
  }
  function tableau(v, id, titre, note, cols, source, fichiers, f, n) {
    var d = bloc(v, id, titre, note, cols, source);
    if (d) Promise.all(fichiers.map(lire)).then(function (X) { remplir(d, f.apply(null, X), n); }).catch(function () { echec(d); });
  }
  function gauche(id) { var d = document.getElementById(id); if (!d) return; var fx = function () { Array.prototype.forEach.call(d.querySelectorAll("td,th"), function (td) { td.style.whiteSpace = "normal"; td.style.textAlign = "left"; }); }; fx(); d.querySelector("input").addEventListener("input", fx); }
  var RTE = "Source : airline-route-data (lignes régulières publiées, données ouvertes) ; mise à jour automatique chaque semaine.";
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var MILI = /F-\d|MiG|Sukhoi Su|Eurofighter|Typhoon|Rafale|Mirage|Tornado|Gripen|Hercules|KC-|C-17|A400M|Apache|Black ?Hawk|Chinook|Sentry|Hawkeye|Orion|Poseidon|Globemaster|Galaxy|Stratotanker|Stratofortress|Osprey|tanker|military|militaire|\b[CREKP]-\d{2,3}\b|\bE-\d\b/i;
  var MOP = /^(RCH|AIO|CNV|NAVY|PAT|RRR|IAM|GAF|FAF|BAF|NAF|SHF|PLF|AME|CTM|ASY|RFR|SUI|DUKE|SAM|EXEC|NOW|AFP|ROF|HAF|TUAF|IFC|SYR|NWY|VDA|LAF|CFC|SPAR|KAF|QAF|RSF|UAF|PAF|IAF|ISF|THA AF)$/;
  function lignes(R) {
    var vu = {}, L = [];
    Object.keys(R.routes).forEach(function (o) { R.routes[o].forEach(function (x) { var p = x.split(","), k = [o, p[0]].sort().join("-"); if (vu[k]) return; vu[k] = 1; L.push([o, p[0], +p[1], +p[2], (p[3] || "").split(" ").filter(Boolean)]); }); });
    return L;
  }
  function nomA(R, c) { var a = R.airports[c]; return a ? a[1] + " (" + c + ")" : c; }

  /* 1. Questions-réponses : par thème */
  function faq() {
    tableau("faq", "v55-themes", "🗂️ Les questions-réponses vérifiées, thème par thème",
      "Combien de questions-réponses vérifiées chaque thème compte, avec quelques exemples de questions.",
      ["Thème", "Questions vérifiées", "Exemples"], "Source : questions-réponses vérifiées du site (data/faq), relues à la main.", ["faq/verifiees.json", "faq/index.json"],
      function (V, I) {
        var Q = {}; (I.questions || []).forEach(function (q) { Q[q[0]] = q[1]; });
        var T = {}; Object.keys(V.verifiees || {}).forEach(function (k) { var t = V.verifiees[k]; (T[t] = T[t] || []).push(Q[k]); });
        setTimeout(function () { gauche("v55-themes"); }, 50);
        return Object.keys(T).sort(function (a, b) { return T[b].length - T[a].length; }).map(function (t) { return [t.replace(/-/g, " ").replace(/^./, function (c) { return c.toUpperCase(); }), nb(T[t].length), T[t].filter(Boolean).slice(0, 2).join(" · ")]; });
      }, 30);
  }

  /* 2. Avions : les modèles les plus nombreux en service */
  function avions() {
    tableau("avions", "v55-flotte", "🛩️ Les modèles les plus nombreux dans la base des appareils",
      "Avions multimoteurs à réaction ou à turbopropulseurs recensés dans la base ouverte des appareils, classés par nombre d’exemplaires, avec les trois exploitants qui en ont le plus (indicatif OACI). Versions militaires et exploitants militaires écartés.",
      ["Code", "Modèle", "Exemplaires recensés", "Principaux exploitants"], "Source : OpenSky Network, base des appareils (licence libre) ; noms : OACI, document 8643 ; robot « Flottes ».", ["fleet.json", "types-all.json"],
      function (F, T) {
        var L = [];
        Object.keys(F.type_operators || {}).forEach(function (c) {
          var t = (T.types[c] || []).filter(function (e) { return !MILI.test(e[1]); }).sort(function (a, b) { var r = /\d{3}-\d|A-?\d{3}/; return ((r.test(a[1]) ? 0 : 1) - (r.test(b[1]) ? 0 : 1)) || a[1].length - b[1].length; })[0]; if (!t || !/^[LA][2-4][JT]$/.test(t[2]) || !/[MHJ]/.test(t[3]) || MILI.test(t[1])) return;
          var o = F.type_operators[c], ok = Object.keys(o).filter(function (k) { return !MOP.test(k); }), n = 0;
          ok.forEach(function (k) { n += o[k]; });
          if (n < 5) return;
          ok.sort(function (a, b) { return o[b] - o[a]; });
          L.push([n, [c, t[0].charAt(0) + t[0].slice(1).toLowerCase() + " " + t[1], nb(n), ok.slice(0, 3).map(function (k) { return k + " (" + nb(o[k]) + ")"; }).join(", ")]]);
        });
        L.sort(function (a, b) { return b[0] - a[0]; });
        return L.map(function (x) { return x[1]; });
      }, 30);
  }

  /* 3. Calculateur de trajet : durée et vitesse selon la distance */
  function trajet() {
    tableau("trajet", "v55-dist", "📐 Durée de vol selon la distance",
      "Toutes les lignes régulières rangées par tranche de distance : combien il y en a, durée prévue moyenne et vitesse moyenne « porte à porte » (roulage compris : elle augmente avec la distance).",
      ["Distance", "Lignes", "Durée moyenne", "Vitesse moyenne"], RTE, ["routes.json"],
      function (R) {
        var B = [0, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000, 8000, 10000, 12000, 20000], X = B.map(function () { return [0, 0, 0]; });
        lignes(R).forEach(function (l) { if (!l[3]) return; for (var i = B.length - 2; i >= 0; i--) if (l[2] >= B[i]) { X[i][0]++; X[i][1] += l[3]; X[i][2] += l[2]; break; } });
        return B.slice(0, -1).map(function (b, i) { var x = X[i]; if (!x[0]) return null; var m = x[1] / x[0]; return [nb(b) + " à " + nb(B[i + 1]) + " km", nb(x[0]), Math.floor(m / 60) + " h " + String(Math.round(m % 60)).padStart(2, "0"), nb(x[2] / x[1] * 60) + " km/h"]; }).filter(Boolean);
      }, 20);
  }

  /* 4. Comparateur de trajets : vols de moins de 500 km (concurrence du train) */
  function trajets() {
    tableau("trajets", "v55-courts", "🚆 Les vols courts, là où le train peut rivaliser",
      "Lignes régulières de moins de 500 km en Europe, avec la durée de vol prévue (sans l’accès à l’aéroport ni l’embarquement, qui ajoutent souvent 1 h 30 à 2 h). Tapez une ville ou un pays (« Paris », « DE »).",
      ["Ligne", "Pays", "Distance (km)", "Durée de vol", "Compagnies"], RTE, ["routes.json"],
      function (R) {
        var EU = /^(FR|DE|ES|IT|PT|BE|NL|LU|CH|AT|GB|IE|DK|SE|NO|FI|PL|CZ|SK|HU|SI|HR|RO|BG|GR|CY|MT|EE|LV|LT|IS|RS|BA|ME|MK|AL)$/;
        return lignes(R).filter(function (l) { var a = R.airports[l[0]], b = R.airports[l[1]]; return a && b && l[2] < 500 && l[2] >= 80 && EU.test(a[2]) && EU.test(b[2]); })
          .sort(function (a, b) { return b[4].length - a[4].length || a[2] - b[2]; })
          .map(function (l) { var a = R.airports[l[0]], b = R.airports[l[1]]; return [nomA(R, l[0]) + " – " + nomA(R, l[1]), a[2] === b[2] ? a[2] : a[2] + "/" + b[2], nb(l[2]), l[3] + " min", l[4].map(function (h) { var e = R.carriers[parseInt(h, 16)]; return e ? e[1] : ""; }).filter(Boolean).slice(0, 3).join(", ")]; });
      }, 30);
  }

  /* 5. Comparateur général : les lignes les plus disputées */
  function comparer() {
    tableau("comparer", "v55-dispute", "🥊 Les lignes les plus disputées",
      "Lignes régulières exploitées par le plus grand nombre de compagnies différentes : là où le voyageur a le plus de choix.",
      ["Ligne", "Compagnies", "Distance (km)", "Lesquelles"], RTE, ["routes.json"],
      function (R) {
        return lignes(R).filter(function (l) { return l[4].length >= 3; }).sort(function (a, b) { return b[4].length - a[4].length; }).slice(0, 500)
          .map(function (l) { return [nomA(R, l[0]) + " – " + nomA(R, l[1]), nb(l[4].length), nb(l[2]), l[4].map(function (h) { var e = R.carriers[parseInt(h, 16)]; return e ? e[1] : ""; }).filter(Boolean).slice(0, 6).join(", ")]; });
      }, 30);
  }

  /* 6. Plan du site : rubriques enrichies */
  function plan() {
    tableau("plan", "v55-reg", "✅ Les rubriques et leur dernier enrichissement",
      "Chaque rubrique du site et la date à laquelle elle a reçu pour la dernière fois de nouvelles données ou un nouveau tableau.",
      ["Rubrique", "Dernier enrichissement"], "Source : registre des enrichissements (data/logs/enrichissement-claude.json).", ["logs/enrichissement-claude.json"],
      function (E) {
        var nom = {}; Array.prototype.forEach.call(document.querySelectorAll("section[data-view]"), function (s) { var h = s.querySelector("h2"); nom[s.getAttribute("data-view")] = h ? h.textContent.replace(/^[^\wÀ-ÿ]+/, "").trim() : s.getAttribute("data-view"); });
        var t = document.querySelector("#v55-reg h2"); if (t && t.textContent.indexOf("(") < 0) t.textContent += " (" + Object.keys(E.rubriques).length + " sur " + E.total_rubriques + ")";
        return Object.keys(E.rubriques).sort(function (a, b) { return E.rubriques[b] < E.rubriques[a] ? -1 : 1; }).map(function (k) { return [(nom[k] || k) + " (#" + k + ")", E.rubriques[k].split("-").reverse().join("/")]; });
      }, 20);
  }

  /* 7. À propos : croissance des données mois par mois */
  function apropos() {
    tableau("apropos", "v55-crois", "📈 La croissance du site, mois par mois",
      "Nombre de données rassemblées à la fin de chaque mois (ou au dernier relevé du mois en cours) et progression.",
      ["Mois", "Données", "Progression"], "Source : robot « Compteur de données » (data/counter.json).", ["counter.json"],
      function (K) {
        var M = {}; Object.keys(K.history).sort().forEach(function (d) { M[d.slice(0, 7)] = K.history[d]; });
        var m = Object.keys(M).sort();
        return m.map(function (k, i) { var p = i ? M[m[i - 1]] : null; return [MOIS[+k.slice(5) - 1] + " " + k.slice(0, 4), nb(M[k]), p ? "×" + nb(M[k] / p, 1) : "–"]; }).reverse();
      }, 24);
  }

  var F = { faq: faq, avions: avions, trajet: trajet, trajets: trajets, comparer: comparer, plan: plan, apropos: apropos };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (!F[v]) return;
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
