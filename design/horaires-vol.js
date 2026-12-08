/* Horaires habituels d'un vol (marathon du 08/12/2026, objectif de la semaine, point 5) :
   dans la grande recherche, « vol AF1234 », « AFR1234 », « horaires du vol U2 4812 » → heures de départ et d'arrivée
   réellement observées ces dernières semaines (heure médiane, nombre de jours où le vol a été vu, type d'avion),
   d'après la branche « indicatifs » tenue par .github/workflows/horaires-vols.yml (archive ADSB.lol, ODbL 1.0).
   Ce ne sont pas les horaires officiels (payants) : c'est écrit sur la carte. */
(function () {
  'use strict';
  var BASE = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/indicatifs/';
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var cache = {};
  var lire = function (u) { if (!(u in cache)) cache[u] = fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); return cache[u]; };
  var APTS = null;
  function apts() { return APTS = APTS || lire('data/airports.json').then(function (d) { var m = {}; ((d && d.airports) || []).forEach(function (a) { if (a[0]) m[a[0]] = a; if (a[1]) m[a[1]] = a; }); return m; }); }
  function candidats(q) {
    var u = String(q || '').toUpperCase(), n = ' ' + u.replace(/[^A-Z0-9]+/g, ' ') + ' ', out = [];
    var avecMot = /\b(VOL|VOLS|FLIGHT|HORAIRE|HORAIRES)\b/.test(n);
    var m, re1 = /\b([A-Z]{3}) ?(\d{1,4}[A-Z]{0,2})\b/g, re2 = /\b([A-Z][A-Z0-9]|[0-9][A-Z]) ?(\d{1,4}[A-Z]{0,2})\b/g;
    while ((m = re1.exec(n))) out.push({ icao: m[1], num: m[2], direct: !/^(VOL|LES|DES|UNE)$/.test(m[1]) });
    if (avecMot) while ((m = re2.exec(n))) out.push({ iata: m[1], num: m[2] });
    return out.length ? { liste: out, avecMot: avecMot } : null;
  }
  function trouver(q) {
    var c = candidats(q); if (!c) return Promise.resolve(null);
    return lire(BASE + 'iata.json').then(function (I) {
      if (!I) return null;
      var essais = [];
      c.liste.forEach(function (x) {
        var cie = x.icao || (I.iata || {})[x.iata]; if (!cie || !(cie in (I.noms || {}))) return;
        if (x.icao && !c.avecMot && !x.direct) return;
        essais.push([cie, cie + x.num]); if (/^0/.test(x.num)) essais.push([cie, cie + x.num.replace(/^0+(?=\d)/, '')]); else if (x.num.length < 3) essais.push([cie, cie + ('00' + x.num).slice(-3)]);
      });
      var k = function (i) {
        if (i >= essais.length) return null;
        return lire(BASE + essais[i][0] + '.json').then(function (d) {
          var v = d && d.vols && d.vols[essais[i][1]];
          return v ? { cs: essais[i][1], cie: essais[i][0], nom: d.nom || I.noms[essais[i][0]] || '', v: v, maj: d.maj, tz: I.fuseaux || {} } : k(i + 1);
        });
      };
      return k(0);
    });
  }
  function carte(r, A) {
    var nomA = function (c) { var a = A[c]; return c ? (a ? String(a[3] || a[2]).split(/[(,\/]/)[0].trim() + ' (' + c + ')' : c) : 'aéroport non capté'; };
    var jj = function (d) { return d ? d.split('-').reverse().join('/') : ''; };
    var lignes = function (L, dep) {
      return L.slice(0, 8).map(function (x) {
        return '<li><b>' + E(x[1]) + '</b> ' + (dep ? 'départ de ' + E(nomA(x[0])) + (x[2] ? ' vers ' + E(nomA(x[2])) : '') : 'arrivée à ' + E(nomA(x[0])) + (x[2] ? ' depuis ' + E(nomA(x[2])) : ''))
          + ' <span class="note">(heure locale' + (r.tz[x[0]] ? ' ' + E(r.tz[x[0]].split('/').pop().replace(/_/g, ' ')) : '') + ') · vu ' + E(x[3]) + ' jour' + (x[3] > 1 ? 's' : '') + (x[4] ? ' · ' + E(x[4]) : '') + ' · dernier le ' + E(jj(x[5])) + '</span></li>';
      }).join('');
    };
    return '<div class="sheet hv-carte" style="grid-template-columns:1fr;margin:12px 0"><div style="min-width:0"><p class="note">Horaires habituels observés · ADSB.lol</p>'
      + '<h3 style="font-size:1.2rem">Vol ' + E(r.cs) + (r.nom ? ' · ' + E(r.nom) : '') + '</h3>'
      + (r.v.d.length ? '<h4 style="margin:8px 0 4px">Départs</h4><ul>' + lignes(r.v.d, true) + '</ul>' : '')
      + (r.v.a.length ? '<h4 style="margin:8px 0 4px">Arrivées</h4><ul>' + lignes(r.v.a, false) + '</ul>' : '')
      + '<p class="note">Heure médiane des décollages et atterrissages réellement captés par les antennes bénévoles d’ADSB.lol (ODbL) ces dernières semaines, mise à jour le ' + E(jj(r.maj)) + '. Ce ne sont pas les horaires officiels de la compagnie ; l’indicatif radio (' + E(r.cs) + ') peut différer du numéro de vol commercial.</p></div></div>';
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
  surveiller(function (q, ans) {
    var old = document.getElementById('hv-zone'); if (old) old.remove();
    if (!candidats(q)) return;
    Promise.all([trouver(q), apts()]).then(function (x) {
      if (!x[0] || question() !== q || document.getElementById('hv-zone')) return;
      var g = document.getElementById('gRes'); if (g && /Aucun résultat/.test(g.textContent)) g.innerHTML = '';
      var z = document.createElement('div'); z.id = 'hv-zone'; z.innerHTML = carte(x[0], x[1]); ans.insertBefore(z, ans.firstChild);
    });
  });
  window.CRHorairesVol = { candidats: candidats, trouver: trouver };
})();
