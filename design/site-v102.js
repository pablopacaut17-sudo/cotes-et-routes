/* site-v102 (02/01/2027, séance du soir) : « Le tour du monde d'un avion en un mois » (Regard du passionné).
   Données : data/tour-monde/AAAA-MM.json + index.json (robot tour-monde.yml, outils/tour-monde.py, branche historique-avions).
   - Rubrique #voyageurs : section « 🌍 » (choix du mois, 40 avions de ligne ayant touché le plus de pays, escales dépliables).
   - Recherche : « avion qui a visité le plus de pays », « tour du monde d'un avion en mars 2024 », lien #tour-monde=AAAA-MM. */
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var N = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); };
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var R = "data/tour-monde/", IX = null, C = {};
  function lire(u) { return fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }); }
  function index() { return IX = IX || lire(R + "index.json").catch(function (e) { IX = null; throw e; }); }
  function mois(m) { return C[m] = C[m] || lire(R + m + ".json").catch(function (e) { delete C[m]; throw e; }); }
  var DN = null; try { DN = new Intl.DisplayNames(["fr"], { type: "region" }); } catch (e) {}
  function pays(c) { try { return DN ? DN.of(c) : c; } catch (e) { return c; } }
  function nm(m) { return MOIS[+m.slice(5, 7) - 1] + " " + m.slice(0, 4); }
  function cie(p) { try { var A = typeof ALX !== "undefined" ? ALX : (window.ALX || {}); return A[p] && A[p][0] ? String(A[p][0]) : ""; } catch (e) { return ""; } }
  function F(n) { return Number(n).toLocaleString("fr-FR"); }
  function ligne(r, i) {
    var esc = r[7].map(function (e) { return E(e[0]) + " <small>(" + e[1] + ")</small>"; }).join(" → ");
    return '<details style="margin:4px 0"><summary><b>' + (i + 1) + '.</b> <a href="#avion=' + encodeURIComponent(r[0]) + '">' + E(r[0]) + "</a> <small>" + E(r[1]) + (r[2] ? " · " + E(cie(r[2]) || r[2]) : "") + "</small> : <b>" + r[3] + " pays</b>, " + r[4] + " vols, " + F(r[5]) + " km</summary>"
      + "<p style=\"margin:4px 0\">Pays dans l’ordre : " + r[6].map(function (c) { return E(pays(c)); }).join(", ") + ".</p><p style=\"margin:4px 0\"><small>Escales (jour du mois) : " + esc + "</small></p></details>";
  }
  function bloc(d, max) {
    return "<p>" + F(d.avions_3_pays_ou_plus) + " avions de ligne ont touché au moins 3 pays en " + E(nm(d.mois)) + ".</p>" + d.top.slice(0, max).map(ligne).join("");
  }
  var etat = { m: "" };
  function section() {
    var t = $("l101") || $("m100s") || $("t99s") || $("vy89"), s = $("w102");
    if (!t || s) return;
    s = document.createElement("section"); s.id = "w102"; s.className = "card"; s.style.marginTop = "14px";
    t.parentNode.insertBefore(s, t.nextSibling);
    index().then(function (ix) {
      var L = Object.keys(ix.mois || {}).sort(); if (!L.length) { s.remove(); return; }
      if (!etat.m || L.indexOf(etat.m) < 0) etat.m = L[L.length - 1];
      var rec = ix.record;
      s.innerHTML = "<h3>🌍 Le tour du monde d’un avion en un mois</h3><p>Les avions de ligne qui ont touché le plus de pays différents en un mois (aéroports de départ et d’arrivée captés), avec leurs escales dans l’ordre.</p>"
        + (rec ? "<p>Record depuis 2023 : <b>" + E(rec[1][0]) + "</b> (" + E(rec[1][1]) + ") : " + rec[1][3] + " pays en " + E(nm(rec[0])) + ", " + F(rec[1][5]) + " km.</p>" : "")
        + '<p><label>Mois : <select id="w102m">' + L.slice().reverse().map(function (m) { return '<option value="' + m + '"' + (m === etat.m ? " selected" : "") + ">" + E(nm(m)) + "</option>"; }).join("") + '</select></label></p><div id="w102b">Chargement…</div>'
        + '<p class="note">Règle : avions de ligne civils (militaires écartés) ; un pays compte dès qu’un décollage ou un atterrissage y est capté par les antennes bénévoles (couverture incomplète hors Europe et Amérique du Nord) ; distance = lignes droites sur le globe entre escales. Source : ADSB.lol (ODbL 1.0), historique des vols Cotes & Routes.</p>';
      maj();
    }).catch(function () { s.remove(); });
  }
  function maj() { var b = $("w102b"); if (!b) return; mois(etat.m).then(function (d) { b.innerHTML = bloc(d, 20); }).catch(function () { b.textContent = "Mois indisponible."; }); }
  document.addEventListener("change", function (e) { if (e.target && e.target.id === "w102m") { etat.m = e.target.value; maj(); } });
  function vue() { return (location.hash || "").replace(/^#/, "").split(/[?&=]/)[0]; }
  function ouvrir() {
    var m = /^#tour-monde(?:=(\d{4}-\d\d))?/.exec(location.hash || "");
    if (m) { if (m[1]) etat.m = m[1]; location.hash = "#voyageurs"; setTimeout(function () { var s = $("w102"); if (s) { var x = $("w102m"); if (x && m[1]) { x.value = m[1]; } maj(); s.scrollIntoView(); } }, 2500); return; }
    if (vue() === "voyageurs") { var n = 0, t = setInterval(function () { section(); if ($("w102") || ++n > 30) clearInterval(t); }, 700); }
  }
  /* recherche */
  var RX = /\b(tour du monde d un avion|avions? qui a (visite|touche) le plus de pays|visite le plus de pays|le plus de pays (en un mois|differents))\b/;
  var mt = 0;
  function question() { var q = ""; ["gq", "gq2", "gq3"].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function recherche() {
    var g = $("gRes"), b = $("w102r"), n = N(question());
    if (!g || !RX.test(n)) { if (b) b.remove(); return; }
    index().then(function (ix) {
      var L = Object.keys(ix.mois || {}).sort(), an = (/\b(20\d\d)\b/.exec(n) || [])[1], mi = -1;
      MOIS.forEach(function (x, i) { if ((" " + n + " ").indexOf(" " + N(x) + " ") >= 0) mi = i; });
      var m = L.filter(function (x) { return (!an || x.slice(0, 4) === an) && (mi < 0 || +x.slice(5, 7) === mi + 1); }).pop() || L[L.length - 1];
      return mois(m).then(function (d) {
        b = $("w102r"); if (!b) { b = document.createElement("div"); b.id = "w102r"; b.style.cssText = "border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0"; }
        if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
        b.innerHTML = '<h3 style="margin:0 0 4px">🌍 Le tour du monde d’un avion en ' + E(nm(m)) + "</h3>" + bloc(d, 5) + '<p><a href="#tour-monde=' + m + '">Tous les mois ›</a></p>';
      });
    }).catch(function () {});
  }
  function demarrer() {
    ["gq", "gq2", "gq3"].forEach(function (id) { var x = $(id); if (x) x.addEventListener("input", function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $("gRes"); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest("#w102r"))) { clearTimeout(mt); mt = setTimeout(recherche, 250); return; } }).observe(g, { childList: true });
    ouvrir();
  }
  window.addEventListener("hashchange", ouvrir);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
