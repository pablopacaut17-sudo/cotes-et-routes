/* Cotes & Routes : huit rubriques enrichies (v56, 07/12/2026, marathon).
   Données déjà tenues à jour : noise.json (EASA), fichiers des robots (sources et licences), counter.json, logs/robots.json,
   routes.json, airports.json, fleet.json (OpenSky), types-all.json (OACI), calendrier-histoire.json (Wikidata), dépôts usa (BTS).
   Rubriques : comparateur, mentions, dossier, jeux, quiz, devine, accueil, anim. Aviation militaire écartée. */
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
    d.id = id; d.className = "group v56"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2>' + (note ? '<p class="note">' + esc(note) + '</p>' : "");
    place(sec, d);
    return d;
  }
  function bloc(v, id, titre, note, cols, source) {
    var d = cadre(v, id, titre, note);
    if (!d) return null;
    d.insertAdjacentHTML("beforeend",
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v56n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 0 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>');
    return d;
  }
  function remplir(d, L, n0) {
    if (!L || !L.length) throw new Error("vide");
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v56n");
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
  function echec(d) { var n = d && d.querySelector(".v56n"); if (n) n.textContent = "Données momentanément indisponibles."; }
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
    if (!C[f]) C[f] = fetch(/^https?:/.test(f) ? f : "data/" + f, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return C[f];
  }
  function tableau(v, id, titre, note, cols, source, fichiers, f, n) {
    var d = bloc(v, id, titre, note, cols, source);
    if (d) Promise.all(fichiers.map(lire)).then(function (X) { remplir(d, f.apply(null, X), n); }).catch(function () { echec(d); });
  }
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var MILI = /A400M|F-\d|MiG|Sukhoi Su|Eurofighter|Typhoon|Rafale|Mirage|Tornado|Gripen|Hercules|KC-|C-17|C-27|C-295M|Apache|Black ?Hawk|Chinook|Tigre|NH90|Sentry|Hawkeye|Orion|Poseidon|Globemaster|Stratotanker|Osprey|tanker|military|militaire|force a[ée]rienne|arm[ée]e|air force|navy|\b[CREKP]-\d{2,3}\b/i;
  var RTE = "Source : airline-route-data (lignes régulières publiées, données ouvertes) ; mise à jour automatique chaque semaine.";
  var U = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes-usa-";

  /* 1. Comparateur à l'échelle : masses maximales au décollage */
  function comparateur() {
    tableau("comparateur", "v56-mtom", "⚖️ La masse maximale au décollage de chaque version",
      "Masse maximale au décollage certifiée (en tonnes) de chaque version d’avion ou d’hélicoptère civil, de la plus lourde à la plus légère : la meilleure mesure de la « taille » d’un appareil. Tapez un modèle (« A350 », « ATR »).",
      ["Version", "Masse max. au décollage", "Bruit latéral", "Bruit au survol", "Bruit à l’approche"], "Source : EASA, niveaux de bruit certifiés (fiches TCDSN), données publiques ; robot « Données ouvertes ». Versions militaires écartées.", ["noise.json"],
      function (N) {
        return Object.keys(N.rows).filter(function (k) { return !MILI.test(k) && N.rows[k].mtom; }).sort(function (a, b) { return N.rows[b].mtom - N.rows[a].mtom; })
          .map(function (k) { var r = N.rows[k]; return [k, nb(r.mtom / 1000, 1) + " t", r.lat ? nb(r.lat, 1) + " EPNdB" : "–", r.fo ? nb(r.fo, 1) + " EPNdB" : "–", r.app ? nb(r.app, 1) + " EPNdB" : "–"]; });
      }, 30);
  }

  /* 2. Mentions légales et licences : fichier par fichier */
  function mentions() {
    var F = ["infrastructures.json", "climate.json", "fuel.json", "fx.json", "taf.json", "co2cert.json", "engine-emissions.json", "fleetage.json", "bts.json", "calendrier-histoire.json", "noise.json", "eurocontrol.json", "officiel/popularite.json", "syntheses.json", "types-all.json", "fleet.json", "wikidata.json"];
    var d = bloc("mentions", "v56-lic", "📜 Source et licence de chaque fichier de données",
      "Les principaux fichiers que le site télécharge, avec la source et la licence inscrites par leur robot, et la date de leur dernière mise à jour.",
      ["Fichier", "Source et licence", "Mis à jour"], "Chaque fichier porte lui-même sa source : ce tableau la lit directement.");
    if (!d) return;
    Promise.all(F.map(function (f) { return lire(f).then(function (x) { return [f, x]; }).catch(function () { return [f, null]; }); })).then(function (X) {
      remplir(d, X.filter(function (x) { return x[1]; }).map(function (x) {
        var s = x[1].source || x[1].src || (x[1].bourse && x[1].bourse.src) || "calcul du site à partir des autres fichiers", m = String(x[1].updated || x[1].maj || x[1].mis_a_jour || "").slice(0, 10);
        return ["data/" + x[0], s, m ? m.split("-").reverse().join("/") : "–"];
      }), 20);
      Array.prototype.forEach.call(d.querySelectorAll("td"), function (td) { td.style.whiteSpace = "normal"; });
    });
  }

  /* 3. Dossier de présentation : le site en chiffres */
  function dossier() {
    var d = bloc("dossier", "v56-chiffres", "📊 Le site en chiffres, aujourd’hui",
      "Recalculé à chaque visite à partir des fichiers des robots.", ["Chiffre", "Valeur"], "Sources : compteur, tableau de bord des robots, registre des rubriques, dépôts d’archives.");
    if (!d) return;
    Promise.all(["counter.json", "logs/robots.json", "logs/enrichissement-claude.json"].map(function (f) { return lire(f).catch(function () { return null; }); })
      .concat([1, 2, 3, 4, 5].map(function (n) { return lire(U + n + "/main/avancement.json").catch(function () { return null; }); }))).then(function (X) {
      var K = X[0] || {}, R = X[1] || {}, E = X[2] || {}, us = 0, mo = 0;
      X.slice(3).forEach(function (a) { if (a) { us += a.vols_total || 0; mo += Object.keys(a.mois || {}).length; } });
      remplir(d, [["Données rassemblées", nb(K.total)], ["Sources distinctes", nb(Object.keys(K.sources || {}).length)], ["Robots suivis par le tableau de bord", nb((R.robots || []).length)],
        ["Rubriques", nb(E.total_rubriques)], ["Rubriques enrichies", nb(Object.keys(E.rubriques || {}).length)], ["Vols américains archivés depuis 1987", nb(us) + " (" + nb(mo) + " mois)"]], 10);
    });
  }

  /* 4. Jeux des codes : les codes des aéroports les plus reliés */
  function jeux() {
    tableau("jeux", "v56-codes", "🎓 Pour s’entraîner : les codes des 150 aéroports les plus reliés",
      "Les codes IATA (3 lettres) et OACI (4 lettres) à connaître en premier, du plus relié au moins relié. Masquez la colonne de droite avec la main et testez-vous !",
      ["Code IATA", "Ville", "Pays", "Aéroport", "Code OACI"], RTE + " Codes OACI : OurAirports (domaine public).", ["routes.json", "airports.json"],
      function (R, A) {
        var O = {}; A.airports.forEach(function (a) { if (a[0]) O[a[0]] = a[1]; });
        var PN = null; try { PN = new Intl.DisplayNames(["fr"], { type: "region" }); } catch (e) { }
        return Object.keys(R.routes).sort(function (a, b) { return R.routes[b].length - R.routes[a].length; }).slice(0, 150).map(function (c) { var a = R.airports[c] || []; var p = a[2]; try { p = (PN && PN.of(a[2])) || a[2]; } catch (e) { } return [c, a[1] || "", p || "", a[0] || "", O[c] || "–"]; });
      }, 25);
  }

  /* 5. Quiz : les codes des compagnies */
  function quiz() {
    tableau("quiz", "v56-cies", "🎓 Pour réviser : les codes des 150 compagnies au plus grand réseau",
      "Le code IATA à 2 caractères que l’on voit sur les billets et les panneaux d’affichage, avec le nom de la compagnie et le nombre de lignes qu’elle exploite.",
      ["Code IATA", "Compagnie", "Lignes exploitées"], RTE, ["routes.json"],
      function (R) {
        var K = {}, vu = {};
        Object.keys(R.routes).forEach(function (o) { R.routes[o].forEach(function (x) { var p = x.split(","), k = [o, p[0]].sort().join("-"); (p[3] || "").split(" ").forEach(function (h) { if (!h || vu[k + h]) return; vu[k + h] = 1; K[h] = (K[h] || 0) + 1; }); }); });
        return Object.keys(K).sort(function (a, b) { return K[b] - K[a]; }).slice(0, 150).map(function (h) { var e = R.carriers[parseInt(h, 16)] || ["?", h]; return [e[0], e[1], nb(K[h])]; });
      }, 25);
  }

  /* 6. Devine l'avion : les indices qui trahissent un modèle */
  function devine() {
    tableau("devine", "v56-indices", "🔍 Les indices pour reconnaître les avions les plus courants",
      "Pour chaque modèle répandu : nombre et type de moteurs, catégorie de turbulence de sillage (L légère, M moyenne, H lourde, J super) et constructeur. Combinés, ces indices suffisent souvent à deviner l’avion.",
      ["Code", "Modèle", "Moteurs", "Sillage", "Exemplaires recensés"], "Sources : OACI, document 8643 ; OpenSky Network, base des appareils. Versions militaires écartées.", ["fleet.json", "types-all.json"],
      function (F, T) {
        var M = { J: "réacteurs", T: "turbopropulseurs", P: "pistons", E: "électriques" };
        return Object.keys(F.types || {}).filter(function (c) { return T.types[c]; }).sort(function (a, b) { return F.types[b] - F.types[a]; }).map(function (c) {
          var e = T.types[c].filter(function (x) { return !MILI.test(x[1]); }).sort(function (a, b) { var r = /\d{3}-\d|A-?\d{3}/; return ((r.test(a[1]) ? 0 : 1) - (r.test(b[1]) ? 0 : 1)) || a[1].length - b[1].length; })[0];
          if (!e || !/^[LAHS][1-8][JTPE]$/.test(e[2])) return null;
          return [c, e[0].charAt(0) + e[0].slice(1).toLowerCase() + " " + e[1], e[2][1] + " " + (M[e[2][2]] || "") + (e[2][0] === "H" ? " (hélicoptère)" : e[2][0] === "A" ? " (amphibie)" : ""), e[3], nb(F.types[c])];
        }).filter(Boolean).slice(0, 300);
      }, 30);
  }

  /* 7. Accueil : ce jour-là dans l'aviation civile */
  function accueil() {
    var d = cadre("accueil", "v56-jour", "📅 Ce jour-là dans l’aviation civile", "Premiers vols, créations de compagnies et ouvertures d’aéroports à la date d’aujourd’hui (Wikidata, CC0 ; aviation militaire écartée).");
    if (!d) return;
    d.insertAdjacentHTML("beforeend", '<ul class="v56j"><li>Chargement…</li></ul>');
    lire("calendrier-histoire.json").then(function (H) {
      var t = new Date(), k = String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0"), an = t.getFullYear();
      var L = H.evenements.filter(function (e) { return e[0] === k && !MILI.test(e[3] + " " + (e[4] || "")); }).sort(function (a, b) { return a[1] - b[1]; });
      var Q = { vol: "premier vol du ", cie: "création de la compagnie ", ap: "ouverture de l’" };
      d.querySelector(".v56j").innerHTML = L.length ? L.slice(0, 8).map(function (e) { return "<li><b>" + e[1] + "</b> (il y a " + (an - e[1]) + " ans) : " + esc(Q[e[2]] || "") + esc(e[3]) + (e[2] === "vol" && e[4] ? " (" + esc(e[4]) + ")" : "") + "</li>"; }).join("") : "<li>Rien de daté au jour près pour aujourd’hui.</li>";
    }).catch(function () { d.querySelector(".v56j").innerHTML = "<li>Momentanément indisponible.</li>"; });
  }

  /* 8. La journée en accéléré : les mois archivés aux États-Unis */
  function anim() {
    var d = bloc("anim", "v56-us", "🇺🇸 Combien de vols par jour ? Les mois archivés aux États-Unis",
      "Vols intérieurs des grandes compagnies américaines déclarés au ministère des Transports : moyenne par jour, mois par mois, pour les mois déjà rattrapés (l’archive remonte jusqu’en 1987, quelques mois de plus chaque heure). Les vols d’un jour se consultent dans « Archives des vols ».",
      ["Mois", "Vols", "Par jour", "Avec immatriculation"], "Source : Bureau of Transportation Statistics (BTS), domaine public ; dépôts cotes-et-routes-usa-1 à 5.");
    if (!d) return;
    Promise.all([1, 2, 3, 4, 5].map(function (n) { return lire(U + n + "/main/avancement.json").catch(function () { return null; }); })).then(function (X) {
      var L = [];
      X.forEach(function (a) { if (a && a.mois) Object.keys(a.mois).forEach(function (m) { var x = a.mois[m]; L.push([m, x]); }); });
      L.sort(function (a, b) { return a[0] < b[0] ? 1 : -1; });
      remplir(d, L.map(function (x) { return [MOIS[+x[0].slice(5) - 1] + " " + x[0].slice(0, 4), nb(x[1].vols), nb(x[1].vols / x[1].jours), nb(100 * x[1].avec_immat / x[1].vols) + " %"]; }), 24);
    }).catch(function () { echec(d); });
  }

  var F = { comparateur: comparateur, mentions: mentions, dossier: dossier, jeux: jeux, quiz: quiz, devine: devine, accueil: accueil, anim: anim };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0] || "accueil";
    if (!F[v]) return;
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
