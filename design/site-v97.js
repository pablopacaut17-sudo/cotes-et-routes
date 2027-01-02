/* Cotes & Routes — site-v97 (02/01/2027, « Regard du passionné » : « Mon avion est-il à l'heure d'habitude ? »).
   Données : data/horaires-habituels/index.json et data/horaires-habituels/m/AAAA-MM/PFX.json.gz (robot horaires-habituels.yml, outils/horaires-habituels.py :
   archives ADSB.lol ODbL ; pour chaque indicatif et chaque mois : vols captés, heure habituelle de décollage (UTC),
   durée habituelle, plus court et plus long vol, ligne et type).
   Affichage : recherche (« AFR7700 », « AF7700 habituellement », « AF 7700 à l'heure »), rubrique #voyageurs (champ indicatif),
   lien #habitude=AFR002. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var F = function (x) { return Number(x || 0).toLocaleString('fr-FR'); };
  var B = 'data/horaires-habituels/', C = {};
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  function GZ(u) {
    return C[u] = C[u] || fetch(u).then(function (r) {
      if (!r.ok) throw r.status;
      if (typeof DecompressionStream === 'undefined') throw 'gz';
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    }).catch(function (e) { delete C[u]; throw e; });
  }
  function hm(m) { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
  function du(m) { return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); }
  function nm(m) { return MOIS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
  function AX() { try { return typeof ALX !== 'undefined' ? ALX : (window.ALX || {}); } catch (e) { return {}; } }
  function nomCie(p) { try { var a = AX()[p]; return a && a[0] ? String(a[0]) : p; } catch (e) { return p; } }
  function styles() {
    if ($('h97css')) return;
    var s = document.createElement('style'); s.id = 'h97css';
    s.textContent = '.h97{overflow-x:auto}.h97 table{width:100%;border-collapse:collapse;font-size:15px}.h97 td,.h97 th{padding:4px 6px;border-bottom:1px solid var(--line,#dde);text-align:right;white-space:nowrap}'
      + '.h97 td:first-child,.h97 th:first-child{text-align:left}.h97 svg.h97c{width:100%;height:auto;display:block;max-width:760px;color:var(--ink,#0E2235)}'
      + '.h97 input{font-size:16px;min-height:44px;border-radius:10px;padding:0 10px;max-width:60vw;border:1px solid var(--line,#ccd)}.h97 button{font-size:16px;min-height:44px;border-radius:10px;padding:0 14px;margin-left:6px}';
    document.head.appendChild(s);
  }
  var IATA = null;
  function iata(ix) {   // « AF » → « AFR » parmi les compagnies présentes dans les horaires
    if (IATA) return IATA; IATA = {};
    try { var P = {}; (ix.prefixes || []).forEach(function (p) { P[p] = 1; }); var A = AX(); for (var k in A) { var i = A[k][1]; if (i && P[k] && !IATA[i]) IATA[i] = k; } } catch (e) {}
    return IATA;
  }
  function indicatif(ix, q) {
    var m = String(q || '').toUpperCase().match(/(?:^|[^A-Z0-9])([A-Z]{3}|[A-Z0-9]{2})\s?(\d{1,4}[A-Z]{0,2})(?![A-Z0-9])/);
    if (!m) return null;
    if (/^(A[1-3]\d\d|B[37]\d\d|E[12]\d\d|C[SR]\d\d|MD\d\d|DC\d\d)$/.test(m[1] + m[2]) || /airbus|boeing|embraer|bombardier|type/i.test(q)) return null;   // types d'avion (A380, B737…)
    var p = m[1], P = ix.prefixes || [];
    if (p.length === 2) p = iata(ix)[p]; if (!p || P.indexOf(p) < 0) return null;
    var n = m[2], k = n.match(/^(\d+)(.*)$/), V = [p + n];   // « AF2 » peut être « AFR002 », « AFR002 » peut être « AFR2 »
    if (k) { var c = String(+k[1]) + k[2]; [c, c.padStart(3 + k[2].length, '0'), c.padStart(4 + k[2].length, '0')].forEach(function (z) { if (V.indexOf(p + z) < 0) V.push(p + z); }); }
    return { p: p, cs: V[0], V: V };
  }
  function charger(ix, p, V) {
    var L = Object.keys(ix.mois || {}).sort();
    return Promise.all(L.map(function (m) { return GZ(B + 'm/' + m + '/' + p + '.json.gz').then(function (d) { return [m, d]; }, function () { return null; }); }))
      .then(function (D) {
        D = D.filter(Boolean);
        var cs = null; V.forEach(function (c) { if (!cs && D.some(function (x) { return (x[1].indicatifs || {})[c]; })) cs = c; });
        return { cs: cs, R: cs ? D.filter(function (x) { return (x[1].indicatifs || {})[cs]; }).map(function (x) { return [x[0], x[1].indicatifs[cs], x[1].fini, x[1].jours]; }) : [] };
      });
  }
  function courbe(R) {
    if (R.length < 3) return '';
    var W = 720, H = 170, g = 50, D = R.map(function (r) { return r[1][2]; }), hi = Math.max.apply(null, D), lo = Math.min.apply(null, D);
    if (hi - lo < 10) { hi += 5; lo -= 5; }
    var px = function (i) { return (g + i * (W - g - 8) / (R.length - 1)).toFixed(1); }, py = function (v) { return (H - 22 - (v - lo) / (hi - lo) * (H - 36)).toFixed(1); };
    var s = '', an = '';
    R.forEach(function (r, i) { s += (i ? ' L' : 'M') + px(i) + ',' + py(r[1][2]); if (r[0].slice(5) === '01' || !i) an += '<text x="' + px(i) + '" y="' + (H - 6) + '" font-size="11" fill="currentColor">' + r[0].slice(0, 4) + '</text>'; });
    return '<svg class="h97c" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Durée habituelle mois par mois">' + an
      + '<text x="2" y="16" font-size="12" fill="currentColor">' + du(hi) + '</text><text x="2" y="' + (H - 24) + '" font-size="12" fill="currentColor">' + du(lo) + '</text>'
      + '<path d="' + s + '" fill="none" stroke="#0A7D6B" stroke-width="1.8"/></svg><p class="note"><small>Durée habituelle (médiane) du vol, mois par mois.</small></p>';
  }
  function rendu(ix, cs, R) {
    var p = cs.slice(0, 3), der = R[R.length - 1], v = der[1];
    var an = null; R.forEach(function (r) { if (r[0] === (+der[0].slice(0, 4) - 1) + der[0].slice(4)) an = r; });
    var ch = [];
    if (an) {
      var dd = v[1] - an[1][1]; if (dd > 720) dd -= 1440; if (dd < -720) dd += 1440;
      if (Math.abs(dd) >= 15) ch.push('décolle ' + Math.abs(dd) + ' min plus ' + (dd > 0 ? 'tard' : 'tôt') + " qu'il y a un an");
      var dv = v[2] - an[1][2]; if (Math.abs(dv) >= 5) ch.push('vol ' + Math.abs(dv) + ' min plus ' + (dv > 0 ? 'long' : 'court'));
      if (an[1][7] !== v[7]) ch.push('ligne ' + an[1][7] + ' → ' + v[7]);
      if (an[1][8] !== v[8]) ch.push('avion ' + an[1][8] + ' → ' + v[8]);
    }
    var ligne = String(v[7]).split('-');
    return '<h3 style="margin:0 0 4px">🕒 ' + E(cs) + ' (' + E(nomCie(p)) + ') : est-il à l\'heure d\'habitude ?</h3>'
      + '<p>En ' + E(nm(der[0])) + (der[2] ? '' : ' <small>(mois en cours, ' + der[3] + ' jours)</small>') + ' : <b>' + v[0] + '</b> vols captés '
      + '<a href="#aeroport=' + E(ligne[0]) + '">' + E(ligne[0]) + '</a> → <a href="#aeroport=' + E(ligne[1]) + '">' + E(ligne[1]) + '</a> (' + E(v[8]) + '), décollage habituel vers <b>' + hm(v[1]) + ' UTC</b>, durée habituelle <b>' + du(v[2]) + '</b>'
      + ' (de ' + du(v[3]) + ' le ' + v[4] + ' à ' + du(v[5]) + ' le ' + v[6] + ').</p>'
      + (an ? '<p>Il y a un an (' + E(nm(an[0])) + ') : ' + an[1][0] + ' vols, décollage vers ' + hm(an[1][1]) + ' UTC, durée ' + du(an[1][2]) + '. '
        + (ch.length ? '<b>Ce qui a changé</b> : ' + E(ch.join(' ; ')) + '.' : 'Rien de notable n\'a changé.') + '</p>' : '')
      + courbe(R)
      + '<details' + (R.length <= 6 ? ' open' : '') + '><summary>Mois par mois depuis ' + E(nm(R[0][0])) + ' (' + R.length + ' mois)</summary><div class="h97"><table><tr><th>Mois</th><th>Vols</th><th>Décollage (UTC)</th><th>Durée habituelle</th><th>Plus long</th><th>Ligne</th><th>Avion</th></tr>'
      + R.slice().reverse().map(function (r) { var x = r[1]; return '<tr><td>' + E(nm(r[0])) + '</td><td>' + x[0] + '</td><td>' + hm(x[1]) + '</td><td>' + du(x[2]) + '</td><td>' + du(x[5]) + ' <small>(le ' + x[6] + ')</small></td><td>' + E(x[7]) + '</td><td>' + E(x[8]) + '</td></tr>'; }).join('')
      + '</table></div></details><p class="note"><small>' + E(ix.regle || '') + ' Source : ' + E(ix.source || 'ADSB.lol (ODbL)') + '.</small></p>';
  }
  function afficher(b, q) {
    styles();
    return J(B + 'index.json').then(function (ix) {
      var x = indicatif(ix, q); if (!x) return false;
      return charger(ix, x.p, x.V).then(function (o) {
        if (!o.R.length) return false;
        b.innerHTML = rendu(ix, o.cs, o.R); return true;
      });
    });
  }

  // « Les vols qui rallongent l'hiver » (idée du 02/01/2027) : data/horaires-habituels/vents.json
  function courbe2(L) {
    if (L.length < 2) return '';
    var W = 720, H = 180, g = 50, V = []; L.forEach(function (x) { V.push(x[1], x[2]); });
    var hi = Math.max.apply(null, V), lo = Math.min.apply(null, V); if (hi - lo < 10) { hi += 5; lo -= 5; }
    var px = function (i) { return (g + i * (W - g - 8) / (L.length - 1)).toFixed(1); }, py = function (v) { return (H - 22 - (v - lo) / (hi - lo) * (H - 36)).toFixed(1); };
    var a = '', b = '', an = '';
    L.forEach(function (x, i) { a += (i ? ' L' : 'M') + px(i) + ',' + py(x[1]); b += (i ? ' L' : 'M') + px(i) + ',' + py(x[2]); if (x[0].slice(5) === '01' || !i) an += '<text x="' + px(i) + '" y="' + (H - 6) + '" font-size="11" fill="currentColor">' + x[0].slice(0, 4) + '</text>'; });
    return '<svg class="h97c" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Durée des deux sens mois par mois">' + an
      + '<text x="2" y="16" font-size="12" fill="currentColor">' + du(hi) + '</text><text x="2" y="' + (H - 24) + '" font-size="12" fill="currentColor">' + du(lo) + '</text>'
      + '<path d="' + a + '" fill="none" stroke="#0A7D6B" stroke-width="1.8"/><path d="' + b + '" fill="none" stroke="#C2410C" stroke-width="1.8" stroke-dasharray="5 3"/></svg>';
  }
  function ligneVents(r) {
    var c = r.ligne.split('-'), d = r.mois[r.mois.length - 1];
    return '<p><b>' + E(c[0]) + ' → ' + E(c[1]) + '</b> (trait plein) : ' + du(d[1]) + ' · <b>' + E(c[1]) + ' → ' + E(c[0]) + '</b> (pointillés) : ' + du(d[2]) + ' en ' + E(nm(d[0])) + ' (' + F(r.km) + ' km).</p>' + courbe2(r.mois)
      + '<p class="note"><small>Écart moyen entre les deux sens : ' + (r.ecart_hiver != null ? Math.abs(r.ecart_hiver) + ' min l\'hiver' : '') + (r.ecart_ete != null ? (r.ecart_hiver != null ? ', ' : '') + Math.abs(r.ecart_ete) + ' min l\'été' : '') + '.</small></p>';
  }
  function vents(b) {
    return J(B + 'vents.json').then(function (d) {
      var L = (d.lignes || []).filter(function (r) { return r.ecart_hiver != null || r.mois.length; });
      var ec = function (r) { return Math.abs(r.ecart_hiver != null ? r.ecart_hiver : r.mois[r.mois.length - 1][1] - r.mois[r.mois.length - 1][2]); };
      var T = L.slice().sort(function (x, y) { return ec(y) - ec(x); }).slice(0, 12);
      b.innerHTML = '<h3>🌬️ Les vols qui rallongent l\'hiver</h3><p>Sur les longues lignes, le vol vers l\'est est plus court : il a le courant-jet (vents d\'ouest d\'altitude, plus forts l\'hiver) dans le dos. Les lignes où l\'écart entre les deux sens est le plus grand :</p>'
        + '<div class="h97"><table><tr><th>Ligne</th><th>Sens le plus rapide</th><th>Écart l\'hiver</th><th>Écart l\'été</th></tr>' + T.map(function (r) {
          var c = r.ligne.split('-'), x = r.ecart_hiver != null ? r.ecart_hiver : r.mois[r.mois.length - 1][1] - r.mois[r.mois.length - 1][2];
          return '<tr><td>' + E(c[0] + '–' + c[1]) + '</td><td>' + E(x < 0 ? c[0] + ' → ' + c[1] : c[1] + ' → ' + c[0]) + '</td><td>' + (r.ecart_hiver != null ? Math.abs(r.ecart_hiver) + ' min' : '–') + '</td><td>' + (r.ecart_ete != null ? Math.abs(r.ecart_ete) + ' min' : '–') + '</td></tr>';
        }).join('') + '</table></div>'
        + '<label>Une ligne : <select id="h97v" style="font-size:16px;min-height:44px;max-width:100%;border-radius:10px">' + L.map(function (r, i) { return '<option value="' + i + '">' + E(r.ligne.replace('-', '–')) + ' (' + F(r.km) + ' km)</option>'; }).join('') + '</select></label><div id="h97vb"></div>'
        + '<p class="note"><small>' + E(d.regle || '') + ' Source : ' + E(d.source || '') + '.</small></p>';
      var sel = $('h97v'), z = $('h97vb'); if (sel && z) { z.innerHTML = ligneVents(L[0]); sel.addEventListener('change', function () { z.innerHTML = ligneVents(L[+sel.value]); }); }
      return d;
    });
  }
  // recherche
  var mt = 0;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function boite(g) { var b = $('h97r'); if (!b) { b = document.createElement('div'); b.id = 'h97r'; b.className = 'h97'; b.style.cssText = 'border:1px solid var(--line,#ccd);border-radius:10px;padding:10px 12px;margin:10px 0'; } if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g); return b; }
  var dq = null;
  function recherche() {
    var g = $('gRes'), q = question(); if (!g) return;
    if (/rallong|courant.jet|jet.?stream|vent.{0,20}(dos|face)|sens le plus rapide/i.test(q)) {
      if (q === dq && $('h97r')) return; dq = q; var t0 = document.createElement('div');
      vents(t0).then(function () { if (q === question()) boite(g).innerHTML = t0.innerHTML.replace(/<label>[\s\S]*?<\/label><div id="h97vb"><\/div>/, '<p><a href="#voyageurs">Courbe de chaque ligne ›</a></p>'); }).catch(function () {});
      return;
    }
    if (!q || !/\d/.test(q) || q.length > 60) { var o = $('h97r'); if (o) o.remove(); dq = null; return; }
    if (q === dq && $('h97r')) return; dq = q;
    var t = document.createElement('div');
    afficher(t, q).then(function (ok) {
      if (q !== question()) return;
      var o = $('h97r');
      if (!ok) { if (o) o.remove(); return; }
      boite(g).innerHTML = t.innerHTML;
    }).catch(function () {});
  }
  // rubrique #voyageurs et lien #habitude=AFR002
  function section() {
    var hote = $('j96') || $('a95') || $('f94') || $('vy89'), s = $('h97s');
    if (!hote || s) return;
    styles(); s = document.createElement('section'); s.id = 'h97s'; s.className = 'card h97'; s.style.marginTop = '14px';
    s.innerHTML = '<h3>🕒 Mon avion est-il à l\'heure d\'habitude ?</h3><p>Tapez un numéro de vol ou un indicatif (« AF2 », « AFR002 », « RYR1AB ») : heure habituelle de décollage, durée habituelle et ce qui a changé depuis un an, mois par mois depuis 2023.</p>'
      + '<form id="h97f"><input id="h97i" aria-label="Numéro de vol" placeholder="AF2" autocomplete="off"><button type="submit">Voir</button></form><div id="h97b" style="margin-top:10px"></div>';
    hote.parentNode.insertBefore(s, hote.nextSibling);
    var v = document.createElement('section'); v.id = 'h97w'; v.className = 'card h97'; v.style.marginTop = '14px';
    s.parentNode.insertBefore(v, s.nextSibling); vents(v).catch(function () { v.remove(); });
  }
  function montrer(q, b) {
    b.innerHTML = '<p class="note">Chargement…</p>';
    afficher(b, q).then(function (ok) { if (!ok) b.innerHTML = '<p class="note">Aucun vol régulier trouvé sous cet indicatif dans nos archives (au moins ' + 4 + ' vols dans un mois).</p>'; })
      .catch(function () { b.innerHTML = '<p class="note">Horaires pas encore calculés : ils arrivent après le prochain passage du robot.</p>'; });
  }
  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'h97f') { e.preventDefault(); var q = $('h97i').value.trim(); if (q) montrer(q, $('h97b')); }
  });
  function vue() { return (location.hash || '').replace(/^#/, '').split(/[?&=]/)[0]; }
  function ouvrir() {
    var h = (location.hash || '').replace(/^#/, '');
    if (vue() === 'voyageurs') { setTimeout(section, 1800); setTimeout(section, 5000); }
    var m = h.match(/^habitude=([A-Za-z0-9]{3,9})$/);
    if (m) {
      location.hash = '#voyageurs';
      setTimeout(function () { section(); var i = $('h97i'), b = $('h97b'); if (i && b) { i.value = m[1].toUpperCase(); montrer(i.value, b); $('h97s').scrollIntoView(); } }, 2500);
    }
  }
  function demarrer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 500); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#h97r'))) { clearTimeout(mt); mt = setTimeout(recherche, 320); return; } }).observe(g, { childList: true });
    ouvrir();
  }
  window.addEventListener('hashchange', ouvrir);
  window.CRHoraires = { afficher: afficher, section: section, recherche: recherche };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
