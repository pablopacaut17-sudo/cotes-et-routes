/* Cotes & Routes : poser sa question à voix haute (demande de Pablo, feuille de route du 27/11/2026).
   Un bouton micro à côté des grandes barres de recherche (#gq3 sur l'accueil, #gq2 dans « Recherche ») ;
   la reconnaissance vocale du navigateur (Web Speech API, en français) écrit la question, puis la recherche part
   comme si elle avait été tapée. Le bouton n'apparaît que si le navigateur sait le faire (Chrome, Edge, Safari). */
(function () {
  var Reco = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Reco) return;
  var MICRO = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0"></path><path d="M12 18v3"></path><path d="M8.5 21h7"></path></svg>';
  var css = document.createElement('style');
  css.textContent = '.bigsearch.avec-micro input{min-width:0;width:0;flex:1 1 0%}.cr-micro{flex:0 0 auto;width:54px;min-height:54px;display:inline-flex;align-items:center;justify-content:center;border:2px solid var(--ink);'
    + 'border-radius:16px;background:var(--surface);color:var(--ink);cursor:pointer;padding:0}'
    + '.cr-micro:focus-visible{outline:3px solid rgba(255,199,44,.8);outline-offset:2px}'
    + '.cr-micro.ecoute{background:#c0392b;border-color:#c0392b;color:#fff;animation:crMicro 1.2s ease-in-out infinite}'
    + '@keyframes crMicro{50%{box-shadow:0 0 0 6px rgba(192,57,43,.25)}}'
    + '@media (prefers-reduced-motion:reduce){.cr-micro.ecoute{animation:none}}';
  document.head.appendChild(css);
  function brancher(id) {
    var input = document.getElementById(id);
    if (!input || !input.parentNode || input.parentNode.querySelector('.cr-micro')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'cr-micro'; b.innerHTML = MICRO;
    b.title = 'Poser la question à voix haute'; b.setAttribute('aria-label', 'Poser la question à voix haute');
    input.insertAdjacentElement('afterend', b);
    input.parentNode.classList.add('avec-micro');  // la barre rétrécit pour laisser la place au micro (pas de débordement sur téléphone)
    var r = null;
    function fin() { b.classList.remove('ecoute'); b.setAttribute('aria-pressed', 'false'); r = null; }
    b.addEventListener('click', function () {
      if (r) { try { r.stop(); } catch (e) {} fin(); return; }
      try {
        r = new Reco(); r.lang = 'fr-FR'; r.interimResults = false; r.maxAlternatives = 1;
        r.onresult = function (e) {
          var t = (e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript || '').trim();
          if (!t) return;
          input.value = t.charAt(0).toUpperCase() + t.slice(1);
          input.dispatchEvent(new Event('input', { bubbles: true }));  // même chemin qu'une question tapée (syncSearch)
          input.focus();
        };
        r.onerror = r.onend = fin;
        b.classList.add('ecoute'); b.setAttribute('aria-pressed', 'true');
        r.start();
      } catch (e) { fin(); }
    });
  }
  function demarrer() { ['gq3', 'gq2'].forEach(brancher); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
