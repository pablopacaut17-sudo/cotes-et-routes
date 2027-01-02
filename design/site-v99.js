/* site-v99 (02/01/2027) : « Les avions qui changent de compagnie » (robot transferts-avions.yml, data/transferts/).
   Rubrique #voyageurs (section ↔ choix du mois, filtre), recherche (« avions qui changent de compagnie »,
   « transferts d'avions décembre 2026 », « location avion compagnie »), lien #transferts=AAAA-MM. */
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var N = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); };
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var B = "data/transferts/", C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  function nm(m) { return MOIS[+m.slice(5, 7) - 1] + " " + m.slice(0, 4); }
  function cie(p) { try { var A = typeof ALX !== "undefined" ? ALX : (window.ALX || {}); return A[p] && A[p][0] ? String(A[p][0]) : ""; } catch (e) { return ""; } }
  function lc(p) { var n = cie(p); return "<b>" + E(p) + "</b>" + (n ? " <small>" + E(n) + "</small>" : ""); }
  var TAG = ["", "🔁 retour", "🏭 livraison"];
  function table(d, f, max) {
    var L = d.transferts || [];
    if (f) L = L.filter(function (r) { return N(r.join(" ") + " " + cie(r[2]) + " " + cie(r[3])).indexOf(f) >= 0; });
    if (!L.length) return "<p>Aucun avion ne correspond" + (f ? " au filtre" : "") + " ce mois-là.</p>";
    return '<div style="overflow-x:auto"><table><tr><th>Avion</th><th>Avant (' + E(nm(d.avant)) + ')</th><th>Après (' + E(nm(d.mois)) + ')</th></tr>'
      + L.slice(0, max).map(function (r) {
        return '<tr><td><a href="#avion=' + encodeURIComponent(r[0]) + '">' + E(r[0]) + "</a> <small>" + E(r[1]) + "</small>" + (r[6] ? "<br><small>" + TAG[r[6]] + "</small>" : "") + "</td><td>" + lc(r[2]) + " <small>" + r[4] + " vols</small></td><td>" + lc(r[3]) + " <small>" + r[5] + " vols</small></td></tr>";
      }).join("") + "</table></div>" + (L.length > max ? '<p class="note">' + max + " premiers sur " + L.length + " : filtrez pour les autres.</p>" : "");
  }
  var etat = { m: null, f: "" };
  function dessiner(s) {
    return J(B + "index.json").then(function (ix) {
      var L = Object.keys(ix.mois || {}).sort().reverse(); if (!L.length) throw 0;
      var m = etat.m && L.indexOf(etat.m) >= 0 ? etat.m : L[0];
      return J(B + m + ".json").then(function (d) {
        s.innerHTML = "<h3>🔀 Les avions qui changent de compagnie</h3><p>Chaque mois, les avions de ligne dont la compagnie qui les fait voler (indicatif radio) a changé : ventes, locations avec équipage (les « wet lease » de l'été), livraisons, retours.</p>"
          + '<p><label>Mois : <select id="t99m">' + L.map(function (x) { return '<option value="' + x + '"' + (x === m ? " selected" : "") + ">" + E(nm(x)) + " (" + ix.mois[x].n + ")</option>"; }).join("") + '</select></label> <input id="t99f" type="search" placeholder="Filtrer : AFR, A320, F-H…" value="' + E(etat.f) + '" aria-label="Filtrer les avions"></p>'
          + '<div id="t99b">' + table(d, N(etat.f), 150) + "</div>"
          + '<p class="note">Règle : ' + E(d.regle) + ". Source : " + E(d.source) + ".</p>";
      });
    });
  }
  function section() {
    var hote = $("h97w") || $("h97s") || $("vy89"), s = $("t99s");
    if (!hote || s) return;
    s = document.createElement("section"); s.id = "t99s"; s.className = "card"; s.style.marginTop = "14px";
    hote.parentNode.insertBefore(s, hote.nextSibling);
    dessiner(s).catch(function () { s.remove(); });
  }
  document.addEventListener("change", function (e) { if (e.target && e.target.id === "t99m") { etat.m = e.target.value; var s = $("t99s"); if (s) dessiner(s); } });
  var mf = 0;
  document.addEventListener("input", function (e) {
    if (!e.target || e.target.id !== "t99f") return; etat.f = e.target.value; clearTimeout(mf);
    mf = setTimeout(function () { var m = etat.m; J(B + "index.json").then(function (ix) { var L = Object.keys(ix.mois || {}).sort().reverse(); return J(B + (m && L.indexOf(m) >= 0 ? m : L[0]) + ".json"); }).then(function (d) { var b = $("t99b"); if (b) b.innerHTML = table(d, N(etat.f), 150); }); }, 300);
  });
  function vue() { return (location.hash || "").replace(/^#/, "").split(/[?&=]/)[0]; }
  function ouvrir() {
    var h = location.hash || "", m = h.match(/^#transferts=(\d{4}-\d\d)/);
    if (m) { etat.m = m[1]; location.hash = "#voyageurs"; return; }
    if (vue() === "voyageurs") { var n = 0, t = setInterval(function () { section(); if ($("t99s") || ++n > 30) clearInterval(t); }, 600); }
  }
  /* recherche */
  var RX = /(changent de compagnie|change de compagnie|transferts? d ?avions?|avions? transferes?|wet lease|location d ?avions?|avions? loues?|livraisons? d ?avions?)/;
  var mt = 0, jeton = 0;
  function question() { var q = ""; ["gq", "gq2", "gq3"].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function recherche() {
    var g = $("gRes"), q = question(), n = N(q), b = $("t99r"), k = ++jeton;
    if (!g || !RX.test(n)) { if (b) b.remove(); return; }
    J(B + "index.json").then(function (ix) {
      var L = Object.keys(ix.mois || {}).sort().reverse(), m = L[0];
      MOIS.forEach(function (x, i) { var r = new RegExp("\\b" + N(x) + "\\b( (20\\d\\d))?").exec(n); if (r) { var c = (r[2] || (L[0] || "").slice(0, 4)) + "-" + String(i + 1).padStart(2, "0"); if (L.indexOf(c) >= 0) m = c; } });
      if (!m) return;
      return J(B + m + ".json").then(function (d) {
        if (k !== jeton) return;
        b = $("t99r"); if (!b) { b = document.createElement("div"); b.id = "t99r"; b.style.cssText = "border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0"; }
        if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
        b.innerHTML = '<h3 style="margin:0 0 4px">🔀 Les avions qui ont changé de compagnie en ' + E(nm(m)) + "</h3><p>" + d.n + " avions de ligne.</p>" + table(d, "", 8) + '<p><a href="#transferts=' + m + '">Tous les mois et le filtre ›</a></p>';
      });
    }).catch(function () {});
  }
  function demarrer() {
    ["gq", "gq2", "gq3"].forEach(function (id) { var x = $(id); if (x) x.addEventListener("input", function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $("gRes"); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest("#t99r"))) { clearTimeout(mt); mt = setTimeout(recherche, 250); return; } }).observe(g, { childList: true });
    ouvrir();
  }
  window.addEventListener("hashchange", ouvrir);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
