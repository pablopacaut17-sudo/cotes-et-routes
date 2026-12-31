/* Cotes & Routes : « 📜 Histoire » de chaque compagnie et de chaque aéroport (demande de Pablo du 30/12/2026).
   Données : data/histoire/ (robot histoire-cies-aeroports.yml, chaque lundi) :
   - histoire courte écrite par modèles de phrases à partir de Wikidata (CC0) + frise des dates clés ;
   - lien vers la grande fiche Wikipédia en français du site (f/….html) et extrait de sa partie « Histoire » (CC BY-SA 4.0) ;
   - sinon résumé de l'introduction de Wikipédia en anglais traduit par Argos Translate (logiciel libre), ou le lien
     « Lire l'histoire en anglais sur Wikipédia ».
   Place : TOUJOURS en tête de la partie « Historique » de la fiche (rangement site-v66), repliable ; raccourci « 📜 Histoire »
   dans le sommaire de la fiche aéroport (site-v75). Recherche universelle : « histoire Air France », « histoire aéroport de Delhi ».
   Lien vers la fiche compagnie : adresse directe #compagnie?c=AFR de design/site-v76.js. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var B = 'data/histoire/', C = {};
  function J(u) { if (!C[u]) C[u] = fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); C[u].catch(function () { delete C[u]; }); return C[u]; }
  function styles() {
    if ($('h76-css')) return;
    var s = document.createElement('style'); s.id = 'h76-css';
    s.textContent = '.h76{margin:8px 0 10px;border:1px solid var(--line,#d6dbe3);border-left:4px solid #8A5A2B;border-radius:12px;background:var(--surface,#fff);color:var(--ink,#16202c);max-width:100%;min-width:0}'
      + '.h76>summary{cursor:pointer;padding:12px 14px;font-weight:700;font-size:1.05rem;min-height:44px;box-sizing:border-box;list-style-position:inside}'
      + '.h76>summary small{font-weight:400;opacity:.75}'
      + '.h76 .h76-in{padding:0 14px 12px;line-height:1.55;overflow-wrap:anywhere}'
      + '.h76 p{margin:.45em 0}.h76 h4{margin:12px 0 4px;font-size:.98rem}'
      + '.h76 ol.h76-f{list-style:none;margin:6px 0;padding:0 0 0 14px;border-left:3px solid #C9A27A}'
      + '.h76 ol.h76-f li{position:relative;margin:0 0 7px;padding-left:6px}'
      + '.h76 ol.h76-f li:before{content:"";position:absolute;left:-21px;top:.45em;width:11px;height:11px;border-radius:50%;background:#8A5A2B;border:2px solid var(--surface,#fff)}'
      + '.h76 ol.h76-f b{display:block;font-size:.9rem}'
      + '.h76 .h76-n{font-size:.86rem;opacity:.8}'
      + '.h76 .h76-q{border-left:3px solid var(--line,#d6dbe3);padding:2px 0 2px 10px;margin:6px 0}'
      + '.h76 a.h76-b{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;margin:4px 6px 0 0;border-radius:10px;border:1px solid var(--line,#d6dbe3);text-decoration:none;color:inherit;background:var(--paper,#EEF2F4)}'
      + '#h76r{margin:0 0 12px;padding:12px 14px}';
    document.head.appendChild(s);
  }
  function corps(d, court) {
    var h = '', nom = d.nom || d.code;
    if (d.phrases && d.phrases.length) h += '<p>' + E((court ? d.phrases.slice(0, 3) : d.phrases).join(' ')) + '</p>';
    if (d.frise && d.frise.length) {
      h += '<h4>Dates clés</h4><ol class="h76-f">' + (court ? d.frise.slice(0, 6) : d.frise).map(function (f) { return '<li><b>' + E(f[1]) + '</b> ' + E(f[2]) + '</li>'; }).join('') + '</ol>';
    }
    if (court) return h;
    if (d.fiche) {
      if (d.fiche.histoire) h += '<h4>Extrait de la grande fiche</h4><p class="h76-q">' + E(d.fiche.histoire) + '</p><p class="h76-n">Texte de l’article <a href="' + E(d.fiche.wp) + '" target="_blank" rel="noopener">« ' + E(d.fiche.titre) + ' » de Wikipédia</a> (licence CC BY-SA 4.0).</p>';
      h += '<p><a class="h76-b" href="' + E(d.fiche.page) + '">📖 Toute l’histoire : la grande fiche « ' + E(d.fiche.titre) + ' » →</a></p>';
    } else if (d.en && d.en.fr) {
      h += '<h4>Résumé de Wikipédia en anglais</h4><p class="h76-q">' + E(d.en.fr) + '</p><p class="h76-n">Résumé de l’article <a href="' + E(d.en.url) + '" target="_blank" rel="noopener">« ' + E(d.en.titre) + ' » de Wikipédia en anglais</a> (licence CC BY-SA 4.0), traduit automatiquement par ' + E(d.en.trad || 'Argos Translate') + ', logiciel libre : la traduction peut contenir des erreurs.</p>';
    } else if (d.en || d.enwp) {
      var u = d.en ? d.en.url : 'https://en.wikipedia.org/wiki/' + encodeURIComponent(String(d.enwp).replace(/ /g, '_'));
      h += '<p><a class="h76-b" href="' + E(u) + '" target="_blank" rel="noopener">🌐 Lire l’histoire en anglais sur Wikipédia →</a></p>';
    }
    if (!d.fiche && d.frwp) h += '<p><a class="h76-b" href="https://fr.wikipedia.org/wiki/' + E(encodeURIComponent(d.frwp.replace(/ /g, '_'))) + '" target="_blank" rel="noopener">Article (court) de Wikipédia en français →</a></p>';
    if (!h) h = '<p>Pas encore d’histoire publiée pour ' + E(nom) + ' dans les sources libres (Wikidata, Wikipédia).</p>';
    h += '<p class="h76-n">Sources : ' + (d.q ? '<a href="https://www.wikidata.org/wiki/' + E(d.q) + '" target="_blank" rel="noopener">Wikidata ' + E(d.q) + '</a> (CC0), phrases écrites automatiquement par le robot du site' : 'aucun élément Wikidata trouvé pour le code ' + E(d.code)) + ' · mis à jour chaque semaine (' + E(d.maj || '') + ').</p>';
    return h;
  }
  function bloc(typ, code) { // 31/12 : on ne demande le fichier que si l'index le connaît (évite les 404, ex. TUS)
    var abs = { code: code, nom: code, absent: 1 };
    return J(B + 'index.json').then(function (I) {
      if (!I || !I[typ] || !I[typ][code]) return abs;
      return J(B + typ + '/' + code + '.json');
    }).catch(function () { return abs; });
  }

  /* ---------------- placement dans la fiche ---------------- */
  function codeAp(res) {
    var a = $('a75'); if (a && res.contains(a) && a.dataset.code) return a.dataset.code;
    var h = res.querySelector('.eco-head h3'); if (!h) return '';
    var m = h.textContent.match(/\b([A-Z0-9]{3})\s*·\s*([A-Z0-9]{4})\b/) || h.textContent.match(/\b([A-Z]{3})\b/);
    return m ? m[1] : '';
  }
  function codeCie(res) {
    var s = res.querySelector('.eco-head h3 .code'); if (!s) return '';
    var m = s.textContent.match(/\b([A-Z]{3})\b/); return m ? m[1] : '';
  }
  function placer(res, el) {
    var t = res.querySelector(':scope > .cr66-g[data-g="histo"]');
    if (t) {
      if (el.previousElementSibling !== t) t.after(el);
      el.style.order = t.style.order || '50000';
      var v = res.querySelector(':scope > .cr66-v[data-g="histo"]'); if (v) v.style.display = 'none';
    } else if (el.parentNode !== res) res.appendChild(el);
  }
  function fiche(typ, res, code) {
    if (!res || !res.offsetParent || !code || !res.querySelector('.eco-head')) return;
    var id = 'h76' + typ, el = $(id);
    if (el && el.dataset.code === code) { placer(res, el); som(el); return; }
    if (el) el.remove();
    styles();
    el = document.createElement('details'); el.id = id; el.className = 'h76 cr66-ca'; el.dataset.g = 'h76'; el.dataset.code = code;
    el.innerHTML = '<summary>📜 Histoire <small>chargement…</small></summary><div class="h76-in"></div>';
    placer(res, el); som(el);
    bloc(typ, code).then(function (d) {
      if (el.dataset.code !== code) return;
      var an = d.frise && d.frise.length ? d.frise[0][0].slice(0, 4) : '';
      el.querySelector('summary').innerHTML = '📜 Histoire · ' + E(d.nom || code) + (an ? ' <small>depuis ' + E(an) + (d.frise.length > 1 ? ' · ' + d.frise.length + ' dates clés' : '') + '</small>' : d.fiche ? ' <small>grande fiche</small>' : '');
      el.querySelector('.h76-in').innerHTML = corps(d, false);
      if (sessionStorage.getItem('h76-ouvrir') === code) { sessionStorage.removeItem('h76-ouvrir'); el.open = true; setTimeout(function () { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300); }
    });
  }
  function som(el) { // raccourci dans le sommaire de la fiche aéroport (site-v75)
    if (el.id !== 'h76ap') return;
    var n = document.querySelector('#a75 .a75-som'); if (!n || n.querySelector('[data-h76]')) return;
    var a = document.createElement('a'); a.href = '#'; a.setAttribute('data-h76', '1'); a.textContent = '📜 Histoire';
    n.insertBefore(a, n.firstChild);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-h76]'); if (!a) return;
    e.preventDefault(); e.stopPropagation();
    var el = $('h76ap'); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }, true);
  var tF = 0;
  function fiches() { // limité à un passage toutes les 350 ms (les fiches changent sans cesse pendant leur chargement)
    if (tF) return; tF = setTimeout(function () {
      tF = 0;
      var ap = $('apRes'), ci = $('ciRes');
      try { if (ap && ap.offsetParent) fiche('ap', ap, codeAp(ap)); } catch (x) {}
      try { if (ci && ci.offsetParent) fiche('cie', ci, codeCie(ci)); } catch (x) {}
    }, 350);
  }

  /* ---------------- recherche universelle ---------------- */
  var RX = /\b(histoire|historique|history|fondation|fondee?|creation|ouverture|naissance)\b/;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function trouver(I, q) {
    var n = N(q), veutAp = /\b(aeroport|airport|aerodrome)\b/.test(n), veutCie = /\b(compagnie|airline|airlines)\b/.test(n);
    var reste = n.replace(/\b(histoire|historique|history|fondation|fondee?|creation|ouverture|naissance|de|du|des|la|le|l|d|a|aeroport|aeroports|airport|aerodrome|compagnie|compagnies|aerienne|aeriennes|international|internationale|sa|son|quelle|est|raconte|moi)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (reste.length < 2) return null;
    var U = reste.toUpperCase().replace(/ /g, ''), best = null, sc = 0;
    function essai(typ, c, x, s) { s += typ === 'cie' ? Math.min(Math.log(1 + (x[5] || 0)) / Math.LN10 * 4, 12) : (x[5] || 0) * 3; if (s > sc) { sc = s; best = [typ, c, x]; } }
    if (!veutCie && /^[A-Z]{3}$/.test(U) && I.ap[U]) essai('ap', U, I.ap[U], 100);
    if (!veutAp && /^[A-Z]{3}$/.test(U) && I.cie[U]) essai('cie', U, I.cie[U], veutCie ? 101 : 95);
    if (sc >= 95) return best;
    if (!veutAp) Object.keys(I.cie).forEach(function (c) {
      var x = I.cie[c], m = N(x[0]); if (!m) return;
      var s = m === reste ? 88 + x[3] * 4 + x[4] * 2 : (m.indexOf(reste) === 0 && reste.length >= 4) ? 78 - Math.min(m.length - reste.length, 20) / 2 + x[3] * 4 + x[4] * 2 : 0;
      if (s) essai('cie', c, x, s + (veutCie ? 5 : 0));
    });
    if (!veutCie) Object.keys(I.ap).forEach(function (c) {
      var x = I.ap[c], v = N(x[1]), m = N(x[0]);
      var s = v === reste ? 84 + x[3] * 6 + x[4] * 2 : (reste.length >= 4 && (' ' + v + ' ').indexOf(' ' + reste + ' ') >= 0) ? 78 + x[3] * 6 + x[4] * 2 : (m.indexOf(reste) >= 0 && reste.length >= 4) ? 60 + x[3] * 6 + x[4] * 2 : (v.indexOf(reste) === 0 && reste.length >= 4) ? 55 + x[3] * 6 : 0;
      if (s) essai('ap', c, x, s + (veutAp ? 8 : 0));
    });
    return sc ? best : null;
  }
  var jet = 0, mt = 0;
  function recherche() {
    var g = $('gRes'), q = question(), b = $('h76r');
    if (!g || q.length < 6 || !RX.test(N(q))) { if (b) b.remove(); return; }
    var k = ++jet;
    J(B + 'index.json').then(function (I) {
      if (k !== jet) return;
      var t = trouver(I, q); b = $('h76r');
      if (!t) { if (b) b.remove(); return; }
      return bloc(t[0], t[1]).then(function (d) {
        if (k !== jet) return;
        styles(); b = $('h76r');
        if (!b) { b = document.createElement('div'); b.id = 'h76r'; b.className = 'h76'; }
        if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
        var lien = t[0] === 'ap' ? '#aeroport=' + t[1] : '#compagnie?c=' + t[1];
        b.innerHTML = '<h3 style="margin:0 0 4px">📜 Histoire · ' + E(d.nom || t[1]) + ' <small>(' + E(t[1]) + ')</small></h3>' + corps(d, true)
          + '<p><a class="h76-b" href="' + E(lien) + '" data-h76o="' + E(t[1]) + '">Toute l’histoire dans la fiche ' + (t[0] === 'ap' ? 'de l’aéroport' : 'de la compagnie') + ' →</a>'
          + (d.fiche ? '<a class="h76-b" href="' + E(d.fiche.page) + '">📖 Grande fiche</a>' : '') + '</p><p class="h76-n">Sources : Wikidata (CC0)' + (d.fiche ? ', Wikipédia (CC BY-SA 4.0)' : '') + '.</p>';
      });
    }).catch(function () {});
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-h76o]'); if (!a) return;
    try { sessionStorage.setItem('h76-ouvrir', a.getAttribute('data-h76o')); } catch (x) {}
  });

  function demarrer() {
    window.addEventListener('hashchange', fiches);
    new MutationObserver(function (M) {
      for (var i = 0; i < M.length; i++) { var t = M[i].target; if (t.nodeType === 1 && t.closest && !t.closest('.h76') && t.closest('#apRes,#ciRes')) { fiches(); return; } }
    }).observe(document.body, { childList: true, subtree: true });
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 400); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#h76r'))) { clearTimeout(mt); mt = setTimeout(recherche, 150); return; } }).observe(g, { childList: true });
    fiches();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
