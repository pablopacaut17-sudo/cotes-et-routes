/* Cotes & Routes – site-v79 : finition téléphone (30/12/2026, journée « Finition et vitesse », demande de Pablo du 28/12 :
   « moins de nouveautés, plus de finition ; le site doit être rapide et impeccable sur téléphone »).
   Sur téléphone (écran ≤ 760 px), dans TOUTES les rubriques, la même règle partout :
     1. textes d'au moins 16 px (paragraphes, listes, tableaux, notes, petits textes, fil d'Ariane) — les graphiques, cartes,
        pastilles et exposants gardent leur taille ;
     2. touches d'au moins 44 px (liens du fil d'Ariane, boutons de tri des tableaux, lettres du lexique, cases à cocher
        et leur étiquette, pastilles, onglets, boutons « Voir plus ») ;
     3. le bandeau « Hors connexion » ne recouvre plus le titre du site : il passe en bas, au-dessus de la barre d'onglets.
   Rien n'est retiré : seulement des tailles. Ordinateur inchangé.
   30/12 (séance 2) : lu aussi juste après </main> (index.html) pour que l'accueil s'affiche tout de suite à sa taille finale. */
(function () {
  'use strict';
  if (window.CR79) return; window.CR79 = 1;
  var SAUF = ':not(svg *):not(.leaflet-container *):not(canvas):not(sup):not(sub):not(.flap):not(.flap *):not(.board *):not(.cr-pastille):not(.badge):not(.v62-t small)';
  var T = ['p', 'li', 'td', 'th', 'dd', 'dt', 'small', 'label', 'summary', 'figcaption', 'blockquote', 'caption', '.note', 'span', 'a', 'b', 'strong', 'em', 'i', 'button', 'select', 'input', 'textarea']
    .map(function (s) { return 'section[data-view] ' + s + SAUF; }).join(',');
  var css =
    '@media (max-width:760px){' +
    T + '{font-size:max(16px,1em)!important;line-height:1.45}' +
    'section[data-view] .v62-t small{font-size:15px!important}' + // texte des tuiles de l'accueil : 15 px pour garder 2 colonnes lisibles
    'section[data-view] table{font-size:16px}' +
    /* Fil d'Ariane (« Retour · Accueil › … ») : touches de 44 px */
    'section[data-view] .v62-ari a,section[data-view] .v62-ari button,section[data-view] .ari a{display:inline-flex;align-items:center;min-height:44px;padding:0 4px}' +
    'section[data-view] .v62-ari .v62-ret{min-width:44px;justify-content:center}' +
    /* Boutons, pastilles, onglets, tri des tableaux */
    'section[data-view] button,section[data-view] [role=button],section[data-view] select,section[data-view] summary,section[data-view] .chip,section[data-view] a.btn,section[data-view] a.tout-voir,section[data-view] .cr-btn{min-height:44px}' +
    'section[data-view] th button,section[data-view] th[role=button],section[data-view] th.sort,section[data-view] th[data-sort]{min-height:44px!important;display:inline-flex;align-items:center}' +
    'section[data-view] .cr-lettres button{min-width:44px;min-height:44px}' +
    'section[data-view] input[type=checkbox],section[data-view] input[type=radio]{width:22px;height:22px;min-width:22px}' +
    'section[data-view] label:has(>input[type=checkbox]),section[data-view] label:has(>input[type=radio]){min-height:44px;display:inline-flex;align-items:center;gap:8px}' +
    'section[data-view] input[type=text],section[data-view] input[type=search],section[data-view] input:not([type]),section[data-view] input[type=number],section[data-view] input[type=date]{min-height:44px}' +
    'section[data-view="lexique"] a[href^="#lx"],section[data-view="lexique"] .lx-lettres a,section[data-view="lexique"] nav a{min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center}' +
    /* 30/12 (séance 2) : dernières touches < 44 px : « tout voir (17) › » de l'accueil, micro des champs de recherche, boutons du lexique */
    '.v27-fam h3 a,section[data-view] h3>a:last-child{display:inline-flex;align-items:center;min-height:44px;padding:0 6px}' +
    '.cr-micro{min-width:44px!important;min-height:44px!important}' +
    '#langue-btn{min-height:44px!important;min-width:44px}' +
    /* 30/12 (séance 2) : menu du haut regroupé par site-v19 : caché au téléphone DÈS le départ (avant : affiché ≈ 0,2 s sur 400 px de haut,
       le temps que site-v26 le remplace par le bouton Menu → saut de mise en page ≈ 0,8 sur presque toutes les rubriques) */
    'header nav.v19{display:none!important}' + // bouton « 🌐 FR » (choix de la langue, design/langue.js)
    'section[data-view="lexique"] button,section[data-view="lexique"] .chip{min-width:44px;min-height:44px}' +
    /* Bandeau « Hors connexion » : en bas, au-dessus de la barre d'onglets, sans cacher le titre */
    '#crHL.cr-hl{top:auto!important;bottom:calc(64px + env(safe-area-inset-bottom,0px))!important;left:12px!important;right:12px!important;transform:none!important;max-width:none!important;text-align:center}' +
    '}';
  var st = document.createElement('style'); st.id = 'cr79'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);
})();
