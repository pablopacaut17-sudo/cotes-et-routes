/* Cotes & Routes : cinq rubriques enrichies (v57, 07/12/2026, marathon) – les 114 rubriques sont enrichies.
   Données : faq/ (questions-réponses), dépôts usa (BTS, domaine public), Wikimedia Commons (API publique, en direct),
   logs/enrichissement-claude.json, logs/chasseur-erreurs.json, logs/ia-a-verifier.json.
   Rubriques : recherche, graphiques, photos, monespace, contact. */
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
    d.id = id; d.className = "group v57"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2>' + (note ? '<p class="note">' + esc(note) + '</p>' : "");
    place(sec, d);
    return d;
  }
  function bloc(v, id, titre, note, cols, source) {
    var d = cadre(v, id, titre, note);
    if (!d) return null;
    d.insertAdjacentHTML("beforeend",
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v57n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 0 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>');
    return d;
  }
  function remplir(d, L, n0) {
    if (!L || !L.length) throw new Error("vide");
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v57n");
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
  function echec(d) { var n = d && d.querySelector(".v57n"); if (n) n.textContent = "Données momentanément indisponibles."; }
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
  function gauche(id) { var d = document.getElementById(id); if (!d) return; var fx = function () { Array.prototype.forEach.call(d.querySelectorAll("td,th"), function (td) { td.style.whiteSpace = "normal"; td.style.textAlign = "left"; }); }; fx(); d.querySelector("input").addEventListener("input", fx); }
  var MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var MILI = /F-\d|MiG|Sukhoi Su|Eurofighter|Typhoon|Rafale|Mirage|Tornado|Gripen|Hercules|KC-|A400M|military|militaire/i;

  /* 1. Recherche : toutes les questions-réponses */
  function recherche() {
    tableau("recherche", "v57-q", "💬 Les questions auxquelles le site sait répondre",
      "Toutes les questions-réponses vérifiées que la recherche connaît, avec leur thème. Tapez un mot (« turbulence », « pilote », « A380 ») puis posez la question dans la barre de recherche ci-dessus.",
      ["Question", "Thème"], "Source : questions-réponses du site (data/faq), vérifiées à la main ou rédigées à partir d’un article de Wikipédia cité.", ["faq/index.json", "faq/verifiees.json"],
      function (I, V) {
        setTimeout(function () { gauche("v57-q"); }, 50);
        var T = (V && V.verifiees) || {};
        return (I.questions || []).map(function (q) { return [q[1], (T[q[0]] || (I.theme && I.theme[q[0]]) || "").replace(/-/g, " ")]; });
      }, 15);
  }

  /* 2. Graphiques : vols américains par jour, mois par mois */
  function graphiques() {
    var d = cadre("graphiques", "v57-g", "📊 Vols par jour aux États-Unis, mois par mois", "Moyenne quotidienne des vols intérieurs des grandes compagnies américaines pour chaque mois déjà archivé (rattrapage jusqu’en 1987 en cours). Source : Bureau of Transportation Statistics, domaine public.");
    if (!d) return;
    d.insertAdjacentHTML("beforeend", '<div class="v57b note">Chargement…</div>');
    Promise.all([1, 2, 3, 4, 5].map(function (n) { return lire("https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes-usa-" + n + "/main/avancement.json").catch(function () { return null; }); })).then(function (X) {
      var L = [];
      X.forEach(function (a) { if (a && a.mois) Object.keys(a.mois).forEach(function (m) { var x = a.mois[m]; L.push([m, x.vols / x.jours]); }); });
      L.sort(function (a, b) { return a[0] < b[0] ? -1 : 1; });
      var max = Math.max.apply(null, L.map(function (x) { return x[1]; }));
      d.querySelector(".v57b").outerHTML = '<div style="display:grid;gap:3px;margin:10px 0">' + L.map(function (x) {
        return '<div style="display:grid;grid-template-columns:72px 1fr 60px;gap:6px;align-items:center;font-size:.85em"><span>' + MOIS[+x[0].slice(5) - 1] + " " + x[0].slice(0, 4) + '</span><span style="display:block;height:10px;border-radius:5px;background:currentColor;opacity:.55;width:' + Math.max(2, Math.round(100 * x[1] / max)) + '%"></span><span style="text-align:right">' + nb(x[1]) + "</span></div>";
      }).join("") + "</div>";
    });
  }

  /* 3. Photos : combien de photos libres pour chaque avion */
  function photos() {
    var d = bloc("photos", "v57-ph", "📷 Combien de photos libres pour chaque avion ?",
      "Nombre de fichiers dans la catégorie Wikimedia Commons de chaque avion de ligne suivi (photos libres de droits, réutilisables avec le nom de l’auteur), interrogé en direct.",
      ["Avion", "Fichiers sur Commons", "Sous-catégories"], "Source : Wikimedia Commons (API publique), photos sous licences libres ; liste des avions : robot « Popularité ».");
    if (!d) return;
    lire("officiel/popularite.json").then(function (P) {
      var T = Object.keys(P.types).map(function (c) { return P.types[c].titre; }).filter(function (t) { return t && !MILI.test(t); });
      T = T.filter(function (t, i) { return T.indexOf(t) === i; }).slice(0, 50);
      var u = "https://commons.wikimedia.org/w/api.php?action=query&prop=categoryinfo&format=json&origin=*&titles=" + encodeURIComponent(T.map(function (t) { return "Category:" + t; }).join("|"));
      return fetch(u).then(function (r) { return r.json(); }).then(function (J) {
        var L = [];
        Object.keys(J.query.pages).forEach(function (k) { var p = J.query.pages[k], ci = p.categoryinfo; if (ci) L.push([ci.files, [p.title.replace("Category:", ""), nb(ci.files), nb(ci.subcats)]]); });
        L.sort(function (a, b) { return b[0] - a[0]; });
        remplir(d, L.map(function (x) { return x[1]; }), 30);
      });
    }).catch(function () { echec(d); });
  }

  /* 4. Mon espace : les rubriques qui viennent de changer */
  function monespace() {
    tableau("monespace", "v57-neuf", "🆕 À découvrir : les rubriques qui ont changé récemment",
      "Les rubriques enrichies ces derniers jours : un nouveau tableau ou de nouvelles données vous y attendent.",
      ["Rubrique", "Enrichie le"], "Source : registre des enrichissements du site.", ["logs/enrichissement-claude.json"],
      function (E) {
        var nom = {}; Array.prototype.forEach.call(document.querySelectorAll("section[data-view]"), function (s) { var h = s.querySelector("h2"); nom[s.getAttribute("data-view")] = h ? h.textContent.replace(/^[^\wÀ-ÿ]+/, "").trim() : s.getAttribute("data-view"); });
        return Object.keys(E.rubriques).sort(function (a, b) { return E.rubriques[b] < E.rubriques[a] ? -1 : E.rubriques[b] > E.rubriques[a] ? 1 : 0; }).slice(0, 60).map(function (k) { return [nom[k] || k, E.rubriques[k].split("-").reverse().join("/")]; });
      }, 15);
  }

  /* 5. Contact : ce que les robots contrôlent chaque jour */
  function contact() {
    tableau("contact", "v57-ctrl", "🔎 Avant de nous écrire : ce que les robots vérifient déjà",
      "Chaque jour, le « chasseur d’erreurs » contrôle automatiquement les fichiers du site. Voici le nombre d’éléments contrôlés à son dernier passage, et les questions de visiteurs restées sans réponse (elles sont traitées chaque matin).",
      ["Contrôle", "Éléments vérifiés"], "Sources : robot « Chasseur d’erreurs » (data/logs/chasseur-erreurs.json) et journal des questions (data/logs/ia-a-verifier.json).", ["logs/chasseur-erreurs.json", "logs/ia-a-verifier.json"],
      function (K, Q) {
        var N = { json: "fichiers de données lus", avions: "fiches d’avions", aeroports: "aéroports", oaci_local: "codes OACI locaux", villes_multi_aeroports: "villes à plusieurs aéroports", accidents: "accidents", acc_doublons: "doublons d’accidents trouvés", fiches_wp: "fiches Wikipédia", fiches_wp_pleines: "fiches Wikipédia complètes", fiches_courtes: "fiches trop courtes", fiches: "fiches rédigées", faq: "questions-réponses", liens: "liens contrôlés" };
        var t = document.querySelector("#v57-ctrl h2"); if (t && t.textContent.indexOf("(") < 0) t.textContent += " (" + K.date + ", " + K.erreurs + " erreur" + (K.erreurs > 1 ? "s" : "") + ")";
        var L = Object.keys(K.controles || {}).map(function (k) { return [N[k] || k, nb(K.controles[k])]; });
        (Q.sans_reponse || []).forEach(function (q) { L.push(["Question sans réponse : « " + q.q + " »", q.d.split("-").reverse().join("/")]); });
        return L;
      }, 25);
  }

  var F = { recherche: recherche, graphiques: graphiques, photos: photos, monespace: monespace, contact: contact };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (!F[v]) return;
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
