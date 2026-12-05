/* Cotes & Routes : l'archive des vols depuis 2023 lisible sur le site (v46, 05/12/2026, urgent n°1 de Pablo).
   Données : dépôts publics cotes-et-routes-vols-AAAA (ADSB.lol, ODbL), indexés par le robot index-vols-annees.yml
   dans la branche « index-vols » de ce dépôt (AAAA/a/<préfixe>.json = jours de vol de chaque avion, AAAA/resume.json).
   - « La vie d'un avion » et « Recherche par immatriculation » : tous les jours de vol d'un avion depuis 2023, mois par mois,
     et ses vols du jour choisi (lecture de la journée archivée) ;
   - la recherche (« F-HTYT », « historique de F-HTYT ») : même bloc sous la carte de l'avion ;
   - « Vols du jour par aéroport » : l'archive année par année (vols par jour, lignes, avions et types les plus vus). */
(function () {
  "use strict";
  var U = "https://raw.githubusercontent.com/pablopacaut17-sudo/";
  var IX = U + "cotes-et-routes/index-vols/";
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x) { return Number(x || 0).toLocaleString("fr-FR"); }
  function dfr(j) { return j.split("-").reverse().join("/"); }
  var cache = {};
  function json(u) {
    if (!cache[u]) cache[u] = fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return cache[u];
  }
  function gz(u) {
    if (!cache[u]) cache[u] = fetch(u).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      if (typeof DecompressionStream === "undefined") return r.json();
      return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json();
    });
    return cache[u];
  }
  var apts = null;
  function noms() {
    if (!apts) apts = fetch("data/airports.json").then(function (r) { return r.json(); }).then(function (d) {
      var m = {}; (d.airports || []).forEach(function (a) { var v = String(a[3] || a[2] || "").split(/[(,\/]/)[0].trim(); if (a[0]) m[a[0]] = v; if (a[1]) m[a[1]] = v; }); return m;
    }).catch(function () { return {}; });
    return apts;
  }
  function lieu(m, c) { return c ? (m[c] ? esc(m[c]) + " (" + esc(c) + ")" : esc(c)) : "lieu inconnu"; }
  function pref(k) { return k.charAt(0) === "#" ? "h_" + (k.slice(1, 3) + "00").slice(0, 2) : (k.slice(0, 3).replace(/[^A-Z0-9]/g, "_") + "___").slice(0, 3); }
  function cles(q) {
    q = String(q || "").trim();
    if (/^[0-9a-f]{6}$/i.test(q)) return ["#" + q.toLowerCase(), q.toUpperCase()];
    var s = q.toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z0-9-]{2,10}$/.test(s)) return [];
    var L = [s];
    if (s.indexOf("-") < 0 && !/^N\d/.test(s)) { L.push(s.slice(0, 1) + "-" + s.slice(1)); L.push(s.slice(0, 2) + "-" + s.slice(2)); }
    return L;
  }
  function jours(b64, an) {
    var b = atob(b64), r = [], t0 = Date.UTC(an, 0, 1);
    for (var i = 0; i < b.length * 8; i++) if (b.charCodeAt(i >> 3) >> (i & 7) & 1) r.push(new Date(t0 + i * 864e5).toISOString().slice(0, 10));
    return r;
  }
  /* Cherche l'avion dans chaque année indexée : {cle, annees: {AAAA: [jours]}} */
  function historique(q) {
    var C = cles(q); if (!C.length) return Promise.resolve(null);
    return json(IX + "index.json").then(function (ix) {
      var ans = Object.keys(ix.annees || {}).sort();
      return Promise.all(ans.map(function (an) {
        return Promise.all(C.map(function (k) { return json(IX + an + "/a/" + pref(k) + ".json").then(function (d) { return d[k] ? [k, d[k]] : null; }, function () { return null; }); }))
          .then(function (R) { var x = R.filter(Boolean)[0]; return x ? [an, x[0], jours(x[1], +an)] : null; });
      })).then(function (R) {
        var o = { cle: "", annees: {}, ix: ix };
        R.forEach(function (x) { if (x) { o.cle = o.cle || x[1]; o.annees[x[0]] = x[2]; } });
        return o;
      });
    });
  }
  function volsDuJour(cle, j) {
    var an = j.slice(0, 4), depots = ["cotes-et-routes-vols-" + an, "cotes-et-routes-vols"];
    function essai(i) {
      if (i >= depots.length) return Promise.reject(new Error("absent"));
      return gz(U + depots[i] + "/main/jours/" + j + ".json.gz").catch(function () { return essai(i + 1); });
    }
    return essai(0).then(function (d) {
      var c = Array.isArray(d.champs) ? d.champs : ["icao24", "immatriculation", "type", "indicatif", "debut_utc", "fin_utc", "depart", "arrivee", "altitude_max", "distance_km"];
      var g = function (v, n) { var i = c.indexOf(n); return i < 0 ? "" : v[i]; };
      var hex = cle.charAt(0) === "#" ? cle.slice(1) : "";
      return d.vols.filter(function (v) { return hex ? String(g(v, "icao24")).toLowerCase() === hex : String(g(v, "immatriculation") || "").toUpperCase() === cle; })
        .map(function (v) { return { de: g(v, "debut_utc"), a: g(v, "fin_utc"), dep: g(v, "depart"), arr: g(v, "arrivee"), ind: g(v, "indicatif"), km: g(v, "distance_km"), type: g(v, "type") }; })
        .sort(function (x, y) { return String(x.de).localeCompare(String(y.de)); });
    });
  }
  function rendreHist(box, q) {
    box.innerHTML = '<p class="note">Recherche dans l’archive des vols depuis 2023…</p>';
    historique(q).then(function (h) {
      if (!h) { box.innerHTML = ""; return; }
      var ans = Object.keys(h.annees).sort().reverse(), tot = ans.reduce(function (s, a) { return s + h.annees[a].length; }, 0);
      var couv = Object.keys(h.ix.annees || {}).sort().map(function (a) { var y = h.ix.annees[a]; return a + " (" + nb(y.jours) + " jours)"; }).join(", ");
      if (!tot) { box.innerHTML = '<div class="v46-h"><h3>Depuis 2023</h3><p>Aucun vol de <b>' + esc(String(q).toUpperCase()) + '</b> dans l’archive indexée (' + esc(couv) + ').</p><p class="note">L’archive est encore en cours d’indexation : les journées s’ajoutent toutes les trois heures.</p></div>'; return; }
      var html = '<div class="v46-h"><h3>' + esc(h.cle.replace(/^#/, "code ")) + ' depuis 2023 : ' + nb(tot) + ' jours de vol</h3>'
        + '<p class="note">Archive couverte : ' + esc(couv) + '. Touchez un mois, puis un jour, pour voir les vols de ce jour.</p>';
      ans.forEach(function (an) {
        var J = h.annees[an], par = {};
        J.forEach(function (j) { var m = +j.slice(5, 7) - 1; (par[m] = par[m] || []).push(j); });
        html += '<p style="margin:10px 0 4px"><b>' + an + '</b> : ' + nb(J.length) + ' jour' + (J.length > 1 ? "s" : "") + ' de vol</p><div class="v46-mois">'
          + MOIS.map(function (m, i) { var n = (par[i] || []).length; return '<button type="button" class="v46-m"' + (n ? "" : " disabled") + ' data-j="' + esc((par[i] || []).join(",")) + '" title="' + m + " " + an + '">' + m.slice(0, 4) + '<br><b>' + n + '</b></button>'; }).join("") + '</div>';
      });
      box.innerHTML = html + '<div class="v46-jours"></div><div class="v46-vols"></div><p class="note">Données ADSB.lol (ODbL 1.0), captées par des antennes bénévoles : un avion hors de leur portée n’apparaît pas. Index tenu à jour par un robot.</p></div>';
      box.dataset.cle = h.cle;
    }).catch(function () { box.innerHTML = '<p class="note">L’archive des vols depuis 2023 est en cours de construction par le robot ; revenez dans quelques heures.</p>'; });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(".v46-m, .v46-j"); if (!b) return;
    var box = b.closest(".v46-box"); if (!box) return;
    if (b.classList.contains("v46-m")) {
      box.querySelectorAll(".v46-m").forEach(function (x) { x.classList.toggle("on", x === b); });
      box.querySelector(".v46-jours").innerHTML = b.getAttribute("data-j").split(",").filter(Boolean).map(function (j) { return '<button type="button" class="v46-j" data-j="' + j + '">' + +j.slice(8) + '</button>'; }).join("");
      box.querySelector(".v46-vols").innerHTML = "";
      return;
    }
    var j = b.getAttribute("data-j"), out = box.querySelector(".v46-vols");
    box.querySelectorAll(".v46-j").forEach(function (x) { x.classList.toggle("on", x === b); });
    out.innerHTML = '<p class="note">Lecture de la journée du ' + dfr(j) + ' (environ 2 Mo)…</p>';
    Promise.all([volsDuJour(box.dataset.cle, j), noms()]).then(function (x) {
      var V = x[0], m = x[1];
      out.innerHTML = '<h4 style="margin:10px 0 4px">' + dfr(j) + ' : ' + V.length + ' vol' + (V.length > 1 ? "s" : "") + (V[0] && V[0].type ? " · " + esc(V[0].type) : "") + '</h4><ul>'
        + V.map(function (v) { return '<li><b>' + esc(v.de) + '–' + esc(v.a) + ' UTC</b> : ' + lieu(m, v.dep) + ' → ' + lieu(m, v.arr) + (v.ind ? " · vol " + esc(v.ind) : "") + (v.km ? " · " + nb(v.km) + " km" : "") + '</li>'; }).join("") + '</ul>';
    }).catch(function () { out.innerHTML = '<p class="note">Journée du ' + dfr(j) + ' introuvable pour le moment.</p>'; });
  });
  function brancher(view, inp, btn, apres) {
    var i = document.getElementById(inp), b = document.getElementById(btn), r = document.getElementById(apres);
    if (!i || !b || !r || document.getElementById("v46-" + view)) return;
    var box = document.createElement("div"); box.id = "v46-" + view; box.className = "v46-box"; r.insertAdjacentElement("afterend", box);
    var go = function () { if (i.value.trim()) rendreHist(box, i.value); };
    b.addEventListener("click", go);
    i.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
  }
  /* Recherche : bloc ajouté sous la carte « Vols observés » d'une immatriculation */
  function surveillerRecherche() {
    new MutationObserver(function () {
      document.querySelectorAll(".rp-immat").forEach(function (c) {
        if (c.querySelector(".v46-box")) return;
        var p = c.querySelector(".rp-photo-im"), im = p && p.getAttribute("data-im"); if (!im) return;
        var box = document.createElement("div"); box.className = "v46-box"; (c.firstElementChild || c).appendChild(box); rendreHist(box, im);
      });
    }).observe(document.body, { childList: true, subtree: true });
  }
  /* « Vols du jour par aéroport » : l'archive année par année */
  function archive() {
    var sec = document.querySelector('section[data-view="vols"]'); if (!sec || document.getElementById("v46-archive")) return;
    var d = document.createElement("div"); d.id = "v46-archive"; d.className = "group";
    d.innerHTML = '<h2>L’archive des vols depuis 2023</h2><p class="note">Tous les vols captés chaque jour par le réseau ADSB.lol (compagnies, affaires, loisir ; avions militaires écartés), année par année.</p>'
      + '<div class="eco-bar"><select id="v46-an" aria-label="Année"></select></div><div id="v46-ar"><p class="note">Chargement…</p></div>';
    sec.appendChild(d);
    json(IX + "index.json").then(function (ix) {
      var ans = Object.keys(ix.annees || {}).sort().reverse(), s = document.getElementById("v46-an");
      if (!ans.length) throw new Error("vide");
      s.innerHTML = ans.map(function (a) { return '<option value="' + a + '">' + a + ' (' + nb(ix.annees[a].jours) + ' jours)</option>'; }).join("");
      s.addEventListener("change", function () { annee(s.value, ix); }); annee(ans[0], ix);
    }).catch(function () { document.getElementById("v46-ar").innerHTML = '<p class="note">L’archive est en cours d’indexation par le robot ; revenez dans quelques heures.</p>'; });
  }
  function annee(an, ix) {
    var out = document.getElementById("v46-ar"); out.innerHTML = '<p class="note">Chargement…</p>';
    Promise.all([json(IX + an + "/resume.json"), noms()]).then(function (x) {
      var R = x[0], m = x[1], P = R.vols_par_jour || {}, J = Object.keys(P).sort(), max = Math.max.apply(null, J.map(function (j) { return P[j]; }).concat([1]));
      var W = 720, H = 160, t0 = Date.UTC(+an, 0, 1), pts = J.map(function (j) { return [((Date.parse(j) - t0) / 864e5) / 366 * W, H - P[j] / max * (H - 10)]; });
      var svg = '<svg viewBox="0 0 ' + W + ' ' + (H + 34) + '" style="width:100%;height:auto;display:block" role="img" aria-label="Vols par jour en ' + an + '">'
        + '<line x1="0" y1="' + H + '" x2="' + W + '" y2="' + H + '" stroke="currentColor" stroke-opacity=".3"/>'
        + pts.map(function (p) { return '<rect x="' + p[0].toFixed(1) + '" y="' + p[1].toFixed(1) + '" width="1.8" height="' + (H - p[1]).toFixed(1) + '" fill="var(--accent,#2a6fdb)"/>'; }).join("")
        + MOIS.map(function (mm, i) { return '<text x="' + (i / 12 * W + 2).toFixed(0) + '" y="' + (H + 28) + '" font-size="22" fill="currentColor" opacity=".7">' + mm.slice(0, 3) + '</text>'; }).join("") + '</svg>';
      var moy = J.length ? Math.round(R.nb_vols / J.length) : 0, rec = J.reduce(function (a, j) { return P[j] > (P[a] || 0) ? j : a; }, J[0] || "");
      var tab = function (titre, cols, lignes) { return '<h3 style="margin-top:18px">' + titre + '</h3><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em"><thead><tr>' + cols.map(function (c, i) { return '<th style="text-align:' + (i ? "right" : "left") + ';padding:5px;border-bottom:2px solid currentColor">' + c + '</th>'; }).join("") + '</tr></thead><tbody>' + lignes.map(function (l) { return '<tr>' + l.map(function (c, i) { return '<td style="padding:5px;border-bottom:1px solid rgba(127,127,127,.25);text-align:' + (i ? "right" : "left") + '">' + c + '</td>'; }).join("") + '</tr>'; }).join("") + '</tbody></table></div>'; };
      out.innerHTML = '<p><b>' + nb(R.nb_vols) + '</b> vols captés sur ' + nb(J.length) + ' jours (' + (J.length ? dfr(J[0]) + ' → ' + dfr(J[J.length - 1]) : "") + '), soit ' + nb(moy) + ' par jour en moyenne ; ' + nb(R.nb_avions) + ' avions différents. Jour le plus chargé : ' + (rec ? dfr(rec) + ' (' + nb(P[rec]) + ' vols)' : "–") + '.</p>' + svg
        + tab("Les 20 lignes les plus volées", ["Ligne", "Vols"], (R.lignes || []).slice(0, 20).map(function (l) { return [lieu(m, l[0]) + " → " + lieu(m, l[1]), nb(l[2])]; }))
        + tab("Les 20 types d’avions les plus vus", ["Type (code OACI)", "Vols"], (R.types || []).slice(0, 20).map(function (t) { return [esc(t[0]), nb(t[1])]; }))
        + tab("Les 20 avions qui ont le plus volé", ["Immatriculation", "Type", "Vols"], (R.avions || []).slice(0, 20).map(function (a) { return [esc(a[0]), esc(a[1]), nb(a[2])]; }))
        + '<p class="note">Source : ADSB.lol (licence ODbL 1.0), un dépôt par année (cotes-et-routes-vols-' + an + '). Les lignes ne comptent que les vols dont le départ et l’arrivée ont été captés. Mis à jour le ' + esc(R.maj) + ' UTC.</p>';
    }).catch(function () { out.innerHTML = '<p class="note">Résumé de ' + an + ' pas encore disponible.</p>'; });
  }
  var st = document.createElement("style");
  st.textContent = ".v46-box{margin-top:14px}.v46-mois{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;max-width:520px}.v46-m,.v46-j{font:inherit;font-size:.8em;padding:4px 2px;border:1px solid rgba(127,127,127,.4);border-radius:6px;background:transparent;color:inherit;cursor:pointer}.v46-m:disabled{opacity:.35;cursor:default}.v46-m.on,.v46-j.on{background:var(--accent,#2a6fdb);color:#fff}.v46-jours{display:flex;flex-wrap:wrap;gap:4px;margin-top:8px}.v46-j{min-width:2.4em}";
  document.head.appendChild(st);
  function init() { brancher("vieavion", "viQ", "viGo", "viRes"); brancher("immat", "imQ", "imGo", "imRes"); archive(); surveillerRecherche(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
