/* Cotes & Routes : trois rubriques enrichies de données tenues à jour par un robot (v61, 14/12/2026, 3e séance du soir).
   Robot : .github/workflows/rubriques-vivantes-2.yml → data/rubriques/{helicopteres,musees,metiers}.json (un passage par jour).
   - helicopteres : les hélicoptères immatriculés dans les registres ouverts (FAA, Canada, Brésil, Irlande), par famille et constructeur
   - musees : « le musée de l'aviation le plus proche » (ville, code d'aéroport ou position), musées civils de Wikidata
   - metiers : l'emploi dans le transport aérien en Europe, pays par pays (Eurostat) */
(function () {
  "use strict";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x, d) { return x == null || isNaN(x) ? "–" : Number(x).toLocaleString("fr-FR", { maximumFractionDigits: d || 0 }); }
  function lire(f) { return fetch("data/rubriques/" + f, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function majTxt(d) { var p = String(d.maj || "").split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : ""; }
  function sansAccent(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  function cadre(v, id, titre, note) {
    var sec = document.querySelector('section[data-view="' + v + '"]');
    if (!sec || document.getElementById(id)) return null;
    var d = document.createElement("div");
    d.id = id; d.className = "group v61"; d.style.marginTop = "24px";
    d.innerHTML = "<h2>" + esc(titre) + "</h2>" + (note ? '<p class="note">' + esc(note) + "</p>" : "") + '<div class="v61c"><p class="note">Chargement des données…</p></div>';
    var fam = Array.prototype.filter.call(sec.querySelectorAll("h2,h3,h4,p,div"), function (e) { return /^\s*\S*\s*Dans la même famille/.test(e.textContent) && e.textContent.length < 3000; })
      .sort(function (a, b) { return a.textContent.length - b.textContent.length; })[0];
    while (fam && fam.parentNode !== sec) fam = fam.parentNode;
    if (fam) sec.insertBefore(d, fam); else sec.appendChild(d);
    return d.querySelector(".v61c");
  }
  function erreur(c) { c.innerHTML = '<p class="note">Données momentanément indisponibles : elles reviennent au prochain passage du robot.</p>'; }
  function table(cols, lignes) {
    if (window.innerWidth < 600) {
      return "<div>" + lignes.map(function (l) {
        return '<div style="padding:10px 0;border-bottom:1px solid var(--line,#e3e3e3)"><div>' + l[0] + '</div><div style="display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:4px">'
          + l.slice(1).map(function (x, j) { return x === "–" || x === "" ? "" : '<span><span class="note">' + esc(cols[j + 1][0]) + " :</span> " + x + "</span>"; }).join("") + "</div></div>";
      }).join("") + "</div>";
    }
    return '<div style="overflow-x:auto;-webkit-overflow-scrolling:touch"><table style="width:100%;border-collapse:collapse;font-size:.92em"><thead><tr>'
      + cols.map(function (h) { return '<th style="text-align:' + (h[1] ? "right" : "left") + ';padding:6px 8px;border-bottom:2px solid var(--line,#ccc);white-space:nowrap">' + esc(h[0]) + "</th>"; }).join("")
      + "</tr></thead><tbody>" + lignes.map(function (l) {
        return "<tr>" + l.map(function (x, j) { return '<td style="padding:6px 8px;border-bottom:1px solid var(--line,#e3e3e3);text-align:' + (cols[j][1] ? "right;white-space:nowrap" : "left") + '">' + x + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
  }
  function boutons(cls, liste, actif) {
    return '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">' + liste.map(function (k) {
      return '<button type="button" class="btn ' + cls + '" data-c="' + esc(k[0]) + '" aria-pressed="' + (k[0] === actif) + '"' + (k[0] === actif ? ' style="font-weight:700"' : "") + ">" + esc(k[1]) + "</button>";
    }).join("") + "</div>";
  }
  function barres(liste, max) {
    return '<div style="margin:8px 0">' + liste.map(function (b) {
      var w = Math.max(1, Math.round(100 * b[1] / (max || 1)));
      return '<div style="display:flex;align-items:center;gap:8px;margin:3px 0;font-size:.92em"><span style="flex:0 0 38%;min-width:0;overflow-wrap:anywhere">' + esc(b[0])
        + '</span><span style="flex:1;min-width:0"><span style="display:block;height:12px;width:' + w + '%;background:var(--accent,#1f6feb);border-radius:3px"></span></span><span style="flex:0 0 auto;white-space:nowrap">' + nb(b[1]) + "</span></div>";
    }).join("") + "</div>";
  }

  /* 1. Hélicoptères immatriculés */
  function helicos() {
    var c = cadre("helicopteres", "v61-heli", "🚁 Les hélicoptères immatriculés aujourd’hui",
      "Combien d’hélicoptères civils volent sous immatriculation américaine, canadienne, brésilienne et irlandaise, famille par famille, d’après les registres officiels ouverts. L’année est l’année médiane de construction des appareils encore inscrits.");
    if (!c) return;
    lire("helicopteres.json").then(function (d) {
      var tot = 0, k; for (k in d.total) tot += d.total[k];
      var cons = "tous";
      var liste = [["tous", "Tous"]].concat((d.constructeurs || []).slice(0, 7).map(function (x) { return [x[0], x[0]]; }));
      function rendu() {
        var L = (d.familles || []).filter(function (f) { return cons === "tous" || f.c === cons; });
        var h = '<p><b>' + nb(tot) + "</b> hélicoptères inscrits : " + Object.keys(d.total).map(function (p) { return esc(d.pays[p] || p) + " " + nb(d.total[p]); }).join(" · ") + ".</p>";
        h += "<h3>Par constructeur</h3>" + barres((d.constructeurs || []).slice(0, 10), (d.constructeurs[0] || [0, 1])[1]);
        h += "<h3>Familles les plus répandues</h3>" + boutons("v61h", liste, cons);
        h += table([["Famille", 0], ["Constructeur", 0], ["Inscrits", 1], ["Par pays", 0], ["Construit vers", 1], ["Variantes courantes", 0]], L.map(function (f) {
          return ["<b>" + esc(f.f) + "</b>", esc(f.c), nb(f.t),
            Object.keys(f.pays).map(function (p) { return esc(d.pays[p] || p) + " " + nb(f.pays[p]); }).join(", "),
            f.med || "–", (f.modeles || []).map(function (m) { return esc(m[0]) + " (" + nb(m[1]) + ")"; }).join(", ")];
        }));
        if (d.decennies && d.decennies.length) {
          var mx = Math.max.apply(null, d.decennies.map(function (x) { return x[1]; }));
          h += "<h3>Année de construction des appareils encore inscrits</h3>" + barres(d.decennies.map(function (x) { return ["années " + x[0], x[1]]; }), mx);
        }
        h += '<p class="note">Les anciens hélicoptères militaires revendus à des exploitants civils (UH-1, OH-58, UH-60) apparaissent ici parce qu’ils sont inscrits au registre civil (lutte contre les incendies, travail aérien). Source : ' + esc(d.source) + ". Mis à jour le " + majTxt(d) + ".</p>";
        c.innerHTML = h;
        Array.prototype.forEach.call(c.querySelectorAll(".v61h"), function (b) { b.onclick = function () { cons = b.getAttribute("data-c"); rendu(); }; });
      }
      rendu();
    }).catch(function () { erreur(c); });
  }

  /* 2. Le musée de l'aviation le plus proche */
  function dist(a, b, c2, d2) {
    var p = Math.PI / 180, h = Math.pow(Math.sin((c2 - a) * p / 2), 2) + Math.cos(a * p) * Math.cos(c2 * p) * Math.pow(Math.sin((d2 - b) * p / 2), 2);
    return 12742 * Math.asin(Math.sqrt(h));
  }
  function musees() {
    var c = cadre("musees", "v61-mus", "📍 Le musée de l’aviation le plus proche",
      "Tapez une ville ou un code d’aéroport (ex. Toulouse, Londres, YUL), ou utilisez votre position : les dix musées de l’aviation civile et de l’espace les plus proches, avec l’aéroport le plus proche de chacun.");
    if (!c) return;
    lire("musees.json").then(function (d) {
      var V = d.villes || [], M = d.musees || [];
      var alias = { londres: "london", geneve: "geneva", bruxelles: "brussels", munich: "munich", "new york": "new york", moscou: "moscow", pekin: "beijing", vienne: "vienna", lisbonne: "lisbon", varsovie: "warsaw", prague: "prague", copenhague: "copenhagen", edimbourg: "edinburgh", rome: "rome", milan: "milan", seville: "seville", cologne: "cologne" };
      var h = '<form class="v61f" style="display:flex;flex-wrap:wrap;gap:8px;margin:8px 0"><input type="search" class="v61q" placeholder="Ville ou code d’aéroport" style="flex:1 1 200px;min-width:0;min-height:44px;font-size:16px;padding:6px 10px;box-sizing:border-box">'
        + '<button type="submit" class="btn">Chercher</button><button type="button" class="btn v61geo">📍 Ma position</button></form><div class="v61r"></div>';
      h += "<h3>Musées par pays</h3>" + barres((d.pays || []).slice(0, 12), ((d.pays || [])[0] || [0, 1])[1]);
      h += '<p class="note">' + nb(M.length) + " musées de l’aviation civile et de l’espace connus de Wikidata (les musées militaires sont écartés). Source : " + esc(d.source) + ". Mis à jour le " + majTxt(d) + ".</p>";
      c.innerHTML = h;
      var r = c.querySelector(".v61r");
      function proches(lat, lon, lieu) {
        var L = M.map(function (m) { return [dist(lat, lon, m[1], m[2]), m]; }).sort(function (a, b) { return a[0] - b[0]; }).slice(0, 10);
        r.innerHTML = '<p>Les plus proches de <b>' + esc(lieu) + "</b> :</p>" + table([["Musée", 0], ["Lieu", 0], ["Distance", 1], ["Aéroport le plus proche", 0]], L.map(function (x) {
          var m = x[1];
          return ["<b>" + esc(m[0]) + "</b>" + (/^https?:\/\//.test(m[5]) ? ' <a href="' + esc(m[5]) + '" target="_blank" rel="noopener">site</a>' : ""),
            esc([m[3], m[4]].filter(Boolean).join(", ")), nb(x[0]) + " km", m[6] ? esc(m[7]) + " (" + esc(m[6]) + "), " + nb(m[8]) + " km" : "–"];
        }));
      }
      c.querySelector(".v61f").onsubmit = function (e) {
        e.preventDefault();
        var q = sansAccent(c.querySelector(".v61q").value.trim()); q = alias[q] || q;
        if (!q) return;
        var v = null, i;
        if (/^[a-z]{3}$/.test(q)) for (i = 0; i < V.length; i++) if (V[i][2].toLowerCase() === q) { v = V[i]; break; }
        if (!v) for (i = 0; i < V.length; i++) if (sansAccent(V[i][0]) === q) { v = V[i]; break; }
        if (!v) for (i = 0; i < V.length; i++) if (sansAccent(V[i][0]).indexOf(q) === 0) { v = V[i]; break; }
        if (!v) { r.innerHTML = '<p class="note">Ville inconnue : essayez une grande ville voisine ou un code d’aéroport à trois lettres (ex. NCE).</p>'; return; }
        proches(v[3], v[4], v[0] + " (" + v[2] + ")");
      };
      c.querySelector(".v61geo").onclick = function () {
        if (!navigator.geolocation) { r.innerHTML = '<p class="note">Votre navigateur ne donne pas la position.</p>'; return; }
        r.innerHTML = '<p class="note">Recherche de votre position…</p>';
        navigator.geolocation.getCurrentPosition(function (p) { proches(p.coords.latitude, p.coords.longitude, "votre position"); },
          function () { r.innerHTML = '<p class="note">Position refusée ou indisponible : tapez plutôt une ville.</p>'; }, { timeout: 10000 });
      };
    }).catch(function () { erreur(c); });
  }

  /* 3. L'emploi dans le transport aérien en Europe */
  var PAYS = { EU27_2020: "Union européenne (27)", BE: "Belgique", BG: "Bulgarie", CZ: "Tchéquie", DK: "Danemark", DE: "Allemagne", EE: "Estonie", IE: "Irlande", EL: "Grèce", ES: "Espagne", FR: "France", HR: "Croatie", IT: "Italie", CY: "Chypre", LV: "Lettonie", LT: "Lituanie", LU: "Luxembourg", HU: "Hongrie", MT: "Malte", NL: "Pays-Bas", AT: "Autriche", PL: "Pologne", PT: "Portugal", RO: "Roumanie", SI: "Slovénie", SK: "Slovaquie", FI: "Finlande", SE: "Suède", IS: "Islande", NO: "Norvège", CH: "Suisse", UK: "Royaume-Uni", TR: "Turquie", RS: "Serbie", ME: "Monténégro", MK: "Macédoine du Nord", BA: "Bosnie-Herzégovine", AL: "Albanie" };
  function metiers() {
    var c = cadre("metiers", "v61-emp", "📈 L’emploi dans le transport aérien en Europe",
      "Combien de personnes travaillent dans les compagnies aériennes et autour des avions, pays par pays, d’après les statistiques officielles européennes. Les métiers des aéroports, de l’assistance en escale et du contrôle forment une branche à part.");
    if (!c) return;
    lire("metiers.json").then(function (d) {
      var J = d.jeux || {}, cles = Object.keys(J);
      if (!cles.length) throw new Error("vide");
      var noms = { emploi: "Transport aérien (enquête emploi)", H51: "Compagnies aériennes (entreprises)", H5223: "Aéroports, escale, contrôle" };
      var cur = cles[0];
      function rendu() {
        var S = J[cur].series, mil = cur === "emploi";
        var L = Object.keys(S).filter(function (g) { return PAYS[g]; }).map(function (g) {
          var ans = Object.keys(S[g]).sort(), der = ans[ans.length - 1], v = S[g][der];
          var a10 = String(Number(der) - 10), ev = S[g][a10] ? Math.round(100 * (v / S[g][a10] - 1)) : null;
          return { g: g, an: der, v: v, ev: ev, a10: a10 };
        }).sort(function (a, b) { return (b.g === "EU27_2020") - (a.g === "EU27_2020") || b.v - a.v; });
        var h = boutons("v61e", cles.map(function (k) { return [k, noms[k] || k]; }), cur) + '<p class="note">' + esc(J[cur].titre) + ".</p>";
        h += table([["Pays", 0], ["Année", 1], [mil ? "Personnes (milliers)" : "Personnes", 1], ["Sur 10 ans", 1]], L.map(function (x) {
          return [(x.g === "FR" || x.g === "EU27_2020" ? "<b>" : "") + esc(PAYS[x.g]) + (x.g === "FR" || x.g === "EU27_2020" ? "</b>" : ""), x.an, nb(x.v, mil ? 1 : 0),
            x.ev == null ? "–" : (x.ev > 0 ? "+" : "") + x.ev + " % (depuis " + x.a10 + ")"];
        }));
        h += '<p class="note">Les petits pays ont parfois des chiffres absents ou arrondis (secret statistique). Source : ' + esc(d.source) + ". Mis à jour le " + majTxt(d) + ".</p>";
        c.innerHTML = h;
        Array.prototype.forEach.call(c.querySelectorAll(".v61e"), function (b) { b.onclick = function () { cur = b.getAttribute("data-c"); rendu(); }; });
      }
      rendu();
    }).catch(function () { erreur(c); });
  }

  function lancer() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (v === "helicopteres") helicos();
    if (v === "musees") musees();
    if (v === "metiers") metiers();
  }
  window.addEventListener("hashchange", function () { setTimeout(lancer, 300); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(lancer, 300); }); else setTimeout(lancer, 300);
})();
