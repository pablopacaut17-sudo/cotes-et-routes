/* Radar spotting : vols cargo (chantier « Cargo » du 29/12/2026, demande de Pablo du 28/12).
   Repères : ../data/cargo/reperes.json (robot cargo.yml : préfixes OACI des compagnies tout-cargo, adresses OACI et
   immatriculations des avions-cargos d'après nos archives et les fiches des appareils ; militaires écartés).
   - avion cargo dessiné en orange avec un petit colis sur la carte, badge « 📦 Cargo » dans la liste ;
   - bouton « 📦 Cargo seulement » (liste et carte) ;
   - fiche de l'avion : mention « 📦 Vol cargo ». */
(function () {
  'use strict';
  var R = null, seul = false, dernier = null;
  try { seul = localStorage.getItem('spot_cargo_seul') === '1'; } catch (e) {}
  fetch('../data/cargo/reperes.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d) return;
    R = { p: d.prefixes || {}, h: {}, i: {}, t: {} };
    (d.hex || []).forEach(function (x) { R.h[x] = 1; }); (d.immat || []).forEach(function (x) { R.i[x] = 1; }); (d.types || []).forEach(function (x) { R.t[x] = 1; });
    marquer();
  }).catch(function () {});
  function est(a) {
    if (!R || !a) return false;
    var m = /^([A-Z]{3})\d/.exec(String(a.flight || '').trim().toUpperCase());
    return !!((m && R.p[m[1]]) || R.h[String(a.hex || '').toLowerCase()] || R.i[String(a.r || '').toUpperCase()] || R.t[String(a.t || '').toUpperCase()]);
  }
  window.SPOT_CARGO = { est: est, seul: function () { return seul; } };
  var st = document.createElement('style');
  st.textContent = '.pl.pc svg path{fill:#C26A00;stroke:#fff;stroke-width:1.2}.pl.pc::after{content:"";position:absolute;right:6px;top:6px;width:8px;height:8px;background:#C26A00;border:1px solid #fff;border-radius:2px}.pl{position:relative}'
    + '.cg-b{display:inline-block;margin-left:6px;padding:1px 7px;border-radius:99px;background:#C26A00;color:#fff;font-size:.75rem;font-weight:700;vertical-align:middle}'
    + '#cgSeul{min-height:44px;margin:6px 0;padding:6px 14px;border-radius:10px;border:1px solid #C26A00;background:transparent;color:inherit;font:inherit;cursor:pointer}#cgSeul[aria-pressed="true"]{background:#C26A00;color:#fff}'
    + '.av.cg-cache{display:none!important}.cg-f{margin:8px 0;padding:8px 10px;border-left:4px solid #C26A00;border-radius:6px;background:rgba(194,106,0,.1)}';
  document.head.appendChild(st);
  function listeSpot() { return (window.SPOT && SPOT.liste) || []; }
  function parHex(h) { var L = listeSpot(); for (var i = 0; i < L.length; i++) if (L[i].a.hex === h) return L[i].a; return null; }
  function marquer() {
    if (!R) return;
    document.querySelectorAll('#avions .av[data-hex]').forEach(function (el) {
      var a = parHex(el.dataset.hex), c = est(a);
      el.classList.toggle('cg-cache', seul && !c);
      var t = el.querySelector('.t') || el.firstElementChild;
      if (c && t && !el.querySelector('.cg-b')) { var b = document.createElement('span'); b.className = 'cg-b'; b.textContent = '📦 Cargo'; t.appendChild(b); }
    });
    var av = document.getElementById('avions');
    if (av && !document.getElementById('cgSeul')) {
      var bt = document.createElement('button'); bt.type = 'button'; bt.id = 'cgSeul'; bt.textContent = '📦 Cargo seulement'; bt.setAttribute('aria-pressed', seul ? 'true' : 'false');
      bt.onclick = function () { seul = !seul; bt.setAttribute('aria-pressed', seul ? 'true' : 'false'); try { localStorage.setItem('spot_cargo_seul', seul ? '1' : '0'); } catch (e) {} marquer(); if (window.SPOT_REDESSINER) SPOT_REDESSINER(); };
      av.parentNode.insertBefore(bt, av);
    }
  }
  // fiche : on retient l'avion touché (liste ou carte), puis on ajoute la mention dans #fiche
  document.addEventListener('click', function (e) { var el = e.target.closest && e.target.closest('#avions .av[data-hex]'); if (el) { dernier = el.dataset.hex; setTimeout(fiche, 80); } }, true);
  function fiche() {
    var f = document.getElementById('fiche'); if (!f || !dernier || !R) return;
    var a = parHex(dernier), x = f.querySelector('.cg-f');
    if (!est(a)) { if (x) x.remove(); return; }
    if (x) return;
    var m = /^([A-Z]{3})\d/.exec(String(a.flight || '').trim().toUpperCase()), n = m && R.p[m[1]];
    var d = document.createElement('p'); d.className = 'cg-f'; d.innerHTML = '<b>📦 Vol cargo</b>' + (n ? ' · ' + String(n).replace(/[<&>]/g, '') : '') + ' · <a href="../#cargo">le cargo dans nos archives</a>';
    var h = f.querySelector('h2,h3'); if (h) h.after(d); else f.prepend(d);
  }
  var obs = new MutationObserver(function () { marquer(); fiche(); });
  function go() {
    var av = document.getElementById('avions'); if (av) obs.observe(av, { childList: true });
    var f = document.getElementById('fiche'); if (f) new MutationObserver(function () { setTimeout(fiche, 30); }).observe(f, { childList: true });
    marquer();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
