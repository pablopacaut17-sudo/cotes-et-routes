/* Cotes & Routes — site-v76 (29/12/2026, séance 3 « Trafic en direct comme Flightradar » : secours puis « Battre Flightradar »).
   Demande de Pablo (25/12) : « ajoute tout ce qui pourrait être intéressant pour battre et concurrencer Flightradar, sur la carte en direct,
   les aéroports, les vols, les compagnies ».
   - Fiche compagnie (#compagnie, bloc #ciRes) : « 📊 La compagnie dans nos archives » en tête : mouvements observés par jour, rang mondial,
     évolution sur un an et mois par mois depuis 2023 (graphique SVG sans bibliothèque), aéroports principaux (liens vers les fiches aéroport),
     pays, gros porteurs par modèle (liens vers #gros-porteurs?t=…), ses lignes du top 300 (data/lignes/top300.json, avec sa part).
   - Adresse directe #compagnie?c=AFR (aussi AF ou « Air France ») : ouvre la fiche (le site n'avait pas d'adresse directe).
   - Page #gros-porteurs : classement des compagnies (mouvements par jour, gros porteurs par jour) sous les records du jour.
   - Recherche universelle : « statistiques Air France », « compagnie AFR », « classement des compagnies ».
   - Carte en direct (#direct) : bouton « 🌦️ Météo des aéroports » : METAR des aéroports en couleur (catégorie de vol) et zones SIGMET
     en cours (data/weather.json et data/officiel/sigmet.json, NOAA, domaine public), réglage gardé sur l'appareil.
   - Carte en direct : « ⏪ Rejouer les dernières 48 heures » (branche « traces », positions toutes les 10 min, curseur du temps, lecture).
   Données : data/aeroports/cies/ (robot aeroports-fiches.yml, outils/fiches-aeroports.py → stats_compagnies, NOS archives ADS-B depuis 2023).
   Aucune donnée ni photo de Flightradar24, aviation militaire écartée par le robot. */
