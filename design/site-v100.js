/* site-v100 (02/01/2027) : « L'avion qui a le plus changé de mains » (Regard du passionné).
   Données : data/transferts/mains.json (robot transferts-avions.yml, calculé à partir des changements mensuels de data/transferts).
   - Rubrique #voyageurs : section « 🏆 » (classement des avions passés par le plus de compagnies, parcours dépliable, filtre).
   - Fiche avion (site-v64, partie « Compagnies successives ») : frise des changements de compagnie repérés depuis 2023.
   - Recherche : « avion qui a le plus changé de mains », « avion passé par le plus de compagnies », lien #mains. */
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var N = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); };
  var MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var U = "data/transferts/mains.json", P = null;
  function charger() { return P = P || fetch(U).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { P = null; throw e; }); }
  function nm(m) { return MOIS[+m.slice(5, 7) - 1] + " " + m.slice(0, 4); }
  function cie(p) { try { var A = typeof ALX !== "undefined" ? ALX : (window.ALX || {}); return A[p] && A[p][0] ? String(A[p][0]) : ""; } catch (e) { return ""; } }
  function lc(p) { var n = cie(p); return '<b title="' + E(n || p) + '">' + E(p) + "</b>" + (n ? " <small>" + E(n) + "</small>" : ""); }
  var TAG = ["", " 🔁", " 🏭"];
  function frise(p) {
    return '<ol style="margin:4px 0 4px 18px;padding:0">' + p.map(function (x) {
      return "<li>" + E(nm(x[0])) + " : " + lc(x[1]) + " → " + lc(x[2]) + (x[3] ? "<small>" + TAG[x[3]] + (x[3] === 1 ? " retour" : " livraison") + "</small>" : "") + "</li>";
    }).join("") + "</ol>";
  }
  function liste(d, f, max) {
    var L = d.top || [];
    if (f) L = L.filter(function (r) { var p = (d.avions[r[0]] || ["", []])[1]; return N(r[0] + " " + r[1] + " " + p.map(function (x) { return x[1] + " " + x[2] + " " + cie(x[1]) + " " + cie(x[2]); }).join(" ")).indexOf(f) >= 0; });
    if (!L.length) return "<p>Aucun avion ne correspond au filtre.</p>";
    return L.slice(0, max).map(function (r, i) {
      var p = (d.avions[r[0]] || ["", []])[1];
      return '<details style="margin:4px 0"><summary><b>' + (i + 1) + ".</b> " + '<a href="#avion=' + encodeURIComponent(r[0]) + '">' + E(r[0]) + "</a> <small>" + E(r[1]) + "</small> : <b>" + r[2] + " compagnies</b>, " + r[3] + " changements</summary>" + frise(p) + "</details>";
    }).join("");
  }
  var etat = { f: "" };
  function section() {
    var t = $("t99s") || $("h97w") || $("h97s") || $("vy89"), s = $("m100s");
    if (!t || s) return;
    s = document.createElement("section"); s.id = "m100s"; s.className = "card"; s.style.marginTop = "14px";
    t.parentNode.insertBefore(s, t.nextSibling);
    charger().then(function (d) {
      s.innerHTML = "<h3>🏆 Les avions qui ont le plus changé de mains</h3><p>Les avions de ligne passés par le plus de compagnies depuis 2023 (compagnie qui les fait voler, mois par mois) : souvent des avions de location avec équipage, prêtés d'une saison à l'autre. Touchez un avion pour voir son parcours.</p>"
        + '<p><input id="m100f" type="search" placeholder="Filtrer : IBE, A320, EC-…" value="' + E(etat.f) + '" aria-label="Filtrer les avions"></p><div id="m100b">' + liste(d, N(etat.f), 30) + "</div>"
        + '<p class="note">' + Object.keys(d.avions || {}).length + " avions ont changé au moins une fois de compagnie. Règle : " + E(d.regle) + ". 🔁 retour chez une compagnie déjà connue, 🏭 livraison. Source : " + E(d.source) + ".</p>";
    }).catch(function () { s.remove(); });
  }
  document.addEventListener("input", function (e) {
    if (!e.target || e.target.id !== "m100f") return; etat.f = e.target.value;
    charger().then(function (d) { var b = $("m100b"); if (b) b.innerHTML = liste(d, N(etat.f), 30); });
  });
  /* fiche avion : frise dans « Compagnies successives » */
  function fiches() {
    var L = document.querySelectorAll(".cr-av-cies:not([data-m100])");
    if (!L.length) return;
    charger().then(function (d) {
      Array.prototype.forEach.call(L, function (el) {
        el.setAttribute("data-m100", "1");
        var box = el.closest(".cr-av"), h = box && box.querySelector("h2"), k = h ? h.textContent.trim().toUpperCase() : "";
        var a = d.avions[k]; if (!a) return;
        var div = document.createElement("div"); div.className = "m100f";
        var r = (d.top || []).map(function (x) { return x[0]; }).indexOf(k);
        div.innerHTML = "<p><b>Changements de compagnie repérés depuis 2023</b> (" + a[1].length + ")" + (r >= 0 ? ' · <a href="#mains">' + (r + 1) + (r ? "ᵉ" : "ᵉʳ") + " avion ayant le plus changé de mains</a>" : "") + " :</p>" + frise(a[1]);
        el.appendChild(div);
      });
    }).catch(function () {});
  }
  new MutationObserver(function () { if (!fiches.t) fiches.t = setTimeout(function () { fiches.t = 0; fiches(); }, 400); }).observe(document.documentElement, { childList: true, subtree: true });
  function vue() { return (location.hash || "").replace(/^#/, "").split(/[?&=]/)[0]; }
  function ouvrir() {
    if (location.hash === "#mains") { location.hash = "#voyageurs"; setTimeout(function () { var s = $("m100s"); if (s) s.scrollIntoView(); }, 2500); return; }
    if (vue() === "voyageurs") { var n = 0, t = setInterval(function () { section(); if ($("m100s") || ++n > 30) clearInterval(t); }, 700); }
  }
  /* recherche */
  var RX = /(plus change de (mains|compagnies?)|change le plus de (mains|compagnies?)|passe par le plus de compagnies|plus de compagnies differentes|change de mains|parcours des avions)/;
  var mt = 0;
  function question() { var q = ""; ["gq", "gq2", "gq3"].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function recherche() {
    var g = $("gRes"), b = $("m100r");
    if (!g || !RX.test(N(question()))) { if (b) b.remove(); return; }
    charger().then(function (d) {
      b = $("m100r"); if (!b) { b = document.createElement("div"); b.id = "m100r"; b.style.cssText = "border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0"; }
      if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
      var t = (d.top || [])[0];
      b.innerHTML = '<h3 style="margin:0 0 4px">🏆 L’avion qui a le plus changé de mains</h3>' + (t ? "<p><b>" + E(t[0]) + "</b> (" + E(t[1]) + ") : " + t[2] + " compagnies depuis 2023, " + t[3] + " changements.</p>" : "") + liste(d, "", 5) + '<p><a href="#mains">Tout le classement ›</a></p>';
    }).catch(function () {});
  }
  function demarrer() {
    ["gq", "gq2", "gq3"].forEach(function (id) { var x = $(id); if (x) x.addEventListener("input", function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $("gRes"); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest("#m100r"))) { clearTimeout(mt); mt = setTimeout(recherche, 250); return; } }).observe(g, { childList: true });
    ouvrir();
  }
  window.addEventListener("hashchange", ouvrir);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
