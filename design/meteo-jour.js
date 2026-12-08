/* « Quel temps faisait-il à l'aéroport ce jour-là ? » (marathon du 08/12/2026, point f : météo historique des aéroports).
   Bloc ajouté à la rubrique « Archives des vols » : un aéroport (code IATA/OACI ou ville) et une date depuis 1940 →
   résumé de la journée et relevé heure par heure (température, vent, rafales, pluie, nuages, temps), lus directement
   par le navigateur dans l'archive Open-Meteo (réanalyses ERA5 de Copernicus / ECMWF, licence CC BY 4.0).
   Aussi dans la grande recherche : « météo à CDG le 14 juillet 2024 », « quel temps à Nice le 01/08/2019 ». */
(function () {
  'use strict';
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var APTS = null;
  function apts() { return APTS = APTS || fetch('data/airports.json').then(function (r) { return r.json(); }).then(function (d) { return d.airports || []; }).catch(function () { return []; }); }
  var CODES = { 0: 'ciel clair', 1: 'peu nuageux', 2: 'partiellement nuageux', 3: 'couvert', 45: 'brouillard', 48: 'brouillard givrant', 51: 'bruine faible', 53: 'bruine', 55: 'bruine forte',
    56: 'bruine verglaçante', 57: 'bruine verglaçante', 61: 'pluie faible', 63: 'pluie', 65: 'forte pluie', 66: 'pluie verglaçante', 67: 'pluie verglaçante', 71: 'neige faible', 73: 'neige',
    75: 'forte neige', 77: 'grains de neige', 80: 'averses faibles', 81: 'averses', 82: 'fortes averses', 85: 'averses de neige', 86: 'fortes averses de neige', 95: 'orage', 96: 'orage avec grêle', 99: 'orage avec forte grêle' };
  var SURN = { roissy: 'CDG', 'charles de gaulle': 'CDG', orly: 'ORY', paris: 'CDG', lyon: 'LYS', marseille: 'MRS', nice: 'NCE', toulouse: 'TLS', bordeaux: 'BOD', nantes: 'NTE', londres: 'LHR', 'new york': 'JFK', chicago: 'ORD', montreal: 'YUL', geneve: 'GVA', bruxelles: 'BRU', madrid: 'MAD', rome: 'FCO', tokyo: 'HND' };
  var MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  function trouverApt(q) {
    return apts().then(function (L) {
      var u = String(q || '').trim().toUpperCase(), n = N(q);
      var a = L.filter(function (x) { return x[0] === u || x[1] === u; })[0];
      if (!a && SURN[n]) a = L.filter(function (x) { return x[0] === SURN[n]; })[0];
      if (!a && n.length >= 3) a = L.filter(function (x) { return N(x[3]) === n || N(x[2]).indexOf(n) >= 0; }).sort(function (p, q2) { return (q2[10] || 0) - (p[10] || 0); })[0];
      return a || null;
    });
  }
  function dateDe(q) {
    var n = N(q), m;
    if ((m = n.match(/\b(\d{4}) (\d{1,2}) (\d{1,2})\b/))) return [m[1], m[2], m[3]];
    if ((m = String(q).match(/\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})\b/))) return [m[3], m[2], m[1]];
    if ((m = n.match(/\b(\d{1,2}|1er) (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) (\d{4})\b/))) return [m[3], MOIS.indexOf(m[2]) + 1, m[1] === '1er' ? 1 : m[1]];
    return null;
  }
  var pad = function (x) { return ('0' + x).slice(-2); };
  function meteo(a, iso) {
    var u = 'https://archive-api.open-meteo.com/v1/archive?latitude=' + a[7] + '&longitude=' + a[8] + '&start_date=' + iso + '&end_date=' + iso
      + '&hourly=temperature_2m,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,cloud_cover,weather_code'
      + '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,weather_code&timezone=auto&wind_speed_unit=kmh';
    return fetch(u).then(function (r) { return r.ok ? r.json() : r.json().then(function (j) { throw new Error(j && j.reason || r.status); }); });
  }
  function rendu(a, iso, d) {
    var dy = d.daily || {}, h = d.hourly || {}, j = iso.split('-').reverse().join('/');
    if (!h.time || dy.temperature_2m_max == null || dy.temperature_2m_max[0] == null) return '<p class="note">Pas de relevé pour le ' + E(j) + ' à cet endroit.</p>';
    var f = function (v, u, k) { return v == null ? '—' : Number(v).toLocaleString('fr-FR', { maximumFractionDigits: k || 0 }) + ' ' + u; };
    var dir = function (g) { return g == null ? '' : ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(g / 45) % 8]; };
    var rows = '';
    for (var i = 0; i < h.time.length; i += 3) {
      rows += '<tr><td>' + E(h.time[i].slice(11, 16)) + '</td><td>' + f(h.temperature_2m[i], '°C', 1) + '</td><td>' + E(dir(h.wind_direction_10m[i])) + ' ' + f(h.wind_speed_10m[i], 'km/h')
        + '</td><td>' + f(h.wind_gusts_10m[i], 'km/h') + '</td><td>' + f(h.precipitation[i], 'mm', 1) + '</td><td>' + f(h.cloud_cover[i], '%') + '</td><td>' + E(CODES[h.weather_code[i]] || '') + '</td></tr>';
    }
    return '<h4 style="margin:10px 0 4px">' + E(a[2]) + ' (' + E(a[0] || a[1]) + '), le ' + E(j) + '</h4>'
      + '<p>' + E(CODES[(dy.weather_code || [])[0]] || '') + ' · de <b>' + f(dy.temperature_2m_min[0], '°C', 1) + '</b> à <b>' + f(dy.temperature_2m_max[0], '°C', 1) + '</b> · pluie ' + f(dy.precipitation_sum[0], 'mm', 1)
      + ' · vent jusqu’à ' + f(dy.wind_speed_10m_max[0], 'km/h') + ', rafales ' + f(dy.wind_gusts_10m_max[0], 'km/h') + '</p>'
      + '<div style="overflow-x:auto;max-width:100%"><table class="tbl" style="font-size:.9rem;min-width:520px"><thead><tr><th>Heure locale</th><th>Temp.</th><th>Vent</th><th>Rafales</th><th>Pluie</th><th>Nuages</th><th>Temps</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
      + '<p class="note">Réanalyse météo (modèle ERA5 recalé sur les observations, maille d’environ 10 à 25 km), pas le METAR de l’aéroport. Source : <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0), données Copernicus / ECMWF.</p>';
  }
  // METAR archivés (Iowa Environmental Mesonet), rangés par les robots des dépôts cotes-et-routes-meteo et -meteo-2 (outils/kit-meteo)
  var DEP_METAR = ['cotes-et-routes-meteo', 'cotes-et-routes-meteo-2', 'cotes-et-routes-meteo-3', 'cotes-et-routes-meteo-4', 'cotes-et-routes-meteo-5', 'cotes-et-routes-meteo-6', 'cotes-et-routes-meteo-7', 'cotes-et-routes-meteo-8'], IDX = null;
  function indexMetar() {
    return IDX = IDX || Promise.all(DEP_METAR.map(function (d) {
      return fetch('https://raw.githubusercontent.com/pablopacaut17-sudo/' + d + '/main/metar/index.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
        .then(function (j) { return [d, j]; });
    }));
  }
  function gunzip(r) {
    if (window.DecompressionStream) return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
    return Promise.reject(new Error('navigateur trop ancien'));
  }
  function metars(a, iso, sortie) {
    var o = a[1], an = +iso.slice(0, 4); if (!o) return;
    var z = document.createElement('div'); z.className = 'mj-metar'; z.innerHTML = '<p class="note">Recherche des METAR…</p>'; sortie.appendChild(z);
    return indexMetar().then(function (L) {
      var dep = null; L.forEach(function (x) { if (!dep && x[1][o] && x[1][o].indexOf(an) >= 0) dep = x[0]; });
      if (!dep) {
        var ans = []; L.forEach(function (x) { if (x[1][o]) ans = ans.concat(x[1][o]); });
        z.innerHTML = '<p class="note">METAR de ' + E(o) + ' : ' + (ans.length ? 'archivés de ' + Math.min.apply(null, ans) + ' à ' + Math.max.apply(null, ans) + ', pas pour ' + an + '.' : 'pas encore archivés (les robots rangent les aéroports les plus fréquentés en premier).') + '</p>';
        return;
      }
      return fetch('https://raw.githubusercontent.com/pablopacaut17-sudo/' + dep + '/main/metar/' + o + '/' + an + '.txt.gz').then(function (r) { if (!r.ok) throw new Error(r.status); return gunzip(r); }).then(function (t) {
        var l = t.split('\n').filter(function (x) { return x.slice(0, 10) === iso; });
        if (!l.length) { z.innerHTML = '<p class="note">Aucun METAR archivé pour ' + E(o) + ' ce jour-là.</p>'; return; }
        z.innerHTML = '<details open><summary><b>METAR de ' + E(o) + ' le ' + E(iso.split('-').reverse().join('/')) + '</b> (' + l.length + ' bulletins, heure UTC)</summary>'
          + '<div style="overflow-x:auto;max-width:100%;max-height:420px;overflow-y:auto"><pre style="font-size:.8rem;white-space:pre;margin:6px 0">' + l.map(function (x) { var p = x.split(';'); return E(p[0].slice(11) + '  ' + p.slice(1).join(';')); }).join('\n') + '</pre></div>'
          + '<p class="note">Bulletins d’observation réels de l’aéroport. Source : <a href="https://mesonet.agron.iastate.edu/request/download.phtml" target="_blank" rel="noopener">Iowa Environmental Mesonet</a> (Iowa State University), archive ASOS/METAR, accès libre.</p></details>';
      });
    }).catch(function (e) { z.innerHTML = '<p class="note">METAR indisponibles (' + E(e.message || e) + ').</p>'; });
  }
  function chercher(qa, iso, sortie) {
    sortie.innerHTML = '<p class="note">Recherche…</p>';
    return trouverApt(qa).then(function (a) {
      if (!a) { sortie.innerHTML = '<p class="note">Aéroport introuvable : essayez son code (CDG, LFPG) ou sa ville.</p>'; return; }
      return meteo(a, iso).then(function (d) { sortie.innerHTML = rendu(a, iso, d); }).catch(function (e) { sortie.innerHTML = '<p class="note">Archive météo indisponible pour cette date (' + E(e.message || e) + '). Elle couvre de 1940 à il y a environ 5 jours.</p>'; })
        .then(function () { return metars(a, iso, sortie); });
    });
  }
  function bloc() {
    var s = document.querySelector('section[data-view="archives"]'); if (!s || s.querySelector('.mj-bloc')) return;
    var max = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
    var b = document.createElement('div'); b.className = 'card mj-bloc'; b.style.cssText = 'margin-top:16px;padding:12px;min-width:0';
    b.innerHTML = '<h3 style="margin-top:0">Quel temps faisait-il à l’aéroport ce jour-là ?</h3><p class="note">Météo heure par heure de n’importe quel aéroport du monde, de 1940 à la semaine dernière, et les vrais METAR de l’aéroport quand ils sont archivés (depuis 2000 pour les plus fréquentés).</p>'
      + '<form class="mj-form" style="display:flex;flex-wrap:wrap;gap:8px;align-items:end"><label style="flex:1 1 140px">Aéroport<br><input name="a" value="CDG" style="width:100%;box-sizing:border-box" autocomplete="off"></label>'
      + '<label style="flex:1 1 140px">Date<br><input name="d" type="date" min="1940-01-01" max="' + max + '" value="2024-07-14" style="width:100%;box-sizing:border-box"></label><button type="submit">Voir la météo</button></form><div class="mj-sortie"></div>';
    s.appendChild(b);
    b.querySelector('form').addEventListener('submit', function (ev) { ev.preventDefault(); var f = ev.target; if (f.d.value) chercher(f.a.value, f.d.value, b.querySelector('.mj-sortie')); });
  }
  // Grande recherche : « météo à CDG le 14 juillet 2024 »
  function question2(q) {
    var n = ' ' + N(q) + ' ';
    if (!/ (meteo|metar|metars|temps|temperature|pluie|vent) /.test(n)) return null;
    var d = dateDe(q); if (!d) return null;
    var iso = d[0] + '-' + pad(d[1]) + '-' + pad(d[2]);
    if (iso > new Date(Date.now() - 5 * 864e5).toISOString().slice(0, 10)) return null; // les jours récents restent à la météo en direct
    var m = n.match(/ (?:a|de|sur|pour) (.{2,40}?) (?:le|du|au) (?:\d|1er)/), lieu = m ? m[1].replace(/^(l )?aeroport (de |d )?/, '').trim() : '';
    if (!lieu) { var c = String(q).match(/\b[A-Z]{3,4}\b/); lieu = c ? c[0] : ''; }
    return lieu ? { lieu: lieu, iso: iso } : null;
  }
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = document.getElementById(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function surveiller(agir) {
    var derniere = '', t = null;
    var go = function () {
      var ans = document.getElementById('gAns'), q = question();
      if (!ans || !q || q === derniere) return;
      derniere = q; agir(q, ans);
    };
    var lancer = function () { new MutationObserver(function () { clearTimeout(t); t = setTimeout(go, 300); }).observe(document.body, { childList: true, subtree: true }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', lancer); else lancer();
  }
  function brancherRecherche() {
    surveiller(function (q, ans) {
      var old = document.getElementById('rp-meteo-jour'); if (old) old.remove();
      var r = question2(q); if (!r) return;
      var zone = document.createElement('div'); zone.id = 'rp-meteo-jour'; zone.className = 'card'; zone.style.cssText = 'margin:12px 0;padding:12px;min-width:0';
      ans.insertBefore(zone, ans.firstChild);
      chercher(r.lieu, r.iso, zone);
    });
  }
  function go() { bloc(); }
  new MutationObserver(go).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState !== 'loading') go(); else document.addEventListener('DOMContentLoaded', go);
  brancherRecherche();
  window.CRMeteoJour = { question: question2, trouverApt: trouverApt };
})();
