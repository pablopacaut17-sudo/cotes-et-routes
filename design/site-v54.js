/* Cotes & Routes : six rubriques enrichies (v54, 07/12/2026, marathon).
   Données déjà tenues à jour par les robots : osm-airports.json (OpenStreetMap), co2cert.json (EASA), types-all.json (OACI),
   logs/valeurs-retirees.json, news/index.json, opensky.json (ADSB.lol), routes.json, counter.json, logs/bilan.json.
   Rubriques : base, ailes, methodologie, actu, carteciel, coupdoeil. */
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
    d.id = id; d.className = "group v54"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>' + esc(titre) + '</h2>' + (note ? '<p class="note">' + esc(note) + '</p>' : "");
    place(sec, d);
    return d;
  }
  function bloc(v, id, titre, note, cols, source) {
    var d = cadre(v, id, titre, note);
    if (!d) return null;
    d.insertAdjacentHTML("beforeend",
      '<div class="controls"><input type="search" placeholder="Rechercher dans le tableau…" aria-label="Rechercher dans le tableau"></div>' +
      '<p class="note v54n">Chargement des données…</p><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9em">' +
      '<thead><tr>' + cols.map(function (h, j) { return '<th style="text-align:' + (j > 0 ? "right" : "left") + ';padding:6px;border-bottom:2px solid currentColor">' + esc(h) + '</th>'; }).join("") +
      '</tr></thead><tbody></tbody></table></div><p class="note">' + esc(source) + '</p>');
    return d;
  }
  function remplir(d, L, n0) {
    if (!L || !L.length) throw new Error("vide");
    var q = d.querySelector("input"), tb = d.querySelector("tbody"), n = d.querySelector(".v54n");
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
  function echec(d) { var n = d && d.querySelector(".v54n"); if (n) n.textContent = "Données momentanément indisponibles."; }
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
  function mois(s) { var p = String(s || "").split("-"); return p.length >= 2 ? MOIS[+p[1] - 1] + " " + p[0] : s; }

  /* 1. Base : équipements des aéroports (OpenStreetMap) */
  function base() {
    tableau("base", "v54-osm", "🏗️ Les équipements des aéroports, recensés dans OpenStreetMap",
      "Ce que les contributeurs d’OpenStreetMap ont cartographié dans chaque grand aéroport : portes d’embarquement, postes de stationnement des avions, passerelles, terminaux, voies de circulation, lieux où manger, boutiques, hôtels et bornes de recharge. Un chiffre bas peut aussi vouloir dire « pas encore cartographié ».",
      ["Aéroport", "Portes", "Postes avions", "Passerelles", "Terminaux", "Voies de circulation", "Restauration", "Boutiques", "Hôtels", "Bornes de recharge"],
      "Source : © contributeurs OpenStreetMap (licence ODbL), via Overpass ; robot « Équipements des aéroports ».", ["osm-airports.json", "routes.json"],
      function (O, R) {
        return Object.keys(O.airports).map(function (k) { return [k, O.airports[k].c || {}]; }).sort(function (a, b) { return (b[1].gate || 0) + (b[1].stand || 0) - (a[1].gate || 0) - (a[1].stand || 0); })
          .map(function (x) { var c = x[1], a = R.airports[x[0]]; return [(a ? a[1] + " – " + a[0] : x[0]) + " (" + x[0] + ")", nb(c.gate), nb(c.stand), nb(c.jetbridge), nb(c.terminal), nb(c.taxiway), nb((c.restaurant || 0) + (c.fastfood || 0) + (c.cafe || 0) + (c.bar || 0)), nb(c.shop), nb(c.hotel), nb(c.charging)]; });
      }, 30);
  }

  /* 2. Ailes, fuselages et cabines : efficacité CO2 certifiée */
  function ailes() {
    tableau("ailes", "v54-co2", "🌱 Efficacité CO₂ certifiée de chaque avion (norme OACI)",
      "Depuis 2020, chaque nouvel avion est certifié selon la norme CO₂ de l’OACI : sa « valeur métrique » (kg de carburant par km, rapportée à la taille de la cabine) doit rester sous une limite qui dépend de sa masse. Plus le pourcentage est bas, plus l’avion fait mieux que la limite.",
      ["Avion", "Versions certifiées", "Masse max. au décollage", "Valeur métrique", "Par rapport à la limite", "Motoristes"],
      "Source : EASA, base des émissions de CO₂ des avions (norme OACI, annexe 16 vol. III), données publiques ; robot « Données ouvertes ». Noms : OACI, document 8643.", ["co2cert.json", "types-all.json"],
      function (K, T) {
        return Object.keys(K.types).map(function (c) { return [c, K.types[c]]; }).sort(function (a, b) { return a[1].pct_min - b[1].pct_min; }).map(function (x) {
          var t = x[1], n = (T.types[x[0]] || [])[0];
          return [(n ? n[0].charAt(0) + n[0].slice(1).toLowerCase() + " " + n[1] : x[0]) + " (" + x[0] + ")", nb(t.nb), t.mtom_max ? nb(t.mtom_max / 1000, 1) + " t" : "–", nb(t.mv_min, 3) + (t.mv_max !== t.mv_min ? " à " + nb(t.mv_max, 3) : ""), nb(t.pct_min, 1) + (t.pct_max && t.pct_max !== t.pct_min ? " à " + nb(t.pct_max, 1) : "") + " %", (t.engines || []).join(", ")];
        });
      }, 40);
  }

  /* 3. Méthodologie : les valeurs écartées par le vérificateur */
  function methodologie() {
    tableau("methodologie", "v54-verif", "🧹 Les valeurs écartées par le vérificateur",
      "Deux fois par jour, un robot relit les fichiers et retire les valeurs impossibles (piste de 3 m de large, altitude aberrante, date dans le futur, passagers isolés hors de proportion). Voici chacune d’elles, avec la raison. Tapez un code ou une raison.",
      ["Fichier", "Élément", "Champ", "Valeur retirée", "Raison", "Date"], "Source : robot « Vérificateur des valeurs » (data/logs/valeurs-retirees.json).", ["logs/valeurs-retirees.json"],
      function (V) {
        return (V.valeurs || []).map(function (v) { return [String(v.fichier).replace("data/", ""), v.cle, v.champ, (typeof v.valeur === "number" && isFinite(v.valeur) ? nb(v.valeur) : (v.valeur == null || v.valeur === "" ? "—" : String(v.valeur))), v.raison, (v.date || "").split("-").reverse().join("/")]; });
      }, 20);
  }

  /* 4. Actualité : l'archive année par année */
  function actu() {
    tableau("actu", "v54-arch", "🗞️ L’archive de l’actualité, année par année",
      "Nombre d’articles rangés dans l’archive pour chaque année, nombre de mois couverts et mois le plus fourni.",
      ["Année", "Articles", "Mois couverts", "Mois le plus fourni"], "Source : index de l’ancienne archive d’actualité (totaux seulement, arrêtée le 20/12/2026) ; les articles se lisent chez chaque journal.", ["news/index.json"],
      function (N) {
        var A = {};
        Object.keys(N.months || {}).forEach(function (m) { var a = A[m.slice(0, 4)] = A[m.slice(0, 4)] || { n: 0, m: 0, top: m }; a.n += N.months[m]; a.m++; if (N.months[m] > N.months[a.top]) a.top = m; });
        return Object.keys(A).sort().reverse().map(function (y) { var a = A[y]; return [y, nb(a.n), nb(a.m), mois(a.top) + " (" + nb(N.months[a.top]) + ")"]; });
      }, 30);
  }

  /* 5. Carte du ciel : avions en vol relevé par relevé */
  function carteciel() {
    tableau("carteciel", "v54-rel", "📡 Avions en vol, relevé par relevé",
      "Les relevés archivés du nombre d’avions en vol dans le monde, avec les trois pays d’immatriculation les plus représentés à chaque fois.",
      ["Relevé (heure de Paris)", "Avions en vol", "Pays en tête"], "Source : ADSB.lol (licence ODbL 1.0) ; robot « Vols observés ».", ["opensky.json"],
      function (O) {
        return (O.airborne || []).slice().reverse().map(function (a) {
          var c = a.countries || {}, t = Object.keys(c).sort(function (x, y) { return c[y] - c[x]; }).slice(0, 3);
          return [new Date(a.time * 1000).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }), nb(a.total), t.map(function (k) { return k + " " + nb(c[k]); }).join(", ")];
        });
      }, 24);
  }

  /* 6. Coup d'œil : le monde aérien en chiffres */
  function coupdoeil() {
    tableau("coupdoeil", "v54-chiffres", "🔢 Le réseau aérien mondial en chiffres",
      "Calculés à chaque visite à partir des fichiers tenus à jour par les robots.",
      ["Chiffre", "Valeur", "D’après"], "Sources : airline-route-data, ADSB.lol (ODbL), compteur du site.", ["routes.json", "opensky.json", "counter.json", "logs/bilan.json"],
      function (R, O, K, B) {
        var nl = 0, km = 0, pays = {}, vu = {};
        Object.keys(R.routes).forEach(function (o) { var a = R.airports[o]; if (a) pays[a[2]] = 1; R.routes[o].forEach(function (x) { var p = x.split(","), k = [o, p[0]].sort().join("-"); if (!vu[k]) { vu[k] = 1; nl++; km += +p[1]; } }); });
        var der = O.airborne[O.airborne.length - 1], r = (B && B.records) || {};
        return [["Aéroports à vols réguliers", nb(Object.keys(R.routes).length), "lignes publiées"], ["Lignes régulières sans escale", nb(nl), "lignes publiées"],
          ["Longueur moyenne d’une ligne", nb(km / nl) + " km", "lignes publiées"], ["Compagnies", nb(R.carriers.length), "lignes publiées"], ["Pays et territoires desservis", nb(Object.keys(pays).length), "lignes publiées"],
          ["Avions en vol au dernier relevé", nb(der.total), "ADSB.lol"], ["Record d’avions en vol suivis", r.avions_en_vol ? nb(r.avions_en_vol.v) + " (" + r.avions_en_vol.date.split("-").reverse().join("/") + ")" : "–", "bilan quotidien"],
          ["Données rassemblées par le site", nb(K.total), "compteur"]];
      }, 20);
  }

  var F = { base: base, ailes: ailes, methodologie: methodologie, actu: actu, carteciel: carteciel, coupdoeil: coupdoeil };
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (!F[v]) return;
    [300, 1500, 4000, 9000].forEach(function (t) { setTimeout(function () { try { F[v](); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
