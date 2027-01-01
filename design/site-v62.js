/* Cotes & Routes – v62 : NAVIGATION CLAIRE (demande de Pablo du 14/12/2026 : « savoir où est chaque information en quelques
   secondes, sans chercher ; très fluide », lecture surtout sur téléphone). Couche ajoutée par-dessus l'existant : aucune
   rubrique ni donnée supprimée, tout reste accessible (la liste complète A → Z de l'ancien menu reste ouverte d'un toucher).
   1. Accueil : grande recherche en haut, 8 grandes entrées par besoin (Vols et carte en direct, Avions, Aéroports, Compagnies,
      Accidents et sécurité, Archives et chiffres, Actualité, Encyclopédie) + « Le site », « Reprendre où j'en étais »
      (rubrique et position de lecture gardées sur l'appareil) et « Les plus consultés ».
   2. Menu à deux niveaux (bouton « Menu », onglet « Rubriques » de la barre du bas, barre du haut sur ordinateur) :
      niveau 1 = les familles, niveau 2 = l'essentiel de la famille (avec, pour les fonctions qui passent par la recherche,
      un champ prêt à remplir : immatriculation, numéro de vol, aéroport…) puis toutes ses rubriques.
      Le bouton retour du téléphone ferme le menu ; « Trouver une rubrique » filtre les 114 rubriques en direct.
   3. Fil d'Ariane aligné sur ces familles, bouton « ← Retour » fiable (revient à la page précédente du site, sinon à l'accueil).
   4. Accueil plus court sur téléphone : tableau du jour en 2 colonnes, blocs secondaires repliables.
   Les familles sont définies une seule fois ci-dessous (FAM) : toute nouvelle rubrique non rangée tombe dans « Le site ». */
