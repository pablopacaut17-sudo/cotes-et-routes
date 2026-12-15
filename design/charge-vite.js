/* Cotes & Routes – chargement à la demande (15/12/2026, demande de Pablo : « vitesse, priorité absolue côté visiteur »).
   Avant : l'accueil téléchargeait ≈ 9 Mo (compressés) de données dont il ne se sert pas (opensky.json, actualité du mois,
   flights/stats.json, wikidata.json, routes.json…), parce que chaque rubrique lance ses lectures au démarrage.
   Maintenant : tant que le visiteur reste sur l'accueil sans rien taper, les lectures de données des autres rubriques
   sont MISES EN ATTENTE (pas annulées). Elles partent toutes, sans rien perdre :
     - dès qu'on ouvre une autre rubrique ou une fiche (lien, menu, adresse #…, bouton Retour),
     - à la première frappe dans un champ (recherche universelle et filtres), à l'envoi d'un formulaire,
     - au premier clic sur un bouton de l'accueil (micro, onglets…), sauf Menu et Mode nuit.
   La rubrique affichée est servie d'abord (fichiers listés dans PRIO), les autres juste après.
   Pendant qu'il reste des lectures en cours, une fine barre « Chargement des données… » s'affiche en haut de l'écran.
   Ce fichier doit rester le PREMIER script de index.html. */
