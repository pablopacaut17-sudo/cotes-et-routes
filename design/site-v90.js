/* site-v90 (01/01/2027, séance Amélioration) : sur téléphone, aucun tableau ni texte sans espace ne dépasse de l'écran.
   Constat du robot explorateur (Économie, 390 px) : éléments b / small / a jusqu'à 728 px, et tableaux coupés par un parent « overflow:hidden »
   (ex. « Prix moyen / Passagers par jour », 408 px, colonne de droite illisible). Correction générale : tout tableau d'une rubrique défile
   dans sa propre largeur, et les mots très longs (adresses, noms collés) passent à la ligne. */
!function(){"use strict";try{var s=document.createElement("style");s.id="crV90";
s.textContent="@media (max-width:600px){section[data-view] table{display:block;max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}"+
"section[data-view] table>thead,section[data-view] table>tbody{min-width:max-content}"+
"section[data-view] :is(b,small,a,strong,span,td,th,li,p){overflow-wrap:anywhere}"+
"section[data-view] td.num,section[data-view] th.num{overflow-wrap:normal}}"+
/* contraste (robot vitesse : « tout voir (20) › » de l'accueil à 3,0:1) : couleur de la famille mêlée à celle du texte, lisible en mode jour et nuit */
"@supports (color:color-mix(in srgb,red 50%,blue)){.v27-fam h3 a{color:color-mix(in srgb,var(--c) 45%,currentColor)!important}}";
document.head.appendChild(s)}catch(e){}}();
