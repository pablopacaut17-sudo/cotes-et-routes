/* Cotes & Routes : onze rubriques enrichies (v48, 05/12/2026, séance supplémentaire du soir).
   Données : data/syntheses.json (robot syntheses.yml, chaque jour), calculé à partir des fichiers
   déjà tenus à jour par les autres robots : Eurocontrol (trafic, retards, CO2), DGAC (aéroports et
   compagnies en France), TSA, EIA (kérosène), Nasdaq/Euronext (Bourse), DOT (billets), Commission
   européenne (liste de sécurité aérienne).
   Rubriques : bourse, retards, ponctualite, tendances, semaine, palmares, france, compagnies,
   economie, annuel, trafic. Aviation militaire écartée. */
(function () {
  "use strict";
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x, d) { return x == null ? "–" : Number(x).toLocaleString("fr-FR", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
  function pc(x) { return x == null ? "–" : (x > 0 ? "+" : "") + nb(x, 1) + " %"; }
  function date(s) { if (!s) return ""; var p = s.split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : p.length === 2 ? MOIS[+p[1] - 1] + " " + p[0] : s; }
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var ISO = { "Albania": "AL", "Armenia": "AM", "Austria": "AT", "Belgium": "BE", "Bosnia and Herzegovina": "BA", "Bulgaria": "BG", "Croatia": "HR", "Cyprus": "CY", "Czech Republic": "CZ", "Denmark": "DK", "Estonia": "EE", "Finland": "FI", "France": "FR", "Georgia": "GE", "Germany": "DE", "Greece": "GR", "Hungary": "HU", "Ireland": "IE", "Israel": "IL", "Italy": "IT", "Latvia": "LV", "Lithuania": "LT", "Luxembourg": "LU", "Malta": "MT", "Moldova": "MD", "Montenegro": "ME", "Morocco": "MA", "Netherlands": "NL", "Norway": "NO", "Poland": "PL", "Portugal": "PT", "Republic of North Macedonia": "MK", "Romania": "RO", "Serbia": "RS", "Slovakia": "SK", "Slovenia": "SI", "Spain": "ES", "Sweden": "SE", "Switzerland": "CH", "Türkiye": "TR", "Ukraine": "UA", "United Kingdom": "GB", "Iceland": "IS", "Azerbaijan": "AZ", "Lebanon": "LB", "Belarus": "BY", "Kosovo": "XK", "Egypt": "EG", "Tunisia": "TN", "Algeria": "DZ", "Jordan": "JO" };
  var PN = null;
  try { PN = new Intl.DisplayNames(["fr"], { type: "region" }); } catch (e) { }
  function pays(n) { var c = ISO[n]; if (!c) return n; try { var x = PN && PN.of(c); return x && x !== c ? x : n; } catch (e) { return n; } }
  var cache = null;
  function charger() {
    if (!cache) cache = fetch("data/syntheses.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    return cache;
  }
  var EUROC = "Source : Eurocontrol, données ouvertes de performance (ansperformance.eu), réutilisation libre ; calcul quotidien du robot « Synthèses ».";
  var DGAC = "Source : DGAC, trafic aérien commercial mensuel (data.gouv.fr, Licence Ouverte Etalab) ; calcul quotidien du robot « Synthèses ».";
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
    d.id = id; d.className = "group v48"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2>' + (note ? '<p class="note">' + esc(note) + '</p>' : "");
    place(sec, d);
    return d;
  }
  function bloc(v, id, titre, note, cols, source) {
    var d = cadre(v, id, titre, note);
    if (!d) return null;
    d.insertAdjacentHTML("beforeend",
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v48n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 0 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>');
    return d;
  }
  function remplir(d, L, n0) {
    if (!L || !L.length) throw new Error("vide");
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v48n");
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
  function echec(d) { var n = d && d.querySelector(".v48n"); if (n) n.textContent = "Données momentanément indisponibles."; }
  function barres(L, unite) {
    var max = L.length ? L[0][1] : 1;
    return '<div style="display:grid;gap:6px;margin:10px 0">' + L.map(function (x) {
      return '<div style="display:grid;grid-template-columns:minmax(90px,32%) 1fr auto;gap:8px;align-items:center;font-size:.9em"><span>' + esc(x[0]) + '</span>' +
        '<span style="display:block;height:12px;border-radius:6px;background:currentColor;opacity:.55;width:' + Math.max(2, Math.round(100 * x[1] / max)) + '%"></span>' +
        '<span style="white-space:nowrap">' + esc(x[2]) + '</span></div>';
    }).join("") + '</div>';
  }
  function tableau(v, id, titre, note, cols, source, f, n) {
    var d = bloc(v, id, titre, note, cols, source);
    if (d) charger().then(function (S) { remplir(d, f(S), n); }).catch(function () { echec(d); });
  }

  /* 1. Bourse et kérosène */
  function bourse() {
    tableau("bourse", "v48-bourse", "📈 Plus haut, plus bas et variations en Bourse",
      "Pour chaque compagnie, constructeur, motoriste et gestionnaire d’aéroport suivi : variation depuis le 1er janvier et sur trois mois, plus haut et plus bas de clôture hebdomadaire sur un an. Information, pas un conseil d’investissement.",
      ["Société", "Dernier cours", "Depuis le 1er janvier", "Sur 3 mois", "Plus haut sur 1 an", "Plus bas sur 1 an"],
      "Source : Nasdaq et Euronext Paris, dernier cours de clôture hebdomadaire connu (robot « Bourse ») ; calcul quotidien du robot « Synthèses ».",
      function (S) {
        return S.bourse.societes.map(function (s) {
          var u = s.dev === "EUR" ? " €" : s.dev === "USD" ? " $" : " " + s.dev;
          return [s.n, nb(s.v, 2) + u, pc(s.ytd), pc(s.m3), nb(s.hi, 2) + u, nb(s.lo, 2) + u];
        });
      }, 40);
    tableau("bourse", "v48-kero", "⛽ Le kérosène et le pétrole, année par année",
      "Prix du kérosène sur le marché au comptant de la côte du Golfe des États-Unis (référence mondiale) et du baril de Brent : moyenne, plus bas et plus haut de chaque année depuis 2015. L’année en cours est partielle.",
      ["Année", "Kérosène moyen ($/gallon)", "Plus bas", "Plus haut", "Brent moyen ($/baril)", "Brent plus haut"],
      "Source : EIA (agence américaine de l’énergie), prix quotidiens, données publiques ; calcul quotidien du robot « Synthèses ». 1 gallon = 3,785 litres.",
      function (S) {
        return S.kerosene.slice().reverse().map(function (r) {
          var k = r.k || [], b = r.b || [];
          return [r.a, nb(k[0], 2), nb(k[1], 2), nb(k[2], 2), nb(b[0], 2), nb(b[2], 2)];
        });
      }, 20);
  }

  /* 2. Retards : causes et mois par mois */
  function retards() {
    var d = cadre("retards", "v48-causes", "🧭 Pourquoi les avions attendent : les causes des retards en Europe",
      "Total des minutes de retard imposées par la régulation du trafic à l’arrivée, tous aéroports suivis confondus depuis 2023, réparties par cause déclarée.");
    if (d) {
      d.insertAdjacentHTML("beforeend", '<div class="v48c"><p class="note v48n">Chargement des données…</p></div><p class="note">' + esc(EUROC) + '</p>');
      charger().then(function (S) {
        var L = S.retards.causes.slice(0, 10).map(function (c) { return [c[0], c[1], nb(c[1] / 1e6, 1) + " M min (" + nb(c[2], 1) + " %)"]; });
        if (!L.length) throw new Error("vide");
        d.querySelector(".v48c").innerHTML = barres(L);
      }).catch(function () { echec(d); });
    }
    tableau("retards", "v48-rmois", "📅 Les retards à l’arrivée, mois par mois",
      "Pour tous les aéroports européens suivis : arrivées, minutes de retard dues à la régulation, retard moyen par arrivée et part des vols retardés de plus de 15 minutes.",
      ["Mois", "Arrivées", "Minutes de retard", "Retard moyen par arrivée", "Vols retardés", "Dont > 15 min"],
      EUROC,
      function (S) {
        return S.retards.mois.slice().reverse().map(function (r) {
          return [date(r[0]), nb(r[1]), nb(r[2]), nb(r[1] ? r[2] / r[1] : null, 2) + " min", nb(r[3]), nb(r[1] ? r[4] * 100 / r[1] : null, 1) + " %"];
        });
      }, 24);
  }

  /* 3. Ponctualité : passagers contrôlés aux États-Unis */
  function ponctualite() {
    tableau("ponctualite", "v48-tsa", "🛂 Les passagers aux contrôles de sécurité des États-Unis, mois par mois",
      "Nombre de voyageurs passés chaque mois aux points de contrôle de la TSA dans les aéroports américains, moyenne par jour et comparaison avec le même mois de l’année précédente (à nombre de jours égal).",
      ["Mois", "Voyageurs contrôlés", "Moyenne par jour", "Sur un an"],
      "Source : TSA (Transportation Security Administration), chiffres publics quotidiens ; calcul quotidien du robot « Synthèses ». Mois en cours partiel.",
      function (S) {
        return S.tsa.mois.slice().reverse().map(function (r) { return [date(r[0]), nb(r[1]), nb(r[1] / r[2]), pc(r[3])]; });
      }, 24);
    tableau("ponctualite", "v48-tsarec", "🏆 Les dix jours records aux contrôles américains",
      "Les journées où le plus de voyageurs sont passés aux contrôles de sécurité, souvent le dimanche qui suit Thanksgiving ou un départ en vacances d’été.",
      ["Jour", "Voyageurs contrôlés"],
      "Source : TSA, chiffres publics quotidiens depuis 2023.",
      function (S) { return S.tsa.records.map(function (r) { return [new Date(r[0] + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }), nb(r[1])]; }); }, 10);
  }

  /* 4. Tendances : Europe sur 30 jours */
  function tendances() {
    tableau("tendances", "v48-ten", "🇪🇺 Europe : le trafic des 30 derniers jours, pays par pays",
      "Décollages et atterrissages des aéroports suivis par Eurocontrol sur les 30 derniers jours connus, comparés à la même période de l’an dernier. Du pays qui progresse le plus à celui qui recule le plus.",
      ["Pays", "Mouvements (30 j)", "Il y a un an", "Évolution"], EUROC,
      function (S) { return S.europe.tendance.map(function (r) { return [pays(r[0]), nb(r[1]), nb(r[2]), pc(r[3])]; }); }, 50);
  }

  /* 5. Semaine : Europe sur 7 jours */
  function semaine() {
    tableau("semaine", "v48-sem", "🗓️ La dernière semaine en Europe, pays par pays",
      "Décollages et atterrissages des 7 derniers jours connus (Eurocontrol), comparés à la semaine précédente et à la même semaine de 2019, avant la crise sanitaire.",
      ["Pays", "Mouvements (7 j)", "Sur une semaine", "Par rapport à 2019"], EUROC,
      function (S) {
        var n = document.querySelector("#v48-sem .v48d");
        if (!n) document.querySelector("#v48-sem h2").insertAdjacentHTML("afterend", '<p class="v48d"><b>Semaine terminée le ' + esc(date(S.europe.der)) + '.</b></p>');
        return S.europe.semaine.map(function (r) { return [pays(r[0]), nb(r[1]), pc(r[2]), pc(r[3])]; });
      }, 50);
  }

  /* 6. Palmarès : jour record de chaque pays */
  function palmares() {
    tableau("palmares", "v48-rec", "📆 Le jour le plus chargé de chaque pays d’Europe",
      "Pour chaque pays suivi par Eurocontrol, la journée record de décollages et d’atterrissages depuis 2019, et le meilleur jour de l’année en cours.",
      ["Pays", "Jour record", "Mouvements ce jour-là", "Meilleur jour cette année"], EUROC,
      function (S) { return S.europe.records.map(function (r) { return [pays(r[0]), date(r[1]), nb(r[2]), nb(r[3])]; }); }, 50);
  }

  /* 7. France : tous les aéroports */
  function france() {
    tableau("france", "v48-fr", "🇫🇷 Tous les aéroports français, passagers, fret et mouvements",
      "Chaque aéroport de métropole et d’outre-mer qui a accueilli au moins 1 000 passagers sur la dernière année complète publiée par la DGAC, avec l’évolution sur un an et par rapport à 2019.",
      ["Aéroport", "Passagers", "Sur un an", "Par rapport à 2019", "Fret (tonnes)", "Mouvements"], DGAC,
      function (S) {
        var t = document.querySelector("#v48-fr h2");
        if (t && t.textContent.indexOf("(") < 0) t.textContent += " (" + S.france.annee + ")";
        return S.france.aeroports.map(function (r) { return [r[1] + " (" + r[0] + ")", nb(r[2]), pc(r[3]), pc(r[4]), nb(r[5]), nb(r[6])]; });
      }, 30);
  }

  /* 8. Compagnies : en France et liste noire */
  function compagnies() {
    tableau("compagnies", "v48-cfr", "✈️ Les compagnies qui transportent le plus de passagers en France",
      "Passagers transportés au départ et à l’arrivée des aéroports français par chaque compagnie (au moins 10 000 sur l’année), sur la dernière année complète publiée par la DGAC, et évolution sur un an.",
      ["Compagnie", "Passagers", "Sur un an"], DGAC,
      function (S) {
        var t = document.querySelector("#v48-cfr h2");
        if (t && t.textContent.indexOf("(") < 0) t.textContent += " (" + S.compagnies.annee + ")";
        return S.compagnies.compagnies.map(function (r) { return [r[1] + " (" + r[0] + ")", nb(r[2]), pc(r[3])]; });
      }, 30);
    var d = cadre("compagnies", "v48-noire", "🚫 Compagnies interdites ou restreintes dans l’Union européenne, pays par pays",
      "La liste de sécurité aérienne de l’UE interdit (ou limite à certains avions) les compagnies dont la sécurité n’est pas jugée suffisante par la Commission européenne. Nombre de compagnies concernées par pays de délivrance du certificat.");
    if (d) {
      d.insertAdjacentHTML("beforeend", '<div class="v48c"><p class="note v48n">Chargement des données…</p></div><p class="note">Source : Commission européenne, liste de sécurité aérienne de l’UE (transport.ec.europa.eu), relevée chaque semaine. La liste officielle fait foi.</p>');
      charger().then(function (S) {
        var N = S.compagnies.noire, tot = N.reduce(function (s, x) { return s + x[1]; }, 0);
        if (!tot) throw new Error("vide");
        d.querySelector(".v48c").innerHTML = '<p><b>' + nb(tot) + ' compagnies</b> de ' + N.length + ' pays (relevé du ' + esc(date(S.compagnies.noire_maj)) + ').</p>' +
          barres(N.map(function (x) { return [x[0], x[1], nb(x[1])]; }));
      }).catch(function () { echec(d); });
    }
  }

  /* 9. Économie : prix des billets aux États-Unis */
  function economie() {
    var src = "Source : Département des Transports des États-Unis, Consumer Airfare Report (tableau 1a), données publiques ; calcul quotidien du robot « Synthèses ». Prix moyen d’un aller simple, taxes comprises.";
    function L(k) { return function (S) { return S.billets[k].map(function (r) { return [r[0].replace("-", " ↔ "), nb(r[1]) + " $", nb(r[2])]; }); }; }
    tableau("economie", "v48-bgros", "🎫 Le prix des billets sur les plus grandes lignes des États-Unis",
      "Prix moyen payé par passager sur les 25 liaisons intérieures américaines les plus fréquentées (passagers par jour, dans les deux sens).",
      ["Liaison", "Prix moyen", "Passagers par jour"], src, L("gros"), 25);
    tableau("economie", "v48-bcher", "💸 Les lignes les plus chères et les moins chères",
      "Parmi les liaisons américaines d’au moins 500 passagers par jour : les 15 plus chères puis les 15 moins chères. Les lignes à forte concurrence de compagnies à bas coûts sont les moins chères.",
      ["Liaison", "Prix moyen", "Passagers par jour"], src,
      function (S) { return L("chers")(S).concat([["— les moins chères —", "", ""]]).concat(L("bon")(S)); }, 31);
  }

  /* 10. Chiffres annuels */
  function annuel() {
    tableau("annuel", "v48-aeu", "🇪🇺 Europe : les vols de chaque année",
      "Décollages et atterrissages de tous les aéroports suivis par Eurocontrol, moyenne par jour et journée record de l’année. L’année en cours est partielle.",
      ["Année", "Mouvements", "Jours comptés", "Moyenne par jour", "Jour record"], EUROC,
      function (S) { return S.europe.annees.slice().reverse().map(function (r) { return [r[0], nb(r[1]), nb(r[2]), nb(r[1] / r[2]), date(r[3][0]) + " (" + nb(r[3][1]) + ")"]; }); }, 20);
    tableau("annuel", "v48-afr", "🇫🇷 France : passagers, fret et mouvements de chaque année",
      "Total de tous les aéroports français publiés par la DGAC (métropole et outre-mer). Une année en cours n’est pas encore complète.",
      ["Année", "Passagers", "Sur un an", "Fret (tonnes)", "Mouvements"], DGAC,
      function (S) {
        var A = S.france.annees;
        return A.map(function (r, i) { var p = i ? A[i - 1][1] : 0; return [r[0], nb(r[1]), p ? pc((r[1] / p - 1) * 100) : "–", nb(r[2]), nb(r[3])]; }).reverse();
      }, 30);
    tableau("annuel", "v48-aus", "🇺🇸 États-Unis : voyageurs contrôlés chaque année",
      "Total des passagers passés aux contrôles de sécurité de la TSA, année par année depuis 2023 (l’année en cours est partielle).",
      ["Année", "Voyageurs contrôlés", "Moyenne par jour"], "Source : TSA, chiffres publics quotidiens ; calcul quotidien du robot « Synthèses ».",
      function (S) {
        var A = {};
        S.tsa.mois.forEach(function (r) { var a = r[0].slice(0, 4); A[a] = A[a] || [0, 0]; A[a][0] += r[1]; A[a][1] += r[2]; });
        return Object.keys(A).sort().reverse().map(function (a) { return [a, nb(A[a][0]), nb(A[a][0] / A[a][1])]; });
      }, 10);
  }

  /* 11. Trafic : CO2 des vols européens */
  function trafic() {
    tableau("trafic", "v48-co2", "🌍 Europe : vols et CO₂ au départ de chaque pays",
      "Vols au départ de chaque pays suivi par Eurocontrol sur la dernière année complète, émissions de CO₂ correspondantes, CO₂ moyen par vol (plus élevé là où partent beaucoup de long-courriers) et évolution du nombre de vols depuis 2019.",
      ["Pays", "CO₂ (tonnes)", "Vols au départ", "CO₂ par vol (t)", "Vols par rapport à 2019"], EUROC,
      function (S) {
        var t = document.querySelector("#v48-co2 h2");
        if (t && t.textContent.indexOf("(") < 0) t.textContent += " (" + S.co2.annee + ")";
        return S.co2.pays.map(function (r) { return [pays(r[0]), nb(r[1]), nb(r[2]), nb(r[3], 1), pc(r[4])]; });
      }, 50);
  }

  var F = { bourse: bourse, retards: retards, ponctualite: ponctualite, tendances: tendances, semaine: semaine, palmares: palmares, france: france, compagnies: compagnies, economie: economie, annuel: annuel, trafic: trafic };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (!F[v]) return;
    /* plusieurs essais : certaines rubriques se dessinent après le chargement de leurs propres données */
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
