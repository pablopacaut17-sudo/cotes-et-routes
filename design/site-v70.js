/* Cotes & Routes – site-v70 (21/12/2026) : page « ARCHIVES DES SOURCES » de l'Actualité (#archives-sources), demande de Pablo du 21/12.
   L'ancien dépôt d'archives de l'actualité a été désactivé par GitHub (il recopiait en masse 1,2 million d'articles) : on ne montre
   plus AUCUN titre ni texte d'article ancien, seulement les totaux (data/news/index.json : articles recensés par mois) et, pour
   chaque journal, un lien vers SES PROPRES archives en ligne (data/actualite/sources.json ; lien vérifié chaque semaine par le robot
   actualite-flux.yml dans data/actualite/etat.json, sinon l'accueil du journal). « Les articles se lisent directement chez chaque journal. »
   Recherche : « archives des sources », « anciens articles », « archives actualité », « journaux de l'actualité ». */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x) { return Number(x || 0).toLocaleString('fr-FR'); }
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  function sur(u) { return /^https?:\/\//.test(u || '') ? u : ''; }
  function J(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }); }
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var donnees = null;
  function charger() {
    return donnees || (donnees = Promise.all([
      J('data/news/index.json').catch(function () { return {}; }),
      J('data/actualite/sources.json').catch(function () { return { sources: [] }; }),
      J('data/actualite/etat.json').catch(function () { return {}; }),
      J('data/actualite/index.json').catch(function () { return {}; })
    ]));
  }
  function styles() {
    if ($('cr70css')) return;
    var st = document.createElement('style'); st.id = 'cr70css';
    st.textContent = '.cr70g{width:100%;height:auto;display:block;margin:8px 0 4px}.cr70g .b{fill:var(--accent,#E0731B)}.cr70g .b:hover{opacity:.75}' +
      '.cr70g text{fill:currentColor;font-size:11px;opacity:.75}.cr70g .gr{stroke:currentColor;opacity:.12}' +
      '.cr70t{width:100%;border-collapse:collapse;font-size:15px}.cr70t th,.cr70t td{padding:6px 8px;border-bottom:1px solid rgba(127,127,127,.2);text-align:left;vertical-align:top}' +
      '.cr70t td,.cr70t th{white-space:normal!important;word-break:normal;overflow-wrap:anywhere}.cr70t small{display:block;line-height:1.35}.cr70t td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.cr70s{overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}' +
      '.cr70k{display:flex;flex-wrap:wrap;gap:10px;margin:10px 0}.cr70k div{flex:1 1 140px;padding:10px 12px;border-radius:10px;background:rgba(127,127,127,.08)}.cr70k b{display:block;font-size:22px}' +
      '.cr70a{display:inline-block;padding:6px 0;min-height:28px}.cr70card{border:1px solid rgba(127,127,127,.25);border-radius:12px;padding:12px 14px;margin:12px 0}';
    document.head.appendChild(st);
  }
  function parAnnee(ix) {
    var y = {}, best = {};
    Object.keys(ix.months || {}).forEach(function (m) {
      var a = m.slice(0, 4); if (a < '2000' || a > '2026') return;
      y[a] = (y[a] || 0) + ix.months[m];
      if (!best[a] || ix.months[m] > ix.months[best[a]]) best[a] = m;
    });
    return { y: y, best: best };
  }
  function graphique(y) {
    var ans = Object.keys(y).sort(), max = Math.max.apply(null, ans.map(function (a) { return y[a]; }).concat([1]));
    var W = 640, H = 220, g = 34, b = 22, bw = (W - g - 6) / ans.length, h = '';
    [0.25, 0.5, 0.75, 1].forEach(function (f) {
      var yy = H - b - f * (H - b - 10);
      h += '<line class="gr" x1="' + g + '" x2="' + W + '" y1="' + yy + '" y2="' + yy + '"/><text x="' + (g - 4) + '" y="' + (yy + 4) + '" text-anchor="end">' + Math.round(max * f / 1000) + ' k</text>';
    });
    ans.forEach(function (a, i) {
      var hh = Math.max(1, y[a] / max * (H - b - 10)), x = g + i * bw + 1, w = Math.max(2, bw - 2), top = H - b - hh;
      h += '<path class="b" d="M' + x + ',' + (H - b) + 'V' + (top + 3) + 'q0,-3 3,-3h' + (w - 6) + 'q3,0 3,3V' + (H - b) + 'Z"><title>' + a + ' : ' + nf(y[a]) + ' articles recensés</title></path>';
      if (i % 4 === 0 || i === ans.length - 1) h += '<text x="' + (x + w / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + a + '</text>';
    });
    return '<svg class="cr70g" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Articles recensés par année, de 2000 à 2026">' + h + '</svg>';
  }
  function present(nom, liste) {
    var n = N(nom).replace(/ fr$| net$| com$/, '');
    for (var i = 0; i < liste.length; i++) { var m = N(liste[i]); if (m === n || m.indexOf(n) === 0) return true; }
    return false;
  }
  function rendre() {
    var box = $('cr70'); if (!box || box.dataset.ok) return;
    styles();
    charger().then(function (r) {
      var ix = r[0], cat = r[1].sources || [], etat = r[2] || {}, act = r[3] || {}, pa = parAnnee(ix), y = pa.y;
      var tot = Object.keys(y).reduce(function (s, a) { return s + y[a]; }, 0), nsrc = (ix.sources || []).length;
      var h = '<p>Cotes &amp; Routes ne conserve plus aucun titre ni texte de ces articles anciens : seulement leur nombre, pour montrer ce que les journaux ont publié sur l’aviation, et le chemin vers leurs propres archives.</p>' +
        '<div class="cr70k"><div><b>' + nf(tot) + '</b>articles recensés de 2000 à 2026</div><div><b>' + nf(nsrc) + '</b>journaux et sites différents</div><div><b>' + Object.keys(y).length + '</b>années couvertes</div></div>' +
        '<h3>Articles recensés par année</h3>' + graphique(y) +
        '<div class="cr70s"><table class="cr70t"><thead><tr><th>Année</th><th class="n">Articles recensés</th><th>Mois le plus fourni</th></tr></thead><tbody>' +
        Object.keys(y).sort().reverse().map(function (a) {
          var m = pa.best[a]; return '<tr><td>' + a + '</td><td class="n">' + nf(y[a]) + '</td><td>' + MOIS[+m.slice(5, 7) - 1] + ' (' + nf(ix.months[m]) + ')</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="note">Totaux tirés de l’index de l’ancienne archive (arrêtée le 20/12/2026). Le détail du nombre d’articles par journal n’avait pas été gardé dans cet index : le tableau ci-dessous indique, pour chaque journal suivi, s’il était présent dans l’archive et, depuis le 21/12/2026, combien de titres ses flux RSS officiels ont donnés.</p>' +
        '<h3>Les archives de chaque journal</h3><div class="cr70s"><table class="cr70t"><thead><tr><th>Journal</th><th>Ses archives en ligne</th></tr></thead><tbody>' +
        cat.map(function (s) {
          var L = (etat.liens || {})[s.nom] || {}, ok = L.ok && L.url === s.archives, u = sur(ok ? s.archives : s.accueil);
          var nb = (act.par_source || {})[s.nom];
          return '<tr><td><b>' + E(s.nom) + '</b><br><small>' + E(s.type || '') + (s.langue === 'en' ? ' · en anglais' : '') + ' · dans l’archive 2000-2026 : ' + (present(s.nom, ix.sources || []) ? 'oui' : 'non') +
            ' · ' + (s.flux ? nf(nb || 0) + ' titre' + ((nb || 0) > 1 ? 's' : '') + ' de son flux RSS depuis le 21/12' : 'pas de flux suivi') + '</small></td><td><a class="cr70a" href="' + E(u) + '" target="_blank" rel="noopener">' + (ok ? 'Archives ↗' : 'Site du journal ↗') + '</a></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="note">Liens vérifiés chaque semaine par le robot de l’actualité' + (etat.maj ? ' (dernier passage : ' + E(String(etat.maj).replace('T', ' à ')) + ' UTC)' : '') + ' ; quand la page d’archives d’un journal ne répond pas, le lien mène à son accueil. <a href="#actu">← Retour à l’actualité du jour</a></p>';
      box.innerHTML = h; box.dataset.ok = '1';
    }).catch(function () { box.innerHTML = '<p class="note">Archives des sources momentanément indisponibles.</p>'; });
  }
  // encart bien visible en tête de la rubrique Actualité
  function encart() {
    var sec = document.querySelector('section[data-view="actu"]'); if (!sec || $('cr70e')) return;
    styles();
    var d = document.createElement('div'); d.id = 'cr70e'; d.className = 'cr70card';
    d.innerHTML = '<b>📚 Archives des sources 2000-2026</b><br>Combien d’articles les journaux ont publié sur l’aviation, année par année, et le lien vers les archives de chacun. <a href="#archives-sources">Voir les archives des sources →</a>';
    var st = $('nwStatus'); if (st && st.parentNode === sec) sec.insertBefore(d, st); else sec.appendChild(d);
  }
  function vue() { return (location.hash || '').slice(1).split(/[?&]/)[0]; }
  function routage() { if (vue() === 'archives-sources') rendre(); }
  // grande recherche
  var RX = /\b(archives? (des )?sources?|anciens? articles?|archives? (de l )?actu(alite)?|actu(alite)? (archives?|ancienne|2000|passee)|journaux (de l )?actu(alite)?|articles? (de presse )?(d avant|anciens|de 20\d\d))\b/;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var mt = 0;
  function recherche() {
    var g = $('gRes'), b = $('cr70r'), n = N(question());
    if (!g) return;
    if (!RX.test(n)) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'cr70r'; b.className = 'cr70card'; styles(); }
    if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
    b.innerHTML = '<h3 style="margin-top:0">📚 Archives des sources de l’actualité (2000-2026)</h3><p>Articles recensés par année et liens vers les archives en ligne de chaque journal. Les articles se lisent directement chez chaque journal.</p><p><a href="#archives-sources">Ouvrir les archives des sources →</a></p>';
  }
  // Recherche universelle : titres de l'actualité (flux RSS officiels, 3 derniers mois) dont tous les mots importants correspondent
  var VIDE = { les: 1, des: 1, une: 1, pour: 1, dans: 1, avec: 1, sur: 1, par: 1, est: 1, the: 1, and: 1, for: 1, quel: 1, quelle: 1, quels: 1, combien: 1, vol: 1, vols: 1, avion: 1, avions: 1, actualite: 1, actu: 1, info: 1, infos: 1, nouvelles: 1, entre: 1, depuis: 1 };
  var moisActu = null;
  function actuItems() {
    return moisActu || (moisActu = J('data/actualite/index.json').then(function (ix) {
      var ms = Object.keys(ix.months || {}).sort().reverse().slice(0, 3);
      return Promise.all(ms.map(function (m) { return J('data/actualite/' + m.slice(0, 4) + '/' + m.slice(5, 7) + '.json').then(function (d) { return d.items || []; }).catch(function () { return []; }); }));
    }).then(function (L) { return [].concat.apply([], L); }).catch(function () { moisActu = null; return []; }));
  }
  var jetonA = 0;
  function rechercheActu() {
    var g = $('gRes'), q = question(), mots = N(q).split(' ').filter(function (w) { return w.length >= 3 && !VIDE[w] && !/^\d+$/.test(w); });
    var b = $('cr70n');
    if (!g || q.length < 4 || !mots.length || RX.test(N(q))) { if (b) b.remove(); return; }
    var n = ++jetonA;
    actuItems().then(function (items) {
      if (n !== jetonA) return;
      var r = items.filter(function (x) { var t = ' ' + N(x.t + ' ' + (x.r || '') + ' ' + x.s) + ' '; return mots.every(function (w) { return t.indexOf(' ' + w) >= 0; }); })
        .sort(function (a, c) { return a.d < c.d ? 1 : -1; }).slice(0, 5);
      b = $('cr70n');
      if (!r.length) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('div'); b.id = 'cr70n'; b.className = 'cr70card'; styles(); }
      if (b.previousElementSibling !== g) g.parentNode.insertBefore(b, g.nextSibling);
      b.innerHTML = '<h3 style="margin-top:0">📰 Dans l’actualité des journaux</h3>' + r.map(function (x) {
        return '<p style="margin:8px 0"><b>' + E(x.t) + '</b><br><small>' + E(x.s) + ' · ' + E(x.d.slice(8, 10) + '/' + x.d.slice(5, 7) + '/' + x.d.slice(0, 4)) + '</small>' + (x.r ? '<br>' + E(x.r) : '') +
          '<br><a href="' + E(sur(x.u)) + '" target="_blank" rel="noopener">Lire l’article sur ' + E(x.s) + ' ↗</a></p>';
      }).join('') + '<p class="note">Titres tirés des flux RSS officiels des journaux. <a href="#actu">Toute l’actualité →</a></p>';
    });
  }
  function demarrer() {
    encart(); routage();
    window.addEventListener('hashchange', routage);
    var sec = document.querySelector('section[data-view="archives-sources"]');
    if (sec) new MutationObserver(function () { if (sec.classList.contains('on') || sec.offsetParent) rendre(); }).observe(sec, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href="#archives-sources"]'); if (a) setTimeout(rendre, 30); });
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(function () { recherche(); rechercheActu(); }, 400); }); });
    var g = $('gRes'); if (g) new MutationObserver(function () { clearTimeout(mt); mt = setTimeout(function () { recherche(); rechercheActu(); }, 120); }).observe(g, { childList: true });
    window.CRArchivesSources = { rendre: rendre };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