(function () {
  'use strict';
  if (window.CR_V62) return; window.CR_V62 = 1;
  var $ = function (id) { return document.getElementById(id); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ').trim(); }
  function L(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem('cr_v62_' + k)); localStorage.setItem('cr_v62_' + k, JSON.stringify(v)); } catch (e) { return null; } }

  /* Icônes dessinées (traits, 24 × 24) */
  var IC = {
    direct: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/>',
    avions: '<path fill="currentColor" stroke="none" d="M12 2c.8 0 1.5.9 1.5 2.2V9l7.5 4.5V16l-7.5-2.2v4.4l2 1.5V21L12 20l-3.5 1v-1.3l2-1.5v-4.4L3 16v-2.5L10.5 9V4.2C10.5 2.9 11.2 2 12 2z"/>',
    aeroports: '<path d="M9 21V11h6v10M6.5 11h11L16 6H8zM12 6V3M4 21h16"/>',
    compagnies: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.5"/>',
    securite: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    archives: '<path d="M3 4h18v4H3zM5 8v12h14V8M10 12h4"/>',
    actu: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4"/>',
    encyclo: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7M8 11h5"/>',
    site: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    loupe: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    retour: '<path d="M15 18l-6-6 6-6"/>',
    fleche: '<path d="M9 6l6 6-6 6"/>',
    fermer: '<path d="M6 6l12 12M18 6L6 18"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    horloge: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    etoile: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'
  };
  function svg(k, cl) { return '<svg class="' + (cl || 'v62-ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[k] || '') + '</svg>'; }

  /* Familles. ess : l'essentiel, dans l'ordre.
     ['v', rubrique, libellé, précision]            → ouvre la rubrique
     ['b', rubrique, sélecteur, libellé, précision] → ouvre la rubrique et descend jusqu'au bloc
     ['s', préfixe, libellé, précision, exemple]    → champ à remplir, envoyé à la recherche universelle */
  var FAM = [
    { id: 'direct', t: 'Vols et carte en direct', c: 'Direct', d: 'Carte du ciel, vols du jour, horaires et trajet d’un vol', col: '#C2187A',
      ess: [['v', 'carteciel', 'Carte du ciel en direct', 'Tous les avions en vol, urgences, géants'],
            ['v', 'alertes', 'Alertes : A380, avions rares', 'Prévenez-moi quand ils passent près de moi'],
            ['v', 'vols', 'Vols du jour d’un aéroport', 'Départs et arrivées : CDG, Orly, Nice…'],
            ['v', 'trajet-vol', 'Trajet détaillé d’un vol', 'Carte, cap, altitude, vitesse, rejeu'],
            ['s', 'vol ', 'Horaires d’un vol', 'Tapez un numéro de vol', 'AF1234'],
            ['v', 'direct', 'Trafic en direct autour de vous', 'Les avions au-dessus de vous'],
            ['v', 'ciel', 'Le ciel en ce moment', 'Urgences déclarées, A380 en vol, ISS'],
            ['v', 'ponctualite', 'Ponctualité et retards', 'Les retards par aéroport et compagnie']],
      all: ['trajet-vol', 'carteciel', 'vols', 'horaires', 'direct', 'ciel', 'ponctualite', 'retards', 'partir', 'lignesobs', 'lignes', 'anim', 'tendances', 'carte', 'trajet', 'trajets'] },
    { id: 'avions', t: 'Avions', c: 'Avions', d: 'Un avion par immatriculation, fiches A320, 787…, photos', col: '#1B6FD1',
      ess: [['s', '', 'Un avion et l’historique de ses vols', 'Tapez une immatriculation', 'F-GKXA'],
            ['s', '', 'Fiche d’un type d’avion', 'Tapez un modèle', 'A320'],
            ['v', 'avions', 'Base de données des avions', 'Toutes les fiches, cotées au mètre près'],
            ['v', 'comparateur', 'Comparer deux avions à l’échelle', 'Silhouettes superposées'],
            ['v', 'photos', 'Photos des avions', 'Photos libres de droits'],
            ['v', 'vieavion', 'La vie d’un avion', 'Livraison, compagnies successives, retraite']],
      all: ['immat', 'avions', 'catalogue', 'typesoaci', 'comparateur', 'photos', 'vieavion', 'registre', 'moteurs', 'ailes', 'records', 'cargo', 'popularite', 'avions-legende', 'helicopteres', 'aviation-loisir', 'ballons', 'technologies', 'cimetieres', 'devine'] },
    { id: 'aeroports', t: 'Aéroports', c: 'Aéroports', d: 'Fiche d’un aéroport, météo, pistes, spotting', col: '#0E8F7E',
      ess: [['v', 'mon-aeroport', 'Mon aéroport', 'Tout votre aéroport d’un coup d’œil'],
            ['s', '', 'Fiche d’un aéroport', 'Tapez un code ou une ville', 'CDG'],
            ['v', 'meteo', 'Météo des aéroports', 'Le temps maintenant et les prévisions'],
            ['v', 'metar', 'Décoder un METAR ou un TAF', 'Message météo en clair'],
            ['v', 'spots', 'Où faire du spotting', 'Les meilleurs endroits pour photographier'],
            ['v', 'pistes', 'Pistes en service', 'Quelle piste est utilisée'],
            ['v', 'annuaire', 'Annuaire mondial des aéroports', 'Plus de 4 000 aéroports, pistes, fréquences']],
      all: ['mon-aeroport', 'alertes', 'aeroport', 'meteo', 'metar', 'spots', 'pistes', 'annuaire', 'aeroports', 'base', 'cmpap', 'zone', 'europe', 'france', 'aerodromes', 'navigation', 'aeroports-remarquables', 'economie', 'clubs'] },
    { id: 'compagnies', t: 'Compagnies et industrie', c: 'Compagnies', d: 'Fiche d’une compagnie, flotte, lignes, constructeurs', col: '#7A5AE0',
      ess: [['s', '', 'Fiche d’une compagnie', 'Tapez une compagnie', 'Air France'],
            ['s', 'destinations ', 'Les destinations d’une compagnie', 'Carte de ses lignes', 'Transavia'],
            ['v', 'compagnies', 'Toutes les compagnies aériennes', 'Flottes, alliances, histoire'],
            ['v', 'cmpcie', 'Comparer des compagnies', 'Côte à côte'],
            ['v', 'constructeurs', 'Constructeurs d’avions', 'Airbus, Boeing, Embraer…'],
            ['v', 'compagnies-disparues', 'Compagnies disparues', 'Plus de 2 000 compagnies de légende']],
      all: ['compagnie', 'compagnies', 'cmpcie', 'compagnies-disparues', 'constructeurs', 'airbus', 'fournisseurs', 'industrie', 'bourse'] },
    { id: 'securite', t: 'Accidents et sécurité', c: 'Sécurité', d: 'Accidents récents, enquêtes, dangers en vol', col: '#D0452B',
      ess: [['v', 'accidents', 'Les accidents, du plus récent au plus ancien', 'Avec la recherche par vol ou par lieu'],
            ['v', 'enquetes', 'Enquêtes d’accidents', 'Rapports des bureaux d’enquête'],
            ['v', 'accidents-marquants', 'Accidents qui ont changé l’aviation', 'Ce qu’on en a appris'],
            ['v', 'securite', 'Sécurité aérienne en chiffres', 'Risque, évolution, comparaisons'],
            ['v', 'dangers', 'Dangers en vol', 'Phénomènes dangereux, cendres, météo spatiale']],
      all: ['accidents', 'enquetes', 'accidents-marquants', 'securite', 'dangers', 'environnement'] },
    { id: 'archives', t: 'Archives et chiffres', c: 'Archives', d: 'Vols d’un jour passé, rejeu, trafic et classements', col: '#8A6A12',
      ess: [['v', 'archives', 'Archives de tout le site', 'Bourse, météo, direct… à une date passée ; vols depuis 2023'],
            ['v', 'trajet-vol', 'Trajet détaillé d’un vol', 'Cap, altitude, vitesse, rejeu, depuis 2023'],
            ['v', 'historique', 'Historique et archives du site', 'Ce qui a été relevé jour après jour'],
            ['v', 'trafic', 'Trafic mondial', 'Passagers et vols, année par année'],
            ['v', 'classements', 'Les grands classements', 'Aéroports, compagnies, lignes'],
            ['v', 'annuel', 'Les chiffres de chaque année', 'Une année en un coup d’œil']],
      all: ['archives', 'premieres-fois', 'voyageurs', 'historique', 'trafic', 'mondial', 'classements', 'palmares', 'annuel', 'annee2026', 'coupdoeil', 'graphiques', 'comparer', 'pays', 'fichepays', 'tourisme'] },
    { id: 'actu', t: 'Actualité', c: 'Actualité', d: 'Nouvelles du jour, la semaine, calendrier, salons', col: '#E0731B',
      ess: [['v', 'actu', 'L’actualité de l’aviation', 'Les dernières nouvelles, mises à jour sans cesse'],
            ['v', 'archives-sources', 'Archives des sources 2000-2026', 'Articles recensés par année, liens vers les archives de chaque journal'],
            ['v', 'semaine', 'La semaine de l’aviation', 'Le résumé des 7 derniers jours'],
            ['v', 'calendrier', 'Calendrier de l’aviation', 'Dates à venir'],
            ['v', 'registre', 'Nouveaux avions et flottes', 'Avions immatriculés récemment'],
            ['v', 'meetings', 'Meetings et salons aériens', 'Où et quand']],
      all: ['actu', 'archives-sources', 'semaine', 'calendrier', 'registre', 'meetings'] },
    { id: 'encyclo', t: 'Encyclopédie', c: 'Encyclopédie', d: 'Questions-réponses, lexique, histoire, quiz', col: '#2E7D32',
      ess: [['v', 'faq', 'Questions-réponses', 'Plus de 1 300 réponses vérifiées'],
            ['v', 'lexique', 'Lexique de l’aviation', 'ETOPS, METAR, squawk…'],
            ['v', 'comprendre', 'Comment vole un avion', 'Expliqué simplement'],
            ['v', 'histoire', 'Histoire de l’aviation commerciale', 'Des pionniers à aujourd’hui'],
            ['v', 'quiz', 'Quiz et jeux', 'Testez vos connaissances'],
            ['v', 'metiers', 'Métiers et formations', 'Pilote, contrôleur, mécanicien…']],
      all: ['faq', 'lexique', 'comprendre', 'histoire', 'pionniers', 'quiz', 'jeux', 'metiers', 'passagers', 'controle-aerien', 'meteo-aero', 'organismes', 'musees', 'espace', 'culture', 'convertisseur'] },
    { id: 'site', t: 'Le site', c: 'Le site', d: 'Mon espace, plan, sources, état des robots', col: '#5A6B7A', petit: 1,
      ess: [['v', 'monespace', 'Mon espace', 'Avions suivis, favoris'],
            ['v', 'plan', 'Plan du site', 'Toutes les rubriques'],
            ['v', 'nouveautes', 'Nouveautés du site', 'Ce qui a été ajouté'],
            ['v', 'sources', 'Sources et fiabilité', 'D’où viennent les données']],
      all: ['monespace', 'plan', 'nouveautes', 'sources', 'methodologie', 'compteur', 'robots', 'etat', 'apropos', 'contact', 'mentions', 'dossier'] }
  ];
  var FAMI = {}; FAM.forEach(function (f) { FAMI[f.id] = f; });

  function vues() { return Array.prototype.map.call(document.querySelectorAll('main section[data-view]'), function (s) { return s.dataset.view; }); }
  var TIT = {};
  function titre(v) {
    if (TIT[v]) return TIT[v];
    var s = document.querySelector('section[data-view="' + v + '"]'); var h = s && s.querySelector('h2');
    var t = h ? h.textContent.replace(/\s+/g, ' ').trim() : v;
    t = t.replace(/\s+\d[\d\s]*\s+\w+$/, function (m) { return /fournisseurs/.test(m) ? '' : m; });
    return (TIT[v] = t);
  }
  var FAMDE = {};
  function ranger() {
    FAM.forEach(function (f) { f.all.forEach(function (v) { if (!FAMDE[v]) FAMDE[v] = f.id; }); });
    var vs = vues(), site = FAMI.site;
    vs.forEach(function (v) { if (!FAMDE[v] && v !== 'accueil' && v !== 'recherche') { FAMDE[v] = 'site'; site.all.push(v); } });
    FAM.forEach(function (f) { f.all = f.all.filter(function (v) { return vs.indexOf(v) >= 0; }); });
  }

  /* ---------- Styles ---------- */
  var st = document.createElement('style');
  st.textContent = [
    '.v62-ic{width:22px;height:22px;flex:none}',
    /* Portail d'accueil */
    '#v62Portail{margin:6px 0 22px}',
    '#v62Portail .v62-q{min-height:56px;display:flex;gap:8px;align-items:center}',
    '#v62Portail .v62-q .bigsearch{flex:1;margin:0}',
    '#v62Portail h2.v62-h{font-size:1.25rem;margin:22px 0 10px;display:flex;align-items:center;gap:8px;line-height:1.25}',
    '#v62Portail .v62-tuiles{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}',
    '#v62Portail .v62-t{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-height:112px;padding:14px;border-radius:16px;border:1px solid var(--line,#D5DEE5);border-top:5px solid var(--fc);background:var(--surface,#fff);color:var(--ink,#13202B);text-align:left;font:inherit;cursor:pointer;transition:transform .12s,box-shadow .12s}',
    '#v62Portail .v62-t:hover{transform:translateY(-2px);box-shadow:0 6px 18px rgba(0,0,0,.08)}',
    '#v62Portail .v62-t:active{transform:scale(.98)}',
    '#v62Portail .v62-t .v62-ic{width:28px;height:28px;color:var(--fc)}',
    '#v62Portail .v62-t b{font-size:1.06rem;line-height:1.2}',
    '#v62Portail .v62-t small{font-size:.86rem;line-height:1.3;color:var(--muted,#5A6B7A)}',
    '#v62Portail .v62-lien{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}',
    '.v62-pil{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:8px 14px;border-radius:22px;border:1px solid var(--line,#D5DEE5);background:var(--surface,#fff);color:var(--ink,#13202B);font:inherit;font-size:.95rem;cursor:pointer;text-decoration:none}',
    '.v62-pil:hover{border-color:var(--ink,#13202B)}',
    '.v62-pil i{width:10px;height:10px;border-radius:3px;background:var(--fc,#888);flex:none}',
    '#v62Portail .v62-rep{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;scrollbar-width:thin}',
    '#v62Portail .v62-rep .v62-pil{white-space:nowrap}',
    '#v62Portail .v62-ligne{margin-top:10px}#v62Portail p.v58-titre{margin:12px 0 0;font-size:.9rem}',
    '@media(max-width:760px){#v62Portail .fin-ex.v62-ligne,#v62Portail nav.v62-ligne{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto;gap:8px;padding-bottom:4px}#v62Portail .fin-ex.v62-ligne>*,#v62Portail nav.v62-ligne>*{flex:none;white-space:nowrap}}',
    '@media(max-width:760px){#v62Portail .v62-tuiles{grid-template-columns:1fr 1fr;gap:8px}#v62Portail .v62-t{min-height:104px;padding:12px}#v62Portail .v62-t small{font-size:.84rem}',
    ' section[data-view="accueil"] .hero h1{font-size:1.7rem!important;line-height:1.15}section[data-view="accueil"] .hero .lead{font-size:1rem}',
    ' .v27-dash .v27-kpis,.v27-dash>div:not(:first-child){grid-template-columns:1fr 1fr!important}}',
    /* Repliables */
    'details.v62-pli{margin:22px 0;border:1px solid var(--line,#D5DEE5);border-radius:14px;background:var(--surface,#fff)}',
    'details.v62-pli>summary{list-style:none;cursor:pointer;min-height:48px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 16px;font-weight:700;font-size:1.05rem}',
    'details.v62-pli>summary::-webkit-details-marker{display:none}',
    'details.v62-pli>summary:after{content:"▾";transition:transform .15s}details.v62-pli[open]>summary:after{transform:rotate(180deg)}',
    'details.v62-pli>.v62-pli-c{padding:0 12px 12px}',
    /* Feuille (menu à deux niveaux) */
    '#v62Feuille{position:fixed;inset:0;z-index:3100;display:none;background:rgba(6,13,20,.45)}',
    '#v62Feuille.on{display:block}',
    '#v62Feuille .v62-fp{position:absolute;top:0;bottom:0;right:0;width:min(460px,100%);background:var(--paper,#EEF2F4);color:var(--ink,#13202B);overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:0 16px 96px;box-shadow:-8px 0 30px rgba(0,0,0,.2);animation:v62in .18s ease-out}',
    '@keyframes v62in{from{transform:translateX(24px);opacity:.4}to{transform:none;opacity:1}}',
    '@media(prefers-reduced-motion:reduce){#v62Feuille .v62-fp{animation:none}#v62Portail .v62-t{transition:none}}',
    '#v62Feuille .v62-fh{position:sticky;top:0;z-index:2;background:var(--paper,#EEF2F4);display:flex;align-items:center;gap:8px;padding:12px 0 10px;border-bottom:1px solid var(--line,#D5DEE5)}',
    '#v62Feuille .v62-fh h2{flex:1;margin:0;font-size:1.2rem;line-height:1.2}',
    '#v62Feuille .v62-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:44px;min-height:44px;border-radius:12px;border:0;background:var(--board,#1B2A38);color:#fff;font:inherit;font-weight:700;cursor:pointer;padding:0 10px}',
    '#v62Feuille .v62-btn.cl{background:transparent;color:var(--ink,#13202B);border:1px solid var(--line,#D5DEE5)}',
    '#v62Feuille .v62-filtre{width:100%;box-sizing:border-box;min-height:48px;margin:12px 0 4px;padding:10px 14px;border-radius:12px;border:1px solid var(--line,#C9D3DB);background:var(--surface,#fff);color:inherit;font:inherit;font-size:16px}',
    '#v62Feuille ul{list-style:none;margin:0;padding:0}',
    '#v62Feuille .v62-fam{display:flex;align-items:center;gap:12px;width:100%;min-height:64px;margin:8px 0 0;padding:10px 12px;border-radius:14px;border:1px solid var(--line,#D5DEE5);border-left:6px solid var(--fc);background:var(--surface,#fff);color:inherit;font:inherit;text-align:left;cursor:pointer}',
    '#v62Feuille .v62-fam .v62-ic{color:var(--fc);width:26px;height:26px}',
    '#v62Feuille .v62-fam span{flex:1;display:flex;flex-direction:column;gap:2px}',
    '#v62Feuille .v62-fam b{font-size:1.05rem}',
    '#v62Feuille .v62-fam small,#v62Feuille .v62-it small{color:var(--muted,#5A6B7A);font-size:.88rem;line-height:1.3}',
    '#v62Feuille .v62-fam em{font-style:normal;font-size:.82rem;color:var(--muted,#5A6B7A)}',
    '#v62Feuille h3{font-size:.85rem;text-transform:uppercase;letter-spacing:.06em;color:var(--muted,#5A6B7A);margin:18px 0 6px}',
    '#v62Feuille .v62-it{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 12px;margin:6px 0 0;border-radius:12px;background:var(--surface,#fff);border:1px solid var(--line,#D5DEE5);color:inherit;text-decoration:none;cursor:pointer}',
    '#v62Feuille .v62-it>span{flex:1;display:flex;flex-direction:column;gap:2px}',
    '#v62Feuille .v62-it b{font-weight:650;font-size:1rem}',
    '#v62Feuille .v62-it .v62-ic{width:18px;height:18px;opacity:.5}',
    '#v62Feuille .v62-it.cur{outline:2px solid var(--fc)}',
    '#v62Feuille form.v62-it{flex-wrap:wrap}',
    '#v62Feuille form.v62-it input{flex:1 1 150px;min-width:0;min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid var(--line,#C9D3DB);background:var(--paper,#F6F8FA);color:inherit;font:inherit;font-size:16px}',
    '#v62Feuille form.v62-it button{min-height:44px;padding:0 16px;border:0;border-radius:10px;background:var(--fc);color:#fff;font:inherit;font-weight:700;cursor:pointer}',
    '#v62Feuille .v62-tout{display:grid;grid-template-columns:1fr;gap:0}',
    '#v62Feuille .v62-tout a{display:flex;align-items:center;min-height:48px;padding:6px 12px;border-bottom:1px solid var(--line,#D5DEE5);color:inherit;text-decoration:none}',
    '#v62Feuille .v62-tout a:hover{background:var(--surface,#fff)}',
    '#v62Feuille .v62-tout a i{font-style:normal;margin-left:auto;font-size:.8rem;color:var(--muted,#5A6B7A);padding-left:10px;text-align:right}',
    '#v62Feuille .v62-az{margin-top:22px}',
    /* Barre des familles sur ordinateur */
    '.v62-nav{display:none}',
    '@media(min-width:761px){header nav.v19{display:none!important}.v62-nav{display:flex;flex-wrap:wrap;gap:2px;width:100%;order:20}',
    ' .v62-nav button{display:inline-flex;align-items:center;gap:6px;background:none;border:0;border-bottom:3px solid transparent;color:#C7D3DD;font:inherit;font-weight:600;font-size:.95rem;padding:10px 10px 9px;cursor:pointer;white-space:nowrap}',
    ' .v62-nav button .v62-ic{width:17px;height:17px}.v62-nav button:hover{color:#fff}.v62-nav button.cur{color:#fff;border-bottom-color:var(--sign,#FFC72C)}}',
    /* Fil d'Ariane */
    '.v26-band p.ari.v62-ari{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}',
    '.v62-ari .v62-ret{display:inline-flex;align-items:center;gap:2px;min-height:40px;padding:0 12px 0 6px;margin-right:6px;border-radius:20px;border:1px solid currentColor;background:transparent;color:inherit;font:inherit;font-weight:700;cursor:pointer}',
    '.v62-ari .v62-ret .v62-ic{width:18px;height:18px}',
    '.v62-ari a{color:inherit}.v62-ari a[data-v62fam]{font-weight:700}',
    '.v62-ari .v62-sep{opacity:.5}',
    'div.v62-ari-seul{margin:8px 0 14px}'
  ].join('\n');
  document.head.appendChild(st);

  /* ---------- Navigation ---------- */
  var nbNav = 0; try { nbNav = +sessionStorage.getItem('cr_v62_nav') || 0; } catch (e) {}
  function aller(v) { if (location.hash === '#' + v) { window.dispatchEvent(new HashChangeEvent('hashchange')); } else location.hash = '#' + v; }
  function chercher(q) {
    q = String(q || '').trim(); if (!q) return;
    if (typeof window.syncSearch === 'function') { try { window.syncSearch(q, ''); window.scrollTo(0, 0); return; } catch (e) {} }
    var i = $('gq3') || $('gq'); if (i) { i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  function blocVisible(sel, n) {
    var el = document.querySelector(sel);
    if (el && el.offsetParent) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if ((n || 0) < 25) setTimeout(function () { blocVisible(sel, (n || 0) + 1); }, 200);
  }

  /* ---------- Feuille à deux niveaux ---------- */
  var F, FP, ouverte = false, pousse = false;
  function feuille() {
    if (F) return;
    F = document.createElement('div'); F.id = 'v62Feuille'; F.setAttribute('role', 'dialog'); F.setAttribute('aria-modal', 'true'); F.setAttribute('aria-label', 'Rubriques');
    F.innerHTML = '<div class="v62-fp"></div>'; FP = F.firstChild; document.body.appendChild(F);
    F.addEventListener('click', function (e) { if (e.target === F) fermer(); });
    FP.addEventListener('click', function (e) {
      var a = e.target.closest('[data-v62v]');
      if (a) { e.preventDefault(); var v = a.getAttribute('data-v62v'), sel = a.getAttribute('data-v62sel'); quitterVers(function () { aller(v); if (sel) setTimeout(function () { blocVisible(sel); }, 300); }); return; }
      var f = e.target.closest('[data-v62f]'); if (f) { niveau2(f.getAttribute('data-v62f')); return; }
      if (e.target.closest('.v62-back')) { niveau1(); return; }
      if (e.target.closest('.v62-x')) { fermer(); return; }
      if (e.target.closest('.v62-az')) { quitterVers(function () { var b = $('v26Burger'); if (b) { listeAZ = 1; b.click(); } else aller('plan'); }); }
    });
    FP.addEventListener('submit', function (e) {
      var fo = e.target.closest('form[data-v62s]'); if (!fo) return; e.preventDefault();
      var val = fo.querySelector('input').value.trim(); if (!val) { fo.querySelector('input').focus(); return; }
      var q = fo.getAttribute('data-v62s') + val; quitterVers(function () { chercher(q); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ouverte) fermer(); });
  }
  var listeAZ = 0;
  function ouvrir(fid) {
    feuille(); ranger();
    if (fid) niveau2(fid); else niveau1();
    if (!ouverte) {
      ouverte = true; F.classList.add('on'); document.documentElement.style.overflow = 'hidden';
      try { history.pushState({ v62: 1 }, '', location.href); pousse = true; } catch (e) { pousse = false; }
    }
  }
  function cacher() { if (!F) return; ouverte = false; F.classList.remove('on'); document.documentElement.style.overflow = ''; }
  function fermer() { if (!ouverte) return; cacher(); if (pousse && history.state && history.state.v62) { pousse = false; history.back(); } }
  /* Quitter la feuille puis naviguer : on retire d'abord l'étape « menu ouvert » de l'historique,
     pour que le bouton retour du téléphone ramène à la page précédente, pas au menu. */
  function quitterVers(fn) {
    cacher();
    if (pousse && history.state && history.state.v62) {
      pousse = false; var fait = false;
      var go = function () { if (fait) return; fait = true; window.removeEventListener('popstate', go); setTimeout(fn, 0); };
      window.addEventListener('popstate', go); history.back(); setTimeout(go, 400);
    } else fn();
  }
  window.addEventListener('popstate', function () { if (ouverte) { pousse = false; cacher(); } });

  function tete(titreTxt, retour) {
    return '<div class="v62-fh">' + (retour ? '<button type="button" class="v62-btn cl v62-back" aria-label="Retour aux familles">' + svg('retour') + '</button>' : '') +
      '<h2>' + E(titreTxt) + '</h2><button type="button" class="v62-btn v62-x" aria-label="Fermer le menu">' + svg('fermer') + '</button></div>';
  }
  function cur() { return (location.hash || '#accueil').slice(1).split(/[=&?]/)[0]; }
  function niveau1() {
    var c = cur();
    FP.innerHTML = tete('Que cherchez-vous ?') +
      '<input type="search" class="v62-filtre" placeholder="Trouver une rubrique (ex. météo, A380, retards)…" aria-label="Trouver une rubrique">' +
      '<div class="v62-res"></div><ul class="v62-l1">' + FAM.map(function (f) {
        return '<li><button type="button" class="v62-fam" style="--fc:' + f.col + '" data-v62f="' + f.id + '">' + svg(f.id === 'encyclo' ? 'encyclo' : f.id) +
          '<span><b>' + E(f.t) + '</b><small>' + E(f.d) + '</small></span><em>' + f.all.length + '</em>' + svg('fleche') + '</button></li>';
      }).join('') + '</ul><button type="button" class="v62-pil v62-az" style="width:100%;justify-content:center">Liste complète des rubriques de A à Z</button>';
    FP.scrollTop = 0;
    var inp = FP.querySelector('.v62-filtre'), res = FP.querySelector('.v62-res'), l1 = FP.querySelector('.v62-l1');
    inp.addEventListener('input', function () {
      var q = N(inp.value);
      if (!q) { res.innerHTML = ''; l1.style.display = ''; return; }
      var mots = q.split(/\s+/), out = [];
      FAM.forEach(function (f) {
        f.all.forEach(function (v) { var t = titre(v); var h = N(t + ' ' + v + ' ' + f.t); if (mots.every(function (m) { return h.indexOf(m) >= 0; })) out.push([v, t, f]); });
        f.ess.forEach(function (it) { if (it[0] !== 'v') { var h = N(it[it[0] === 'b' ? 3 : 2] + ' ' + it[it[0] === 'b' ? 4 : 3]); if (mots.every(function (m) { return h.indexOf(m) >= 0; })) out.push([null, it, f]); } });
      });
      l1.style.display = 'none';
      res.innerHTML = out.length ? '<ul>' + out.slice(0, 40).map(function (o) { return '<li>' + (o[0] ? lienRub(o[0], o[1], o[2]) : item(o[1], o[2])) + '</li>'; }).join('') + '</ul>' :
        '<p>Aucune rubrique ne porte ce nom. <button type="button" class="v62-pil" data-v62q="1">Chercher « ' + E(inp.value) + ' » dans tout le site</button></p>';
      var bq = res.querySelector('[data-v62q]'); if (bq) bq.onclick = function () { var q2 = inp.value; quitterVers(function () { chercher(q2); }); };
    });
    if (c) { var b = FP.querySelector('[data-v62f="' + (FAMDE[c] || '') + '"]'); if (b) b.setAttribute('aria-current', 'true'); }
  }
  function lienRub(v, t, f) {
    return '<a class="v62-it' + (cur() === v ? ' cur' : '') + '" style="--fc:' + f.col + '" href="#' + v + '" data-v62v="' + v + '"><span><b>' + E(t) + '</b><small>' + E(f.t) + '</small></span>' + svg('fleche') + '</a>';
  }
  function item(it, f) {
    if (it[0] === 'v') return '<a class="v62-it' + (cur() === it[1] ? ' cur' : '') + '" style="--fc:' + f.col + '" href="#' + it[1] + '" data-v62v="' + it[1] + '"><span><b>' + E(it[2]) + '</b><small>' + E(it[3]) + '</small></span>' + svg('fleche') + '</a>';
    if (it[0] === 'b') return '<a class="v62-it" style="--fc:' + f.col + '" href="#' + it[1] + '" data-v62v="' + it[1] + '" data-v62sel="' + E(it[2]) + '"><span><b>' + E(it[3]) + '</b><small>' + E(it[4]) + '</small></span>' + svg('fleche') + '</a>';
    return '<form class="v62-it" style="--fc:' + f.col + '" data-v62s="' + E(it[1]) + '"><span style="flex-basis:100%"><b>' + E(it[2]) + '</b><small>' + E(it[3]) + ', par exemple ' + E(it[4]) + '</small></span>' +
      '<input type="search" enterkeyhint="search" placeholder="' + E(it[4]) + '" aria-label="' + E(it[2]) + '"><button type="submit">Voir</button></form>';
  }
  function niveau2(fid) {
    var f = FAMI[fid]; if (!f) return niveau1();
    var essV = {}; f.ess.forEach(function (it) { if (it[0] === 'v') essV[it[1]] = 1; });
    var reste = f.all.filter(function (v) { return !essV[v]; });
    FP.innerHTML = tete(f.t, true) + '<h3>L’essentiel</h3><ul>' + f.ess.map(function (it) { return '<li>' + item(it, f) + '</li>'; }).join('') + '</ul>' +
      (reste.length ? '<h3>Toutes les rubriques « ' + E(f.c) + ' » (' + f.all.length + ')</h3><div class="v62-tout">' + reste.map(function (v) {
        return '<a href="#' + v + '" data-v62v="' + v + '"' + (cur() === v ? ' aria-current="page"' : '') + '>' + E(titre(v)) + '</a>';
      }).join('') + '</div>' : '');
    FP.scrollTop = 0;
    var b = FP.querySelector('.v62-back'); if (b) b.focus({ preventScroll: true });
  }

  /* ---------- Accueil : portail ---------- */
  function portail() {
    var sec = document.querySelector('section[data-view="accueil"]'); if (!sec || $('v62Portail')) return;
    var P = document.createElement('div'); P.id = 'v62Portail';
    P.innerHTML = '<div class="v62-q"></div>' +
      '<h2 class="v62-h">Que cherchez-vous ?</h2><div class="v62-tuiles">' + FAM.filter(function (f) { return !f.petit; }).map(function (f) {
        return '<button type="button" class="v62-t" style="--fc:' + f.col + '" data-v62f="' + f.id + '">' + svg(f.id) + '<b>' + E(f.t) + '</b><small>' + E(f.d) + '</small></button>';
      }).join('') + '</div>' +
      '<div class="v62-lien"><button type="button" class="v62-pil" data-v62f="site" style="--fc:#5A6B7A"><i></i>Le site, mon espace</button><button type="button" class="v62-pil" data-v62tout="1">' + svg('menu') + 'Toutes les rubriques</button></div>' +
      '<div id="v62Reprendre"></div><div id="v62Plus"></div>';
    sec.insertBefore(P, sec.firstChild);
    /* La grande recherche de l'accueil (champ existant, avec son micro et ses exemples) monte tout en haut. */
    var bs = sec.querySelector('.hero .bigsearch'); var q = P.querySelector('.v62-q');
    if (bs) {
      q.appendChild(bs);
      /* Exemples de recherche et « Accès direct » : sous les grandes entrées, en une ligne qui défile sur téléphone. */
      /* « Accès direct » (raccourcis d'un toucher) juste sous la recherche, en une seule ligne ; exemples sous les entrées. */
      placerLignes();
      /* 30/12 (séance 2) : portail posé avant « Accès direct » (site-v58, prêt plus tard) : sa place est réservée, rien ne saute */
      var mob = window.matchMedia('(max-width:760px)').matches;
      function reserve(id, h, avant) { if ($(id)) return; var rs = document.createElement('div'); rs.id = id; rs.setAttribute('aria-hidden', 'true'); rs.style.height = h + 'px'; P.insertBefore(rs, avant); }
      if (!$('tv-accueil')) reserve('v62ResTv', mob ? 213 : 108, q.nextSibling);       // encart « Trajet détaillé d'un vol » (rejeu.js)
      if (!$('v58Racc')) reserve('v62Res', mob ? 94 : 142, P.querySelector('h2.v62-h')); // « Accès direct » (site-v58)
      if ($('v62ResTv') || $('v62Res')) {
        var mo = new MutationObserver(function () {
          if ($('tv-accueil') && $('v62ResTv')) $('v62ResTv').remove();
          if ($('v58Racc') && $('v58Racc').parentNode === P && $('v62Res')) $('v62Res').remove();
          if (!$('v62ResTv') && !$('v62Res')) mo.disconnect();
        });
        mo.observe(P, { childList: true });
        setTimeout(function () { mo.disconnect(); ['v62ResTv', 'v62Res'].forEach(function (i) { if ($(i)) $(i).remove(); }); }, 9000);
      }
    }
    else { q.innerHTML = '<div class="bigsearch" style="flex:1"><input type="search" id="v62q" placeholder="Avion, immatriculation, vol, aéroport, compagnie…" aria-label="Rechercher dans tout le site"></div>'; $('v62q').addEventListener('keydown', function (e) { if (e.key === 'Enter') chercher(this.value); }); }
    P.addEventListener('click', function (e) {
      var f = e.target.closest('[data-v62f]'); if (f) { ouvrir(f.getAttribute('data-v62f')); return; }
      if (e.target.closest('[data-v62tout]')) { ouvrir(); return; }
      var r = e.target.closest('[data-v62rep]'); if (r) { e.preventDefault(); var v = r.getAttribute('data-v62rep'), y = +r.getAttribute('data-y') || 0; aller(v); if (y > 200) { var n = 0; (function rest() { if (document.documentElement.scrollHeight > y + 300 || n++ > 15) window.scrollTo({ top: y, behavior: 'smooth' }); else setTimeout(rest, 250); })(); } }
    });
    rafraichirAccueil();
    replier(sec);
  }
  function placerLignes() {
    var P = $('v62Portail'), sec = P && P.parentNode; if (!P) return;
    /* Exemples de recherche puis « Accès direct » (site-v58 garde ce dernier juste après les exemples) : sous la recherche,
       chacun sur UNE ligne qui défile au doigt sur téléphone, avant les grandes entrées. */
    var h2 = P.querySelector('h2.v62-h');
    ['.fin-ex', '.v58-titre', '#v58Racc'].forEach(function (c) { var el = sec.querySelector(c); if (el && el.parentNode !== P) { el.classList.add('v62-ligne'); P.insertBefore(el, h2); } });
  }
  var DEFAUT = ['carteciel', 'vols', 'immat', 'aeroport', 'accidents', 'actu', 'archives', 'faq'];
  function rafraichirAccueil() {
    var R = $('v62Reprendre'), Pl = $('v62Plus'); if (!R) return;
    var vus = (L('vus') || []).filter(function (o) { return o && FAMDE[o.v]; }).slice(0, 6);
    R.innerHTML = vus.length ? '<h2 class="v62-h">' + svg('horloge') + 'Reprendre où j’en étais</h2><div class="v62-rep">' + vus.map(function (o) {
      var f = FAMI[FAMDE[o.v]]; return '<a class="v62-pil" style="--fc:' + f.col + '" href="#' + o.v + '" data-v62rep="' + o.v + '" data-y="' + (o.y | 0) + '"><i></i>' + E(titre(o.v)) + '</a>';
    }).join('') + '</div>' : '';
    var cpt = L('cpt') || {}, top = Object.keys(cpt).filter(function (v) { return FAMDE[v]; }).sort(function (a, b) { return cpt[b] - cpt[a]; });
    var liste = top.filter(function (v) { return cpt[v] >= 2; }).slice(0, 4);
    DEFAUT.forEach(function (v) { if (liste.length < 8 && liste.indexOf(v) < 0 && FAMDE[v]) liste.push(v); });
    Pl.innerHTML = '<h2 class="v62-h">' + svg('etoile') + 'Les plus consultés</h2><div class="v62-lien">' + liste.map(function (v) {
      var f = FAMI[FAMDE[v]]; return '<a class="v62-pil" style="--fc:' + f.col + '" href="#' + v + '"><i></i>' + E(titre(v)) + '</a>';
    }).join('') + '</div>';
  }
  /* Blocs secondaires de l'accueil : repliés sur téléphone (rien n'est retiré) */
  function replier(sec) {
    var mob = window.matchMedia('(max-width:760px)').matches;
    [['#v27Fams,.v27-fams', 'Le détail de chaque famille'], ['#mode-emploi', 'Mode d’emploi : exemples de recherches']].forEach(function (c) {
      var el = sec.querySelector(c[0]); if (!el || el.closest('details.v62-pli')) return;
      var d = document.createElement('details'); d.className = 'v62-pli'; if (!mob) d.open = true;
      d.innerHTML = '<summary>' + E(c[1]) + '</summary><div class="v62-pli-c"></div>';
      el.parentNode.insertBefore(d, el); d.lastChild.appendChild(el);
    });
  }

  /* ---------- Menu : bouton « Menu », barre du bas, barre du haut ---------- */
  function brancherMenus() {
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('#v26Burger');
      if (b && !listeAZ) { e.preventDefault(); e.stopImmediatePropagation(); ouvrir(); return; }
      if (b && listeAZ) { listeAZ = 0; }
      var t = e.target.closest && e.target.closest('[data-v62menu]');
      if (t) { e.preventDefault(); e.stopImmediatePropagation(); ouvrir(); }
      var fa = e.target.closest && e.target.closest('a[data-v62fam]');
      if (fa) { e.preventDefault(); e.stopImmediatePropagation(); ouvrir(fa.getAttribute('data-v62fam')); }
    }, true);
    var bg = $('v26Burger'); if (bg) { bg.innerHTML = svg('menu') + ' Menu'; bg.setAttribute('aria-haspopup', 'dialog'); }
    var tab = document.querySelector('.cr-tab');
    if (tab && !tab.querySelector('[data-v62menu]')) {
      var a = tab.querySelector('a[href="#avions"]');
      if (a) { a.setAttribute('href', '#rubriques'); a.removeAttribute('aria-current'); a.setAttribute('data-v62menu', '1'); a.setAttribute('aria-label', 'Toutes les rubriques'); a.innerHTML = '<b>' + svg('menu', 'fin-ic') + '</b>Rubriques'; }
      var ap = tab.querySelector('a[href="#annuaire"]');
      if (ap) { ap.setAttribute('href', '#carteciel'); ap.innerHTML = '<b>' + svg('direct', 'fin-ic') + '</b>En direct'; }
    }
    var bar = document.querySelector('header .bar'), v19 = document.querySelector('header nav.v19, header nav[aria-label="Rubriques"]');
    if (bar && !bar.querySelector('.v62-nav')) {
      var n = document.createElement('nav'); n.className = 'v62-nav'; n.setAttribute('aria-label', 'Familles de rubriques');
      n.innerHTML = FAM.map(function (f) { return '<button type="button" data-v62f="' + f.id + '">' + svg(f.id) + E(f.c) + '</button>'; }).join('');
      if (v19 && v19.parentNode === bar) bar.insertBefore(n, v19); else bar.appendChild(n);
      n.addEventListener('click', function (e) { var b2 = e.target.closest('[data-v62f]'); if (b2) ouvrir(b2.getAttribute('data-v62f')); });
    }
  }

  /* ---------- Fil d'Ariane, bouton retour, mémoire de lecture ---------- */
  var derniere = null;
  function ariane() {
    var v = cur(); var sec = document.querySelector('section[data-view="' + v + '"]');
    document.querySelectorAll('.v62-nav button').forEach(function (b) { b.classList.toggle('cur', b.getAttribute('data-v62f') === FAMDE[v]); });
    if (!sec || v === 'accueil') return;
    var f = FAMI[FAMDE[v]]; var titreV = titre(v);
    var html = '<button type="button" class="v62-ret" aria-label="Revenir à la page précédente">' + svg('retour') + 'Retour</button>' +
      '<a href="#accueil">Accueil</a><span class="v62-sep">›</span>' +
      (f ? '<a href="#accueil" data-v62fam="' + f.id + '">' + E(f.t) + '</a><span class="v62-sep">›</span>' : '') + '<span>' + E(titreV) + '</span>';
    var p = sec.querySelector('.v26-band p.ari');
    if (p) { if (p.getAttribute('data-v62') !== v) { p.innerHTML = html; p.classList.add('v62-ari'); p.setAttribute('data-v62', v); } }
    else if (!sec.querySelector(':scope > .v62-ari')) { var d = document.createElement('div'); d.className = 'v62-ari v62-ari-seul'; d.innerHTML = html; sec.insertBefore(d, sec.firstChild); }
  }
  document.addEventListener('click', function (e) {
    if (!(e.target.closest && e.target.closest('.v62-ret'))) return;
    e.preventDefault();
    if (nbNav > 0 && history.length > 1) history.back(); else aller('accueil');
  });
  function noterPosition() {
    if (!derniere || derniere === 'accueil' || derniere === 'recherche' || !FAMDE[derniere]) return;
    var vus = (L('vus') || []).filter(function (o) { return o && o.v !== derniere; });
    vus.unshift({ v: derniere, y: Math.round(window.scrollY), t: Date.now() }); L('vus', vus.slice(0, 10));
  }
  function surVue() {
    var v = cur();
    if (derniere && derniere !== v) { noterPosition(); nbNav++; try { sessionStorage.setItem('cr_v62_nav', nbNav); } catch (e) {} }
    if (v !== derniere && FAMDE[v]) { var c = L('cpt') || {}; c[v] = (c[v] || 0) + 1; L('cpt', c); }
    derniere = v;
    if (v === 'accueil') rafraichirAccueil();
    setTimeout(ariane, 60); setTimeout(ariane, 700);
  }
  window.addEventListener('hashchange', surVue);
  window.addEventListener('pagehide', noterPosition);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') noterPosition(); });
  window.CR_NAV = { ouvrir: ouvrir, familles: FAM, familleDe: function (v) { return FAMDE[v]; } };

  function init() {
    ranger(); brancherMenus(); portail(); placerLignes(); derniere = cur(); ariane();
    if (FAMDE[derniere]) { var c = L('cpt') || {}; c[derniere] = (c[derniere] || 0) + 1; L('cpt', c); }
    setTimeout(function () { ranger(); brancherMenus(); placerLignes(); ariane(); }, 1500); setTimeout(placerLignes, 4000);
  }
  /* 30/12/2026 (journée « Finition et vitesse ») : au DOMContentLoaded au lieu de « load » (qui attend toutes les images) :
     l'accueil se range ≈ 1 s plus tôt sur téléphone ; les passages de rattrapage à 1,5 s et 4 s sont gardés. */
  /* 30/12/2026 (séance 2 « Finition et vitesse ») : ce script est aussi lu juste après </main> (index.html) : l'accueil et son portail
     s'affichent dès le premier dessin, sans attendre les ≈ 700 Ko de scripts qui suivent (≈ 1 s gagnée au téléphone). */
  (function tot() {
    if (document.readyState !== 'loading' || !document.querySelector('footer') && !document.querySelector('main.wrap')) return;
    var sec = document.querySelector('section[data-view="accueil"]'); if (!sec || $('v62Portail') || cur() !== 'accueil') return;
    try { ranger(); sec.classList.add('on'); portail(); } catch (e) {}
  })();
  var initFait = false; function init1() { if (initFait) return; initFait = true; init(); replier(document.querySelector('section[data-view="accueil"]') || document.body); }
  if (document.readyState === 'complete') init1(); else { document.addEventListener('DOMContentLoaded', init1); window.addEventListener('load', init1); }
})();
