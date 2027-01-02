/* site-v101 (02/01/2027, séance du soir) : « Les compagnies qui louent le plus » (Regard du passionné).
   Données : data/transferts/locations.json (robot transferts-avions.yml, outils/transferts-avions.py → locations()) :
   séjours courts d'un avion chez une autre compagnie (au plus 7 mois, livraisons et filiales d'un même groupe exclues) :
   locations avec équipage, prêts, renforts de saison.
   - Rubrique #voyageurs : section « 🤝 » (qui loue le plus, qui prête le plus, choix d'une compagnie et d'une saison).
   - Fiche compagnie (#ciRes) : ligne « 🤝 avions loués / prêtés » avec lien.
   - Recherche : « qui a volé pour Iberia cet été », « compagnies qui louent le plus », « avions loués par Smartwings », lien #locations=IBE. */
(function () {
  "use strict";
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var N = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); };
  var MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var U = "data/transferts/locations.json", P = null;
  function charger() { return P = P || fetch(U).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { P = null; throw e; }); }
  function nm(m) { return MOIS[+m.slice(5, 7) - 1] + " " + m.slice(0, 4); }
  function cie(p) { try { var A = typeof ALX !== "undefined" ? ALX : (window.ALX || {}); return A[p] && A[p][0] ? String(A[p][0]) : ""; } catch (e) { return ""; } }
  function lc(p) { var n = cie(p); return '<b title="' + E(n || p) + '">' + E(p) + "</b>" + (n ? " <small>" + E(n) + "</small>" : ""); }
  /* compagnie désignée par un texte : code OACI (IBE), nom (Iberia), code IATA via ALX */
  function trouver(d, t) {
    var C = d.compagnies || {}, u = String(t || "").trim().toUpperCase(), n = N(t), k, best = null;
    if (C[u]) return u;
    if (!n) return null;
    for (k in C) { var x = N(cie(k)); if (x && x === n) return k; }
    for (k in C) { var y = N(cie(k)); if (y && y.length > 3 && (" " + n + " ").indexOf(" " + y + " ") >= 0 && (!best || y.length > N(cie(best)).length)) best = k; }
    if (best) return best;
    if (n.length > 3) for (k in C) { var z = N(cie(k)); if (z && (z + " ").indexOf(n + " ") === 0 && (!best || (C[k].recus + C[k].pretes) > (C[best].recus + C[best].pretes))) best = k; }
    if (best) return best;
    var w = n.split(" ");
    for (var i = 0; i < w.length; i++) if (w[i].length === 3 && C[w[i].toUpperCase()]) return w[i].toUpperCase();
    return null;
  }
  function saisonActuelle(S) { var L = Object.keys(S || {}); return L[L.length - 1] || ""; }
  function sejours(L) {
    if (!L || !L.length) return "<p>Aucun avion loué repéré cette saison-là.</p>";
    return '<div style="overflow-x:auto"><table class="cr-t" style="min-width:320px"><thead><tr><th>Avion</th><th>Venu de</th><th>Arrivé</th><th>Durée</th></tr></thead><tbody>'
      + L.map(function (r) {
        return '<tr><td><a href="#avion=' + encodeURIComponent(r[0]) + '">' + E(r[0]) + "</a> <small>" + E(r[1]) + "</small></td><td>" + lc(r[2]) + "</td><td>" + E(nm(r[3])) + "</td><td>" + r[4] + " mois" + (r[5] ? " <small>🔁 rendu</small>" : "") + "</td></tr>";
      }).join("") + "</tbody></table></div>";
  }
  function detail(d, k, s) {
    var x = d.compagnies[k]; if (!x) return "<p>Aucun séjour court repéré pour cette compagnie depuis 2023.</p>";
    var S = x.saisons || {}, L = Object.keys(S), cur = s && S[s] ? s : saisonActuelle(S);
    var h = "<p>" + lc(k) + " : <b>" + x.recus + "</b> avion(s) reçu(s) en location ou en prêt, <b>" + x.pretes + "</b> prêté(s) à d’autres compagnies" + (x.groupe ? ", " + x.groupe + " passage(s) entre filiales du même groupe (non comptés)" : "") + " depuis 2023.</p>";
    if (x.preteurs && x.preteurs.length) h += "<p>Lui prêtent le plus : " + x.preteurs.map(function (t) { return lc(t[0]) + " (" + t[1] + ")"; }).join(", ") + ".</p>";
    if (x.preneurs && x.preneurs.length) h += "<p>Lui empruntent le plus : " + x.preneurs.map(function (t) { return lc(t[0]) + " (" + t[1] + ")"; }).join(", ") + ".</p>";
    if (L.length) h += '<p><label>Saison : <select id="l101s">' + L.map(function (z) { return '<option value="' + E(z) + '"' + (z === cur ? " selected" : "") + ">" + E(z) + " (" + S[z].length + ")</option>"; }).join("") + "</select></label></p>"
      + "<p><b>Qui a volé pour " + E(cie(k) || k) + " (" + E(cur) + ") ?</b></p>" + sejours(S[cur]);
    return h;
  }
  function classement(L, titre) {
    return "<h4 style=\"margin:10px 0 4px\">" + titre + "</h4><ol style=\"margin:0 0 0 18px;padding:0\">" + L.slice(0, 10).map(function (t) { return '<li><a href="#locations=' + E(t[0]) + '">' + lc(t[0]) + "</a> : " + t[1] + " avion(s)</li>"; }).join("") + "</ol>";
  }

  /* 02/01/2027 (soir) : « Les avions de l'été » : d'où viennent les avions loués pour l'été, et le mois où la flotte de
     location est la plus grande (calculé ici à partir de locations.json, aucun fichier de plus). */
  var PFR = { "Spain": "Espagne", "France": "France", "Germany": "Allemagne", "Italy": "Italie", "Portugal": "Portugal", "United Kingdom": "Royaume-Uni", "Ireland": "Irlande", "Czech Republic": "Tchéquie", "Lithuania": "Lituanie", "Latvia": "Lettonie", "Estonia": "Estonie", "Malta": "Malte", "Turkey": "Turquie", "Greece": "Grèce", "Poland": "Pologne", "Romania": "Roumanie", "Bulgaria": "Bulgarie", "Hungary": "Hongrie", "Slovakia": "Slovaquie", "Sweden": "Suède", "Norway": "Norvège", "Denmark": "Danemark", "Finland": "Finlande", "Netherlands": "Pays-Bas", "Belgium": "Belgique", "Switzerland": "Suisse", "Austria": "Autriche", "Croatia": "Croatie", "Slovenia": "Slovénie", "Cyprus": "Chypre", "Iceland": "Islande", "Ukraine": "Ukraine", "Moldova": "Moldavie", "Israel": "Israël", "Egypt": "Égypte", "Morocco": "Maroc", "Tunisia": "Tunisie", "Algeria": "Algérie", "Saudi Arabia": "Arabie saoudite", "United Arab Emirates": "Émirats arabes unis", "Qatar": "Qatar", "India": "Inde", "China": "Chine", "Japan": "Japon", "South Korea": "Corée du Sud", "Thailand": "Thaïlande", "Indonesia": "Indonésie", "Malaysia": "Malaisie", "Philippines": "Philippines", "Australia": "Australie", "New Zealand": "Nouvelle-Zélande", "United States": "États-Unis", "Canada": "Canada", "Mexico": "Mexique", "Brazil": "Brésil", "Chile": "Chili", "Colombia": "Colombie", "Peru": "Pérou", "Argentina": "Argentine", "South Africa": "Afrique du Sud", "Kenya": "Kenya", "Ethiopia": "Éthiopie", "Nigeria": "Nigeria", "Senegal": "Sénégal", "Serbia": "Serbie", "Albania": "Albanie", "Georgia": "Géorgie", "Armenia": "Arménie", "Azerbaijan": "Azerbaïdjan", "Kazakhstan": "Kazakhstan", "Jordan": "Jordanie", "Lebanon": "Liban" };
  function paysDe(k) { try { var A = typeof ALX !== "undefined" ? ALX : (window.ALX || {}); var p = A[k] && A[k][3]; return p ? (PFR[p] || p) : ""; } catch (e) { return ""; } }
  function ete(d, sz) {
    var C = d.compagnies || {}, mois = {}, de = {}, vers = {}, n = 0, L = {};
    Object.keys(C).forEach(function (k) {
      Object.keys(C[k].saisons || {}).forEach(function (z) {
        if (!/^été/.test(z)) return; L[z] = 1; if (z !== sz) return;
        C[k].saisons[z].forEach(function (r) {
          n++;
          var a = paysDe(r[2]) || "pays non renseigné", b = paysDe(k) || "pays non renseigné"; de[a] = (de[a] || 0) + 1; vers[b] = (vers[b] || 0) + 1;
          var m0 = +r[3].slice(5, 7); for (var i = 0; i < r[4]; i++) { var m = m0 + i; if (m >= 4 && m <= 10) mois[m] = (mois[m] || 0) + 1; }
        });
      });
    });
    var Ls = Object.keys(L).sort(); if (!sz) return Ls;
    var mx = 0, mm = 0; for (var m = 4; m <= 10; m++) if ((mois[m] || 0) > mx) { mx = mois[m]; mm = m; }
    var top = function (o) { return Object.keys(o).sort(function (x, y) { return o[y] - o[x]; }).slice(0, 8).map(function (p) { return E(p) + " (" + o[p] + ")"; }).join(", "); };
    var barres = ""; for (var j = 4; j <= 10; j++) { var v = mois[j] || 0; barres += '<div style="display:flex;align-items:center;gap:6px;margin:2px 0"><span style="width:44px">' + MOIS[j - 1] + '</span><span style="display:inline-block;height:12px;border-radius:3px;background:var(--accent,#1B6FD1);width:' + (mx ? Math.round(160 * v / mx) : 0) + 'px"></span><small>' + v + "</small></div>"; }
    return "<p><b>" + n + "</b> avion(s) venus en renfort pour l’" + E(sz) + (mm ? " ; la flotte de location est la plus grande en <b>" + MOIS[mm - 1].replace(".", "") + "</b> (" + mx + " avions en même temps)." : ".") + "</p>" + barres
      + "<p>D’où ils viennent (pays de la compagnie prêteuse) : " + (top(de) || "–") + ".</p><p>Pour qui ils volent : " + (top(vers) || "–") + ".</p>";
  }
  function sectionEte(d) {
    var s = $("l101"), L = ete(d); if (!s || $("l101e") || !L.length) return;
    var cur = L[L.length - 1], x = document.createElement("div"); x.id = "l101e";
    x.innerHTML = '<h4 style="margin:14px 0 4px">☀️ Les avions de l’été</h4><p><label>Saison : <select id="l101es">' + L.map(function (z) { return '<option' + (z === cur ? " selected" : "") + ">" + E(z) + "</option>"; }).join("") + '</select></label></p><div id="l101eb">' + ete(d, cur) + "</div>";
    var note = s.querySelector(".note"); s.insertBefore(x, note);
  }
  document.addEventListener("change", function (e) { if (e.target && e.target.id === "l101es") { var v = e.target.value; charger().then(function (d) { var b = $("l101eb"); if (b) b.innerHTML = ete(d, v); }); } });
  var etat = { k: "", s: "" };
  function section() {
    var t = $("m100s") || $("t99s") || $("h97w") || $("vy89"), s = $("l101");
    if (!t || s) return;
    s = document.createElement("section"); s.id = "l101"; s.className = "card"; s.style.marginTop = "14px";
    t.parentNode.insertBefore(s, t.nextSibling);
    charger().then(function (d) {
      if (!etat.k) etat.k = (d.preneurs[0] || [""])[0];
      s.innerHTML = "<h3>🤝 Les compagnies qui louent le plus</h3><p>Les avions de ligne venus voler quelques mois pour une autre compagnie (location avec équipage, prêt, renfort de l’été), d’après la compagnie qui les fait voler mois par mois depuis 2023.</p>"
        + '<div style="display:flex;flex-wrap:wrap;gap:0 28px"><div>' + classement(d.preneurs, "Louent le plus") + "</div><div>" + classement(d.preteurs, "Prêtent le plus") + "</div></div>"
        + '<p style="margin-top:12px"><label>Compagnie : <input id="l101q" type="search" placeholder="Iberia, IBE, Smartwings…" value="' + E(etat.k) + '" aria-label="Compagnie"></label></p><div id="l101b">' + detail(d, trouver(d, etat.k) || etat.k, etat.s) + "</div>"
        + '<p class="note">Règle : ' + E(d.regle) + ". Une compagnie dont les antennes bénévoles captent peu de vols peut manquer. Source : " + E(d.source) + ".</p>";
      sectionEte(d);
    }).catch(function () { s.remove(); });
  }
  function maj() { charger().then(function (d) { var b = $("l101b"); if (b) { var k = trouver(d, etat.k); b.innerHTML = k ? detail(d, k, etat.s) : "<p>Compagnie inconnue ou sans séjour court repéré.</p>"; } }); }
  var mq = 0;
  document.addEventListener("input", function (e) { if (e.target && e.target.id === "l101q") { etat.k = e.target.value; etat.s = ""; clearTimeout(mq); mq = setTimeout(maj, 300); } });
  document.addEventListener("change", function (e) { if (e.target && e.target.id === "l101s") { etat.s = e.target.value; maj(); } });
  /* fiche compagnie */
  function fiche() {
    var ci = $("ciRes"); if (!ci || !ci.offsetParent || !ci.querySelector("h3")) return;
    var v = (($("ciA") || {}).value || "").trim(), titre = (ci.querySelector("h3") || {}).textContent || ""; if (!v) return;
    var o = $("l101c"); if (o && o.dataset.q === v) return;
    charger().then(function (d) {
      var k = trouver(d, v) || trouver(d, titre), m = /\(([A-Z]{3})\b/.exec(titre.toUpperCase());
      if (!k && m && d.compagnies[m[1]]) k = m[1];
      var o2 = $("l101c"); if (o2 && o2.dataset.q === v) return; if (o2) o2.remove();
      var x = k && d.compagnies[k]; if (!x || !(x.recus || x.pretes)) return;
      var b = document.createElement("div"); b.id = "l101c"; b.dataset.q = v;
      b.innerHTML = "<p>🤝 <b>Locations depuis 2023</b> : " + x.recus + " avion(s) reçu(s) quelques mois, " + x.pretes + " prêté(s). <a href=\"#locations=" + E(k) + "\">Qui a volé pour elle ›</a></p>";
      var f = $("j96c") || $("a95c") || $("f94c"); if (f && f.parentNode === ci) ci.insertBefore(b, f.nextSibling); else ci.appendChild(b);
    }).catch(function () {});
  }
  function guetterFiche() { var ci = $("ciRes"); if (ci && !ci._l101) { ci._l101 = 1; new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest("#l101c"))) { clearTimeout(ci._l101t); ci._l101t = setTimeout(fiche, 1200); return; } }).observe(ci, { childList: true, subtree: true }); } }
  function vue() { return (location.hash || "").replace(/^#/, "").split(/[?&=]/)[0]; }
  function ouvrir() {
    var m = /^#locations(?:=([A-Za-z0-9]{2,4}))?/.exec(location.hash || "");
    if (m) { if (m[1]) { etat.k = m[1].toUpperCase(); etat.s = ""; } location.hash = "#voyageurs"; setTimeout(function () { maj(); var s = $("l101"); if (s) s.scrollIntoView(); }, 2500); return; }
    if (vue() === "voyageurs") { var n = 0, t = setInterval(function () { section(); if ($("l101") || ++n > 30) clearInterval(t); }, 700); }
    guetterFiche();
  }
  /* recherche */
  var RX = /\b(avions de l ete|flotte de location|qui a vole pour|qui vole pour|avions? loues?|louent le plus|loue le plus|pretent le plus|prete le plus|locations? d avions|location avec equipage|wet lease|avions? pretes?)\b/;
  var mt = 0;
  function question() { var q = ""; ["gq", "gq2", "gq3"].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function recherche() {
    var g = $("gRes"), b = $("l101r"), q = question(), n = N(q);
    if (!g || !RX.test(n)) { if (b) b.remove(); return; }
    charger().then(function (d) {
      var reste = n.replace(RX, " ").replace(/\b(les|la|le|des|de|d|par|pour|cet|cette|ete|hiver|compagnies?|quelles?|qui|a|en|l|avions?|20\d\d)\b/g, " ").trim();
      var k = reste ? trouver(d, reste) : null, S = k && d.compagnies[k] ? d.compagnies[k].saisons : null, s = "";
      if (S) { var an = (/\b(20\d\d)\b/.exec(n) || [])[1], hiv = /\bhiver\b/.test(n), L = Object.keys(S).filter(function (z) { return (hiv ? /^hiver/ : /^été/).test(z) && (!an || z.indexOf(an) >= 0); }); s = L[L.length - 1] || ""; }
      b = $("l101r"); if (!b) { b = document.createElement("div"); b.id = "l101r"; b.style.cssText = "border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0"; }
      if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
      if (!k && /(avions de l ete|flotte de location)/.test(n)) { var LE = ete(d), an2 = (/\b(20\d\d)\b/.exec(n) || [])[1], zz = LE.filter(function (z) { return !an2 || z.indexOf(an2) >= 0; }).pop() || LE[LE.length - 1];
        b.innerHTML = '<h3 style="margin:0 0 4px">☀️ Les avions de l’été (' + E(zz || "") + ')</h3>' + (zz ? ete(d, zz) : "") + '<p><a href="#locations">Tout voir dans « Voyageurs » ›</a></p>'; return; }
      b.innerHTML = '<h3 style="margin:0 0 4px">🤝 ' + (k ? "Avions loués et prêtés : " + E(cie(k) || k) : "Les compagnies qui louent le plus") + "</h3>"
        + (k ? detail(d, k, s).replace('id="l101s"', 'id="l101s2" disabled') : classement(d.preneurs, "Louent le plus"))
        + '<p><a href="#locations' + (k ? "=" + E(k) : "") + '">Tout voir dans « Voyageurs » ›</a></p>';
    }).catch(function () {});
  }
  function demarrer() {
    ["gq", "gq2", "gq3"].forEach(function (id) { var x = $(id); if (x) x.addEventListener("input", function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $("gRes"); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest("#l101r"))) { clearTimeout(mt); mt = setTimeout(recherche, 250); return; } }).observe(g, { childList: true });
    ouvrir();
  }
  window.addEventListener("hashchange", ouvrir);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", demarrer); else demarrer();
})();
