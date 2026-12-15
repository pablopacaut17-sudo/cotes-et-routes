/* Cotes & Routes : RECHERCHE DANS TOUS LES TEXTES DU SITE (site-v65, 15/12/2026, demande de Pablo du 14/12 :
   « une réponse à n'importe quoi dans tous les endroits où on peut faire une recherche »).
   Complète la recherche universelle (site-v63) sans rien remplacer :
   1. Plein texte : les 5 400 grandes fiches encyclopédiques (aéroports, compagnies, avions, accidents, constructeurs)
      et les 1 400 questions-réponses, par un index léger (data/recherche/mots.json.gz, ≈ 1 Mo, chargé à la première
      recherche seulement ; robot .github/workflows/index-recherche.yml, script outils/index-recherche.py).
      Tolère les accents, les pluriels et les fautes de frappe (« trainées », « dégivrge », « pressurisaton »).
      Résultats classés (mots rares d'abord, titre avant texte) et groupés par type, sous les résultats de la recherche.
   2. Fautes de frappe dans l'actualité : le vocabulaire des titres des deux derniers mois propose la bonne écriture.
   3. Question en langage courant sans réponse vérifiée : le bouton « Demander à l'IA » existant (site-v63 / ia.js,
      relais et plafond inchangés) est toujours proposé en bas.
   Les boutons réutilisent les gestionnaires de site-v63 (classe cru-carte : data-q relance la recherche, data-ia ouvre l'IA)
   et de site-v30 (data-v30 : affiche une question-réponse). */
