/* Cotes & Routes : six rubriques enrichies (v53, 07/12/2026, marathon).
   Données déjà tenues à jour par les robots : routes.json (lignes régulières), logs/medecin.json, history/changes.json.
   Rubriques : annuaire, partir, compagnie, carte, robots, historique. */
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
    d.id = id; d.className = "group v53"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2>' + (note ? '<p class="note">' + esc(note) + '</p>' : "");
    place(sec, d);
    return d;
  }
  function bloc(v, id, titre, note, cols, source) {
    var d = cadre(v, id, titre, note);
    if (!d) return null;
    d.insertAdjacentHTML("beforeend",
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v53n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 0 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>');
    return d;
  }
  function remplir(d, L, n0) {
    if (!L || !L.length) throw new Error("vide");
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v53n");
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
  function echec(d) { var n = d && d.querySelector(".v53n"); if (n) n.textContent = "Données momentanément indisponibles."; }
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
  var PN = null; try { PN = new Intl.DisplayNames(["fr"], { type: "region" }); } catch (e) { }
  function pays(c) { try { return (PN && PN.of(c)) || c; } catch (e) { return c; } }
  var RTE = "Source : airline-route-data (lignes régulières publiées, données ouvertes) ; mise à jour automatique chaque semaine.";
  function lignes(R) {
    var vu = {}, L = [];
    Object.keys(R.routes).forEach(function (o) {
      R.routes[o].forEach(function (x) {
        var p = x.split(","), k = [o, p[0]].sort().join("-");
        L.push([o, p[0], +p[1], +p[2], (p[3] || "").split(" ").filter(Boolean), !vu[k]]); vu[k] = 1;
      });
    });
    return L;
  }
  function nomA(R, c) { var a = R.airports[c]; return a ? a[1] + " (" + c + ")" : c; }

  /* 1. Annuaire : l'heure dans les fuseaux des aéroports */
  function annuaire() {
    tableau("annuaire", "v53-tz", "🕰️ Quelle heure est-il dans les aéroports du monde ?",
      "Les fuseaux horaires des aéroports à vols réguliers, avec l’heure locale au moment où vous ouvrez la page (changements d’heure compris) et le nombre d’aéroports dans chaque fuseau. Tapez une ville, un pays ou un fuseau (« Paris », « Tokyo »).",
      ["Fuseau", "Heure locale", "Écart avec Paris", "Aéroports", "Exemples"], RTE + " Heures calculées par votre navigateur.", ["routes.json"],
      function (R) {
        var Z = {}, now = new Date();
        Object.keys(R.tz).forEach(function (c) { var z = R.tz[c]; (Z[z] = Z[z] || []).push(c); });
        function dec(z) { try { var s = now.toLocaleString("en-US", { timeZone: z }); return (new Date(s) - new Date(now.toLocaleString("en-US", { timeZone: "Europe/Paris" }))) / 36e5; } catch (e) { return null; } }
        return Object.keys(Z).map(function (z) { return [z, dec(z)]; }).filter(function (x) { return x[1] != null; }).sort(function (a, b) { return a[1] - b[1] || Z[b[0]].length - Z[a[0]].length; }).map(function (x) {
          var z = x[0], h = now.toLocaleTimeString("fr-FR", { timeZone: z, hour: "2-digit", minute: "2-digit" }), e = Math.round(x[1] * 4) / 4;
          var ex = Z[z].slice().sort(function (a, b) { return (R.routes[b] || []).length - (R.routes[a] || []).length; }).slice(0, 3).map(function (c) { return nomA(R, c); }).join(", ");
          return [z.replace(/_/g, " "), h, (e > 0 ? "+" : "") + String(e).replace(".", ",") + " h", nb(Z[z].length), ex];
        });
      }, 25);
  }

  /* 2. Où partir : les plus courtes lignes */
  function partir() {
    tableau("partir", "v53-courtes", "🦗 Les plus courtes lignes régulières du monde",
      "Les sauts de puce : lignes régulières de moins de 30 km, souvent entre îles (Orcades, Antilles, Polynésie) ou pour franchir un bras de mer. Chaque ligne n’apparaît qu’une fois.",
      ["Ligne", "Distance (km)", "Durée prévue", "Compagnie"], RTE, ["routes.json"],
      function (R) {
        return lignes(R).filter(function (l) { return l[5] && l[2] > 0 && l[2] < 30; }).sort(function (a, b) { return a[2] - b[2]; }).map(function (l) {
          return [nomA(R, l[0]) + " – " + nomA(R, l[1]), nb(l[2]), l[3] ? l[3] + " min" : "–", l[4].map(function (h) { var e = R.carriers[parseInt(h, 16)]; return e ? e[1] : ""; }).filter(Boolean).slice(0, 2).join(", ")];
        });
      }, 25);
  }

  /* 3. Fiche compagnie : les plus grands réseaux */
  function compagnie() {
    tableau("compagnie", "v53-reseaux", "🕸️ Les compagnies au plus grand réseau",
      "Nombre de lignes régulières exploitées (dans un sens), d’aéroports et de pays desservis, et ligne la plus longue de chaque compagnie. Tapez un nom pour trouver une compagnie.",
      ["Compagnie", "Lignes", "Aéroports", "Pays", "Ligne la plus longue"], RTE, ["routes.json"],
      function (R) {
        var K = {};
        lignes(R).forEach(function (l) {
          l[4].forEach(function (h) {
            var k = K[h] = K[h] || { n: 0, li: {}, ap: {}, py: {}, max: null };
            var cl = [l[0], l[1]].sort().join("-"); if (!k.li[cl]) { k.li[cl] = 1; k.n++; } k.ap[l[0]] = 1; k.ap[l[1]] = 1;
            [l[0], l[1]].forEach(function (c) { var a = R.airports[c]; if (a) k.py[a[2]] = 1; });
            if (!k.max || l[2] > k.max[2]) k.max = l;
          });
        });
        return Object.keys(K).sort(function (a, b) { return K[b].n - K[a].n; }).map(function (h) {
          var e = R.carriers[parseInt(h, 16)] || ["", h], k = K[h];
          return [e[1] + (e[0] ? " (" + e[0] + ")" : ""), nb(k.n), nb(Object.keys(k.ap).length), nb(Object.keys(k.py).length), k.max ? k.max[0] + " – " + k.max[1] + " (" + nb(k.max[2]) + " km)" : "–"];
        });
      }, 30);
  }

  /* 4. Carte : les pays les mieux reliés */
  function carte() {
    tableau("carte", "v53-pays", "🌍 Les pays les mieux reliés au reste du monde",
      "Pour chaque pays : aéroports à vols réguliers, lignes intérieures, lignes internationales au départ, et nombre de pays atteints sans escale.",
      ["Pays", "Aéroports", "Lignes intérieures", "Lignes internationales", "Pays reliés"], RTE, ["routes.json"],
      function (R) {
        var P = {};
        Object.keys(R.routes).forEach(function (o) {
          var a = R.airports[o]; if (!a) return;
          var p = P[a[2]] = P[a[2]] || { ap: 0, int: 0, ext: 0, py: {} }; p.ap++;
          R.routes[o].forEach(function (x) { var b = R.airports[x.split(",")[0]]; if (!b) return; if (b[2] === a[2]) p.int++; else { p.ext++; p.py[b[2]] = 1; } });
        });
        return Object.keys(P).sort(function (a, b) { return Object.keys(P[b].py).length - Object.keys(P[a].py).length || P[b].ext - P[a].ext; })
          .map(function (c) { var p = P[c]; return [pays(c), nb(p.ap), nb(p.int / 2), nb(p.ext), nb(Object.keys(p.py).length)]; });
      }, 30);
  }

  /* 5. Robots : les plus souvent relancés */
  function robots() {
    tableau("robots", "v53-relances", "🔁 Les robots relancés automatiquement",
      "Quand un robot échoue, le robot « médecin » le relance. Voici, sur la période gardée dans son journal, combien de relances chaque robot a demandées (un robot souvent relancé est un robot fragile à surveiller).",
      ["Robot", "Relances", "Dernière relance"], "Source : robot « Médecin » (data/logs/medecin.json).", ["logs/medecin.json"],
      function (M) {
        var K = {};
        (M.journal || []).forEach(function (j) {
          (j.actions || []).forEach(function (a) { var m = /robot « ([^»]+) »/.exec(a); if (!m || !/Relance/i.test(a)) return; var k = K[m[1]] = K[m[1]] || [0, ""]; k[0]++; if (j.date > k[1]) k[1] = j.date; });
        });
        return Object.keys(K).sort(function (a, b) { return K[b][0] - K[a][0]; }).map(function (k) { return [k, nb(K[k][0]), K[k][1]]; });
      }, 20);
  }

  /* 6. Historique : les relevés hebdomadaires */
  function historique() {
    tableau("historique", "v53-sem", "📆 Les relevés de chaque semaine",
      "Chaque semaine, le robot compare la liste des aéroports à vols réguliers avec celle de la semaine précédente : total, aéroports apparus et disparus.",
      ["Relevé du", "Comparé au", "Aéroports", "Apparus", "Disparus", "Exemples"], "Source : robot « Historique » (data/history/changes.json), chaque semaine.", ["history/changes.json"],
      function (H) {
        return (H.weeks || []).slice().reverse().map(function (w) {
          return [w.date.split("-").reverse().join("/"), (w.from || "").split("-").reverse().join("/"), nb(w.total), "+" + nb(w.n_added), "−" + nb(w.n_removed), (w.added || []).concat(w.removed || []).slice(0, 4).map(function (x) { return typeof x === "string" ? x : (x[0] || x.code || ""); }).join(", ") || "–"];
        });
      }, 20);
  }

  var F = { annuaire: annuaire, partir: partir, compagnie: compagnie, carte: carte, robots: robots, historique: historique };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (!F[v]) return;
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