(function () {
  'use strict';
  if (window.CR76) return;
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { if (x == null || isNaN(x)) return '—'; return Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d == null ? 0 : d }); }
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  function Jo(u) { return J(u).catch(function () { return null; }); }
  var DN = null; try { DN = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch (e) {}
  function pays(iso) { try { return DN && iso ? DN.of(iso) : iso; } catch (e) { return iso || ''; } }
  function drap(iso) { return iso && /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(127397 + iso.charCodeAt(0), 127397 + iso.charCodeAt(1)) : ''; }
  function court(v) { return String(v || '').split(/[(,\/]/)[0].trim(); }
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  function moisFr(m) { return MOIS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
  function jourFr(j) { var d = new Date(j + 'T12:00:00Z'); return d.getUTCDate() + ' ' + MOIS[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  var B = 'data/aeroports/cies/';
  function vue() { return (location.hash || '#accueil').slice(1).split(/[?&=\/]/)[0]; }

  function styles() {
    if ($('cr76css')) return;
    var s = document.createElement('style'); s.id = 'cr76css';
    s.textContent = '.c76{border:1px solid var(--line,#C2CED8);border-radius:16px;padding:14px;margin:12px 0 18px;background:var(--surface,#F6F8FA);max-width:100%;box-sizing:border-box;overflow:hidden;width:100%;flex:1 1 100%}' +
      '.c76 h3{margin:0 0 4px;font-size:1.15rem}.c76 h4{margin:16px 0 6px;font-size:1rem}.c76-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:10px 0}' +
      '.c76-k div{background:var(--bg,#fff);border:1px solid var(--line,#C2CED8);border-radius:12px;padding:8px 10px}.c76-k b{display:block;font-size:1.25rem}.c76-k span{font-size:.82rem;opacity:.8}' +
      '.c76 table{border-collapse:collapse;width:100%;font-size:.9rem}.c76 td,.c76 th{padding:5px 6px;border-bottom:1px solid var(--line,#C2CED8);text-align:left;vertical-align:top}.c76 td.n{text-align:right;white-space:nowrap}.c76 th.n{text-align:right}.c76 td{overflow-wrap:anywhere}' +
      '.c76-sc{overflow-x:auto;max-width:100%}.c76-note{font-size:.82rem;opacity:.75;margin:6px 0}.c76-up{color:#2E9D62;font-weight:700}.c76-down{color:#C2187A;font-weight:700}' +
      '.c76-bar{height:8px;border-radius:4px;background:#1B6FD1;display:block;min-width:2px}.c76-svg{width:100%;height:auto;display:block;margin:6px 0}.c76-svg text{font-size:10px;fill:currentColor;opacity:.75}' +
      '.c76 details{border:1px solid var(--line,#C2CED8);border-radius:12px;margin:8px 0;background:var(--bg,#fff)}.c76 details>summary{cursor:pointer;padding:10px 12px;font-weight:700;min-height:24px}.c76 details>div{padding:0 12px 12px;overflow-x:auto}' +
      '.c76 a{word-break:break-word}.c76-lec{font-size:.85rem;min-height:1.2em}@media (max-width:520px){.c76 td,.c76 th{padding:4px 2px;font-size:.8rem}.c76{padding:10px 8px}.c76 details>div{padding:0 6px 10px}}';
    document.head.appendChild(s);
  }

  /* courbe mois par mois (mouvements par jour) */
  function courbe(id, M) {
    var K = Object.keys(M).sort(); if (K.length < 2) return '';
    var W = 640, H = 190, g = 34, b = 22, max = 1;
    K.forEach(function (k) { if (M[k] > max) max = M[k]; });
    var pas = Math.pow(10, Math.floor(Math.log10(max))), m2 = Math.ceil(max / pas) * pas; if (m2 / pas <= 2) pas /= 2; max = m2;
    var X = function (i) { return g + (W - g - 8) * i / (K.length - 1); }, Y = function (v) { return H - b - (H - b - 8) * v / max; };
    var h = '<svg class="c76-svg" id="' + id + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Évolution mois par mois">';
    for (var y = 0; y <= max; y += pas) h += '<line x1="' + g + '" x2="' + W + '" y1="' + Y(y) + '" y2="' + Y(y) + '" stroke="currentColor" stroke-opacity=".12"/><text x="' + (g - 4) + '" y="' + (Y(y) + 3) + '" text-anchor="end">' + nf(y) + '</text>';
    K.forEach(function (k, i) { if (k.slice(5) === '01' || i === 0) h += '<text x="' + X(i) + '" y="' + (H - 6) + '" text-anchor="middle">' + k.slice(0, 4) + '</text><line x1="' + X(i) + '" x2="' + X(i) + '" y1="8" y2="' + (H - b) + '" stroke="currentColor" stroke-opacity=".08"/>'; });
    h += '<polyline fill="none" stroke="#1B6FD1" stroke-width="2.5" points="' + K.map(function (k, i) { return X(i).toFixed(1) + ',' + Y(M[k]).toFixed(1); }).join(' ') + '"/>';
    K.forEach(function (k, i) { h += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(M[k]).toFixed(1) + '" r="7" fill="transparent" data-l="' + E(moisFr(k) + ' : ' + nf(M[k]) + ' mouvements par jour') + '"/>'; });
    return h + '</svg><p class="c76-lec" id="' + id + 'l">Touchez la courbe pour lire un mois.</p>';
  }
  function brancherCourbe(box, id) {
    var s = box.querySelector('#' + id), l = box.querySelector('#' + id + 'l'); if (!s || !l) return;
    s.addEventListener('click', function (e) {
      var r = s.getBoundingClientRect(), x = e.clientX, best = null, bd = 1e9;
      s.querySelectorAll('circle').forEach(function (c) { var cr = c.getBoundingClientRect(), d = Math.abs(cr.left + cr.width / 2 - x); if (d < bd) { bd = d; best = c; } });
      if (best && r.width) l.textContent = best.getAttribute('data-l');
    });
  }

  /* ---------------- la fiche compagnie ---------------- */
  function idx() { return J(B + 'index.json'); }
  function trouver(q) {
    return idx().then(function (I) {
      var L = I.compagnies || [], U = String(q || '').trim().toUpperCase(), n = N(q), c = null;
      c = L.filter(function (x) { return x[0] === U; })[0];
      if (!c && /^[A-Z0-9]{2}$/.test(U)) { try { var al = window.ALX || {}; for (var k in al) if (al[k] && al[k][1] === U) { c = L.filter(function (x) { return x[0] === k; })[0]; if (c) break; } } catch (e) {} }
      if (!c && n.length >= 3) c = L.filter(function (x) { return N(x[1]) === n; })[0] || L.filter(function (x) { var m = N(x[1]); return n.length >= 4 && (m.indexOf(n) === 0 || (' ' + n + ' ').indexOf(' ' + m + ' ') >= 0); })[0];
      return c ? c[0] : null;
    });
  }
  function codeDepuisFiche(ci) {
    var v = (($('ciA') || {}).value || '').trim(), h = ci.querySelector('.eco-head'), t = h ? h.textContent : '';
    var m = t.match(/\b([A-Z]{3})\s*·\s*[A-Z0-9]{2}\b/) || t.match(/\b([A-Z]{3})\b/);
    return idx().then(function (I) {
      var set = {}; (I.compagnies || []).forEach(function (x) { set[x[0]] = 1; });
      if (m && set[m[1]]) return m[1];
      return trouver(v);
    });
  }
  function rendreCie(ci, code) {
    styles();
    var old = ci.querySelector('.c76'); if (old) old.remove();
    var box = document.createElement('div'); box.className = 'c76'; box.dataset.code = code;
    box.innerHTML = '<p class="c76-note">Statistiques de ' + E(code) + ' dans nos archives…</p>';
    var h = ci.querySelector('.eco-head'); if (h && h.nextSibling) h.parentNode.insertBefore(box, h.nextSibling); else ci.insertBefore(box, ci.firstChild);
    Promise.all([J(B + code + '.json'), Jo('data/lignes/top300.json'), Jo('data/aeroports/gros-porteurs.json'), Jo('data/airports.json')]).then(function (r) {
      if (!box.isConnected || box.dataset.code !== code) return;
      var F = r[0], T = r[1], G = r[2], NOMS = {}; (((r[3] || {}).airports) || []).forEach(function (x) { NOMS[x[0]] = String(x[2] || '').replace(/\s*(International|Intl\.?|Regional)?\s*(Airport|Aéroport|Aeroporto|Aeropuerto|Flughafen)\s*/gi, ' ').trim(); }); var r30 = F.r30, evo = F.yoy && F.yoy.evo;
      var html = '<h3>📊 ' + E(F.nom || code) + ' dans nos archives</h3><p class="c76-note">Vols observés du ' + E(jourFr(F.periode[0])) + ' au ' + E(jourFr(F.periode[1])) + ' (30 jours), d’après l’indicatif radio (préfixe ' + E(code) + ').</p>' +
        '<div class="c76-k"><div><b>' + nf(r30.par_jour) + '</b><span>mouvements par jour (décollages + atterrissages)' + (evo != null && Math.abs(evo) <= 60 ? ' · <span class="' + (evo >= 0 ? 'c76-up' : 'c76-down') + '">' + (evo > 0 ? '+' : '') + nf(evo, 1) + ' % sur un an</span>' : '') + '</span></div>' +
        '<div><b>' + nf(F.rang) + '<sup>e</sup></b><span>compagnie du monde sur ' + nf(F.sur) + ' (mouvements observés)</span></div>' +
        '<div><b>' + nf(r30.aeroports) + '</b><span>aéroports · ' + nf(r30.pays) + ' pays</span></div>' +
        '<div><b>' + (r30.gp_par_jour ? 'au moins ' + nf(r30.gp_par_jour) : '0') + '</b><span>mouvements de gros porteurs par jour</span></div></div>';
      // évolution
      html += '<h4>📈 Évolution mois par mois depuis ' + E(Object.keys(F.mois).sort()[0].slice(0, 4)) + '</h4>' + courbe('c76m', F.mois);
      var A = Object.keys(F.annees).sort();
      if (A.length) html += '<div class="c76-sc"><table><tr><th>Année</th><th class="n">Par jour</th><th class="n">Évol.</th></tr>' + A.map(function (y, i) {
        var p = i ? F.annees[A[i - 1]] : null, e = p ? 100 * (F.annees[y] / p - 1) : null;
        return '<tr><td>' + E(y) + (y === A[A.length - 1] ? ' <small>(en cours)</small>' : '') + (y === '2023' ? ' <small>(depuis le 16 févr.)</small>' : '') + '</td><td class="n">' + nf(F.annees[y]) + '</td><td class="n">' + (e == null ? '' : '<span class="' + (e >= 0 ? 'c76-up' : 'c76-down') + '">' + (e > 0 ? '+' : '') + nf(e, 1) + ' %</span>') + '</td></tr>';
      }).join('') + '</table></div><p class="c76-note">Une partie des hausses vient de nos récepteurs ADS-B communautaires, toujours plus nombreux : à lire comme une tendance, pas comme un chiffre officiel.</p>';
      // aéroports
      var maxA = (F.aeroports[0] || [0, 0, 0, 1])[3] || 1;
      html += '<details open><summary>🛫 Ses aéroports principaux <small>(' + nf(r30.aeroports) + ')</small></summary><div><table><tr><th>Aéroport</th><th class="n">Par jour</th></tr>' + F.aeroports.slice(0, 15).map(function (a) {
        return '<tr><td>' + drap(a[2]) + ' <a href="#aeroport=' + E(a[0]) + '">' + E(NOMS[a[0]] || court(a[1]) || a[0]) + '</a> <small>' + E(a[0]) + '</small><span class="c76-bar" style="width:' + Math.max(2, Math.round(100 * a[3] / maxA)) + '%"></span></td><td class="n">' + nf(a[3], 1) + '</td></tr>';
      }).join('') + '</table></div></details>';
      // pays
      if (F.pays.length) html += '<details><summary>🌍 Pays desservis <small>(' + nf(r30.pays) + ')</small></summary><div><p>' + F.pays.map(function (p) { return drap(p[0]) + ' ' + E(pays(p[0])) + ' <small>(' + nf(p[1], 1) + ')</small>'; }).join(' · ') + '</p><p class="c76-note">Entre parenthèses : mouvements par jour dans le pays.</p></div></details>';
      // gros porteurs
      if (F.gros_porteurs.length) {
        var fam = (G && G.familles) || {};
        html += '<details' + (r30.gp_par_jour >= 10 ? ' open' : '') + '><summary>🐋 Ses gros porteurs par modèle</summary><div><table><tr><th>Modèle</th><th class="n">Par jour</th></tr>' + F.gros_porteurs.slice(0, 14).map(function (g) {
          return '<tr><td><a href="#gros-porteurs?t=' + E(g[0]) + '">' + E(g[1]) + '</a> <small>' + E(g[0]) + (fam[g[0]] ? ' · famille ' + E(fam[g[0]]) : '') + '</small></td><td class="n">' + nf(g[2], 1) + '</td></tr>';
        }).join('') + '</table><p class="c76-note">Gros porteurs = catégorie de sillage « H » ou « J » de l’OACI. Ce sont des mouvements observés, pas la flotte : la flotte enregistrée est plus haut dans la fiche.</p></div></details>';
      }
      // lignes du top 300
      var LT = ((T && T.lignes) || []).map(function (l) { var c = (l.cies || []).filter(function (x) { return x[0] === code; })[0]; return c ? [l, c[3]] : null; }).filter(Boolean);
      if (LT.length) html += '<details' + (LT.length ? ' open' : '') + '><summary>🔝 Ses lignes parmi les 300 plus fréquentées du monde <small>(' + LT.length + ')</small></summary><div><table><tr><th>Ligne</th><th class="n">Rang</th><th class="n">Sa part</th></tr>' + LT.slice(0, 25).map(function (x) {
        var l = x[0]; return '<tr><td><a href="#top-lignes?l=' + E(l.a + '-' + l.b) + '">' + E(court(l.va) || l.a) + ' ↔ ' + E(court(l.vb) || l.b) + '</a> <small>' + E(l.a + '-' + l.b) + '<br>' + nf(l.j, 0) + ' vols/jour</small></td><td class="n">' + nf(l.r) + '<sup>e</sup></td><td class="n">' + nf(x[1], 1) + ' %</td></tr>';
      }).join('') + '</table></div></details>';
      html += '<p class="c76-note">' + E(F.source) + ' <a href="#gros-porteurs">Classement des compagnies →</a></p>';
      box.innerHTML = html; brancherCourbe(box, 'c76m');
    }).catch(function () { if (box.isConnected) box.innerHTML = '<p class="c76-note">📊 Pas assez de vols de ' + E(code) + ' dans nos archives des 30 derniers jours pour en faire les statistiques (au moins 4 mouvements par jour).</p>'; });
  }
  function surveillerCie() {
    var ci = $('ciRes'); if (!ci) return;
    var t = 0, dern = '';
    function voir() {
      if (!ci.querySelector('.eco-head') || ci.querySelector('.eco-load')) return;
      var sig = ci.querySelector('.eco-head').textContent.slice(0, 80);
      var x = ci.querySelector('.c76'); if (x && sig === dern) return;
      dern = sig;
      codeDepuisFiche(ci).then(function (code) {
        var x = ci.querySelector('.c76');
        if (!code) { if (x) x.remove(); return; }
        if (x && x.dataset.code === code) return;
        rendreCie(ci, code);
      }).catch(function () {});
    }
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(voir, 300); }).observe(ci, { childList: true });
    voir();
  }

  /* ---------------- adresse directe #compagnie?c=AFR ---------------- */
  function adresse() {
    var m = /^#compagnie[?&\/](?:c|cie)=([^&]+)$/.exec(location.hash || '');
    if (!m) return false;
    var q = decodeURIComponent(m[1]).replace(/\+/g, ' ');
    try { history.replaceState(null, '', '#compagnie'); } catch (e) {}
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    var essais = 0;
    (function remplir() {
      var i = $('ciA'), b = $('ciGo');
      if (i && b && i.offsetParent) { i.value = q; b.click(); return; }
      if (++essais < 30) setTimeout(remplir, 200);
    })();
    return true;
  }

  /* ---------------- classement des compagnies (page #gros-porteurs) ---------------- */
  var CL = { tri: 2, voir: 30 };
  function classement() {
    var s = document.querySelector('section[data-view="gros-porteurs"]'); if (!s || !s.classList.contains('on')) return;
    var host = $('gp75') || s, box = $('c76cl');
    if (box && box.isConnected) return;
    idx().then(function (I) {
      if ($('c76cl')) return;
      styles();
      box = document.createElement('div'); box.id = 'c76cl'; box.className = 'c76';
      (host === s ? s : host.parentNode).appendChild(box);
      function dessiner() {
        var L = (I.compagnies || []).slice().sort(function (a, b) { return (b[CL.tri] || 0) - (a[CL.tri] || 0); });
        box.innerHTML = '<h3>🏢 Classement des compagnies</h3><p class="c76-note">Mouvements observés par jour (décollages + atterrissages), 30 derniers jours de nos archives, ' + nf(L.length) + ' compagnies. Touchez une compagnie pour sa fiche.</p>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">' + [[2, 'Tous les mouvements'], [4, '🐋 Gros porteurs'], [5, '🛫 Aéroports desservis']].map(function (b) {
            return '<button type="button" data-c76t="' + b[0] + '" style="border:1px solid var(--line,#C2CED8);border-radius:99px;padding:8px 12px;min-height:44px;background:' + (CL.tri === b[0] ? '#1B6FD1;color:#fff' : 'var(--bg,#fff)') + '">' + b[1] + '</button>';
          }).join('') + '</div>' +
          '<div class="c76-sc"><table><tr><th>#</th><th>Compagnie</th><th class="n">' + (CL.tri === 4 ? 'Gros porteurs / j' : CL.tri === 5 ? 'Aéroports' : 'Par jour') + '</th><th class="n">1 an</th></tr>' + L.slice(0, CL.voir).map(function (c, i) {
            return '<tr><td>' + (i + 1) + '</td><td><a href="#compagnie?c=' + E(c[0]) + '">' + E(c[1]) + '</a> <small>' + E(c[0]) + '</small></td><td class="n">' + nf(c[CL.tri], CL.tri === 4 ? 1 : 0) + '</td><td class="n">' + (c[3] != null && Math.abs(c[3]) <= 60 ? '<span class="' + (c[3] >= 0 ? 'c76-up' : 'c76-down') + '">' + (c[3] > 0 ? '+' : '') + nf(c[3], 1) + ' %</span>' : '—') + '</td></tr>';
          }).join('') + '</table></div>' + (L.length > CL.voir ? '<button type="button" id="c76plus" style="margin:8px 0;min-height:44px;border-radius:12px;padding:8px 14px;border:1px solid var(--line,#C2CED8);background:var(--bg,#fff)">Voir 50 de plus</button>' : '') +
          '<p class="c76-note">« Sur un an » : comparaison avec les mêmes 30 jours de l’an dernier, masquée quand l’écart dépasse 60 % (souvent un changement de couverture de nos récepteurs). Source : archives ADS-B Cotes & Routes (ADSB.lol, ODbL 1.0), aviation militaire écartée.</p>';
        box.querySelectorAll('[data-c76t]').forEach(function (b) { b.onclick = function () { CL.tri = +b.dataset.c76t; CL.voir = 30; dessiner(); }; });
        var p = $('c76plus'); if (p) p.onclick = function () { CL.voir += 50; dessiner(); };
      }
      dessiner();
    }).catch(function () {});
  }

  /* ---------------- recherche universelle ---------------- */
  var RX = /\b(statistiques?|stats|classement des compagnies|compagnies? les plus|trafic de|activite de|compagnie)\b/;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var mt = 0, jet = 0, RXF = /\b(flotte|avions? de|appareils? de)\b/;
  function recherche() {
    var g = $('gRes'), q = question(), n = N(q), b = $('c76r');
    if (!g || q.length < 3) { if (b) b.remove(); return; }
    // 31/12/2026 (robot questions : « flotte Jin Air » répondait « Quelle compagnie a le plus d'avions ? ») : aussi « flotte X »,
    // « avions de X », et le nom exact d'une compagnie tapé seul (« Jin Air », « Tradewind Aviation »).
    var mot = RX.test(n) || RXF.test(n), k = ++jet;
    if (!mot) {
      idx().then(function (I) {
        if (k !== jet) return;
        var c = (I.compagnies || []).filter(function (x) { return N(x[1]) === n; })[0];
        if (c) afficher(c[0], k, g); else if ($('c76r')) $('c76r').remove();
      }).catch(function () {});
      return;
    }
    var reste = n.replace(/\b(statistiques?|stats|classement des compagnies|compagnies? les plus \w+|trafic de|trafic|activite de|compagnie|flotte|avions? de|appareils? de|de la|de|du|d|la|le|les)\b/g, ' ').replace(/\s+/g, ' ').trim();
    (reste ? trouver(reste) : Promise.resolve(null)).then(function (code) {
      if (!code && !RX.test(n)) { if ($('c76r')) $('c76r').remove(); return; }  // « avions de ligne » : pas de bloc
      afficher(code, k, g);
    }).catch(function () {});
  }
  function afficher(code, k, g) {
    var b;
    Promise.resolve(code).then(function (code) {
      if (k !== jet) return;
      styles(); b = $('c76r'); if (!b) { b = document.createElement('div'); b.id = 'c76r'; b.className = 'c76'; }
      return (code ? J(B + code + '.json') : Promise.resolve(null)).then(function (F) {
        if (k !== jet) return;
        b.innerHTML = F ? '<h3>📊 ' + E(F.nom) + ' dans nos archives</h3><p><b>' + nf(F.r30.par_jour) + '</b> mouvements observés par jour (30 j) · ' + nf(F.rang) + '<sup>e</sup> compagnie du monde · ' + nf(F.r30.aeroports) + ' aéroports · ' + nf(F.r30.pays) + ' pays' + (F.r30.gp_par_jour ? ' · au moins ' + nf(F.r30.gp_par_jour) + ' gros porteurs par jour' : '') + '.</p><p><a href="#compagnie?c=' + E(F.code) + '">Ouvrir la fiche complète de ' + E(F.nom) + ' →</a></p>'
          : '<h3>🏢 Classement des compagnies</h3><p>Plus de 700 compagnies classées d’après les vols observés dans nos archives (30 derniers jours). <a href="#gros-porteurs">Voir le classement →</a></p>';
        if (b.parentNode !== g) g.insertBefore(b, g.firstChild);
      });
    }).catch(function () {});
  }

  /* ---------------- météo sur la carte en direct (#direct) : METAR des aéroports en couleur + SIGMET ---------------- */
  var MET = { on: false, couche: null, t: 0 };
  try { MET.on = localStorage.getItem('cr_cd_meteo') === '1'; } catch (e) {}
  var CAT = { VFR: ['#2E9D62', 'bonne visibilité (VFR)'], MVFR: ['#1B6FD1', 'visibilité moyenne (VFR marginal)'], IFR: ['#C2187A', 'mauvaise visibilité (IFR)'], LIFR: ['#7A1FA2', 'très mauvaise (IFR bas)'] };
  var DANGER = { TS: ['#F2853A', 'orages'], TURB: ['#B58B00', 'turbulences'], ICE: ['#22A7B5', 'givrage'], VA: ['#C2187A', 'cendres volcaniques'], MTW: ['#7A5AE0', 'ondes de montagne'], TC: ['#C2187A', 'cyclone tropical'], DS: ['#8C6A3A', 'tempête de poussière'], SS: ['#8C6A3A', 'tempête de sable'], RDOACT: ['#C2187A', 'nuage radioactif'] };
  function heure(t) { try { return new Date(t * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC'; } catch (e) { return ''; } }
  function popupMetar(code, nom, w) {
    var o = window.CR75 && CR75.metar ? CR75.metar(w.raw) : {}, card = window.CR75 && CR75.cardinal, L = [];
    if (o.cond) L.push((o.ico || '') + ' ' + o.cond);
    if (o.t != null) L.push('🌡️ ' + o.t + ' °C');
    if (o.vv != null) L.push('💨 ' + (o.vv === 0 ? 'vent calme' : 'vent ' + (o.vd == null ? 'variable' : (card ? (/^[eo]/.test(card(o.vd)) ? 'de l’' : 'du ') + card(o.vd) : o.vd + '°')) + ', ' + nf(o.vv * 1.852) + ' km/h' + (o.vg ? ' (rafales ' + nf(o.vg * 1.852) + ')' : '')));
    if (o.vis != null) L.push('👁️ ' + (o.vis >= 9999 ? '10 km ou plus' : nf(o.vis) + ' m'));
    var c = CAT[w.cat];
    return '<b>' + E(nom || code) + '</b> <small>' + E(code) + '</small><br>' + (c ? '<span style="color:' + c[0] + ';font-weight:700">● ' + E(c[1]) + '</span><br>' : '') + L.map(E).join('<br>') +
      '<br><small style="font-family:ui-monospace,monospace;word-break:break-all">' + E(w.raw) + '</small><br><small>METAR de ' + E(heure(w.time)) + ' · <a href="#aeroport=' + E(code) + '">fiche de l’aéroport</a></small>';
  }
  function meteoCouche() {
    var carte = window.CRCarte && CRCarte.carte && CRCarte.carte(); if (!carte || !window.L) return;
    if (MET.couche) { try { carte.removeLayer(MET.couche); } catch (e) {} MET.couche = null; }
    legende();
    if (!MET.on) return;
    var g = L.layerGroup().addTo(carte); MET.couche = g;
    Promise.all([Jo('data/weather.json'), Jo('data/airports.json'), Jo('data/officiel/sigmet.json')]).then(function (r) {
      if (MET.couche !== g) return;
      var W = (r[0] && r[0].airports) || {}, A = {}, now = Date.now() / 1000;
      (((r[1] || {}).airports) || []).forEach(function (x) { A[x[0]] = x; });
      ((r[2] && r[2].messages) || []).forEach(function (m) {
        if (!m.zone || m.zone.length < 3 || (m.a && m.a < now)) return;
        var d = DANGER[m.danger] || ['#8C9AA8', m.danger || 'danger'];
        L.polygon(m.zone, { color: d[0], weight: 2, fillOpacity: 0.12, dashArray: '6 4', interactive: true, bubblingMouseEvents: false })
          .bindPopup('<b>⚠️ SIGMET : ' + E(d[1]) + '</b>' + (m.qualif ? ' <small>(' + E(m.qualif) + ')</small>' : '') + '<br>' + E(m.fir || '') + '<br>' + (m.bas || m.haut ? 'de ' + (m.bas ? 'FL' + E(Math.round(m.bas / 100)) : 'la surface') + ' à ' + (m.haut ? 'FL' + E(Math.round(m.haut / 100)) : '?') + '<br>' : '') + (m.de ? 'valable de ' + E(heure(m.de)) + ' à ' + E(heure(m.a)) : '') + '<br><small>Avis officiel NOAA aviationweather.gov</small>').addTo(g);
      });
      Object.keys(W).forEach(function (k) {
        var w = W[k].last, a = A[k]; if (!w || !w.raw || !a || a[7] == null || (w.time && now - w.time > 7 * 3600)) return;
        var c = CAT[w.cat] || ['#8C9AA8', ''];
        L.circleMarker([a[7], a[8]], { radius: 7, color: '#fff', weight: 1.5, fillColor: c[0], fillOpacity: 0.95, bubblingMouseEvents: false }).bindPopup(popupMetar(k, a[2], w), { maxWidth: 260 }).addTo(g);
      });
    });
  }
  function legende() {
    var z = $('cdCarte'); if (!z) return;
    var l = $('c76leg');
    if (!MET.on) { if (l) l.remove(); return; }
    if (!l) { l = document.createElement('p'); l.id = 'c76leg'; l.className = 'c76-note'; l.style.cssText = 'margin:6px 0;opacity:1;font-size:.82rem'; var w = z.closest('.cd-wrap') || z; w.after(l); }
    l.innerHTML = '🌦️ Météo des aéroports (dernier METAR relevé par le site, moins de 7 h, NOAA) : ' + Object.keys(CAT).map(function (k) { return '<span style="color:' + CAT[k][0] + ';font-weight:700">●</span> ' + E(CAT[k][1]); }).join(' · ') + '. Zones en pointillés : SIGMET en cours (orages, turbulences, givrage, cendres…). Touchez un point ou une zone.';
  }
  function meteoBouton() {
    if (vue() !== 'direct') return;
    var f = document.querySelector('.cd-f'); if (!f || $('cdMeteo')) { if ($('cdMeteo') && MET.on && !MET.couche) meteoCouche(); return; }
    var b = document.createElement('button'); b.type = 'button'; b.className = 'cr-btn' + (MET.on ? ' j' : ''); b.id = 'cdMeteo'; b.setAttribute('aria-pressed', MET.on ? 'true' : 'false'); b.textContent = '🌦️ Météo des aéroports';
    var raz = $('cdRaz'); f.insertBefore(b, raz || null);
    b.onclick = function () { MET.on = !MET.on; b.setAttribute('aria-pressed', MET.on ? 'true' : 'false'); b.classList.toggle('j', MET.on); try { localStorage.setItem('cr_cd_meteo', MET.on ? '1' : '0'); } catch (e) {} meteoCouche(); };
    if (MET.on) meteoCouche();
    clearInterval(MET.t); MET.t = setInterval(function () { if (MET.on && vue() === 'direct' && !document.hidden) { delete C['data/weather.json']; delete C['data/officiel/sigmet.json']; meteoCouche(); } }, 15 * 60e3);
  }

  /* ---------------- rejeu des dernières 48 heures sur une zone (#direct) ---------------- */
  var RJ = { carte: null, cv: null, t: 600, jour: '', D: null, jeu: 0, sel: null };
  var RAWT = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/traces/';
  function gzj(u) { return fetch(u).then(function (r) { if (!r.ok) return null; if (typeof DecompressionStream === 'undefined') return null; return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json(); }).catch(function () { return null; }); }
  function hm(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ' h ' + ('0' + m % 60).slice(-2); }
  function rjCharger(jour, etat) {
    var box = $('c76rjEtat'); RJ.D = null; RJ.jour = jour;
    var L = (etat && etat.fichiers && etat.fichiers[jour]) || null;
    if (!L) { L = []; for (var i = 0; i < 256; i++) L.push(('0' + i.toString(16)).slice(-2)); }
    var D = {}, faits = 0, file = L.slice();
    function un() {
      var k = file.shift(); if (k == null) return Promise.resolve();
      return gzj(RAWT + jour + '/h_' + k + '.json.gz').then(function (d) { if (d) for (var h in d) D[h] = d[h]; faits++; if (box && RJ.jour === jour) box.textContent = 'Chargement des positions… ' + Math.round(100 * faits / L.length) + ' %'; return un(); });
    }
    return Promise.all([un(), un(), un(), un(), un(), un()]).then(function () {
      if (RJ.jour !== jour) return; RJ.D = D; RJ.min = {};
      for (var h in D) D[h].forEach(function (p) { RJ.min[p[0] - p[0] % 10] = 1; });
      if (!RJ.min[RJ.t]) { var K = Object.keys(RJ.min).map(Number).sort(function (a, b) { return a - b; }), x = K.filter(function (m) { return m <= RJ.t; }).pop(); if (x == null) x = K[0]; if (x != null) { RJ.t = x; var r = $('c76rjR'); if (r) r.value = x; } }
      rjDessiner();
    });
  }
  function rjPos(P, t) {
    for (var i = 0; i < P.length; i++) {
      var p = P[i]; if (p[1] == null) continue;
      if (p[0] === t) return [p[1], p[2], p[3], p[4], p[5], 0];
      var q = P[i + 1];
      if (p[0] < t && q && q[0] > t && q[0] - p[0] <= 30 && q[1] != null) {
        var f = (t - p[0]) / (q[0] - p[0]), dl = q[2] - p[2]; if (Math.abs(dl) > 180) return null;
        var cap = Math.atan2((q[2] - p[2]) * Math.cos(p[1] * Math.PI / 180), q[1] - p[1]);
        return [p[1] + (q[1] - p[1]) * f, p[2] + dl * f, p[3] != null && q[3] != null ? Math.round(p[3] + (q[3] - p[3]) * f) : p[3], p[4], p[5] || q[5], cap];
      }
      if (p[0] > t) return null;
    }
    return null;
  }
  function rjDessiner() {
    var c = RJ.carte, cv = RJ.cv; if (!c || !cv) return;
    var z = c.getContainer(), w = z.clientWidth, h = z.clientHeight, dpr = window.devicePixelRatio || 1;
    if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
    var x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    var lab = $('c76rjT'); if (lab) lab.textContent = jourFr(RJ.jour) + ' · ' + hm(RJ.t) + ' UTC';
    if (!RJ.D) return;
    var b = c.getBounds().pad(0.05), n = 0, V = [];
    for (var hx in RJ.D) {
      var p = rjPos(RJ.D[hx], RJ.t); if (!p || !b.contains([p[0], p[1]])) continue;
      var pt = c.latLngToContainerPoint([p[0], p[1]]); V.push([hx, p, pt]); n++;
      var al = p[2], col = al == null ? '#8C9AA8' : al < 10000 ? '#2E9D62' : al < 25000 ? '#1B6FD1' : '#7A5AE0';
      x.save(); x.translate(pt.x, pt.y); x.rotate(p[5] || 0); x.fillStyle = RJ.sel === hx ? '#F2853A' : col; x.beginPath(); x.moveTo(0, -6); x.lineTo(4, 5); x.lineTo(0, 3); x.lineTo(-4, 5); x.closePath(); x.fill(); x.restore();
    }
    RJ.V = V;
    var e = $('c76rjEtat'); if (e) e.textContent = !n && RJ.min && !RJ.min[RJ.t] ? 'Pas de positions enregistrées à cette heure-là (le robot du site ne tournait pas) : la lecture saute ces trous.' : n + ' avion' + (n > 1 ? 's' : '') + ' dans la zone à cette heure (positions enregistrées toutes les 10 min par le robot du site, entre deux : position estimée).';
  }
  function rjMonter() {
    var b = $('c76rj'); if (!b) return;
    styles();
    b.innerHTML = '<p class="c76-note">Chargement…</p>';
    J(RAWT + 'etat.json?t=' + Math.floor(Date.now() / 6e5)).then(function (et) {
      var jours = (et && et.jours) || []; if (!jours.length) throw 0;
      b.innerHTML = '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:6px 0"><select id="c76rjJ" aria-label="Jour du rejeu" style="min-height:44px">' + jours.slice().reverse().map(function (j) { return '<option value="' + E(j) + '">' + E(jourFr(j)) + '</option>'; }).join('') + '</select>' +
        '<button type="button" id="c76rjP" class="cr-btn" style="min-height:44px">▶️ Lecture</button><b id="c76rjT" style="font-variant-numeric:tabular-nums"></b></div>' +
        '<input type="range" id="c76rjR" min="0" max="1430" step="10" value="600" aria-label="Heure du rejeu (UTC)" style="width:100%;min-height:32px">' +
        '<div id="c76rjC" style="height:340px;border-radius:14px;overflow:hidden;position:relative;margin:6px 0"></div><p class="c76-note" id="c76rjEtat"></p><p class="c76-note" id="c76rjI" style="opacity:1"></p>' +
        '<p class="c76-note">Couleur : <span style="color:#2E9D62">▲</span> sous 3 000 m · <span style="color:#1B6FD1">▲</span> 3 000 à 7 600 m · <span style="color:#7A5AE0">▲</span> au-dessus. Positions ADS-B communautaires (ADSB.lol, OpenSky) enregistrées par le site, aviation militaire écartée. Les jours plus anciens (depuis 2023) se rejouent vol par vol dans « Archives ».</p>';
      var live = window.CRCarte && CRCarte.carte && CRCarte.carte(), ctr = live ? live.getCenter() : { lat: 48.85, lng: 2.35 }, zm = live ? Math.min(live.getZoom(), 9) : 6;
      RJ.carte = L.map('c76rjC', { worldCopyJump: true, minZoom: 2, maxZoom: 12, tap: false }).setView([ctr.lat, ctr.lng], zm);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 16, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">contributeurs OpenStreetMap</a>' }).addTo(RJ.carte);
      RJ.cv = document.createElement('canvas'); RJ.cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:450'; RJ.carte.getContainer().appendChild(RJ.cv);
      RJ.carte.on('move zoom resize', rjDessiner);
      var now = new Date(), mU = now.getUTCHours() * 60 + now.getUTCMinutes();
      RJ.t = Math.max(0, Math.floor((mU - 30) / 10) * 10); $('c76rjR').value = RJ.t;
      $('c76rjR').oninput = function () { RJ.t = +this.value; rjDessiner(); };
      $('c76rjJ').onchange = function () { rjCharger(this.value, et); };
      $('c76rjP').onclick = function () {
        var bt = this; if (RJ.jeu) { clearInterval(RJ.jeu); RJ.jeu = 0; bt.textContent = '▶️ Lecture'; return; }
        bt.textContent = '⏸ Pause'; RJ.jeu = setInterval(function () { var t = RJ.t; for (var k = 0; k < 144; k++) { t = (t + 10) % 1440; if (!RJ.min || RJ.min[t]) break; } RJ.t = t; $('c76rjR').value = RJ.t; rjDessiner(); }, 700);
      };
      RJ.carte.on('click', function (e) {
        var pt = e.containerPoint, best = null, bd = 400;
        (RJ.V || []).forEach(function (v) { var d = (v[2].x - pt.x) * (v[2].x - pt.x) + (v[2].y - pt.y) * (v[2].y - pt.y); if (d < bd) { bd = d; best = v; } });
        var I = $('c76rjI'); RJ.sel = best ? best[0] : null; rjDessiner();
        if (!I) return;
        if (!best) { I.textContent = ''; return; }
        var p = best[1], c = window.CRFicheVol && CRFicheVol.cie ? CRFicheVol.cie({ flight: p[4] || '' }) : {};
        I.innerHTML = '✈️ <b>' + E(p[4] || best[0].toUpperCase()) + '</b>' + (c && c.nom ? ' · ' + E(c.nom) : '') + (p[2] != null ? ' · ' + nf(p[2] * 0.3048) + ' m (' + nf(p[2]) + ' ft)' : '') + (p[3] != null ? ' · ' + nf(p[3] * 1.852) + ' km/h' : '') + ' · adresse ' + E(best[0].toUpperCase());
      });
      setTimeout(function () { RJ.carte.invalidateSize(); rjDessiner(); }, 200);
      return rjCharger(jours[jours.length - 1], et);
    }).catch(function () { b.innerHTML = '<p class="c76-note">Le rejeu n’est pas disponible pour le moment (positions enregistrées injoignables).</p>'; });
  }
  function rejeuBouton() {
    if (vue() !== 'direct' || $('c76rjB')) return;
    var w = document.querySelector('.cd-f'); if (!w || !window.L) return;
    var d = document.createElement('details'); d.id = 'c76rjB'; d.className = 'c76'; d.style.padding = '0 12px';
    d.innerHTML = '<summary style="cursor:pointer;padding:12px 0;font-weight:700;min-height:24px">⏪ Rejouer les dernières 48 heures sur la carte</summary><div id="c76rj"></div>';
    w.after(d);
    d.addEventListener('toggle', function () { if (d.open && !RJ.carte) rjMonter(); if (!d.open && RJ.jeu) { clearInterval(RJ.jeu); RJ.jeu = 0; var bt = $('c76rjP'); if (bt) bt.textContent = '▶️ Lecture'; } });
  }

  function demarrer() {
    surveillerCie();
    adresse();
    window.addEventListener('hashchange', function () { if (adresse()) return; setTimeout(classement, 600); setTimeout(classement, 2000); });
    var s = document.querySelector('section[data-view="gros-porteurs"]');
    if (s) new MutationObserver(function () { if (s.classList.contains('on')) { setTimeout(classement, 600); setTimeout(classement, 2000); } }).observe(s, { attributes: true, attributeFilter: ['class'] });
    setTimeout(classement, 1500);
    [1500, 4000, 9000].forEach(function (t) { setTimeout(meteoBouton, t); setTimeout(rejeuBouton, t + 200); });
    window.addEventListener('hashchange', function () { setTimeout(meteoBouton, 1500); setTimeout(meteoBouton, 5000); setTimeout(rejeuBouton, 1700); setTimeout(rejeuBouton, 5200); });
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 450); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { if (M.some(function (m) { return [].some.call(m.addedNodes, function (a) { return a.id !== 'c76r'; }); })) { clearTimeout(mt); mt = setTimeout(recherche, 180); } }).observe(g, { childList: true });
  }
  window.CR76 = { rendreCie: rendreCie, trouver: trouver };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
