/* Longues rubriques sur téléphone : sommaire collant et repliable en haut (Grand chantier du 15/12/2026, point g).
   Sur ordinateur, le sommaire latéral de site-v26 reste tel quel (dès 6 titres). Sur téléphone (≤ 900 px), il était caché :
   ici, dès 4 titres h3 visibles, une barre « ☰ Sommaire (n) » reste collée en haut de l'écran pendant la lecture ;
   un toucher l'ouvre, un toucher sur une partie y descend et la referme. Aucun contenu n'est déplacé ni caché. */
(function () {
  'use strict';
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var mq = window.matchMedia ? window.matchMedia('(max-width: 900px)') : { matches: false };
  function styles() {
    if (document.getElementById('cr67-css')) return;
    var s = document.createElement('style'); s.id = 'cr67-css';
    s.textContent = '.cr67{position:sticky;top:0;z-index:44;margin:6px 0 10px;background:var(--paper,#EEF2F4);border-bottom:1px solid var(--line,#d6dbe3)}'
      + '.cr67>summary{list-style:none;display:flex;align-items:center;gap:8px;min-height:44px;padding:0 4px;font-weight:700;cursor:pointer}'
      + '.cr67>summary::-webkit-details-marker{display:none}.cr67>summary::after{content:"▾";margin-left:auto;font-size:1.1rem}.cr67[open]>summary::after{content:"▴"}'
      + '.cr67 nav{max-height:60vh;overflow:auto;padding:0 4px 8px}.cr67 nav a{display:flex;align-items:center;min-height:44px;border-top:1px solid var(--line,#d6dbe3);color:var(--ink,#16202c);text-decoration:none;font-size:1rem}'
      + '@media (min-width:901px){.cr67{display:none}}'
      // 15/12 : cibles tactiles ≥ 28 px sur téléphone (robot de contrôle « vitesse » : 542 boutons < 24 px dans Vols, 12 dans Avions, 4 dans Archives)
      + '@media (max-width:900px){button.cr-lk{min-height:28px;min-width:28px;padding-top:3px;padding-bottom:3px}#avTable th button,#avTable button{min-height:28px}'
      + '.v28-frise{margin-left:44px!important;margin-right:44px!important}.v28-frise div{width:86px!important}'  // frise de la fiche compagnie : débordait de 14 px (robot explorateur)
      + '[data-view="archives"] input:not([type=hidden]):not([type=checkbox]):not([type=radio]),[data-view="archives"] button,.v50-ok,.v50-imok{min-height:32px}}';
    document.head.appendChild(s);
  }
  function titres(sec) {
    return [].filter.call(sec.querySelectorAll('h3'), function (h) {
      return h.offsetParent && !h.closest('.cr67,.cr66,.v26-pied,.v19-p,.cr66-tabs,.v28-tabs,#apRes,#ciRes,.cr-av');
    });
  }
  function passe() {
    if (!mq.matches) return;
    var sec = [].filter.call(document.querySelectorAll('section[data-view]'), function (s) { return s.offsetParent && s.dataset.view !== 'accueil'; })[0];
    if (!sec) return;
    var H = titres(sec), d = sec.querySelector(':scope > .cr67');
    if (H.length < 4) { if (d) d.remove(); return; }
    styles();
    var sig = H.map(function (h) { return h.textContent; }).join('|');
    if (d && d.dataset.sig === sig) return;
    if (!d) {
      d = document.createElement('details'); d.className = 'cr67';
      var h2 = sec.querySelector(':scope > h2'), apres = sec.querySelector(':scope > .v26-band') || h2;
      if (apres && apres.parentNode === sec) sec.insertBefore(d, apres.nextSibling); else sec.prepend(d);
      d.addEventListener('click', function (e) {
        var a = e.target.closest('a[data-h]'); if (!a) return; e.preventDefault();
        var t = document.getElementById(a.dataset.h); d.open = false;
        if (t) setTimeout(function () { var y = t.getBoundingClientRect().top + window.scrollY - 56; window.scrollTo({ top: y, behavior: 'smooth' }); }, 30);
      });
    }
    d.dataset.sig = sig;
    d.innerHTML = '<summary>☰ Sommaire <span class="note">(' + H.length + ' parties)</span></summary><nav aria-label="Sommaire de la rubrique">'
      + H.slice(0, 40).map(function (h, i) { h.id = h.id || 'cr67-' + sec.dataset.view + '-' + i; return '<a href="#' + E(sec.dataset.view) + '" data-h="' + E(h.id) + '">' + E(h.textContent.replace(/\s+/g, ' ').trim().slice(0, 60)) + '</a>'; }).join('') + '</nav>';
  }
  var t = null;
  function plus_tard() { if (t) return; t = setTimeout(function () { t = null; passe(); }, 1200); }
  window.addEventListener('hashchange', plus_tard);
  if (mq.addEventListener) mq.addEventListener('change', plus_tard);
  function lancer() {
    styles();
    new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) { var n = M[i].target; if (n.closest && n.closest('.cr67')) continue; plus_tard(); return; } })
      .observe(document.body, { childList: true, subtree: true });
    plus_tard();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', lancer); else lancer();
})();