(function () {
  'use strict';
  if (window.CRTexte) return;
  var $ = function (id) { return document.getElementById(id); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function N(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  var VIDE = {};
  ('les des une que qui quoi quel quelle quels quelles est sont pour par avec dans sur sous aux comment pourquoi combien quand ces cet cette '
    + 'mon mes ton vos nos leur leurs plus moins tres pas avion avions vol vols etre avoir fait faire peut peuvent veux voudrais savoir dire '
    + 'explique expliquer entre apres avant depuis tout tous toute toutes elle elles ils aussi comme encore deja sans donc alors quoi chez '
    + 'combien quelle quels moi nous vous leur leurs vers aujourd hui').split(' ').forEach(function (w) { VIDE[w] = 1; });
  var GENRE = { faq: ['❓', 'Questions-réponses'], aeroport: ['🛬', 'Aéroports'], compagnie: ['🏢', 'Compagnies'], avion: ['✈️', 'Avions'],
    accident: ['⚠️', 'Accidents'], constructeur: ['🏭', 'Constructeurs'], fiche: ['📖', 'Fiches'] };

  /* ---------- Index (chargé une seule fois, à la demande) ---------- */
  var IDX = null;
  function index() {
    if (IDX) return IDX;
    IDX = fetch('data/recherche/mots.json.gz').then(function (r) {
      if (!r.ok || typeof DecompressionStream === 'undefined') return null;
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    }).then(function (d) {
      if (!d) return null;
      d.cles = Object.keys(d.mots); d.nd = d.docs.length; d.fr = {}; (d.freq || []).forEach(function (w) { d.fr[w] = 1; });
      d.titres = d.docs.map(function (x) { return ' ' + N(x[1]) + ' '; });
      d.vcles = Object.keys(d.voc || {});
      return d;
    }).catch(function () { IDX = null; return null; });
    return IDX;
  }
  function liste(d, w) {  // « 3,a,1 » → [3, 13, 14]
    var s = d.mots[w]; if (s == null) return [];
    if (typeof s !== 'string') return s;
    var o = [], v = 0; s.split(',').forEach(function (x) { v += parseInt(x, 36); o.push(v); }); return o;
  }
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var p = [], c, i, j, pp = null;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      c = [i]; var mini = i;
      for (j = 1; j <= b.length; j++) {
        c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
        if (c[j] < mini) mini = c[j];
      }
      if (mini > max) return max + 1;
      pp = p; p = c;
    }
    return p[b.length];
  }
  function racine(w) { return w.length > 5 ? w.replace(/(ees|ee|es|s|x|e)$/, '') : w; }
  /* Mots de l'index proches d'un mot tapé : exact (1), même racine / pluriel (0,9), une faute de frappe (0,6), deux (0,45) */
  function proches(d, t) {
    var out = {}, r = racine(t), max = t.length >= 8 ? 2 : t.length >= 5 ? 1 : 0;
    if (d.mots[t] != null) out[t] = 1;
    for (var i = 0; i < d.cles.length; i++) {
      var w = d.cles[i]; if (w === t) continue;
      if (r.length >= 5 && w.indexOf(r) === 0 && w.length - r.length <= 3) { out[w] = Math.max(out[w] || 0, 0.9); continue; }
      if (max && w.charAt(0) === t.charAt(0) && Math.abs(w.length - t.length) <= max) { var dd = dist(t, w, max); if (dd <= max) out[w] = Math.max(out[w] || 0, dd === 1 ? 0.6 : 0.45); }
    }
    return out;
  }
  function mots(q) {
    return N(q).split(' ').filter(function (w) { return w.length >= 4 && !VIDE[w] && !/^\d{5,}$/.test(w) || w.length === 3 && /\d/.test(w); })
      .filter(function (w, i, L) { return L.indexOf(w) === i; }).slice(0, 8);
  }
  function chercher(q) {
    var T0 = mots(q); if (!T0.length) return Promise.resolve(null);
    return index().then(function (d) {
      if (!d) return null;
      var T = T0.filter(function (t) { return !d.fr[t]; });  // « boeing », « aeroport » : trop courants pour trier
      if (!T.length) return null;
      var sc = {}, cov = {}, corr = [], fautes = false;
      T.forEach(function (t, k) {
        var P = proches(d, t), meilleur = null, mw = 0, parDoc = {};
        Object.keys(P).forEach(function (w) {
          var L = liste(d, w), idf = Math.log(1 + d.nd / (1 + L.length)), p = P[w] * idf;
          if (P[w] > mw || P[w] === mw && L.length > (meilleur ? liste(d, meilleur).length : 0)) { mw = P[w]; meilleur = w; }
          L.forEach(function (i) { if (!parDoc[i] || parDoc[i] < p) parDoc[i] = p; });
        });
        if (meilleur && meilleur !== t && mw < 0.9) fautes = true;
        corr.push(meilleur && mw < 0.9 ? meilleur : t);
        Object.keys(parDoc).forEach(function (i) {
          var b = d.titres[i].indexOf(' ' + racine(t)) >= 0 ? 1.5 : 1;  // le mot est dans le titre
          sc[i] = (sc[i] || 0) + parDoc[i] * b; cov[i] = (cov[i] || 0) + 1;
        });
      });
      // vocabulaire de l'actualité (fautes de frappe sur un mot absent des fiches)
      T.forEach(function (t, k) {
        if (corr[k] !== t || d.mots[t] != null || (d.voc || {})[t] || t.length < 5) return;
        var best = null, bc = 0;
        d.vcles.forEach(function (w) { if (w.charAt(0) === t.charAt(0) && dist(t, w, 1) <= 1 && d.voc[w] > bc) { bc = d.voc[w]; best = w; } });
        if (best) { corr[k] = best; fautes = true; }
      });
      var need = T.length <= 2 ? T.length : Math.ceil(T.length * 0.6);
      var R = Object.keys(sc).filter(function (i) { return cov[i] >= need; })
        .sort(function (a, b) { return cov[b] - cov[a] || sc[b] - sc[a]; }).slice(0, 24)
        .map(function (i) { return { i: +i, g: d.docs[i][0], t: d.docs[i][1], k: d.docs[i][2], s: sc[i] }; });
      var Q = N(q); corr = corr.join(' ');
      return { R: R, correction: fautes && corr !== T.join(' ') ? corr : '', T: T, Q: Q };
    });
  }

  /* ---------- Affichage sous les résultats ---------- */
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function estQuestion(q) { var n = N(q); return /\?/.test(q) || n.split(' ').length >= 4 || /^(comment|pourquoi|quel|quelle|quels|quelles|combien|qui|quand|ou|est ce|qu est|c est quoi|explique|difference|a quoi|peut on|faut il)\b/.test(n); }
  function boite() {
    var g = $('gRes'); if (!g) return null;
    var b = $('cru65');
    if (!b) { b = document.createElement('div'); b.id = 'cru65'; b.setAttribute('aria-live', 'polite'); }
    if (b.parentNode !== g.parentNode || b.previousElementSibling !== g) g.parentNode.insertBefore(b, g.nextSibling);
    return b;
  }
  function bq(txt, q) { return '<button type="button" class="tout-voir cru-b" data-q="' + E(q) + '" style="cursor:pointer;margin:4px 6px 4px 0;min-height:44px">' + txt + '</button>'; }
  var derniere = null, jeton = 0;
  function rendre(q, x) {
    var b = boite(); if (!b) return;
    var dejaVu = (($('gAns') || {}).textContent || '') + ' ' + (($('gRes') || {}).textContent || '') + ' ' + (($('v30R') || {}).textContent || '');
    var R = (x && x.R || []).filter(function (r) { return r.g === 'faq' ? dejaVu.indexOf(r.t) < 0 : true; });
    var verifiee = /Réponse vérifiée/.test(dejaVu);
    var html = '';
    if (x && x.correction && !/Vouliez-vous dire/.test(dejaVu)) html += '<p class="note">Faute de frappe ?</p><p>Vouliez-vous dire ' + bq('« ' + E(x.correction) + ' »', x.correction) + '</p>';
    var ga = $('gAns'), sec = $('cruSecours'), replie = R.length && ga && (ga.textContent.length - (sec ? sec.textContent.length : 0)) > 30;  // la recherche a déjà répondu : bloc replié
    if (R.length) {
      var ordre = [], G = {};
      R.slice(0, 12).forEach(function (r) { var g = GENRE[r.g] ? r.g : 'fiche'; if (!G[g]) { G[g] = []; ordre.push(g); } if (G[g].length < 5) G[g].push(r); });
      var nR = ordre.reduce(function (s, g) { return s + G[g].length; }, 0);
      html += (replie ? '<details><summary style="cursor:pointer;min-height:44px;display:flex;align-items:center"><b>📚 Voir aussi dans les textes du site (' + nR + ')</b></summary>'
          : '<p class="note">Dans les textes du site · fiches encyclopédiques et questions-réponses</p><h3 style="font-size:1.1rem;margin:.2em 0 .4em">« ' + E(q) + ' » apparaît dans :</h3>')
        + ordre.map(function (g) {
          return '<div class="cru65-g"><p style="margin:8px 0 2px"><b>' + GENRE[g][0] + ' ' + GENRE[g][1] + '</b></p>'
            + G[g].map(function (r) {
              return r.g === 'faq'
                ? '<a href="#" class="cru65-l" data-v30="' + E(r.k) + '">' + E(r.t) + '</a>'
                : '<a href="#" class="cru65-l" data-q="' + E(r.k) + '">' + E(r.t) + '</a>';
            }).join('') + '</div>';
        }).join('') + (replie ? '</details>' : '');
    }
    if (estQuestion(q) && !verifiee) html += '<p style="margin-top:10px">La réponse n’est pas là ? ' + '<button type="button" class="tout-voir cru-b" data-ia="1" style="cursor:pointer;min-height:44px">✨ Demander à l’IA</button></p>';
    var ouvert = b.querySelector('details[open]') && b.getAttribute('data-q') === q; b.setAttribute('data-q', q);
    if (ouvert) html = html.replace('<details>', '<details open>');
    b.innerHTML = html ? '<div class="sheet cru-carte cru65" style="grid-template-columns:minmax(0,1fr);margin-top:10px"><div style="min-width:0">' + html + '</div></div>' : '';
  }
  function apres() {
    var q = question(), b = $('cru65');
    if (q === derniere) { if (b && b.previousElementSibling !== $('gRes')) boite(); return; }
    derniere = q; var mon = ++jeton;
    if (b) b.innerHTML = '';
    if (q.length < 3) return;
    setTimeout(function () {
      if (mon !== jeton || q !== question()) return;
      chercher(q).then(function (x) {
        if (mon !== jeton || q !== question()) return;
        rendre(q, x);
        setTimeout(function () { if (mon === jeton && q === question()) rendre(q, x); }, 2500);  // après les réponses vérifiées arrivées plus tard
      }).catch(function () {});
    }, 700);
  }
  // Liens du bloc : relancer la recherche (titre d'une fiche) ou afficher une question-réponse (site-v30)
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.cru65-l'); if (!a) return;
    e.preventDefault();
    if (a.hasAttribute('data-v30')) { setTimeout(function () { var r = $('v30R'); if (r) r.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 400); return; }  // site-v30 affiche la réponse
    var q = a.getAttribute('data-q');
    if (window.CRU) return;  // site-v63 relance déjà la recherche (bouton data-q dans une carte cru-carte)
    try { window.syncSearch(q, 'cru'); } catch (er) { }
  });
  var st = document.createElement('style');
  st.textContent = '.cru65-l{display:block;padding:10px 4px;min-height:44px;box-sizing:border-box;border-bottom:1px solid rgba(127,127,127,.18);text-decoration:none;overflow-wrap:anywhere}'
    + '.cru65-l:hover{text-decoration:underline}.cru65-g{margin-bottom:6px}';
  document.head.appendChild(st);
  /* ---------- Les autres champs (aéroport, compagnie, pays, départ / arrivée…) ----------
     site-v63 branche déjà les champs de recherche et les filtres ; ici les 22 champs de saisie des rubriques :
     si ce qui est tapé est autre chose que ce que le champ attend (une immatriculation dans le champ « aéroport »,
     un vol, une adresse OACI, une date, une question), une ligne propose la recherche universelle. */
  function brancherSaisie(inp) {
    if (inp.dataset.cruf || inp.dataset.cru65 || /^gq\d?$/.test(inp.id)) return; inp.dataset.cru65 = '1';
    var l = document.createElement('div'); l.className = 'cru-partout'; l.hidden = true;
    (inp.parentNode.tagName === 'LABEL' ? inp.parentNode : inp).insertAdjacentElement('afterend', l);
    var t = null;
    inp.addEventListener('input', function () {
      clearTimeout(t); var q = inp.value.trim(); l.hidden = true;
      if (q.length < 4 || !window.CRU) return;
      t = setTimeout(function () {
        var R = window.CRU.reconnaitre || {}, quoi = '';
        try { if (R.hex && R.hex(q)) quoi = 'une adresse OACI d’avion'; else if (R.vol && R.vol(q)) quoi = 'un numéro de vol'; else if (R.date && R.date(q)) quoi = 'une date'; else if (estQuestion(q) && N(q).split(' ').length >= 3) quoi = 'une question'; } catch (e) {}
        var montrer = function (html) { if (inp.value.trim() !== q) return; l.innerHTML = html; l.hidden = false; };
        if (quoi) montrer('<button type="button" class="cru-tout" data-q="' + E(q) + '">🔎 Chercher « ' + E(q) + ' » dans tout le site (' + quoi + ')</button>');
        try { if (R.immat) R.immat(q).then(function (x) { if (x) montrer('<button type="button" class="cru-tout" data-q="' + E(x.im) + '">🛩️ ' + E(x.im) + ' est une immatriculation : ouvrir la fiche de l’avion et l’historique de ses vols</button>'); }, function () {}); } catch (e) {}
      }, 400);
    });
  }
  function balayerSaisies() {
    document.querySelectorAll('section[data-view] input[placeholder]:not([data-cruf]):not([data-cru65])').forEach(function (i) {
      if (i.type !== 'text' || i.matches('input[type="search"], input[id$="Q"]')) return;
      brancherSaisie(i);
    });
  }
  function demarrer() {
    balayerSaisies(); setTimeout(balayerSaisies, 4000); window.addEventListener('hashchange', function () { setTimeout(balayerSaisies, 800); });
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { setTimeout(apres, 120); }); });
    var g = $('gRes'); if (g) new MutationObserver(function () { setTimeout(apres, 50); }).observe(g, { childList: true });
    apres();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
  window.CRTexte = { chercher: chercher, index: index };
})();
