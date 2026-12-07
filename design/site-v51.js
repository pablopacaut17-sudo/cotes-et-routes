/* Cotes & Routes : cinq rubriques enrichies (v51, 07/12/2026, marathon).
   Données déjà tenues à jour par les robots : calendrier-histoire.json (Wikidata), opensky.json (ADSB.lol),
   officiel/popularite.json (Wikimedia), counter.json (compteur), annual/AAAA.json (bilans annuels).
   Rubriques : histoire, lignesobs, popularite, compteur, annee2026. Aviation militaire écartée. */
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
    d.id = id; d.className = "group v51"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2>' + (note ? '<p class="note">' + esc(note) + '</p>' : "");
    place(sec, d);
    return d;
  }
  function bloc(v, id, titre, note, cols, source) {
    var d = cadre(v, id, titre, note);
    if (!d) return null;
    d.insertAdjacentHTML("beforeend",
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v51n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 0 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>');
    return d;
  }
  function remplir(d, L, n0) {
    if (!L || !L.length) throw new Error("vide");
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v51n");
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
  function echec(d) { var n = d && d.querySelector(".v51n"); if (n) n.textContent = "Données momentanément indisponibles."; }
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
  var MILI = /force a[ée]rienne|arm[ée]e de l|air force|militaire|navy|marine nationale|luftwaffe|aéronavale|F-\d|MiG|Soukhoï|Sukhoi|Eurofighter|Rafale|Mirage|Tornado|Gripen|Hercules|KC-|C-17|A400M|Apache|Black Hawk|Chinook|Tigre|bombardier stratégique|chasseur/i;

  /* 1. Histoire : décennie par décennie */
  function histoire() {
    tableau("histoire", "v51-dec", "🗓️ L’aviation civile décennie par décennie",
      "Combien de premiers vols d’avions de ligne, de créations de compagnies et d’ouvertures d’aéroports chaque décennie, avec quelques exemples (dates connues au jour près dans Wikidata).",
      ["Décennie", "Premiers vols", "Compagnies créées", "Aéroports ouverts", "Premiers vols de la décennie"],
      "Source : Wikidata (CC0) ; robot « Histoire Wikidata » (chaque lundi). Aviation militaire écartée.", ["calendrier-histoire.json"],
      function (H) {
        var D = {};
        H.evenements.forEach(function (e) {
          if (MILI.test(e[3] + " " + (e[4] || ""))) return;
          var d = Math.floor(e[1] / 10) * 10, x = D[d] = D[d] || { vol: 0, cie: 0, ap: 0, ex: [] };
          x[e[2]] = (x[e[2]] || 0) + 1;
          if (e[2] === "vol") x.ex.push([e[1], e[3]]);
        });
        return Object.keys(D).sort().reverse().map(function (d) {
          var x = D[d]; x.ex.sort(function (a, b) { return a[0] - b[0]; });
          return ["années " + d, nb(x.vol), nb(x.cie), nb(x.ap), x.ex.slice(0, 4).map(function (e) { return e[1] + " (" + e[0] + ")"; }).join(", ") || "–"];
        });
      }, 15);
  }

  /* 2. Lignes réellement fréquentées : aéroports les plus actifs observés */
  function lignesobs() {
    tableau("lignesobs", "v51-obs", "🛫 Aéroports les plus actifs d’après les vols observés",
      "Départs observés par jour en moyenne sur les derniers jours archivés, première destination et première compagnie de chaque aéroport (vols captés par le réseau de récepteurs, pas les horaires officiels).",
      ["Aéroport", "Départs par jour", "Première destination", "Première compagnie", "Jours observés"],
      "Source : ADSB.lol (licence ODbL 1.0), résumé quotidien du robot « Vols observés » ; noms : OurAirports (domaine public).", ["opensky.json", "airports.json"],
      function (O, A) {
        var N = {}; A.airports.forEach(function (a) { if (a[1]) N[a[1]] = a; });
        var T = {};
        Object.keys(O.days).forEach(function (j) {
          var d = O.days[j];
          Object.keys(d).forEach(function (ap) {
            var x = T[ap] = T[ap] || { dep: 0, n: 0, dest: {}, airl: {} }, y = d[ap];
            x.dep += y.dep || 0; x.n++;
            Object.keys(y.dest || {}).forEach(function (k) { x.dest[k] = (x.dest[k] || 0) + y.dest[k]; });
            Object.keys(y.airl || {}).forEach(function (k) { if (!/^(RCH|CNV|NAVY|IAM|GAF|FAF|AIO|PAT|RRR)/.test(k)) x.airl[k] = (x.airl[k] || 0) + y.airl[k]; });
          });
        });
        function top(o) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; })[0] || ""; }
        function nom(c) { var a = N[c]; return a ? a[3] + " (" + (a[0] || c) + ")" : c; }
        return Object.keys(T).map(function (k) { return [k, T[k]]; }).filter(function (x) { return x[1].n >= 3; })
          .sort(function (a, b) { return b[1].dep / b[1].n - a[1].dep / a[1].n; })
          .map(function (x) { var t = x[1]; return [nom(x[0]), nb(t.dep / t.n), nom(top(t.dest)), top(t.airl) || "–", nb(t.n)]; });
      }, 30);
  }

  /* 3. Popularité : un an de consultations Wikipédia */
  function popularite() {
    tableau("popularite", "v51-pop", "📈 Un an de curiosité : consultations des articles Wikipédia",
      "Pour chaque avion de ligne suivi : consultations de son article sur Wikipédia le dernier mois, sur les douze derniers mois, et évolution entre le premier et le dernier mois de la série.",
      ["Avion", "Dernier mois", "Sur 12 mois", "Évolution", "Mois le plus consulté"],
      "Source : Wikimedia, API des consultations des articles (licence CC0) ; robot « Popularité » (chaque mois). Aviation militaire écartée.", ["officiel/popularite.json"],
      function (P) {
        var L = [];
        Object.keys(P.types).forEach(function (c) {
          var t = P.types[c], m = Object.keys(t.mois || {}).sort();
          if (!m.length || MILI.test(t.titre)) return;
          var der = t.mois[m[m.length - 1]], pre = t.mois[m[0]], tot = 0, rec = m[0];
          m.slice(-12).forEach(function (k) { tot += t.mois[k] || 0; if (t.mois[k] > t.mois[rec]) rec = k; });
          L.push([tot, [t.titre, nb(der), nb(tot), pre ? pc(100 * (der / pre - 1)) : "–", mois(rec)]]);
        });
        L.sort(function (a, b) { return b[0] - a[0]; });
        return L.map(function (x) { return x[1]; });
      }, 30);
  }

  /* 4. Compteur : jour par jour */
  function compteur() {
    tableau("compteur", "v51-cpt", "📅 Le compteur jour par jour",
      "Nombre total de données rassemblées par les robots à la fin de chaque jour, et ce qui a été ajouté dans la journée (les grands rattrapages d’archives font les gros bonds).",
      ["Jour", "Total", "Ajouté ce jour-là"],
      "Source : robot « Compteur de données » (chaque jour), qui additionne toutes les sources du site et des dépôts d’archives.", ["counter.json"],
      function (K) {
        var j = Object.keys(K.history).sort(), L = [];
        j.forEach(function (d, i) { L.push([d.split("-").reverse().join("/"), nb(K.history[d]), i ? (K.history[d] >= K.history[j[i - 1]] ? "+" : "") + nb(K.history[d] - K.history[j[i - 1]]) : "–"]); });
        return L.reverse();
      }, 20);
    tableau("compteur", "v51-src", "🧮 Part de chaque source",
      "Les sources classées par nombre de données, avec leur part dans le total.",
      ["Source", "Données", "Part du total"],
      "Source : robot « Compteur de données ».", ["counter.json"],
      function (K) {
        return Object.keys(K.sources).sort(function (a, b) { return K.sources[b] - K.sources[a]; })
          .map(function (s) { return [s, nb(K.sources[s]), nb(100 * K.sources[s] / K.total, 2) + " %"]; });
      }, 25);
  }

  /* 5. L'année 2026 et les précédentes : les grands chiffres année par année */
  function annee2026() {
    var d = bloc("annee2026", "v51-ans", "📚 Les grands chiffres de chaque année depuis 2019",
      "Résumé des bilans officiels publiés chaque année : aéroports du monde (ACI), trafic mondial (IATA), ciel européen (Eurocontrol), aéroports français (DGAC), livraisons des constructeurs… Tapez une année ou un mot (« Airbus », « France »).",
      ["Année", "Bilan", "En bref"], "Sources : ACI World, IATA, Eurocontrol, DGAC/UAF, Airbus, Boeing (communiqués et rapports publics) ; robot « Bilans annuels ».");
    if (!d) return;
    var ans = ["2025", "2024", "2023", "2022", "2021", "2020", "2019"];
    Promise.all(ans.map(function (a) { return lire("annual/" + a + ".json").catch(function () { return null; }); })).then(function (X) {
      var L = [];
      X.forEach(function (A, i) { if (!A) return; Object.keys(A.series).forEach(function (k) { var s = A.series[k]; if (s.statut === "publie" && s.resume) L.push([ans[i], s.titre || s.serie, s.resume]); }); });
      d.querySelectorAll("th")[2].style.textAlign = "left";
      remplir(d, L, 10);
      Array.prototype.forEach.call(d.querySelectorAll("td"), function (td) { td.style.whiteSpace = "normal"; td.style.textAlign = "left"; });
      d.querySelector("input").addEventListener("input", function () { Array.prototype.forEach.call(d.querySelectorAll("td"), function (td) { td.style.whiteSpace = "normal"; td.style.textAlign = "left"; }); });
    }).catch(function () { echec(d); });
  }

  var F = { histoire: histoire, lignesobs: lignesobs, popularite: popularite, compteur: compteur, annee2026: annee2026 };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (!F[v]) return;
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
