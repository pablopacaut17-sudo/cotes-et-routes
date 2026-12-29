/* Cotes & Routes – site-v74 (29/12/2026) : « Trafic en direct comme Flightradar », séance 1 (demande de Pablo du 25/12).
   Carte en direct (#direct, design/site-v69.js) : bouton « Noms des compagnies » (afficher / masquer, retenu sur l'appareil) ;
   les étiquettes et la fiche complète d'un avion viennent de spotting/fiche-vol.js, partagé avec le radar spotting. */
(function () {
  'use strict';
  function monter() {
    var F = window.CRFicheVol, f = document.querySelector('section[data-view="direct"] .cd-f');
    if (!F || !f || document.getElementById('cdEtq')) return !!document.getElementById('cdEtq');
    var b = document.createElement('button'); b.type = 'button'; b.className = 'cr-btn fv-etq'; b.id = 'cdEtq';
    function maj() { var on = F.etiquettesActives(); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '🏷️ Noms des compagnies : affichés' : '🏷️ Noms des compagnies : masqués'; }
    b.onclick = function () { F.basculer(); maj(); if (window.CRCarte && CRCarte.redessiner) CRCarte.redessiner(); };
    maj(); f.insertBefore(b, f.firstChild);
    F.chargerCies().then(function () { if (window.CRCarte && CRCarte.redessiner) CRCarte.redessiner(); });
    var lead = document.querySelector('section[data-view="direct"] .lead');
    if (lead) lead.textContent = 'Les avions en vol en ce moment, avec le nom de leur compagnie (aviation militaire écartée). Touchez un avion : départ et arrivée, avancement du vol, courbe d’altitude et de vitesse, appareil, derniers vols et tout son historique.';
    return true;
  }
  var n = 0, t = setInterval(function () { if (monter() || ++n > 40) clearInterval(t); }, 500);
  window.addEventListener('hashchange', function () { setTimeout(monter, 300); });
})();