(function () {
  "use strict";
  if (!window.fetch || window.CRVite || /[?&]vite=0/.test(location.search)) return;
  var F = window.fetch.bind(window);
  // Fichiers que l'accueil utilise lui-même (petits) : jamais retenus.
  var ACCUEIL = /data\/(counter|calendrier-histoire|faq\/verifiees|archive-config|officiel\/wikidata-plus|langue[^/]*)\.json|\/design\/|\/icones\/|manifest/;
  // Données retenues : tout le dossier data/ du site et les archives publiques des dépôts de Pablo.
  var DONNEE = /(^|\/)data\/|raw\.githubusercontent\.com\/pablopacaut17-sudo\/|pablopacaut17-sudo\.github\.io\/cotes-et-routes-|\/(index-vols|horaires|indicatifs)\//;
  // Fichiers à servir en premier selon la rubrique ouverte (les autres partent 1,2 s plus tard).
  var PRIO = {
    actu: /cotes-et-routes-actualite|data\/news\//,
    ciel: /opensky|trafic\//, direct: /opensky|trafic\//, vols: /flights\//, archives: /index-vols|flights\//,
    reseau: /routes\.json|airports/, compagnies: /routes\.json|wikidata|airports/, aeroports: /airports|wikidata|routes/,
    accidents: /accidents|ntsb/, faq: /data\/faq\//, economie: /eurostat|officiel\/(bourse|carburant)|fx\.json|fuel/,
    europe: /eurostat|eurocontrol|retards-europe/, meteo: /weather|climate|sigmet|metar/
  };
  var attente = [], libre = false, enCours = 0, barre = null;

  function vue() {
    var h = (location.hash || "").replace(/^#/, "");
    return h.split(/[?&=]/)[0] || "accueil";
  }
  function surAccueil() { return vue() === "accueil"; }

  function majBarre() {
    if (!document.body) return;
    if (!barre) {
      barre = document.createElement("div");
      barre.id = "crVite";
      barre.setAttribute("role", "status");
      barre.setAttribute("aria-live", "polite");
      barre.innerHTML = '<span></span><b>Chargement des données…</b>';
      document.body.appendChild(barre);
    }
    var actif = enCours > 0 && libre && !surAccueil();
    barre.className = actif ? "on" : "";
    document.documentElement.toggleAttribute("aria-busy", actif);
  }

  function lancer(o) {
    enCours++; majBarre();
    var p = F(o.input, o.init);
    p.then(function () { }, function () { }).then(function () { enCours--; setTimeout(majBarre, 150); });
    p.then(o.ok, o.ko);
    return p.then(function () { }, function () { });
  }
  // Une recherche tapée avant l'arrivée des données est relancée une fois les données lues (rien ne manque à la réponse).
  function relancer() {
    try {
      var v = (location.hash || "").replace(/^#/, "").split(/[?&=]/)[0];
      if (v !== "recherche") return;
      var c = ["gq3", "gq2", "gq"].map(function (i) { return document.getElementById(i); }).filter(function (x) { return x && x.value.trim().length > 1; })[0];
      if (c) c.dispatchEvent(new Event("input", { bubbles: true }));
    } catch (e) { }
  }

  function liberer(raison) {
    if (libre) return;
    libre = true;
    window.CRVite.raison = raison;
    var v = vue(), re = PRIO[v];
    var tout = attente; attente = [];
    var d = [], r = [];
    tout.forEach(function (o) { (re && re.test(o.url) ? d : r).push(o); });
    if (!re) { d = tout; r = []; }
    var p1 = Promise.all(d.map(lancer));
    var p2 = new Promise(function (ok) { if (!r.length) return ok(); setTimeout(function () { Promise.all(r.map(lancer)).then(ok); }, 1200); });
    if (tout.length) Promise.all([p1, p2]).then(function () { setTimeout(relancer, 700); });
    majBarre();
  }

  // Fichiers attendus mais pas encore produits par leurs robots (404 relevés par le robot de contrôle le 15/12/2026) :
  // réponse « absent » immédiate, sans requête. Quand un robot produit enfin l'un d'eux, l'enlever de cette liste.
  var ABSENTS = /data\/officiel\/(aeroports-au|boeing|caracteristiques-faa|co2-vols|collisions-faune|ets-compagnies|inde|lignes-officielles|mouvements-ca|ponctualite-europe|popularite-historique|types-oaci)\.json/;

  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || String(input);
    if (ABSENTS.test(url) && typeof Response === "function") return Promise.resolve(new Response("null", { status: 404, statusText: "Fichier pas encore produit" }));
    if (libre || !DONNEE.test(url) || ACCUEIL.test(url) || !surAccueil()) {
      if (!libre && DONNEE.test(url) && !ACCUEIL.test(url) && !surAccueil()) liberer("rubrique");
      if (libre && DONNEE.test(url)) {
        enCours++; majBarre();
        var p = F(input, init);
        p.then(function () { }, function () { }).then(function () { enCours--; setTimeout(majBarre, 150); });
        return p;
      }
      return F(input, init);
    }
    return new Promise(function (ok, ko) { attente.push({ input: input, init: init, url: url, ok: ok, ko: ko }); });
  };

  window.CRVite = { liberer: liberer, enAttente: function () { return attente.length; }, libre: function () { return libre; } };

  // Déclencheurs
  function siAutreVue() { if (!surAccueil()) liberer("navigation " + vue()); }
  window.addEventListener("hashchange", siAutreVue);
  window.addEventListener("popstate", siAutreVue);
  ["pushState", "replaceState"].forEach(function (m) {
    var o = history[m];
    if (!o) return;
    history[m] = function () { var x = o.apply(this, arguments); try { siAutreVue(); } catch (e) { } return x; };
  });
  ["keydown", "input", "submit", "paste"].forEach(function (t) {
    document.addEventListener(t, function (e) { if (e.isTrusted) liberer("frappe-" + t); }, true);
  });
  document.addEventListener("click", function (e) {
    if (!e.isTrusted) return;
    var b = e.target && e.target.closest && e.target.closest("button,[role=button],select,summary,input");
    if (!b) return;
    if (/^(themeBtn|menuBtn)$/.test(b.id || "") || /mode (nuit|jour)|^menu$/i.test((b.textContent || "").trim())) return;
    liberer("clic");
  }, true);
  document.addEventListener("focusin", function (e) {
    if (!e.isTrusted) return;
    var t = e.target;
    if (t && t.matches && t.matches('input[type=search],input#gq,input#gq2,input#gq3,input[name=q]')) liberer("frappe");
  }, true);

  // Barre de chargement (fine, en haut ; respecte « réduire les animations »)
  var st = document.createElement("style");
  st.textContent = "#crVite{position:fixed;left:0;right:0;top:0;z-index:99999;height:0;overflow:hidden;pointer-events:none;font:600 13px/1 system-ui,sans-serif}" +
    "#crVite.on{height:auto}#crVite span{display:block;height:3px;background:linear-gradient(90deg,transparent,#0a7cff,transparent);background-size:40% 100%;background-repeat:no-repeat;animation:crV 1.1s linear infinite}" +
    "#crVite b{display:inline-block;margin:4px 8px;padding:4px 8px;border-radius:6px;background:rgba(10,30,60,.85);color:#fff;font-weight:600}" +
    "@keyframes crV{from{background-position:-40% 0}to{background-position:140% 0}}" +
    "@media (prefers-reduced-motion:reduce){#crVite span{animation:none;background:#0a7cff}}";
  (document.head || document.documentElement).appendChild(st);
  if (!surAccueil()) libre = true; // arrivée directe sur une rubrique : comportement inchangé
})();
