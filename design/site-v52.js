/* Cotes & Routes : six rubriques enrichies (v52, 07/12/2026, marathon).
   Données déjà tenues à jour par les robots : opensky.json et logs/bilan.json (ADSB.lol),
   logs/medecin.json et logs/robots.json (tableau de bord), engine-emissions.json (OACI/EASA), logs/ameliorations-claude.md.
   Rubriques : direct, etat, sources, fournisseurs, zone, nouveautes. Aviation militaire écartée. */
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
    d.id = id; d.className = "group v52"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2>' + (note ? '<p class="note">' + esc(note) + '</p>' : "");
    place(sec, d);
    return d;
  }
  function bloc(v, id, titre, note, cols, source) {
    var d = cadre(v, id, titre, note);
    if (!d) return null;
    d.insertAdjacentHTML("beforeend",
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v52n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 0 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>');
    return d;
  }
  function remplir(d, L, n0) {
    if (!L || !L.length) throw new Error("vide");
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v52n");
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
  function echec(d) { var n = d && d.querySelector(".v52n"); if (n) n.textContent = "Données momentanément indisponibles."; }
  function barres(L, unite) {
    var max = L.length ? L[0][1] : 1;
    return '<div style="display:grid;gap:6px;margin:10px 0">' + L.map(function (x) {
      return '<div style="display:grid;grid-template-columns:minmax(90px,32%) 1fr auto;gap:8px;align-items:center;font-size:.9em"><span>' + esc(x[0]) + '</span>' +
        '<span style="display:block;height:12px;border-radius:6px;background:currentColor;opacity:.55;width:' + Math.max(2, Math.round(100 * x[1] / max)) + '%"></span>' +
        '<span style="white-space:nowrap">' + esc(x[2]) + '</span></div>';
    }).join("") + '</div>';
  }
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  var C = {};
  function lire(f, txt) {
    if (!C[f]) C[f] = fetch("data/" + f, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return txt ? r.text() : r.json(); });
    return C[f];
  }
  function tableau(v, id, titre, note, cols, source, fichiers, f, n) {
    var d = bloc(v, id, titre, note, cols, source);
    if (d) Promise.all(fichiers.map(function (x) { return lire(x); })).then(function (X) { remplir(d, f.apply(null, X), n); }).catch(function () { echec(d); });
  }
  function gauche(id) { var d = document.getElementById(id); if (!d) return; var fx = function () { Array.prototype.forEach.call(d.querySelectorAll("td,th"), function (td) { td.style.whiteSpace = "normal"; td.style.textAlign = "left"; }); }; fx(); d.querySelector("input").addEventListener("input", fx); }
  var MILI = /F-\d|MiG|Sukhoi|Su-\d|Eurofighter|Typhoon|Rafale|Mirage|Tornado|Gripen|Hercules|C-1[37]\d?\b|KC-|A400M|Apache|Black ?Hawk|Chinook|Tigre|Harrier|Super Hornet|Raptor|Stratofortress|Lancer|Globemaster|C-5 Galaxy|P-3 Orion|Poseidon|E-3 Sentry|E-2 Hawkeye|Osprey|Super Tucano|Alpha Jet|Jaguar|Viggen|Draken|Kfir|J-\d|JF-17|Tejas|Yak-1[23]0|Il-76M|Tu-[29]\d|Tu-160|Tu-22|An-12|An-70|Predator|Reaper|Global Hawk|drone|UAV|military|militaire/i;
  var PAYS = { "United States": "US", "China": "CN", "Turkey": "TR", "United Kingdom": "GB", "Germany": "DE", "Ireland": "IE", "Malta": "MT", "India": "IN", "United Arab Emirates": "AE", "Japan": "JP", "France": "FR", "Poland": "PL", "Spain": "ES", "Republic of Korea": "KR", "Austria": "AT", "Kingdom of the Netherlands": "NL", "Netherlands": "NL", "Sweden": "SE", "Canada": "CA", "Thailand": "TH", "Qatar": "QA", "Australia": "AU", "Brazil": "BR", "Taiwan": "TW", "Malaysia": "MY", "Switzerland": "CH", "Portugal": "PT", "Hungary": "HU", "Singapore": "SG", "Greece": "GR", "Egypt": "EG", "Belgium": "BE", "Czech Republic": "CZ", "Norway": "NO", "Italy": "IT", "Mexico": "MX", "Russia": "RU", "Russian Federation": "RU", "Saudi Arabia": "SA", "Indonesia": "ID", "Philippines": "PH", "Viet Nam": "VN", "Vietnam": "VN", "Denmark": "DK", "Finland": "FI", "Iceland": "IS", "Luxembourg": "LU", "Latvia": "LV", "Lithuania": "LT", "Estonia": "EE", "Romania": "RO", "Bulgaria": "BG", "Croatia": "HR", "Slovenia": "SI", "Serbia": "RS", "Israel": "IL", "Morocco": "MA", "South Africa": "ZA", "Ethiopia": "ET", "Kenya": "KE", "Argentina": "AR", "Chile": "CL", "Colombia": "CO", "Peru": "PE", "New Zealand": "NZ", "Pakistan": "PK", "Kazakhstan": "KZ", "Uzbekistan": "UZ", "Azerbaijan": "AZ", "Georgia": "GE", "Ukraine": "UA", "Iran": "IR", "Kuwait": "KW", "Oman": "OM", "Bahrain": "BH", "Jordan": "JO", "Lebanon": "LB", "Cyprus": "CY", "Slovakia": "SK", "Hong Kong": "HK", "Macao": "MO", "Panama": "PA", "Bermuda": "BM", "Cayman Islands": "KY", "Aruba": "AW", "Isle of Man": "IM", "Guernsey": "GG", "San Marino": "SM" };
  var PN = null; try { PN = new Intl.DisplayNames(["fr"], { type: "region" }); } catch (e) { }
  function pays(n) { var c = PAYS[n]; if (!c || !PN) return n; try { return PN.of(c) || n; } catch (e) { return n; } }

  /* 2. Direct : avions en vol par pays d'immatriculation */
  function direct() {
    tableau("direct", "v52-pays", "🌐 Avions en vol par pays d’immatriculation",
      "Au dernier relevé archivé : nombre d’avions en vol immatriculés dans chaque pays, et la moyenne sur tous les relevés gardés (un relevé par heure environ). Records : voir la dernière ligne.",
      ["Pays", "Dernier relevé", "Moyenne", "Part du dernier relevé"],
      "Source : relevés archivés des avions en vol (ADSB.lol, licence ODbL 1.0) ; robot « Vols observés ».", ["opensky.json", "logs/bilan.json"],
      function (O, B) {
        var A = O.airborne, der = A[A.length - 1], moy = {};
        A.forEach(function (a) { Object.keys(a.countries).forEach(function (k) { moy[k] = (moy[k] || 0) + a.countries[k] / A.length; }); });
        var t = document.querySelector("#v52-pays h2");
        if (t && t.textContent.indexOf("(") < 0) t.textContent += " (" + new Date(der.time * 1000).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) + ", " + nb(der.total) + " avions)";
        var L = Object.keys(moy).sort(function (a, b) { return (der.countries[b] || 0) - (der.countries[a] || 0) || moy[b] - moy[a]; })
          .map(function (k) { return [pays(k), nb(der.countries[k] || 0), nb(moy[k]), nb(100 * (der.countries[k] || 0) / der.total, 1) + " %"]; });
        var r = (B && B.records) || {};
        if (r.avions_en_vol) L.push(["Record d’avions en vol suivis en même temps", nb(r.avions_en_vol.v), r.avions_en_vol.date.split("-").reverse().join("/"), ""]);
        if (r.a380_en_vol) L.push(["Record d’A380 en vol en même temps", nb(r.a380_en_vol.v), r.a380_en_vol.date.split("-").reverse().join("/"), ""]);
        return L;
      }, 40);
  }

  /* 3. État du site : journal des réparations automatiques */
  function etat() {
    tableau("etat", "v52-med", "🩹 Journal des réparations automatiques",
      "Ce que le robot « médecin » a fait tout seul : relances des robots en échec, restaurations de fichiers abîmés. Une ligne par passage où il a agi.",
      ["Date (UTC)", "Actions"], "Source : robot « Médecin » (data/logs/medecin.json), plusieurs fois par jour.", ["logs/medecin.json"],
      function (M) {
        setTimeout(function () { gauche("v52-med"); }, 50);
        return (M.journal || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).map(function (j) { return [j.date, (j.actions || []).join(" · ")]; });
      }, 15);
  }

  /* 4. Sources : fraîcheur de chaque série */
  function sources() {
    tableau("sources", "v52-frais", "🕒 Fraîcheur de chaque série de données",
      "Date de la dernière mise à jour de chaque grande série, son âge en jours et son état, d’après le tableau de bord des robots. Puis le dernier passage de chaque robot.",
      ["Série ou robot", "Dernière mise à jour", "Âge", "État"], "Source : tableau de bord des robots (data/logs/robots.json), mis à jour plusieurs fois par jour.", ["logs/robots.json"],
      function (R) {
        var L = (R.donnees || []).map(function (d) { return [d.nom, String(d.maj).replace("T", " ").slice(0, 16), d.age_jours + " j", d.etat]; });
        (R.robots || []).forEach(function (r) { L.push(["Robot : " + r.robot, String(r.date).replace("T", " ").slice(0, 16), "", r.resultat === "success" ? "réussi" : r.resultat === "failure" ? "échec" : r.resultat]); });
        return L;
      }, 30);
  }

  /* 5. Fournisseurs : les motoristes dans la base OACI des émissions */
  function fournisseurs() {
    tableau("fournisseurs", "v52-mot", "⚙️ Les motoristes en chiffres",
      "Pour chaque motoriste : nombre de versions de moteurs certifiées dans la base OACI des émissions, poussée la plus forte et la plus faible, taux de dilution moyen (plus il est haut, plus le moteur est sobre et silencieux).",
      ["Motoriste", "Versions certifiées", "Poussée max (kN)", "Poussée min (kN)", "Dilution moyenne"], "Source : base OACI des émissions des moteurs (EASA), données publiques ; robot « Données ouvertes ».", ["engine-emissions.json"],
      function (E) {
        var M = {};
        Object.keys(E.engines).forEach(function (k) {
          var e = E.engines[k], m = M[e.m] = M[e.m] || { n: 0, max: 0, min: 1e9, b: 0, nb: 0 };
          m.n++; if (e.thr) { m.max = Math.max(m.max, e.thr); m.min = Math.min(m.min, e.thr); } if (e.bpr) { m.b += e.bpr; m.nb++; }
        });
        return Object.keys(M).sort(function (a, b) { return M[b].n - M[a].n; }).map(function (k) { var m = M[k]; return [k, nb(m.n), nb(m.max, 1), m.min < 1e9 ? nb(m.min, 1) : "–", m.nb ? nb(m.b / m.nb, 1) : "–"]; });
      }, 30);
  }

  /* 6. Spotting d'un aéroport : compagnies les plus vues partout */
  function zone() {
    tableau("zone", "v52-cies", "✈️ Les compagnies les plus vues dans chaque aéroport",
      "Sur les derniers jours archivés, les trois compagnies (indicatif OACI) qui ont fait le plus de départs observés dans chaque aéroport. Tapez un code d’aéroport (LFPG, EGLL…) ou de compagnie (AFR, RYR…).",
      ["Aéroport", "1re compagnie", "2e", "3e", "Départs observés"], "Source : ADSB.lol (licence ODbL 1.0), résumé quotidien du robot « Vols observés ».", ["opensky.json"],
      function (O) {
        var T = {};
        Object.keys(O.days).forEach(function (j) { var d = O.days[j]; Object.keys(d).forEach(function (ap) { var x = T[ap] = T[ap] || { dep: 0, a: {} }; x.dep += d[ap].dep || 0; Object.keys(d[ap].airl || {}).forEach(function (k) { if (!/^(RCH|CNV|NAVY|IAM|GAF|FAF|AIO|PAT|RRR)/.test(k)) x.a[k] = (x.a[k] || 0) + d[ap].airl[k]; }); }); });
        return Object.keys(T).sort(function (a, b) { return T[b].dep - T[a].dep; }).map(function (k) {
          var a = T[k].a, s = Object.keys(a).sort(function (x, y) { return a[y] - a[x]; });
          return [k].concat([0, 1, 2].map(function (i) { return s[i] ? s[i] + " (" + nb(a[s[i]]) + ")" : "–"; })).concat([nb(T[k].dep)]);
        });
      }, 30);
  }

  /* 7. Nouveautés : le journal des améliorations */
  function nouveautes() {
    var sec = document.querySelector('section[data-view="nouveautes"]');
    if (!sec || document.getElementById("v52-journal")) return;
    var d = cadre("nouveautes", "v52-journal", "📝 Le journal des améliorations", "Les dernières séances de travail sur le site, telles qu’elles sont notées dans le journal (les plus récentes d’abord).");
    if (!d) return;
    d.insertAdjacentHTML("beforeend", '<div class="v52j note">Chargement…</div>');
    lire("logs/ameliorations-claude.md", true).then(function (t) {
      var parts = t.split(/\n## /).slice(1).reverse().slice(0, 8);
      d.querySelector(".v52j").outerHTML = parts.map(function (p) {
        var l = p.split("\n"), titre = l.shift();
        var items = l.filter(function (x) { return /^- /.test(x); }).map(function (x) { return "<li>" + esc(x.slice(2).replace(/\*\*/g, "")) + "</li>"; }).join("");
        return "<details" + (p === parts[0] ? " open" : "") + "><summary><b>" + esc(titre) + "</b></summary><ul>" + items + "</ul></details>";
      }).join("");
    }).catch(function () { var n = d.querySelector(".v52j"); if (n) n.textContent = "Journal momentanément indisponible."; });
  }

  var F = { direct: direct, etat: etat, sources: sources, fournisseurs: fournisseurs, zone: zone, nouveautes: nouveautes };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (!F[v]) return;
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
