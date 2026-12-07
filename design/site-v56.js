/* Cotes & Routes : deux rubriques enrichies (v56, 07/12/2026, marathon séance 2).
   Données déjà tenues à jour par les robots : counter.json, airports.json (OurAirports). Rubriques : dossier, jeux. */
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
    if (!C[f]) C[f] = fetch("data/" + f, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return C[f];
  }
  function tableau(v, id, titre, note, cols, source, fichiers, f, n) {
    var d = bloc(v, id, titre, note, cols, source);
    if (d) Promise.all(fichiers.map(lire)).then(function (X) { remplir(d, f.apply(null, X), n); }).catch(function () { echec(d); });
  }
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var PN = null; try { PN = new Intl.DisplayNames(["fr"], { type: "region" }); } catch (e) { }
  function pays(c) { try { return (PN && PN.of(c)) || c; } catch (e) { return c; } }
  function jma(s) { s = String(s || "").slice(0, 10); var p = s.split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : s; }
  var CONT = { EU: "Europe", NA: "Amérique du Nord", SA: "Amérique du Sud", AS: "Asie", AF: "Afrique", OC: "Océanie", AN: "Antarctique" };

  /* 1. Dossier : les sources de données, de la plus grande à la plus petite */
  function dossier() {
    tableau("dossier", "v56-sources", "📦 Le site en chiffres : toutes les sources de données",
      "Toutes les séries tenues à jour par les robots, de la plus grande à la plus petite, avec leur part dans le total. Tapez un mot (« vols », « registre », « météo ») pour chercher.",
      ["Source", "Données", "Part du total"], "Source : robot « Compteur de données » (data/counter.json), recalculé chaque jour.", ["counter.json"],
      function (C) {
        var S = C.sources || {}, T = C.total || 1;
        return Object.keys(S).sort(function (a, b) { return S[b] - S[a]; }).map(function (k) { var p = 100 * S[k] / T; return [k, nb(S[k]), p < 0.01 ? "< 0,01 %" : nb(p, 2) + " %"]; });
      }, 25);
  }
  /* 2. Jeux des codes : la table de révision */
  function jeux() {
    tableau("jeux", "v56-codes", "📚 Réviser avant de jouer : les codes des grands aéroports",
      "Les grands aéroports à vols réguliers avec leur code à trois lettres (IATA, celui des billets et des bagages) et leur code à quatre lettres (OACI, celui des pilotes et des contrôleurs). Astuce : en OACI, la première lettre donne la région (L = Europe du Sud, E = Europe du Nord, K = États-Unis…). Tapez un code, une ville ou un pays.",
      ["Ville", "Code IATA", "Code OACI", "Aéroport", "Pays"], "Source : OurAirports (domaine public), data/airports.json, mise à jour automatique.", ["airports.json"],
      function (A) {
        return (A.airports || []).filter(function (x) { return x[10] === 2 && x[0] && x[1]; }).sort(function (a, b) { return String(a[3]).localeCompare(String(b[3]), "fr"); })
          .map(function (x) { return [String(x[3] || "").split(" (")[0], x[0], x[1], x[2], pays(x[4])]; });
      }, 30);
  }
  var F = { dossier: dossier, jeux: jeux };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (!F[v]) return;
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
