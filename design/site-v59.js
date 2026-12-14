/* Cotes & Routes : trois rubriques enrichies de données tenues à jour par un robot (v59, 14/12/2026).
   Robot : .github/workflows/rubriques-vivantes.yml → data/rubriques/*.json (deux passages par jour).
   - accidents-marquants : « Le même jour dans l'histoire » (base des accidents du site, au moins 20 morts)
   - aeroports-remarquables : altitude, pistes et stationnement des aéroports du tableau (OurAirports, OpenStreetMap)
   - aviation-loisir : avions légers les plus immatriculés (registres ouverts FAA, Canada, Brésil, Irlande) */
(function () {
  "use strict";
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var PAYS = { FR: "France", US: "États-Unis", CN: "Chine", HK: "Chine (Hong Kong)", JP: "Japon", SG: "Singapour", AE: "Émirats arabes unis", SA: "Arabie saoudite",
    NL: "Pays-Bas", DE: "Allemagne", GB: "Royaume-Uni", GI: "Gibraltar", PT: "Portugal", AT: "Autriche", CH: "Suisse", IL: "Israël", NP: "Népal", BT: "Bhoutan",
    BL: "Saint-Barthélemy", BQ: "Pays-Bas caribéens", SX: "Saint-Martin", BO: "Bolivie", NO: "Norvège", MO: "Macao" };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x) { return x == null ? "–" : Number(x).toLocaleString("fr-FR"); }
  function lire(f) { return fetch("data/rubriques/" + f, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function majTxt(d) { var p = String(d.maj || "").split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : ""; }

  function cadre(v, id, titre, note) {
    var sec = document.querySelector('section[data-view="' + v + '"]');
    if (!sec || document.getElementById(id)) return null;
    var d = document.createElement("div");
    d.id = id; d.className = "group v59"; d.style.marginTop = "24px";
    d.innerHTML = "<h2>" + esc(titre) + "</h2>" + (note ? '<p class="note">' + esc(note) + "</p>" : "") + '<div class="v59c"><p class="note">Chargement des données…</p></div>';
    var fam = Array.prototype.filter.call(sec.querySelectorAll("h2,h3,.group"), function (e) { return /Dans la même famille/.test(e.textContent) && e.parentNode === sec; })[0];
    if (fam) sec.insertBefore(d, fam); else sec.appendChild(d);
    return d.querySelector(".v59c");
  }
  function erreur(c) { c.innerHTML = '<p class="note">Données momentanément indisponibles : elles reviennent au prochain passage du robot.</p>'; }
  function table(cols, lignes) {
    if (window.innerWidth < 600) {  // téléphone : une fiche par ligne, pas de défilement horizontal
      return '<div class="v59cartes">' + lignes.map(function (l) {
        return '<div style="padding:10px 0;border-bottom:1px solid var(--line,#e3e3e3)"><div>' + l[0] + '</div><div style="display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:4px">'
          + l.slice(1).map(function (x, j) { return x === "–" || x === "0" ? "" : '<span><span class="note">' + esc(cols[j + 1][0].replace(/ [▲▼]$/, "")) + " :</span> " + x + "</span>"; }).join("") + "</div></div>";
      }).join("") + "</div>";
    }
    return '<div style="overflow-x:auto;-webkit-overflow-scrolling:touch"><table style="width:100%;border-collapse:collapse;font-size:.92em"><thead><tr>'
      + cols.map(function (h) { return '<th style="text-align:' + (h[1] ? "right" : "left") + ';padding:6px 8px;border-bottom:2px solid var(--line,#ccc);white-space:nowrap">' + esc(h[0]) + "</th>"; }).join("")
      + "</tr></thead><tbody>" + lignes.map(function (l) {
        return "<tr>" + l.map(function (x, j) { return '<td style="padding:6px 8px;border-bottom:1px solid var(--line,#e3e3e3);text-align:' + (cols[j][1] ? "right;white-space:nowrap" : "left") + '">' + x + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
  }

  /* 1. Accidents marquants : le même jour dans l'histoire */
  function accidents() {
    var c = cadre("accidents-marquants", "v59-jour", "Le même jour dans l’histoire", "Les accidents d’au moins 20 morts survenus à cette date, toutes années confondues (aviation militaire écartée). Choisissez un autre jour pour remonter le calendrier.");
    if (!c) return;
    lire("accidents-marquants.json").then(function (d) {
      var auj = new Date(), sel = { m: auj.getMonth() + 1, j: auj.getDate() };
      function cle() { return (sel.m < 10 ? "0" : "") + sel.m + "-" + (sel.j < 10 ? "0" : "") + sel.j; }
      function rendu() {
        var L = d.jour[cle()] || [];
        var h = '<div class="controls" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">'
          + '<label>Jour <select class="v59j" aria-label="Jour">' + Array.from({ length: 31 }, function (_, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === sel.j ? " selected" : "") + ">" + (i + 1) + "</option>"; }).join("") + "</select></label>"
          + '<label>Mois <select class="v59m" aria-label="Mois">' + MOIS.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === sel.m ? " selected" : "") + ">" + m + "</option>"; }).join("") + "</select></label>"
          + '<button type="button" class="btn v59h">Un jour au hasard</button></div>';
        h += "<h3 style=\"margin-top:12px\">" + sel.j + (sel.j === 1 ? "er" : "") + " " + MOIS[sel.m - 1] + "</h3>";
        if (!L.length) h += '<p>Aucun accident d’au moins 20 morts n’est enregistré à cette date dans la base du site.</p>';
        else h += "<ul style=\"padding-left:1.1em\">" + L.map(function (a) {
          var titre = a[6] ? a[6].charAt(0).toUpperCase() + a[6].slice(1) : (a[1] || "Exploitant inconnu");
          return '<li style="margin:.5em 0"><b>' + esc(a[0]) + "</b> · " + esc(titre) + (a[6] && a[1] ? " (" + esc(a[1]) + ")" : "")
            + " · <b>" + nb(a[4]) + " morts</b>" + [a[2], a[3]].filter(Boolean).map(function (x) { return " · " + esc(x); }).join("") + (a[5] ? " · " + esc(a[5]) : "") + "</li>";
        }).join("") + "</ul>";
        h += '<p class="note">Source : ' + esc(d.source) + ". Mis à jour le " + majTxt(d) + ". Pour la cause retenue par l’enquête, tapez le nom du vol dans la recherche.</p>";
        c.innerHTML = h;
        c.querySelector(".v59j").onchange = function () { sel.j = +this.value; rendu(); };
        c.querySelector(".v59m").onchange = function () { sel.m = +this.value; rendu(); };
        c.querySelector(".v59h").onclick = function () { var k = Object.keys(d.jour); k = k[Math.floor(Math.random() * k.length)].split("-"); sel.m = +k[0]; sel.j = +k[1]; rendu(); };
      }
      rendu();
    }).catch(function () { erreur(c); });
  }

  /* 2. Aéroports remarquables : les chiffres */
  function aeroports() {
    var c = cadre("aeroports-remarquables", "v59-aero", "Les aéroports remarquables en chiffres", "Altitude, nombre de pistes et plus longue piste de chaque aéroport du tableau, relevés automatiquement. Touchez un en-tête (ou le menu « Trier par » sur téléphone) pour trier.");
    if (!c) return;
    lire("aeroports-remarquables.json").then(function (d) {
      var L = d.aeroports.slice(), tri = "alt", sens = -1;
      var cols = [["Aéroport", 0, "n"], ["Pays", 0, "p"], ["Altitude (m)", 1, "alt"], ["Pistes", 1, "np"], ["Plus longue piste (m)", 1, "lg"], ["Postes avion", 1, "postes"]];
      function rendu() {
        L.sort(function (a, b) { var x = a[tri], y = b[tri]; if (x == null) return 1; if (y == null) return -1; return (typeof x === "string" ? x.localeCompare(y, "fr") : x - y) * sens; });
        var haut = d.aeroports.reduce(function (a, b) { return (b.alt || -1e9) > (a.alt || -1e9) ? b : a; });
        var court = d.aeroports.filter(function (a) { return a.lg; }).reduce(function (a, b) { return b.lg < a.lg ? b : a; });
        var h = "<p>Le plus haut du tableau : <b>" + esc(haut.n) + "</b> (" + nb(haut.alt) + " m). La piste la plus courte : <b>" + esc(court.n) + "</b> (" + nb(court.lg) + " m).</p>";
        h += table(cols.map(function (x) { return [x[0] + (x[2] === tri ? (sens > 0 ? " ▲" : " ▼") : ""), x[1]]; }), L.map(function (a) {
          return ["<b>" + esc(a.n) + "</b> (" + esc(a.o) + (a.i ? " · " + esc(a.i) : "") + ")" + (a.v ? '<br><span class="note">' + esc(a.v) + "</span>" : ""),
            esc(PAYS[a.p] || a.p), nb(a.alt), nb(a.np), a.lg ? nb(a.lg) + (a.q ? '<br><span class="note">' + esc(a.q) + (a.s ? ", " + esc(a.s) : "") + "</span>" : "") : "–", nb(a.postes)];
        }));
        h += '<p class="note">Sources : ' + esc(d.source) + ". Mis à jour le " + majTxt(d) + ".</p>";
        if (window.innerWidth < 600) h = h.replace("<div class=\"v59cartes\">", '<label>Trier par <select class="v59t">' + cols.map(function (x) { return '<option value="' + x[2] + '"' + (x[2] === tri ? " selected" : "") + ">" + esc(x[0]) + "</option>"; }).join("") + "</select></label><div class=\"v59cartes\">");
        c.innerHTML = h;
        var st = c.querySelector(".v59t"); if (st) st.onchange = function () { tri = st.value; var k = cols.filter(function (x) { return x[2] === tri; })[0]; sens = k[1] ? -1 : 1; rendu(); };
        Array.prototype.forEach.call(c.querySelectorAll("th"), function (th, j) {
          th.style.cursor = "pointer"; th.tabIndex = 0;
          th.onclick = th.onkeydown = function (e) { if (e.type === "keydown" && e.key !== "Enter") return; if (tri === cols[j][2]) sens = -sens; else { tri = cols[j][2]; sens = cols[j][1] ? -1 : 1; } rendu(); };
        });
      }
      rendu();
    }).catch(function () { erreur(c); });
  }

  /* 3. Aviation de loisir : les avions légers les plus immatriculés */
  function loisir() {
    var c = cadre("aviation-loisir", "v59-loisir", "Les avions de loisir les plus immatriculés", "Combien d’exemplaires de chaque grand modèle d’aviation légère figurent aujourd’hui dans les registres ouverts des États-Unis, du Canada, du Brésil et de l’Irlande. Le registre français n’est pas publié sous forme de fichier ouvert.");
    if (!c) return;
    lire("aviation-loisir.json").then(function (d) {
      var filtre = "";
      function rendu() {
        var cats = ["", "avion", "hélicoptère", "planeur", "ballon"];
        var h = '<div class="controls" style="display:flex;flex-wrap:wrap;gap:6px">' + cats.map(function (k) {
          return '<button type="button" class="btn v59f" data-c="' + k + '" aria-pressed="' + (k === filtre) + '"' + (k === filtre ? ' style="font-weight:700"' : "") + ">" + (k ? k.charAt(0).toUpperCase() + k.slice(1) + "s" : "Tous") + "</button>";
        }).join("") + "</div>";
        var L = d.familles.filter(function (f) { return !filtre || f.c === filtre; });
        h += table([["Modèle", 0], ["Immatriculés", 1], ["États-Unis", 1], ["Canada", 1], ["Brésil", 1], ["Irlande", 1], ["Construit en (médiane)", 1]], L.map(function (f) {
          return ["<b>" + esc(f.f) + "</b>", "<b>" + nb(f.t) + "</b>", nb(f.pays.us || 0), nb(f.pays.ca || 0), nb(f.pays.br || 0), nb(f.pays.ie || 0), f.med || "–"];
        }));
        var r = d.registres || {};
        h += '<p class="note">Registres lus : États-Unis ' + nb(r.us) + " aéronefs, Canada " + nb(r.ca) + ", Brésil " + nb(r.br) + ", Irlande " + nb(r.ie)
          + ". Un même modèle peut porter plusieurs noms selon les registres : les comptes sont des ordres de grandeur. Sources : " + esc(d.source) + ". Mis à jour le " + majTxt(d) + ".</p>";
        c.innerHTML = h;
        Array.prototype.forEach.call(c.querySelectorAll(".v59f"), function (b) { b.onclick = function () { filtre = b.getAttribute("data-c"); rendu(); }; });
      }
      rendu();
    }).catch(function () { erreur(c); });
  }

  function lancer() {
    var h = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (h === "accidents-marquants") accidents();
    if (h === "aeroports-remarquables") aeroports();
    if (h === "aviation-loisir") loisir();
  }
  window.addEventListener("hashchange", function () { setTimeout(lancer, 300); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(lancer, 300); });
  else setTimeout(lancer, 300);
})();
