/* Cotes & Routes — site-v96 (02/01/2027, « Regard du passionné » : « Le jour le plus chargé du ciel »).
   Données : data/jour-charge/index.json et data/jour-charge/AAAA.json (robot jour-charge.yml, outils/jour-charge.py :
   archives ADSB.lol ODbL, avions de ligne captés en vol chaque journée, monde / pays de départ / compagnie).
   Affichage : rubrique #voyageurs (jour le plus chargé et le plus creux de chaque année, records, records battus cette semaine,
   courbe jour par jour d'une année, choix d'un pays ou d'une compagnie), fiche compagnie (record de la compagnie),
   recherche « jour le plus chargé du ciel », « record Air France », « jour le plus chargé en France ». */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var F = function (x) { return Number(x || 0).toLocaleString('fr-FR'); };
  var C = {}, B = 'data/jour-charge/';
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  var JS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  function D(j) {   // « 2024-07-19 » → « vendredi 19 juillet 2024 »
    try { var d = new Date(j + 'T12:00:00Z'); return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); } catch (e) { return j; }
  }
  var PN = null;
  function pays(p) {
    try { PN = PN || new Intl.DisplayNames(['fr'], { type: 'region' }); return PN.of(p) || p; } catch (e) { return p; }
  }
  function nc(ix, c) { var n = (ix.noms_compagnies || {})[c]; return String(n || c).replace(/\s*\(\d{4}\s*-\s*\d{4}\)\s*$/, ''); }
  function styles() {
    if ($('j96css')) return;
    var s = document.createElement('style'); s.id = 'j96css';
    s.textContent = '.j96{margin-top:14px;overflow-x:auto}.j96 svg{width:100%;height:auto;display:block;max-width:760px;color:var(--ink,#0E2235)}'
      + '.j96 table{width:100%;border-collapse:collapse;font-size:15px}.j96 td,.j96 th{padding:4px 6px;border-bottom:1px solid var(--line,#dde);text-align:right}'
      + '.j96 td:first-child,.j96 th:first-child{text-align:left}.j96 .pl{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}'
      + '.j96 .pl span{border:1px solid var(--line,#ccd);border-radius:999px;padding:2px 10px}'
      + '.j96 select{font-size:16px;min-height:44px;max-width:100%;border-radius:10px;padding:0 8px;margin:4px 6px 4px 0}';
    document.head.appendChild(s);
  }
  function index() { return J(B + 'index.json'); }
  function annees(ix) {
    return '<table><tr><th>Année</th><th>Jour le plus chargé</th><th>Avions</th><th>Jour le plus creux</th><th>Avions</th></tr>' + (ix.annees || []).map(function (a) {
      return '<tr><td>' + a.annee + (a.jours < 360 ? ' <small>(' + a.jours + ' j)</small>' : '') + '</td><td>' + E(D(a.plus_charge[0])) + '</td><td><b>' + F(a.plus_charge[1]) + '</b></td><td>'
        + (a.plus_creux ? E(D(a.plus_creux[0])) + '</td><td>' + F(a.plus_creux[1]) : '–</td><td>') + '</td></tr>';
    }).join('') + '</table>';
  }
  function recents(ix) {
    var r = ix.records_recents || {}, P = r.pays || [], K = r.compagnies || [];
    if (!P.length && !K.length) return '<p class="note">Aucun record battu dans les 7 derniers jours archivés.</p>';
    return '<h4>🏆 Records battus cette semaine (depuis 2023)</h4><ul>'
      + P.slice(0, 10).map(function (z) { return '<li>' + E(pays(z[0])) + ' : <b>' + F(z[1]) + '</b> avions au départ le ' + E(D(z[2])) + '</li>'; }).join('')
      + K.slice(0, 15).map(function (z) { return '<li>' + E(nc(ix, z[0])) + ' <small>(' + E(z[0]) + ')</small> : <b>' + F(z[1]) + '</b> avions en vol le ' + E(D(z[2])) + '</li>'; }).join('') + '</ul>';
  }
  function courbe(d, serie, titre) {
    var L = serie, n = L.length; if (n < 2) return '';
    var W = 720, H = 200, g = 44, hi = Math.max.apply(null, L) || 1;
    var px = function (i) { return (g + i * (W - g - 6) / (n - 1)).toFixed(1); }, py = function (v) { return (H - 22 - v / hi * (H - 34)).toFixed(1); };
    var s = '', mo = '', ax = '';
    L.forEach(function (v, i) { s += (i ? ' L' : 'M') + px(i) + ',' + py(v); });
    (d.jours || []).forEach(function (j, i) { var m = j.slice(5, 7); if (m !== mo) { mo = m; ax += '<line x1="' + px(i) + '" x2="' + px(i) + '" y1="8" y2="' + (H - 22) + '" stroke="currentColor" stroke-opacity=".12"/><text x="' + px(i) + '" y="' + (H - 6) + '" font-size="11" fill="currentColor">' + m + '</text>'; } });
    var im = L.indexOf(hi);
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + E(titre) + '">' + ax + '<text x="2" y="16" font-size="12" fill="currentColor">' + F(hi) + '</text><text x="2" y="' + (H - 24) + '" font-size="12" fill="currentColor">0</text>'
      + '<path d="' + s + '" fill="none" stroke="#0A7D6B" stroke-width="1.6"/><circle cx="' + px(im) + '" cy="' + py(hi) + '" r="4" fill="#C2410C"/></svg>'
      + '<p class="note"><small>' + E(titre) + ', jour par jour (mois en bas). Point orange : le jour le plus chargé (' + E(D(d.jours[im])) + ', ' + F(hi) + '). Un creux isolé est souvent une panne de réception.</small></p>';
  }
  var etat = { a: '', s: 'monde' };
  function serie(d, s) {
    if (s === 'monde') return { L: (d.monde || []).map(function (x) { return x[0]; }), t: 'Avions de ligne captés en vol dans le monde' };
    var k = s.slice(2);
    if (s.indexOf('p:') === 0) return { L: (d.pays || {})[k] || [], t: 'Avions de ligne au départ de : ' + pays(k) };
    return { L: (d.compagnies || {})[k] || [], t: 'Avions en vol de la compagnie ' + k };
  }
  function annee(ix) {
    var z = $('j96b'); if (!z) return;
    J(B + etat.a + '.json').then(function (d) {
      var x = serie(d, etat.s); if (!x.L.length) { z.innerHTML = '<p class="note">Pas de chiffres pour ce choix cette année-là (moins de 20 avions par jour).</p>'; return; }
      var hi = Math.max.apply(null, x.L), mx = x.L.indexOf(hi), o = [];
      x.L.forEach(function (v, i) { o.push([v, i]); }); o.sort(function (a, b) { return b[0] - a[0]; });
      z.innerHTML = courbe(d, x.L, x.t + ' (' + etat.a + ')') + '<p>Les 5 jours les plus chargés : ' + o.slice(0, 5).map(function (q) { return E(D(d.jours[q[1]])) + ' (' + F(q[0]) + ')'; }).join(' · ') + '</p>';
    }).catch(function () { z.innerHTML = '<p class="note">Année pas encore calculée.</p>'; });
  }
  function section() {
    var v = $('a95') || $('f94') || $('vy89'); if (!v) return;
    var b = $('j96'); if (!b) { b = document.createElement('div'); b.id = 'j96'; b.className = 'j96'; v.parentNode.insertBefore(b, v.nextSibling); }
    styles();
    index().then(function (ix) {
      var A = (ix.annees || []).map(function (a) { return a.annee; }); if (!etat.a) etat.a = String(A[A.length - 1] || '');
      var rp = ix.records_pays || {}, rc = ix.records_compagnies || {}, r0 = (ix.records_monde || [])[0], dn = ix.dernier || {};
      if (!b.querySelector('#j96a')) b.innerHTML = '<h3>📈 Le jour le plus chargé du ciel</h3><p>Chaque journée depuis ' + E(D(ix.premier_jour)) + ', les avions de ligne captés en vol par les récepteurs bénévoles d’ADSB.lol (' + F(ix.journees) + ' journées).</p>'
        + '<div class="pl">' + (r0 ? '<span>Record : <b>' + F(r0[1]) + '</b> avions le ' + E(D(r0[0])) + '</span>' : '') + '<span>Dernier jour archivé (' + E(D(dn.jour)) + ') : ' + F(dn.avions) + ' avions, ' + F(dn.rang_depuis_debut) + '<sup>e</sup> journée la plus chargée' + (dn.il_y_a_un_an ? ' ; il y a un an : ' + F(dn.il_y_a_un_an[1]) : '') + '</span></div>'
        + annees(ix) + recents(ix)
        + '<h4>📊 Jour par jour</h4><label>Année : <select id="j96a">' + A.map(function (a) { return '<option' + (String(a) === etat.a ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></label>'
        + '<label>Ciel : <select id="j96s"><option value="monde">Monde</option><optgroup label="Pays de départ">' + Object.keys(rp).slice(0, 80).map(function (p) { return '<option value="p:' + E(p) + '"' + ('p:' + p === etat.s ? ' selected' : '') + '>' + E(pays(p)) + '</option>'; }).join('')
        + '</optgroup><optgroup label="Compagnies">' + Object.keys(rc).slice(0, 150).map(function (c) { return '<option value="c:' + E(c) + '"' + ('c:' + c === etat.s ? ' selected' : '') + '>' + E(nc(ix, c)) + ' (' + E(c) + ')</option>'; }).join('') + '</optgroup></select></label><div id="j96b"></div>'
        + '<p class="note"><small>' + E(ix.regle || '') + ' Source : ' + E(ix.source || '') + '.</small></p>';
      annee(ix);
    }).catch(function () { b.innerHTML = '<h3>📈 Le jour le plus chargé du ciel</h3><p class="note">Calcul en cours : les chiffres apparaissent après le prochain passage du robot.</p>'; });
  }
  document.addEventListener('change', function (e) {
    var t = e.target; if (!t) return;
    if (t.id === 'j96a') { etat.a = t.value; index().then(annee); }
    if (t.id === 'j96s') { etat.s = t.value; index().then(annee); }
  });
  function trouverCie(ix, t, titre) {
    var rc = ix.records_compagnies || {}, u = String(t || '').trim().toUpperCase(), n = N(t), k;
    if (rc[u]) return u;
    try { var a = window.ALX && ALX[u]; if (a) for (k in rc) if (N(nc(ix, k)) === N(a[0])) return k; } catch (e) {}
    if (n.length > 3) {
      for (k in rc) if (N(nc(ix, k)) === n) return k;
      for (k in rc) { var x = N(nc(ix, k)); if (x && x.length > 4 && (' ' + n + ' ').indexOf(' ' + x + ' ') >= 0) return k; }
    }
    if (titre) { var U = String(titre).toUpperCase(); for (k in rc) if (new RegExp('\\(([^)]*\\b)?' + k + '\\b').test(U)) return k; }
    return null;
  }
  function paysExact(ix, n) { var rp = ix.records_pays || {}, p; for (p in rp) if (N(pays(p)) === n) return p; return null; }
  function trouverPays(ix, n) {
    var rp = ix.records_pays || {}, p;
    for (p in rp) { var x = N(pays(p)); if (x && (' ' + n + ' ').indexOf(' ' + x + ' ') >= 0) return p; }
    var M = { france: 'FR', etats: 'US', usa: 'US', allemagne: 'DE', espagne: 'ES', italie: 'IT', 'royaume': 'GB', angleterre: 'GB', suisse: 'CH', belgique: 'BE', canada: 'CA' };
    for (p in M) if ((' ' + n + ' ').indexOf(' ' + p + ' ') >= 0 && rp[M[p]]) return M[p];
    return null;
  }
  function fiche() {
    var ci = $('ciRes'); if (!ci || !ci.offsetParent || !ci.querySelector('h3')) return;
    var v = (($('ciA') || {}).value || '').trim(); if (!v) return;
    var old = $('j96c'); if (old && old.dataset.q === v) return;
    index().then(function (ix) {
      var c = trouverCie(ix, v, (ci.querySelector('h3') || {}).textContent), o = $('j96c');
      if (o && o.dataset.q === v) return; if (o) o.remove(); if (!c) return;
      styles(); var r = ix.records_compagnies[c], b = document.createElement('div'); b.id = 'j96c'; b.className = 'j96'; b.dataset.q = v;
      b.innerHTML = '<p>📈 <b>Son jour le plus chargé depuis ' + E(String(ix.premier_jour || '').slice(0, 4)) + '</b> : ' + F(r[1]) + ' avions captés en vol le ' + E(D(r[0])) + '. <a href="#voyageurs">Jour par jour ›</a></p>';
      var f = $('a95c') || $('f94c'); if (f && f.parentNode === ci) ci.insertBefore(b, f.nextSibling); else ci.appendChild(b);
    }).catch(function () {});
  }
  // recherche
  var RX = /\b(jours?|journees?) (le |la )?(plus (charge|chargee|chargees|charges|creux|creuse|calme|vide)|records?)\b|\brecords? (de |d )?(trafic|avions en vol|du ciel)\b|\bciel le plus (charge|plein)\b/, RX2 = /^(le )?record (de la compagnie |d avions (en vol )?|de trafic )?(d |de )?\w/;
  var VIDES = /\b(jours?|journees?|le|la|les|plus|charges?|chargees?|creux|creuse|calme|vide|du|de|d|des|en|au|a|ciel|records?|trafic|avions?|vol|monde|quel|quelle|est|a ete|ete|depart|compagnie|aerien|aerienne|l)\b/g, jeton = 0, mt = 0;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function boite(g) { var b = $('j96r'); if (!b) { b = document.createElement('div'); b.id = 'j96r'; b.className = 'j96'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0'; } if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g); styles(); return b; }
  function recherche() {
    var g = $('gRes'), n = N(question()), k = ++jeton, b = $('j96r');
    var fort = RX.test(n);
    if (!g || !(fort || RX2.test(n)) || /\b(accident|meteo|vent|pluie|bourse)\b/.test(n)) { if (b) b.remove(); return; }
    index().then(function (ix) {
      if (k !== jeton) return;
      var reste = n.replace(VIDES, ' ').replace(/\s+/g, ' ').trim(), pe = reste ? paysExact(ix, reste) : null, c = reste && !pe ? trouverCie(ix, reste) : null, p = pe || (!c && reste ? trouverPays(ix, reste) : null);
      if (c) { var r = ix.records_compagnies[c]; boite(g).innerHTML = '<h3 style="margin:0 0 4px">📈 Le jour le plus chargé de ' + E(nc(ix, c)) + ' (' + E(c) + ')</h3><p><b>' + F(r[1]) + '</b> avions captés en vol le ' + E(D(r[0])) + ' (depuis ' + E(D(ix.premier_jour)) + ').</p><p><a href="#voyageurs">Jour par jour ›</a></p>'; return; }
      if (!fort) { if (b) b.remove(); var bb = $('j96r'); if (bb) bb.remove(); return; }
      if (p) { var q = ix.records_pays[p]; boite(g).innerHTML = '<h3 style="margin:0 0 4px">📈 Le jour le plus chargé au départ de : ' + E(pays(p)) + '</h3><p><b>' + F(q[1]) + '</b> avions de ligne au départ le ' + E(D(q[0])) + ' (depuis ' + E(D(ix.premier_jour)) + ').</p><p><a href="#voyageurs">Jour par jour ›</a></p>'; return; }
      boite(g).innerHTML = '<h3 style="margin:0 0 4px">📈 Le jour le plus chargé du ciel</h3>' + annees(ix) + recents(ix) + '<p><a href="#voyageurs">Jour par jour, par pays et par compagnie ›</a></p>';
    }).catch(function () {});
  }
  // accueil, avec « Ce jour-là » (site-v91) : records battus cette semaine et ce jour-là les années passées.
  // Sur l'accueil, charge-vite.js ne laisse partir les données qu'au premier geste du visiteur : l'encart arrive alors.
  function accueilJour() {
    var sec = document.querySelector('section[data-view="accueil"]'); if (!sec || $('j96a0')) return;
    index().then(function (ix) {
      if ($('j96a0')) return;
      var r = ix.records_recents || {}, P = (r.pays || []).slice(0, 3), K = (r.compagnies || []).slice(0, 4), d = new Date(), md = ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), L = [];
      P.forEach(function (z) { L.push(E(pays(z[0])) + ' : ' + F(z[1]) + ' avions au départ le ' + E(D(z[2]))); });
      K.forEach(function (z) { L.push(E(nc(ix, z[0])) + ' : ' + F(z[1]) + ' avions en vol le ' + E(D(z[2]))); });
      var an = null; (ix.annees || []).forEach(function (a) { (a.top10 || []).forEach(function (t) { if (t[0].slice(5) === md && a.annee < d.getFullYear()) an = [t[0], t[1], a.annee]; }); });
      if (!L.length && !an) return;
      styles();
      var b = document.createElement('div'); b.id = 'j96a0'; b.className = 'j96';
      b.innerHTML = '<p>' + (an ? '📈 <b>Ce jour-là en ' + an[2] + '</b> : l’une des 10 journées les plus chargées de l’année (' + F(an[1]) + ' avions de ligne captés en vol). ' : '')
        + (L.length ? '🏆 <b>Records battus cette semaine</b> (depuis 2023) : ' + L.join(' · ') + '. ' : '') + '<a href="#voyageurs">Le jour le plus chargé du ciel ›</a></p>';
      var ap = $('v91a') || $('v83a') || $('v62Portail');
      if (ap && ap.parentNode) ap.parentNode.insertBefore(b, ap.nextSibling); else sec.insertBefore(b, sec.firstChild);
    }).catch(function () {});
  }
  function vue() { return (location.hash || '').replace(/^#/, '').split(/[?&=]/)[0]; }
  function ouvrir() { if (vue() === 'voyageurs') { setTimeout(section, 1500); setTimeout(section, 4500); } if (!vue() || vue() === 'accueil') setTimeout(accueilJour, 2500); }
  function demarrer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#j96r'))) { clearTimeout(mt); mt = setTimeout(recherche, 280); return; } }).observe(g, { childList: true });
    var ci = $('ciRes'); if (ci) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#j96c'))) { if (!ci._j96) ci._j96 = setTimeout(function () { ci._j96 = 0; fiche(); }, 1100); return; } }).observe(ci, { childList: true, subtree: true });
    ouvrir();
  }
  window.addEventListener('hashchange', ouvrir);
  window.CRJourCharge = { accueil: accueilJour, section: section, recherche: recherche, fiche: fiche };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
