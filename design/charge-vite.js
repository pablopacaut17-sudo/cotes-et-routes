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
   30/12/2026 (journée « Finition et vitesse ») : les GROS fichiers de données (LOURD, ≈ 15 Mo une fois décompressés : trafic
   OpenSky du monde, statistiques des vols, Wikidata, routes, Eurostat…) ne partent plus d'office quand on arrive sur une
   rubrique (lien direct, application) ou qu'on en ouvre une : seulement ceux dont la rubrique a besoin (BESOIN), les autres
   à la première frappe, au premier clic sur un bouton, quand on fait défiler la page d'un écran, ou en ouvrant une rubrique
   qui en a besoin, ou quelques secondes après l'affichage (4 s sur téléphone, 1,5 s sur ordinateur ; jamais d'office en mode
   « économie de données ») : le premier écran arrive d'abord, rien ne manque ensuite. ?vite=0 : tout comme avant.
   Ce fichier doit rester le PREMIER script de index.html. */
(function () {
  "use strict";
  if (!window.fetch || window.CRVite || /[?&]vite=0/.test(location.search)) return;
  var F = window.fetch.bind(window);
  // Fichiers que l'accueil utilise lui-même (petits) : jamais retenus.
  var ACCUEIL = /data\/(counter|calendrier-histoire|rubriques\/compagnies-disparues|faq\/verifiees|archive-config|officiel\/wikidata-plus|langue[^/]*)\.json|\/design\/|\/icones\/|manifest/;
  // Données retenues : tout le dossier data/ du site et les archives publiques des dépôts de Pablo.
  var DONNEE = /(^|\/)data\/|raw\.githubusercontent\.com\/pablopacaut17-sudo\/|pablopacaut17-sudo\.github\.io\/cotes-et-routes-|\/(index-vols|horaires|indicatifs)\//;
  // Fichiers à servir en premier selon la rubrique ouverte (les autres partent 1,2 s plus tard).
  var PRIO = {
    actu: /data\/actualite\/|data\/news\//,
    ciel: /opensky|trafic\//, direct: /opensky|trafic\//, vols: /flights\//, archives: /index-vols|flights\//,
    reseau: /routes\.json|airports/, compagnies: /routes\.json|wikidata|airports/, aeroports: /airports|wikidata|routes/,
    accidents: /accidents|ntsb/, faq: /data\/faq\//, economie: /eurostat|officiel\/(bourse|carburant)|fx\.json|fuel/,
    europe: /eurostat|eurocontrol|retards-europe/, meteo: /weather|climate|sigmet|metar/
  };
  var LOURD = /data\/(airports|opensky|flights\/stats|wikidata|routes|eurostat|icao24-type|osm-airports|news\/index|cities|accidents\/\d{4}|types-all|faq\/\d+|officiel\/retards-europe|eurocontrol|climate|engine-emissions)\.json/;
  var BESOIN = {
    // 31/12/2026 (soir) : carte, carteciel et direct ne lisent pas opensky.json (moyennes des jours passés, pas le direct) : retiré
    ciel: /opensky/, trafic: /opensky/,
    vols: /flights\/stats/, archives: /flights\/stats/, "trajet-vol": /flights\/stats|routes/,  // 02/01/2027 (soir) : fuseaux horaires (heure locale) dans routes.json
    horaires: /flights\/stats/,
    compagnies: /routes|wikidata/, compagnie: /routes|wikidata/, cmpcie: /routes|wikidata/,
    aeroports: /routes|wikidata|osm-airports/, aeroport: /routes|wikidata|osm-airports/, cmpap: /routes|wikidata|osm-airports/,
    reseau: /routes/, lignes: /routes/, "top-lignes": /routes/,
    accidents: /accidents/, securite: /accidents/, "accidents-marquants": /accidents/, faq: /faq\//, actu: /news\//,
    economie: /eurostat|eurocontrol|retards-europe/, europe: /eurostat|eurocontrol|retards-europe/, passagers: /eurostat/, mondial: /eurostat/,
    meteo: /climate/, avions: /types-all|icao24-type|wikidata/, catalogue: /types-all|icao24-type|wikidata/, typesoaci: /types-all/,
    registre: /icao24-type|types-all/, immat: /icao24-type|types-all/
  };
  // 31/12/2026 : gros fichiers que chaque rubrique lit vraiment (essai outils/controle/essai_besoin.js : fichiers envoyés un par un,
  // rubrique qui change après) ; les questions-réponses (faq/) toutes ensemble, leur rangement changeant au fil des ajouts ;
  // « /^(?!.*opensky)/ » = tous les gros fichiers sauf ceux-là (essai du 31/12 : rubrique complète sans eux).
  var BESOIN2 = {
    compagnies: /faq\/\d/,  // 31/12/2026 (soir) : questions-réponses du bas de page (site-v30) ; opensky, flights/stats inutiles
    accidents: /routes/,
    actu: /routes/,
    aeroports: /faq\/\d/,
    "aeroports-remarquables": /faq\/\d/,
    ailes: /faq\/\d|types\-all/,
    airbus: /faq\/\d/,
    annuaire: /routes/,
    "archives-sources": /news\/index/,
    "avions-legende": /faq\/\d/,
    ballons: /faq\/\d/,
    base: /^(?!.*(opensky|wikidata|flights\/stats))/,
    carte: /routes/,
    ciel: /faq\/\d/,
    classements: /^(?!.*(opensky|wikidata|flights\/stats))/,
    cmpap: /^(?!.*opensky)/,
    cmpcie: /types\-all/,
    comparer: /routes/,
    comprendre: /faq\/\d/,
    constructeurs: /faq\/\d/,
    "controle-aerien": /faq\/\d/,
    coupdoeil: /routes|types\-all/,
    devine: /types\-all/,
    economie: /./,
    enquetes: /faq\/\d/,
    environnement: /faq\/\d/,
    europe: /routes/,
    fichepays: /eurocontrol|eurostat|faq\/\d|flights\/stats|officiel\/retards\-europe|routes|data\/airports|osm-airports|wikidata/,  // 02/01/2027 : + routes, aéroports (fiche de la France vide sans eux)
    fournisseurs: /engine\-emissions/,
    france: /routes/,
    graphiques: /routes|types\-all/,
    helicopteres: /faq\/\d/,
    immat: /faq\/\d/,
    jeux: /routes/,
    lignes: /faq\/\d|flights\/stats|osm\-airports|types\-all|wikidata/,
    lignesobs: /flights\/stats|routes|types\-all/,
    mentions: /climate/,
    metar: /faq\/\d/,
    meteo: /faq\/\d|routes/,
    "meteo-aero": /faq\/\d/,
    methodologie: /eurocontrol/,
    metiers: /faq\/\d/,
    mondial: /routes/,
    moteurs: /engine\-emissions|faq\/\d/,
    musees: /faq\/\d/,
    navigation: /faq\/\d/,
    organismes: /faq\/\d/,
    palmares: /routes/,
    partir: /routes/,
    passagers: /faq\/\d/,
    pays: /routes/,
    pionniers: /faq\/\d/,
    ponctualite: /^(?!.*(opensky|wikidata|flights\/stats))/,
    quiz: /routes/,
    records: /faq\/\d/,
    retards: /officiel\/retards\-europe/,
    robots: /routes/,
    securite: /faq\/\d/,
    technologies: /faq\/\d/,
    tendances: /flights\/stats/,
    tourisme: /^(?!.*(opensky|wikidata|flights\/stats))/,
    trajet: /routes/,
    trajets: /routes/,
    vols: /flights\/stats|types-all|routes|icao24-type|eurocontrol|faq\/\d/,  // 31/12/2026 (soir) : fichiers attendus par site-v13 (liste des aéroports du jour) ; opensky, wikidata, eurostat… inutiles
    zone: /flights\/stats|opensky/
  };
  var lourds = [], lourdLibre = false;
  // 31/12/2026 : 107 rubriques vérifiées complètes sans les gros fichiers non listés dans BESOIN / BESOIN2 au téléphone (outils/controle/essai_lourds.js : même texte
  // qu'avec ?vite=0 au bout de 13-16 s). Sur les autres, les gros fichiers partent comme avant (au bout de 4 s ou en y arrivant).
  var SANS_LOURD = /^(accidents|accidents-marquants|actu|aerodromes|aeroports|aeroports-remarquables|ailes|airbus|alertes|anim|annee2026|annuaire|annuel|apropos|archives|archives-sources|aviation-loisir|avions|avions-legende|ballons|base|bourse|calendrier|cargo|carte|carteciel|catalogue|ciel|cimetieres|classements|clubs|cmpap|cmpcie|compagnies|compagnies-disparues|comparateur|comparer|comprendre|compteur|constructeurs|contact|controle-aerien|convertisseur|coupdoeil|culture|dangers|devine|direct|dossier|economie|enquetes|environnement|espace|etat|europe|faq|fichepays|fournisseurs|france|graphiques|gros-porteurs|helicopteres|histoire|historique|horaires|immat|industrie|jeux|lexique|lignes|lignesobs|meetings|metar|meteo|meteo-aero|metiers|mon-aeroport|mondial|monespace|moteurs|musees|navigation|nouveautes|organismes|palmares|partir|passagers|photos|pionniers|pistes|plan|ponctualite|popularite|quiz|recherche|records|registre|retards|robots|securite|semaine|sources|spots|technologies|tendances|top-lignes|tourisme|trafic|trajet|trajet-vol|trajets|typesoaci|vols)$/;
  var ATTENTE_OK = /^(vols|compagnies)$/;  // 31/12/2026 (soir) : « Chargement… » sans lien avec les gros fichiers (essai : texte identique à ?vite=0)
  // 01/01/2027 : annuaire des aéroports (data/airports.json, 1 Mo) retenu lui aussi ; essai sur les 121 rubriques au téléphone
  // (texte à 15 s, ?lourd=0, avec et sans lui) : seules celles-ci changent sans lui (noms des aéroports) → il part d'office pour elles.
  var AIRPORTS = /^(accidents|actu|annuaire|coupdoeil|europe|graphiques|jeux|lignes|lignesobs|meteo|mondial|palmares|partir|pays|quiz|robots|trajets|vols|aeroport|carte|trajet-vol)$/;  // 02/01/2027 (soir) : trajet-vol nomme les aéroports de départ et d'arrivée (testeur, issue 130)
  function besoin(url) { var v = vue(), b = BESOIN[v], b2 = BESOIN2[v]; if (/data\/airports\.json/.test(url) && AIRPORTS.test(v)) return true; return !!((b && b.test(url)) || (b2 && b2.test(url))); }
  // Gros fichiers mis de côté : partent ceux de la rubrique ouverte ; tous à la première vraie action.
  function lourdsDeLaVue() {
    var garde = [];
    lourds.forEach(function (o) { if (besoin(o.url)) lancer(o); else garde.push(o); });
    lourds = garde;
  }
  function libererLourds(raison) {
    if (lourdLibre) return;
    lourdLibre = true; window.CRVite.lourds = raison;
    var t = lourds; lourds = [];
    if (t.length) Promise.all(t.map(lancer)).then(function () { setTimeout(relancer, 700); });
  }
  var attente = [], libre = false, enCours = 0, barre = null;
  // 30/12/2026 : l'accueil se réorganise au démarrage (portail « Que cherchez-vous ? » posé au-dessus du grand titre par
  // site-v62.js) : il reste invisible jusque-là (≈ 0,3 s), avec un squelette en fond, au lieu de sauter de tout son haut.
  (function () {
    var st1 = document.createElement("style");
    var sq = "linear-gradient(rgba(127,140,160,.16),rgba(127,140,160,.16))";
    st1.textContent = 'html:not(.cr-pret) section[data-view="accueil"].on:not(:has(#v62Portail)){visibility:hidden}' +
      'html:not(.cr-pret) main.wrap:has(>section[data-view="accueil"].on:not(:has(#v62Portail))){background:' + sq + ' 12px 18px/calc(100% - 24px) 52px no-repeat,' +
      sq + ' 12px 96px/calc(50% - 18px) 150px no-repeat,' + sq + ' calc(100% - 12px) 96px/calc(50% - 18px) 150px no-repeat,' +
      sq + ' 12px 258px/calc(50% - 18px) 150px no-repeat,' + sq + ' calc(100% - 12px) 258px/calc(50% - 18px) 150px no-repeat}';
    (document.head || document.documentElement).appendChild(st1);
    document.addEventListener("DOMContentLoaded", function () { setTimeout(function () { document.documentElement.classList.add("cr-pret"); }, 3000); });
  })();

  // 30/12/2026 : arrivée directe sur une rubrique (#aeroport=CDG, application, lien partagé) : l'accueil n'est plus affiché
  // une seconde avant la rubrique (saut de toute la page) ; à la place, un squelette de chargement discret.
  (function () {
    var v0 = vue();
    if (v0 === "accueil") return;
    var st0 = document.createElement("style");
    st0.id = "crArrivee";
    st0.textContent = 'section[data-view="accueil"].on{display:none!important}section[data-view].on:not(:has(.v62-ari)){visibility:hidden}main.wrap{min-height:110vh}' +
      'main.wrap::before{content:"";display:block;height:180px;margin:16px 12px;border-radius:14px;background:linear-gradient(90deg,rgba(127,140,160,.10),rgba(127,140,160,.22),rgba(127,140,160,.10));background-size:200% 100%;animation:crSq 1.2s linear infinite}' +
      '@keyframes crSq{from{background-position:200% 0}to{background-position:-200% 0}}@media (prefers-reduced-motion:reduce){main.wrap::before{animation:none}}';
    (document.head || document.documentElement).appendChild(st0);
    var fini = false;
    function retirer() { if (fini) return; fini = true; try { mo.disconnect(); } catch (e) { } if (st0.parentNode) st0.parentNode.removeChild(st0); }
    var mo = new MutationObserver(function () {
      // la rubrique n'apparaît qu'une fois son fil d'Ariane posé (site-v62), sinon tout descend d'une ligne juste après
      var on = document.querySelector('section[data-view].on:not([data-view="accueil"])');
      if (on && (on.querySelector('.v62-ari') || !window.CSS || !CSS.supports || !CSS.supports('selector(:has(*))'))) retirer();
    });
    mo.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["class"] });
    document.addEventListener("DOMContentLoaded", function () {
      if (!document.querySelector('section[data-view="' + v0 + '"]')) retirer(); // fiche par-dessus l'accueil (#avion=…)
      setTimeout(retirer, 2500);
    });
  })();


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
    var tout = [], d = [], r = [];
    attente.forEach(function (o) { if (!lourdLibre && LOURD.test(o.url) && !(re && re.test(o.url)) && !besoin(o.url) && !/^frappe|^clic/.test(raison)) lourds.push(o); else tout.push(o); });
    attente = [];
    if (/^frappe|^clic/.test(raison)) libererLourds(raison);
    tout.forEach(function (o) { (re && re.test(o.url) ? d : r).push(o); });
    if (!re) { d = tout; r = []; }
    var p1 = Promise.all(d.map(lancer));
    var p2 = new Promise(function (ok) { if (!r.length) return ok(); setTimeout(function () { Promise.all(r.map(lancer)).then(ok); }, 1200); });
    if (tout.length) Promise.all([p1, p2]).then(function () { setTimeout(relancer, 700); });
    majBarre();
  }

  // Fichiers attendus mais pas encore produits par leurs robots (404 relevés par le robot de contrôle le 15/12/2026) :
  // réponse « absent » immédiate, sans requête. Quand un robot produit enfin l'un d'eux, l'enlever de cette liste.
  var ABSENTS = /data\/officiel\/(aeroports-au|boeing|co2-vols|collisions-faune|ets-compagnies|inde|lignes-officielles|mouvements-ca|ponctualite-europe|types-oaci)\.json/;

  // 02/01/2027 (robot explorateur : 404 data/registres/fr.json et data/immat/FH.json sur toutes les rubriques) : les registres
  // nationaux ouverts n'existent que pour br, ca, ie et us/ ; l'annuaire data/immat/ n'a que les fichiers listés dans son
  // index.json (tenu à jour par le robot immat-vus.yml). Un fichier hors de ces listes reçoit « absent » sans requête.
  var REG_ABSENT = /data\/registres\/(?!(?:br|ca|ie)\.json|us\/)[^\/?#]+\.json/, IMM_RE = /data\/immat\/([A-Za-z0-9_]{2})\.json(?:[?#]|$)/, immIdx = null;
  function absent() { return new Response("null", { status: 404, statusText: "Fichier absent" }); }
  function indexImmat() {
    if (!immIdx) immIdx = F("data/immat/index.json").then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { return d && d.fichiers && d.fichiers.length ? new Set(d.fichiers) : null; }, function () { return null; });
    return immIdx;
  }
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || String(input);
    if (typeof Response === "function" && REG_ABSENT.test(url)) return Promise.resolve(absent());
    var mi = typeof Response === "function" && typeof Set === "function" && url.match(IMM_RE);
    if (mi) return indexImmat().then(function (S) { return S && !S.has(mi[1]) ? absent() : suite(input, init, url); });
    return suite(input, init, url);
  };
  function suite(input, init, url) {
    if (ABSENTS.test(url) && typeof Response === "function") return Promise.resolve(new Response("null", { status: 404, statusText: "Fichier pas encore produit" }));
    if (!lourdLibre && libre && LOURD.test(url) && !besoin(url)) return new Promise(function (ok, ko) { lourds.push({ input: input, init: init, url: url, ok: ok, ko: ko }); });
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
  }

  window.CRVite = { liberer: liberer, libererLourds: libererLourds, occupe: function () { return enCours; }, lourdsEnAttente: function () { return lourds.length; },
    // essais (outils/controle/essai_besoin.js) : liste des gros fichiers retenus, et envoi d'un seul d'entre eux
    lourdsListe: function () { return lourds.map(function (o) { return o.url; }); },
    lancerUn: function (u) { var g = []; lourds.forEach(function (o) { if (o.url === u) lancer(o); else g.push(o); }); lourds = g; }, enAttente: function () { return attente.length; }, libre: function () { return libre; } };

  // Déclencheurs
  function siAutreVue() {
    if (!surAccueil()) {
      liberer("navigation " + vue()); lourdsDeLaVue();
      if (libre && !SANS_LOURD.test(vue()) && lourds.length) setTimeout(function () { libererLourds("navigation " + vue()); }, 400);
    }
  }
  window.addEventListener("hashchange", siAutreVue);
  window.addEventListener("popstate", siAutreVue);
  ["pushState", "replaceState"].forEach(function (m) {
    var o = history[m];
    if (!o) return;
    history[m] = function () { var x = o.apply(this, arguments); try { siAutreVue(); } catch (e) { } return x; };
  });
  ["keydown", "input", "submit", "paste"].forEach(function (t) {
    document.addEventListener(t, function (e) { if (e.isTrusted) { liberer("frappe-" + t); libererLourds("frappe-" + t); } }, true);
  });
  document.addEventListener("click", function (e) {
    if (!e.isTrusted) return;
    var b = e.target && e.target.closest && e.target.closest("button,[role=button],select,summary,input");
    if (!b) return;
    if (/^(themeBtn|menuBtn)$/.test(b.id || "") || /mode (nuit|jour)|^menu$/i.test((b.textContent || "").trim())) return;
    liberer("clic"); libererLourds("clic");
  }, true);
  (function () {
    var c = navigator.connection || {}, tel = window.matchMedia && matchMedia("(pointer:coarse)").matches;
    if (c.saveData) return;
    var ms = tel || /(^|-)(2g|3g)$/.test(c.effectiveType || "") ? 4000 : 1500;
    // 31/12/2026 (robot controle-vitesse : 24 à 27 Mo téléchargés sur CHAQUE rubrique au téléphone) : sur téléphone, les gros
    // fichiers ne partent plus d'office au bout de 4 s sur les rubriques vérifiées complètes sans eux (SANS_LOURD : essai
    // outils/controle/essai_lourds.js, même texte qu'avec ?vite=0), sauf si la rubrique attend encore quelque chose
    // (« Chargement… », squelette) ; sinon au premier geste (défilement, clic, frappe) comme avant. Ailleurs : inchangé.
    function attend() {
      var sec = document.querySelector('section[data-view].on') || document.querySelector('section[data-view]:not([hidden])');
      if (!sec) return true;
      if (sec.querySelector('.v26-sk,.sk,.skeleton,[aria-busy="true"]')) return true;
      return /chargement|patientez|lecture des donn/i.test((sec.innerText || '').slice(0, 6000));
    }
    function essai(n) {
      if (lourdLibre || !lourds.length) return;
      if (/[?&]lourd=0/.test(location.search)) return;  // essais : jamais d'office
      // 02/01/2027 (robot controle-vitesse : 22 à 28 Mo sur chaque rubrique À L'ORDINATEUR) : même règle que sur téléphone
      // (rubriques vérifiées complètes sans les gros fichiers à 1 280 px : outils/controle/essai_lourds.js) ; ils partent au premier geste.
      if (!SANS_LOURD.test(vue())) return libererLourds("attente");
      // 31/12/2026 (soir) : « Chargement des archives de vols… » restait affiché ≈ 8 s sur #vols (fichier propre à la rubrique, pas
      // un gros fichier) → tout partait à 4 s (31 Mo). On laisse maintenant 10 s de plus à la rubrique avant de tout envoyer.
      // Seulement sur les rubriques vérifiées (ATTENTE_OK) : ailleurs, « Chargement… » peut venir d'un gros fichier retenu.
      if (attend()) return ATTENTE_OK.test(vue()) && n < 4 ? setTimeout(function () { essai(n + 1); }, 2500) : libererLourds("attente");
      if (n < 6) setTimeout(function () { essai(n + 1); }, 2500);
    }
    function plusTard() { setTimeout(function () { if (!surAccueil()) essai(0); else window.addEventListener("hashchange", function h() { window.removeEventListener("hashchange", h); setTimeout(function () { essai(0); }, ms); }); }, ms); }
    if (document.readyState === "complete") plusTard(); else window.addEventListener("load", plusTard);
  })();
  window.addEventListener("scroll", function () { if (window.scrollY > (window.innerHeight || 700)) { liberer("defilement"); libererLourds("defilement"); } }, { passive: true });
  document.addEventListener("focusin", function (e) {
    if (!e.isTrusted) return;
    var t = e.target;
    if (t && t.matches && t.matches('input[type=search],input#gq,input#gq2,input#gq3,input[name=q]')) { liberer("frappe"); libererLourds("frappe"); }
  }, true);

  // Barre de chargement (fine, en haut ; respecte « réduire les animations »)
  var st = document.createElement("style");
  st.textContent = "#crVite{position:fixed;left:0;right:0;top:0;z-index:99999;height:0;overflow:hidden;pointer-events:none;font:600 13px/1 system-ui,sans-serif}" +
    "#crVite.on{height:auto}#crVite span{display:block;height:3px;background:linear-gradient(90deg,transparent,#0a7cff,transparent);background-size:40% 100%;background-repeat:no-repeat;animation:crV 1.1s linear infinite}" +
    "#crVite b{display:inline-block;margin:4px 8px;padding:4px 8px;border-radius:6px;background:rgba(10,30,60,.85);color:#fff;font-weight:600}" +
    "@keyframes crV{from{background-position:-40% 0}to{background-position:140% 0}}" +
    "@media (prefers-reduced-motion:reduce){#crVite span{animation:none;background:#0a7cff}}" +
    "main.wrap{min-height:100vh}"; // le pied de page n'apparaît jamais une fraction de seconde au milieu de l'écran
  (document.head || document.documentElement).appendChild(st);
  if (!surAccueil()) libre = true; // arrivée directe sur une rubrique : comportement inchangé
})();
