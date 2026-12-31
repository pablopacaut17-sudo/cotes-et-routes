/* Cotes & Routes : RECHERCHE UNIVERSELLE (site-v63, 15/12/2026, demande de Pablo du 14/12 :
   « dans tous les endroits où on peut faire une recherche, on doit avoir une réponse à n'importe quoi »).
   Ce module ne remplace rien : il complète la grande recherche (gSearch de index.html et ses modules
   recherche-plus.js, site-v46.js, horaires-vol.js, fiche-avion.js, meteo-jour.js, ia.js…).
   1. Reconnaissance de ce qui est tapé : immatriculation avec ou sans tiret ni majuscules (FGKXA, f gkxa → F-GKXA),
      adresse OACI 24 bits (3944ef), numéro de vol (AF1234, AFR1234), date seule (15/06/2024, hier), météo d'un lieu
      (« quel temps à Nice ? »), vols d'hier / d'un jour dans un aéroport, rubrique du site.
      → carte « Ce que vous avez tapé » en tête de la réponse, avec le bouton qui ouvre la bonne fiche.
      Une immatriculation donne TOUJOURS une carte d'avion (classe rp-immat) : site-v46 y ajoute tout l'historique
      des vols depuis 2023, fiche-avion.js la fiche complète, rejeu.js le rejeu — même sans vol ces deux derniers jours.
   2. Jamais de page vide : sans réponse ni résultat, une carte propose les corrections de frappe (« boieng »),
      les rubriques proches, des exemples et le bouton « Demander à l'IA » déjà en place (relais et plafond inchangés).
   3. Résultats groupés par type (barre « Aller à : Avions (12) · Aéroports (3)… »), sans rien masquer.
   4. Suggestions pendant la frappe et dernières recherches de l'appareil (localStorage, jamais envoyées).
   5. Tous les autres champs de recherche et filtres du site : une ligne « Chercher « … » dans tout le site »
      (et ce que la recherche a reconnu) sous le champ. */
(function () {
  'use strict';
  if (window.CRU) return;
  var $ = function (id) { return document.getElementById(id); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function N(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); }
  var cache = {};
  function J(u) { if (!(u in cache)) cache[u] = fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); return cache[u]; }
  var RAW = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/';
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MOISN = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  var MILITAIRE = /^(A400|F16|F15|F18|F35|EUFI|RFAL|C130|C30J|C17|K35R|KC10|MRTT|C160|C295|CN35|E3TF|E3CF|P8|P3|TOR|HAWK|M346|PC21|TEX2|U2|B52|B1|B2|H47|H60|UH1|EH10|NH90|TIGR|A10|MIR2|M2KD|F5|T38)$/;
  function fdate(iso) { var p = iso.split('-'); return (+p[2] === 1 ? '1er' : +p[2]) + ' ' + MOIS[+p[1] - 1] + ' ' + p[0]; }
  function jj(iso) { return iso.split('-').reverse().join('/'); }
  function isoDe(d) { return d.toISOString().slice(0, 10); }
  function lancer(q) {  // relance la grande recherche avec q, comme si on l'avait tapé
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.value = q; });
    try { window.syncSearch(q, 'cru'); } catch (e) {}
    memoriser(q);
    try { var r = document.querySelector('section[data-view="recherche"]'); if (r) r.scrollIntoView({ block: 'start' }); } catch (e) {}
  }
  function ouvrirRubrique(v) { try { window.go(v); } catch (e) { location.hash = '#' + v; } try { window.scrollTo(0, 0); } catch (e) {} }

  /* ---------- Historique des recherches (sur l'appareil seulement) ---------- */
  var CLE_H = 'cr-recherches-recentes';
  function histo() { try { return JSON.parse(localStorage.getItem(CLE_H) || '[]') || []; } catch (e) { return []; } }
  function memoriser(q) {
    q = String(q || '').trim(); if (q.length < 2 || q.length > 120) return;
    var L = histo().filter(function (x) { return N(x) !== N(q); }); L.unshift(q);
    try { localStorage.setItem(CLE_H, JSON.stringify(L.slice(0, 12))); } catch (e) {}
  }

  /* ---------- Rubriques du site (titres des sections) ---------- */
  var RUB = null;
  function rubriques() {
    if (RUB) return RUB;
    RUB = [];
    document.querySelectorAll('section[data-view]').forEach(function (s) {
      var v = s.dataset.view; if (!v || v === 'recherche') return;
      var h = s.querySelector('h2'); var t = h ? h.textContent.replace(/\s+/g, ' ').trim() : v;
      RUB.push({ v: v, t: t, n: N(t + ' ' + v.replace(/[-_]/g, ' ')) });
    });
    return RUB;
  }
  function rubriquesPour(q, max) {
    var w = N(q).split(' ').filter(function (x) { return x.length >= 3 && !VIDE[x]; }); if (!w.length) return [];
    return rubriques().map(function (r) {
      var s = 0; w.forEach(function (x) { if ((' ' + r.n + ' ').indexOf(' ' + x) >= 0) s += 2; else if (r.n.split(' ').some(function (y) { return y.length >= 5 && dist(x, y) <= 1; })) s += 1; });
      return [s, r];
    }).filter(function (x) { return x[0] > 0; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, max || 4).map(function (x) { return x[1]; });
  }
  var VIDE = {}; 'les des une que qui quoi quel quelle quels quelles est sont pour par avec dans sur sous aux comment pourquoi combien quand ces cet cette mon mes ton vos nos leur plus moins tres pas avion avions vol vols'.split(' ').forEach(function (w) { VIDE[w] = 1; });

  /* ---------- Fautes de frappe ---------- */
  function dist(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var d = [], i, j; for (i = 0; i <= a.length; i++) d[i] = [i]; for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  var VOC = null;
  function vocabulaire() {
    if (VOC) return VOC;
    var m = {};
    var aj = function (t, p) { N(t).split(' ').forEach(function (w) { if (w.length >= 4 && !/^\d+$/.test(w)) m[w] = (m[w] || 0) + (p || 1); }); };
    try { AV.forEach(function (a) { aj(a.n, 5); aj(a.c, 3); }); } catch (e) {}
    try { AL.forEach(function (a) { aj(a[0], 5); aj(a[3], 2); }); } catch (e) {}
    try { if (DIR) DIR.airports.forEach(function (a) { aj(a[3], 1); }); } catch (e) {}
    try { if (!IDX) buildIdx(); IDX.forEach(function (it) { aj(it.t, 1); }); } catch (e) {}
    rubriques().forEach(function (r) { aj(r.t, 4); });
    VOC = m; return m;
  }
  function corriger(q) {
    var V = vocabulaire(), change = false;
    var out = N(q).split(' ').map(function (w) {
      if (w.length < 4 || V[w] || /\d/.test(w) || VIDE[w]) return w;
      var best = w, bd = 9, bf = 0;
      for (var x in V) {
        if (x[0] !== w[0] && x[1] !== w[1]) continue;
        if (Math.abs(x.length - w.length) > 2) continue;
        var d = dist(w, x); var lim = w.length >= 7 ? 2 : 1;
        if (d <= lim && (d < bd || (d === bd && V[x] > bf))) { bd = d; best = x; bf = V[x]; }
      }
      if (best !== w) change = true; return best;
    }).join(' ');
    return change ? out : '';
  }

  /* ---------- 1. Reconnaissance ---------- */
  function fichierImmat(im) { return 'data/immat/' + im.slice(0, 2).replace(/-/g, '_') + '.json'; }
  function candidatsImmat(raw) {
    var s = String(raw || '').trim().toUpperCase();
    s = s.replace(/^(IMMATRICULATION|IMMAT|HISTORIQUE( DE| DU)?|FICHE( DE)?|AVION|VOLS DE|VOLS DU|OU EST|OÙ EST)\s+/, '');
    if (!/^[A-Z0-9][A-Z0-9 -]{2,9}$/.test(s)) return [];
    var c = s.replace(/[\s-]+/g, '');
    if (!/^[A-Z0-9]{3,8}$/.test(c) || /^\d+$/.test(c) || estType(c)) return [];
    if (/^[A-Z]{3,4}$/.test(c) && s.indexOf('-') < 0) return [];           // CDG, LFPG : codes d'aéroport
    var L = [];
    if (s.indexOf('-') > 0) L.push(s.replace(/\s+/g, ''));
    if (/^N[1-9]/.test(c)) L.push(c);
    L.push(c.slice(0, 1) + '-' + c.slice(1), c.slice(0, 2) + '-' + c.slice(2), c.slice(0, 3) + '-' + c.slice(3), c);
    return L.filter(function (x, i) { return L.indexOf(x) === i; });
  }
  function trouverImmat(raw) {
    var L = candidatsImmat(raw); if (!L.length) return Promise.resolve(null);
    return Promise.all(L.map(function (k) { return J(fichierImmat(k)).then(function (d) { return d && d[k] ? { im: k, d: d[k] } : null; }); }))
      .then(function (R) { return R.filter(Boolean)[0] || null; });
  }
  function estHex(raw) {  // « AF1234 » tapé en majuscules est un vol ; « af1234 » ou « 3944ef » une adresse OACI
    var s = String(raw || '').trim();
    if (!/^[0-9a-f]{6}$/i.test(s) || !/\d/.test(s) || !/[a-f]/i.test(s)) return '';
    if (s === s.toUpperCase() && /^[A-F]{2}\d{4}$/.test(s)) return '';
    return s.toLowerCase();
  }
  function estType(raw) {  // A320, B777, ATR72, CRJ900, MD11 : des avions, pas des vols ni des immatriculations
    var u = String(raw || '').toUpperCase().replace(/[\s-]+/g, ''), c = N(raw).replace(/ /g, '');
    if (/^(A\d{3}|B7\d\d|B\d{3}|E\d{3}|MD\d{2,3}|CRJ\d*|ATR\d*|DH\d|Q\d{3}|C\d{3}|SSJ\d*|ARJ\d*|C919|DC\d{1,2}|L\d{4})$/.test(u)) return true;
    try { if (TY.some(function (t) { return t[1] === u || t[2] === u; })) return true; } catch (e) {}
    try { if (c.length >= 3 && AV.some(function (a) { return N(a.n).replace(/ /g, '').indexOf(c) >= 0; })) return true; } catch (e) {}
    return false;
  }
  function volDe(raw) {
    if (estType(raw)) return null;
    var s = String(raw || '').trim().toUpperCase().replace(/^(VOL|FLIGHT|LE VOL)\s+/, '');
    var m = s.match(/^([A-Z]{3})\s?(\d{1,4}[A-Z]{0,2})$/); if (m) return { icao: m[1], num: m[2] };
    m = s.match(/^([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?(\d{1,4}[A-Z]?)$/); if (m && !/^\d+$/.test(m[1])) return { iata: m[1], num: m[2] };
    return null;
  }
  function dateDe(raw) {
    var q = String(raw || ''), n = ' ' + N(q) + ' ', m, d = null, t = '';
    var auj = new Date(); auj.setUTCHours(12, 0, 0, 0);
    if ((m = q.match(/\b(20\d\d|19\d\d)-(\d{1,2})-(\d{1,2})\b/))) { d = [m[1], m[2], m[3]]; t = m[0]; }
    else if ((m = q.match(/\b(\d{1,2})[\/.](\d{1,2})[\/.]((?:19|20)\d\d)\b/))) { d = [m[3], m[2], m[1]]; t = m[0]; }
    else if ((m = n.match(/ (1er|\d{1,2}) (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) ((?:19|20)\d\d) /))) { d = [m[3], MOISN.indexOf(m[2]) + 1, m[1] === '1er' ? 1 : m[1]]; t = m[0].trim(); }
    else if (/ avant hier /.test(n)) { d = isoDe(new Date(auj - 2 * 864e5)).split('-'); t = 'avant-hier'; }
    else if (/ hier /.test(n)) { d = isoDe(new Date(auj - 864e5)).split('-'); t = 'hier'; }
    else if (/ aujourd hui /.test(n)) { d = isoDe(auj).split('-'); t = 'aujourd’hui'; }
    if (!d) return null;
    var iso = d[0] + '-' + ('0' + d[1]).slice(-2) + '-' + ('0' + d[2]).slice(-2);
    if (isNaN(new Date(iso + 'T12:00:00Z'))) return null;
    return { iso: iso, texte: t };
  }
  function aeroportsDe(raw) {
    var out = [];
    try { out = findAirports(N(raw)) || []; } catch (e) {}
    try { (String(raw).match(/\b[A-Z]{3,4}\b/g) || []).forEach(function (c) { var a = (DIR && DIR.airports || []).filter(function (x) { return x[0] === c || x[1] === c; })[0]; if (a && out.indexOf(a[0]) < 0) out.push(a[0]); }); } catch (e) {}
    return out;
  }
  function apInfo(c) { try { var a = DIRM[c]; return a ? { iata: a[0], icao: a[1], nom: a[2], ville: a[3] } : null; } catch (e) { return null; } }
  function apNom(c) { try { return apLabel(c); } catch (e) { return c; } }

  /* Cartes */
  function carte(cls, note, titre, corps) {
    return '<div class="sheet cru-carte ' + cls + '" style="grid-template-columns:minmax(0,1fr);margin-top:10px"><div style="min-width:0"><p class="note">' + note + '</p>'
      + (titre ? '<h3 style="font-size:1.25rem">' + titre + '</h3>' : '') + corps + '</div></div>';
  }
  function bouton(txt, attr) { return '<button type="button" class="tout-voir cru-b" ' + attr + ' style="cursor:pointer;margin:4px 6px 4px 0;min-height:44px">' + txt + '</button>'; }
  function bq(txt, q) { return bouton(txt, 'data-q="' + E(q) + '"'); }
  function bv(txt, v) { return bouton(txt, 'data-v="' + E(v) + '"'); }

  function carteImmat(x) {
    var d = x.d || [], type = d[1] || '', nomT = d[3] || type, op = d[2] || '';
    var nomOp = op; try { var al = AL.filter(function (a) { return a[2] === op; })[0]; if (al) nomOp = al[0] + ' (' + op + ')'; } catch (e) {}
    if (MILITAIRE.test(type)) return carte('cru-mil', 'Immatriculation reconnue', E(x.im), '<p>Cet appareil est un avion militaire : il est en dehors du périmètre de Cotes & Routes, consacré à l’aviation civile.</p>');
    return '<div class="sheet rp-immat cru-carte cru-immat" style="grid-template-columns:1fr;margin-top:10px"><div style="min-width:0"><p class="note">Immatriculation reconnue · annuaire du site</p>'
      + '<h3 style="font-size:1.25rem">' + E(x.im) + (nomT ? ' · ' + E(nomT) : '') + '</h3>'
      + '<dl class="specs"><dt>Type</dt><dd><b>' + E(nomT) + (type ? ' (' + E(type) + ')' : '') + '</b></dd>' + (op ? '<dt>Exploitant</dt><dd><b>' + E(nomOp) + '</b></dd>' : '') + (d[0] ? '<dt>Adresse OACI (icao24)</dt><dd><b class="code">' + E(d[0]) + '</b></dd>' : '') + '</dl>'
      + '<p class="note">Ci-dessous : la fiche complète de l’avion et l’historique de tous ses vols archivés depuis 2023 (mois par mois, puis le détail d’un jour).</p>'
      + '<div class="rp-photo-im" data-im="' + E(x.im) + '"></div></div></div>';
  }
  function carteHex(h) {
    return Promise.all([J('data/icao24-type.json'), J('data/icao24-op.json')]).then(function (R) {
      var t = R[0] && R[0][h], o = R[1] && R[1][h];
      if (t && MILITAIRE.test(t)) return carte('cru-hex', 'Adresse OACI reconnue', E(h), '<p>Cette adresse correspond à un appareil militaire, hors du périmètre du site.</p>');
      var nomOp = o || ''; try { var al = AL.filter(function (a) { return a[2] === o; })[0]; if (al) nomOp = al[0] + ' (' + o + ')'; } catch (e) {}
      return carte('cru-hex', 'Adresse OACI 24 bits (icao24) reconnue', E(h.toUpperCase()),
        (t || o ? '<dl class="specs">' + (t ? '<dt>Type</dt><dd><b>' + E(t) + '</b></dd>' : '') + (o ? '<dt>Exploitant</dt><dd><b>' + E(nomOp) + '</b></dd>' : '') + '</dl>' : '<p>Cette adresse n’est pas dans la base des appareils du site.</p>')
        + '<p class="note">L’adresse OACI est le code unique émis par le transpondeur de l’avion. Son historique de vols depuis 2023 s’affiche ci-dessous s’il a été capté.</p>');
    });
  }
  function carteVol(v, raw) {
    return J(RAW + 'indicatifs/iata.json').then(function (I) {
      if (!I) return null;
      var cie = v.icao || (I.iata || {})[v.iata]; if (!cie) return null;
      var nom = (I.noms || {})[cie] || ''; if (!nom && !v.iata) return null;
      return J(RAW + 'indicatifs/' + cie + '.json').then(function (D) {
        var vols = (D && D.vols) || {}, cs = cie + v.num;
        if (vols[cs]) return null;  // horaires-vol.js affiche déjà les horaires de ce vol
        var proches = Object.keys(vols).filter(function (k) { return k.indexOf(cie + v.num.slice(0, Math.max(1, v.num.length - 1))) === 0; }).slice(0, 8);
        if (!proches.length) proches = Object.keys(vols).filter(function (k) { return k.indexOf(cie + v.num.charAt(0)) === 0; }).slice(0, 8);
        var t = (v.iata ? v.iata + ' ' + v.num : cs) + (nom ? ' · ' + E(nom) : '');
        return carte('cru-vol', 'Numéro de vol reconnu', t,
          '<p>Le vol <b>' + E(cs) + '</b> n’a pas été capté par les antennes ADSB.lol ces dernières semaines (vol saisonnier, supprimé, ou numéro commercial différent de l’indicatif radio : beaucoup de compagnies volent sous un indicatif comme « AFR12AB »).</p>'
          + (proches.length ? '<p>Vols ' + E(nom || cie) + ' captés au numéro voisin :</p><p>' + proches.map(function (k) { return bq(k, 'vol ' + k); }).join('') + '</p>' : '')
          + '<p>' + (nom ? bq('Fiche de la compagnie ' + E(nom), nom) : '') + bq('Ce vol aujourd’hui sur la carte', 'carte en direct') + '</p>');
      });
    });
  }
  function carteDate(d, raw) {
    var an = d.iso.slice(0, 4), aps = aeroportsDe(raw.replace(d.texte, ' '));
    return Promise.all([J(RAW + 'index-vols/index.json'), J(RAW + 'index-vols/' + an + '/resume.json')]).then(function (R) {
      var ix = R[0] || {}, rs = R[1] || {}, nb = (rs.vols_par_jour || {})[d.iso], A = ix.annees || {}, dernier = '';
      Object.keys(A).forEach(function (k) { if ((A[k].dernier || '') > dernier) dernier = A[k].dernier; });
      var corps = '';
      if (nb) corps += '<p><b>' + nb.toLocaleString('fr-FR') + ' vols</b> ont été captés dans le monde ce jour-là par les antennes ADSB.lol (archive du site).</p>';
      else if (d.iso < '2023-02-16') corps += '<p>L’archive des vols du site commence le 16 février 2023 : pas de vols enregistrés ce jour-là.</p>';
      else if (dernier && d.iso > dernier) corps += '<p>Cette journée n’est pas encore archivée : la dernière journée complète est celle du <b>' + jj(dernier) + '</b> (l’archive a un à trois jours de retard).</p>';
      else corps += '<p>Pas de total enregistré pour ce jour dans l’archive.</p>';
      var jour = nb ? d.iso : (dernier && d.iso > dernier ? dernier : '');
      var L = (aps.length ? aps : ['CDG', 'ORY', 'NCE', 'LYS']).slice(0, 4);
      if (jour) corps += '<p>Vols du ' + jj(jour) + ' : ' + L.map(function (c) { return bq('au départ de ' + E(apNom(c)), 'vols du ' + jj(jour) + ' au départ de ' + c); }).join('') + '</p>'
        + (aps.length ? '<p>' + L.map(function (c) { return bq('à l’arrivée à ' + E(apNom(c)), 'vols du ' + jj(jour) + ' à l’arrivée à ' + c); }).join('') + '</p>' : '');
      if (aps.length) { try { var g = osAgg(DIRM[aps[0]][1]); if (g && g.dep) corps += '<p class="note">Pour mémoire, ' + E(apNom(aps[0])) + ' compte en moyenne ≈ ' + Math.round(g.dep).toLocaleString('fr-FR') + ' départs observés par jour (OpenSky).</p>'; } catch (e) {} }
      corps += '<p>' + bq('Ce jour-là dans l’histoire de l’aviation', d.iso.slice(8, 10) + ' ' + MOIS[+d.iso.slice(5, 7) - 1] + ' histoire') + bv('Archives des vols', 'archives') + '</p>';
      return carte('cru-date', 'Date reconnue', E(fdate(d.iso)) + (d.texte === 'hier' || d.texte === 'avant-hier' || d.texte === 'aujourd’hui' ? ' (' + d.texte + ')' : ''), corps);
    });
  }
  function carteMeteo(raw) {
    var n = ' ' + N(raw) + ' ';
    if (!/ (meteo|temps|metar|taf|temperature|pluie|pleut|vent|neige|orage|brouillard|fait il) /.test(n)) return null;
    if (/ temps (de vol|bloc|de trajet|de parcours|moyen|d attente|de rotation)/.test(n) || dateDe(raw) && !/ (hier|aujourd hui) /.test(n)) return null;
    var aps = aeroportsDe(raw.replace(/\b(temps|météo|meteo|metar|taf)\b/gi, ' ')); if (!aps.length) return null;
    return J('data/weather.json').then(function (W) {
      var c = aps[0], a = apInfo(c), w = W && W.airports && W.airports[c], last = w && w.last;
      var corps = '';
      if (last && last.raw) {
        var t = last.raw, mt = t.match(/\s(M?\d\d)\/(M?\d\d)\s/), vt = t.match(/\s(\d{3}|VRB)(\d{2,3})(G\d{2,3})?KT\s/);
        var temp = mt ? (mt[1].charAt(0) === 'M' ? -parseInt(mt[1].slice(1), 10) : parseInt(mt[1], 10)) : null;
        var h = last.time ? new Date(last.time * 1000) : null;
        corps += '<dl class="specs">' + (temp != null ? '<dt>Température</dt><dd><b>' + String(temp).replace('-', '−') + ' °C</b></dd>' : '')
          + (vt ? '<dt>Vent</dt><dd><b>' + (vt[1] === 'VRB' ? 'direction variable' : 'du ' + E(vt[1]) + '°') + ', ' + Math.round(+vt[2] * 1.852) + ' km/h' + (vt[3] ? ', rafales ' + Math.round(+vt[3].slice(1) * 1.852) + ' km/h' : '') + '</b></dd>' : '')
          + (last.cat ? '<dt>Conditions de vol</dt><dd><b>' + E(last.cat) + '</b></dd>' : '') + '</dl>'
          + '<p class="note">Dernier bulletin METAR' + (h ? ' (' + h.toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ')' : '') + ' : <span class="code">' + E(t) + '</span></p>';
      } else corps += '<p>Pas de bulletin récent pour cet aéroport dans les données du site.</p>';
      corps += '<p>' + bq('Météo complète et prévisions (METAR, TAF)', 'météo ' + c) + (a && a.icao ? bq('Fiche de l’aéroport', a.icao) : '') + '</p>';
      return carte('cru-meteo', 'Météo · bulletins METAR des aéroports', 'Météo à ' + E(apNom(c)), corps);
    });
  }
  // Synonymes des rubriques (15/12/2026, robot de contrôle : « carte en direct » répondait par une FAQ hors sujet)
  var SYN = [[/^(la |une )?(carte|radar|suivi|suivre)( des| les)?( (vols|avions|trafic))?( aeriens?)? (en direct|en temps reel|live|en ce moment|maintenant)$|^(flightradar|flight radar|radar (aerien|des avions|des vols)|avions en vol|vols en direct|trafic en direct|avions en direct)( 24)?$/, 'direct']];
  function rubriqueSyn(n) { for (var i = 0; i < SYN.length; i++) if (SYN[i][0].test(n)) return SYN[i][1]; return null; }
  function carteRubrique(raw) {
    var n = N(raw); if (n.length < 4) return null;
    var sv = rubriqueSyn(n);
    var R = rubriques().filter(function (r) { return r.v === sv || r.n.indexOf(n) === 0 || N(r.t) === n; });
    if (sv) R.sort(function (a, b) { return (b.v === sv) - (a.v === sv); });
    if (!R.length) return null;
    return carte('cru-rub', 'Rubrique du site', '', '<p>' + R.slice(0, 3).map(function (r) { return bv('Ouvrir la rubrique « ' + E(r.t) + ' »', r.v); }).join('') + '</p>');
  }

  /* « compagnie Central Mountain Air » (15/12/2026, robot de contrôle) : petites compagnies du réseau (routes.json) */
  function carteCompagnie(raw) {
    var m = N(raw).match(/^(?:la |une )?(?:compagnies?|airlines?|transporteur|flottes?(?: de la| de| du| d)?) (?:aerienne )?(.{3,})$/); if (!m) return null; // 31/12 : « flotte Peoples » aussi
    var rn; try { rn = RN; } catch (e) { return null; } if (!rn || !rn.C || !rn.alN) return null;
    var cible = m[1], best = null;
    rn.alN.forEach(function (n, id) { var c = rn.C[id]; if (!c) return; var nn = N(c[1] || ''); if (!nn) return;
      var sc = nn === cible ? 3 : nn.indexOf(cible) === 0 ? 2 : nn.indexOf(cible) >= 0 ? 1 : 0;
      if (sc && (!best || sc > best.sc || (sc === best.sc && n > best.n))) best = { id: id, c: c, n: n, sc: sc }; });
    if (!best) return null;
    var ap = rn.alAp && rn.alAp.get(best.id), nom = best.c[1] || best.c[0];
    return carte('cru-cie', 'Compagnie aérienne', E(nom) + (best.c[0] ? ' (' + E(best.c[0]) + ')' : ''),
      '<p><b>' + best.n.toLocaleString('fr-FR') + '</b> ligne' + (best.n > 1 ? 's' : '') + (ap ? ' vers <b>' + ap.size.toLocaleString('fr-FR') + '</b> aéroports' : '') + ' dans le réseau du site.</p>'
      + '<p>' + bq('Lignes de ' + E(nom), 'lignes de ' + nom) + bv('Rubrique Compagnies', 'compagnies') + '</p>');
  }

  /* Analyse complète : renvoie une promesse de HTML (ou '') */
  function analyser(raw) {
    var t = [], q = String(raw || '').trim();
    if (q.length < 2) return Promise.resolve('');
    var d = dateDe(q), mots = N(q).split(' ');
    var h = estHex(q);
    var P = function (pr, ou) { t.push(Promise.resolve(pr).then(function (html) { return html ? { html: html, ou: ou } : null; }, function () { return null; })); };
    if (h) P(carteHex(h), 'haut');
    else if (mots.length <= 3) P(trouverImmat(q).then(function (x) { return x ? carteImmat(x) : null; }), 'immat');
    var v = volDe(q); if (v) P(carteVol(v, q), 'bas');
    var m = carteMeteo(q); if (m) P(m, 'haut');
    else if (d && (mots.length <= 4 || / (vols?|combien|trafic|decollages?|atterrissages?|archive)/.test(' ' + N(q))) && (!aeroportsDe(q.replace(d.texte, ' ')).length || /hier|aujourd/.test(d.texte))) P(carteDate(d, q), 'haut');
    var r = carteRubrique(q); if (r) P(r, rubriqueSyn(N(q)) ? 'haut' : 'bas');
    var cc = carteCompagnie(q); if (cc) P(cc, 'haut');
    return Promise.all(t).then(function (L) { return L.filter(Boolean); });
  }

  /* ---------- Branchement sur la grande recherche ---------- */
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var derniere = '', tSecours = null, tAnalyse = null, nbCartes = 0;
  function apresRecherche() {
    var q = question(), ans = $('gAns'); if (!ans) return;
    if (q === derniere && (ans.querySelector('.cru-carte') || nbCartes > 2)) { grouper(); return; }  // réponse réécrite (données arrivées après coup) : analyse refaite (3 fois au plus)
    nbCartes = q === derniere ? nbCartes + 1 : 0; derniere = q;
    clearTimeout(tSecours); clearTimeout(tAnalyse);
    var sec = $('cruSecours'); if (sec) sec.remove();
    if (q.length < 2) return;
    tAnalyse = setTimeout(function () {
      analyser(q).then(function (L) {
        if (!L.length || q !== question()) return;
        var a = $('gAns'); if (!a) return;
        a.querySelectorAll('.cru-carte:not(#cruSecours)').forEach(function (x) { x.remove(); });
        var poser = function (x) {
          var g = $('gRes'); if (g && /Aucun résultat/.test(g.textContent)) g.innerHTML = '';
          a.insertAdjacentHTML(x.ou === 'haut' || x.ou === 'immat' || a.textContent.trim().length < 30 ? 'afterbegin' : 'beforeend', x.html);
          var s = $('cruSecours'); if (s && x.ou !== 'bas') s.remove();
          if (/cru-cie|cru-rub/.test(x.html) && x.ou === 'haut') a.querySelectorAll(':scope > .sheet').forEach(function (z) { if (!z.classList.contains('cru-carte') && /^\s*Réponse/.test(z.textContent)) z.remove(); });
          if (/cru-meteo/.test(x.html)) a.querySelectorAll('.sheet').forEach(function (z) { var n = z.querySelector('p.note'); if (n && n.textContent.trim() === 'Lexique' && /^Temps/.test((z.querySelector('h3') || {}).textContent || '')) z.remove(); });
        };
        L.forEach(function (x) {
          if (x.ou !== 'immat') return poser(x);
          // carte d'avion seulement si recherche-plus (derniers vols) ou site-v46 (archive) n'en ont pas déjà mis une
          setTimeout(function () { if (q === question() && !a.querySelector('.rp-immat, .v46-solo')) poser(x); }, 2600);
        });
      });
    }, 250);
    tSecours = setTimeout(function () { secours(q); }, 3200);
    grouper();
  }
  /* 2. Jamais de page vide */
  function secours(q) {
    if (q !== question()) return;
    if (q.length >= 3) memoriser(q);  // gardée dans les recherches récentes de l'appareil après 3 s sans frappe
    var ans = $('gAns'), res = $('gRes'); if (!ans || !res) return;
    var aDesReponses = ans.textContent.trim().length > 30 || res.querySelector('.res') || ($('v30R') && $('v30R').textContent.trim().length > 30);
    var corr = corriger(q), R = rubriquesPour(q, 4);
    if (aDesReponses && !(corr && !res.querySelector('.res') )) return;
    if ($('cruSecours')) return;
    var html = '<div id="cruSecours" class="sheet cru-carte" style="grid-template-columns:minmax(0,1fr);margin-top:10px"><div style="min-width:0">';
    if (corr) html += '<p class="note">Faute de frappe ?</p><p>Vouliez-vous dire ' + bq('« ' + E(corr) + ' »', corr) + '</p>';
    if (!aDesReponses) {
      html += '<p class="note">Pas de réponse toute prête</p><h3 style="font-size:1.15rem">Les données du site ne répondent pas directement à « ' + E(q) + ' »</h3>'
        + '<p>Posez la question à l’IA du site (elle lit la page et cherche les sources) : ' + bouton('✨ Demander à l’IA', 'data-ia="1"') + '</p>'
        + (R.length ? '<p>Rubriques proches : ' + R.map(function (r) { return bv(E(r.t), r.v); }).join('') + '</p>' : '')
        + '<p class="note">Vous pouvez aussi taper : une immatriculation (F-HTYT), un vol (AF6143), un aéroport (CDG, Nice), une compagnie, un avion (A350), une date (14/07/2024), « météo à Lyon »…</p>'
        + '<p>' + ['F-HTYT', 'vol EZY14', 'météo à Nice', 'Concorde', 'accident Tenerife 1977', 'vols du 14/07/2024 au départ de CDG'].map(function (x) { return bq(E(x), x); }).join('') + '</p>';
    }
    html += '</div></div>';
    ans.insertAdjacentHTML('beforeend', html);
  }
  /* 3. Résultats groupés par type (rien n'est masqué : le testeur et les lecteurs d'écran lisent tout) */
  var dernierGroupe = '';
  function grouper() {
    var g = $('gRes'); if (!g) return;
    var L = [].slice.call(g.querySelectorAll(':scope > a.res'));
    if (L.length < 6) { var b0 = $('cruGroupes'); if (b0) b0.remove(); return; }
    var sig = L.length + '|' + (L[0].textContent || '').slice(0, 40); if (sig === dernierGroupe && $('cruGroupes')) return;
    dernierGroupe = sig;
    var ordre = [], cpt = {};
    L.forEach(function (a) {
      var s = a.querySelector('span'), ty = s ? s.textContent.trim() : 'Autre';
      if (!(ty in cpt)) { cpt[ty] = 0; ordre.push(ty); a.setAttribute('data-cru-g', ordre.length - 1); a.classList.add('cru-tete'); a.setAttribute('data-cru-titre', ty); }
      cpt[ty]++;
    });
    // tri stable par groupe (dans l'ordre d'apparition des groupes)
    var parG = {}; L.forEach(function (a) { var s = a.querySelector('span'), ty = s ? s.textContent.trim() : 'Autre'; (parG[ty] = parG[ty] || []).push(a); });
    ordre.forEach(function (ty) { parG[ty].forEach(function (a) { g.appendChild(a); }); });
    var bar = $('cruGroupes'); if (!bar) { bar = document.createElement('div'); bar.id = 'cruGroupes'; g.parentNode.insertBefore(bar, g); }
    bar.innerHTML = '<p class="note" style="margin:8px 0 4px">Aller à :</p><div class="cru-chips">' + ordre.slice(0, 14).map(function (ty, i) { return '<button type="button" class="cru-chip" data-g="' + i + '">' + E(ty) + ' <b>' + cpt[ty] + '</b></button>'; }).join('') + '</div>';
  }

  /* ---------- 4. Suggestions pendant la frappe + dernières recherches ---------- */
  var panneau = null, champActif = null, tSug = null;
  function panneauSug() {
    if (panneau) return panneau;
    panneau = document.createElement('div'); panneau.id = 'cruSug'; panneau.setAttribute('role', 'listbox'); panneau.hidden = true;
    document.body.appendChild(panneau);
    panneau.addEventListener('mousedown', function (e) { e.preventDefault(); });
    panneau.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sq]'); if (b) { fermer(); lancer(b.getAttribute('data-sq')); return; }
      var v = e.target.closest('[data-sv]'); if (v) { fermer(); ouvrirRubrique(v.getAttribute('data-sv')); return; }
      var x = e.target.closest('[data-efface]'); if (x) { try { localStorage.removeItem(CLE_H); } catch (er) {} fermer(); }
    });
    return panneau;
  }
  function fermer() { if (panneau) panneau.hidden = true; }
  function placer(inp) {
    var p = panneauSug(), r = inp.getBoundingClientRect(), W = Math.min(Math.max(r.width, 280), window.innerWidth - 16);
    var left = Math.max(8, Math.min(r.left, window.innerWidth - W - 8));
    p.style.left = left + 'px'; p.style.top = (r.bottom + 4) + 'px'; p.style.width = W + 'px';
  }
  function ligne(ic, txt, sous, attr) { return '<button type="button" class="cru-l" ' + attr + '><span class="cru-ic" aria-hidden="true">' + ic + '</span><span><b>' + txt + '</b>' + (sous ? '<br><small>' + sous + '</small>' : '') + '</span></button>'; }
  function lignesReco(q) {  // ce que la recherche a reconnu (promesse : l'immatriculation est vérifiée dans l'annuaire)
    var U = q.toUpperCase().replace(/\s+/g, ''), L = [];
    if (volDe(q)) L.push(ligne('🛫', 'Vol ' + E(U), 'horaires observés, compagnie', 'data-sq="vol ' + E(U) + '"'));
    if (estHex(q)) L.push(ligne('📡', 'Adresse OACI ' + E(q.toLowerCase()), 'avion et historique de ses vols', 'data-sq="' + E(q) + '"'));
    var d = dateDe(q); if (d) L.push(ligne('📅', E(fdate(d.iso)), 'vols archivés ce jour-là', 'data-sq="' + E(q) + '"'));
    return trouverImmat(q).then(function (x) {
      if (x) L.unshift(ligne('🛩️', 'Avion ' + E(x.im) + (x.d && x.d[3] ? ' · ' + E(x.d[3]) : ''), 'fiche complète et historique de tous ses vols', 'data-sq="' + E(x.im) + '"'));
      return L;
    }, function () { return L; });
  }
  function lignesEntites(q) {
    var n = N(q), U = q.toUpperCase().replace(/\s+/g, ''), L = [];
    try {
      if (DIR) {
        var A = [];
        DIR.airports.forEach(function (a) { if (A.length >= 4) return; if (a[0] === U || a[1] === U) A.unshift(a); else if (n.length >= 3 && (N(a[3]).indexOf(n) === 0 || N(a[2]).indexOf(n) === 0)) A.push(a); });
        A.slice(0, 4).forEach(function (a) { L.push(ligne('🛬', E(a[2]) + ' (' + E(a[0]) + ')', E(a[3] || '') + ' · OACI ' + E(a[1]), 'data-sq="' + E(a[1] || a[0]) + '"')); });
      }
    } catch (e) {}
    try { AL.filter(function (a) { return N(a[0]).indexOf(n) === 0 || a[1] === U || a[2] === U; }).slice(0, 3).forEach(function (a) { L.push(ligne('🏢', E(a[0]), 'compagnie · ' + E(a[1]) + ' / ' + E(a[2]), 'data-sq="' + E(a[0]) + '"')); }); } catch (e) {}
    try { AV.filter(function (a) { return N(a.n).indexOf(n) === 0 || N(a.n).indexOf(' ' + n) >= 0 || N(a.c) === n; }).slice(0, 3).forEach(function (a) { L.push(ligne('✈️', E(a.n), 'fiche de l’avion', 'data-sq="' + E(a.n) + '"')); }); } catch (e) {}
    rubriquesPour(q, 3).forEach(function (r) { L.push(ligne('📂', E(r.t), 'rubrique', 'data-sv="' + E(r.v) + '"')); });
    if (!L.length) { var c = corriger(q); if (c) L.push(ligne('✏️', 'Vouliez-vous dire « ' + E(c) + ' » ?', '', 'data-sq="' + E(c) + '"')); }
    return L;
  }
  function panneauV26(inp) { var p = inp.parentNode; for (var k = 0; k < 3 && p; k++, p = p.parentNode) { var x = p.querySelector && p.querySelector('.v26-sug'); if (x) return x; } return null; }
  var jeton = 0;
  function suggestions(inp) {
    var q = inp.value.trim(), p = panneauSug(), mon = ++jeton;
    if (!q) {
      var H = histo(); if (!H.length) { fermer(); return; }
      p.innerHTML = '<p class="cru-t">Recherches récentes <button type="button" class="cru-x" data-efface="1">effacer</button></p>' + H.slice(0, 8).map(function (x) { return ligne('🕘', E(x), '', 'data-sq="' + E(x) + '"'); }).join('');
      placer(inp); p.hidden = false; return;
    }
    if (q.length < 2) { fermer(); return; }
    lignesReco(q).then(function (R) {
      if (mon !== jeton || inp.value.trim() !== q) return;
      var v = panneauV26(inp);
      if (v) {  // le panneau de suggestions déjà en place (site-v26) : on y ajoute seulement ce qui a été reconnu
        fermer();
        setTimeout(function () {
          if (mon !== jeton) return;
          v.querySelectorAll('.cru-dans').forEach(function (z) { z.remove(); });
          if (!R.length) return;
          v.insertAdjacentHTML('afterbegin', '<div class="cru-dans">' + R.join('') + '</div>');
          if (document.activeElement === inp) v.hidden = false;
        }, 180);
        return;
      }
      var L = R.concat(lignesEntites(q));
      if (!L.length) { fermer(); return; }
      p.innerHTML = L.slice(0, 9).join(''); placer(inp); p.hidden = false;
    });
  }
  function brancherChamp(inp) {
    if (inp.dataset.cru) return; inp.dataset.cru = '1';
    inp.setAttribute('autocomplete', 'off');
    inp.addEventListener('focus', function () { champActif = inp; suggestions(inp); });
    inp.addEventListener('input', function () { champActif = inp; clearTimeout(tSug); tSug = setTimeout(function () { suggestions(inp); }, 120); });
    inp.addEventListener('blur', function () { setTimeout(fermer, 150); var v = inp.value.trim(); if (v.length >= 3) memoriser(v); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') fermer();
      if (e.key === 'Enter') { memoriser(inp.value); fermer(); }
      if (e.key === 'ArrowDown' && panneau && !panneau.hidden) { var b = panneau.querySelector('.cru-l'); if (b) { e.preventDefault(); b.focus(); } }
    });
  }
  window.addEventListener('scroll', function () { if (panneau && !panneau.hidden && champActif) placer(champActif); }, { passive: true });
  window.addEventListener('resize', function () { if (panneau && !panneau.hidden && champActif) placer(champActif); });

  /* ---------- 5. Tous les autres champs de recherche et filtres ---------- */
  function brancherFiltre(inp) {
    if (inp.dataset.cruf || /^gq\d?$/.test(inp.id)) return; inp.dataset.cruf = '1';
    var l = document.createElement('div'); l.className = 'cru-partout'; l.hidden = true;
    (inp.parentNode.tagName === 'LABEL' ? inp.parentNode : inp).insertAdjacentElement('afterend', l);
    var t = null;
    inp.addEventListener('input', function () {
      clearTimeout(t); var q = inp.value.trim();
      if (q.length < 2) { l.hidden = true; return; }
      t = setTimeout(function () {
        var quoi = '';
        if (estHex(q)) quoi = 'une adresse OACI d’avion';
        else if (volDe(q)) quoi = 'un numéro de vol';
        else if (dateDe(q)) quoi = 'une date';
        l.innerHTML = '<button type="button" class="cru-tout" data-q="' + E(q) + '">🔎 Chercher « ' + E(q) + ' » dans tout le site' + (quoi ? ' (' + quoi + ')' : '') + '</button>';
        l.hidden = false;
        if (!quoi && candidatsImmat(q).length) trouverImmat(q).then(function (x) { if (x && inp.value.trim() === q) l.innerHTML = '<button type="button" class="cru-tout" data-q="' + E(x.im) + '">🛩️ ' + E(x.im) + ' est une immatriculation : ouvrir la fiche de l’avion et l’historique de ses vols</button>'; });
      }, 350);
    });
  }
  function balayer() {
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) brancherChamp(x); });
    document.querySelectorAll('input[type="search"], input[id$="Q"]').forEach(brancherFiltre);
  }

  /* ---------- Clics ---------- */
  document.addEventListener('mousedown', function (e) { if (e.target.closest('.cru-dans')) e.preventDefault(); }, true);
  document.addEventListener('click', function (e) {
    var s2 = e.target.closest('.cru-dans [data-sq]'); if (s2) { e.preventDefault(); e.stopPropagation(); var pv = s2.closest('.v26-sug'); if (pv) pv.hidden = true; lancer(s2.getAttribute('data-sq')); return; }
    var b = e.target.closest('.cru-carte [data-q], .cru-partout [data-q]');
    if (b) { e.preventDefault(); lancer(b.getAttribute('data-q')); return; }
    var v = e.target.closest('.cru-carte [data-v]'); if (v) { e.preventDefault(); ouvrirRubrique(v.getAttribute('data-v')); return; }
    var ia = e.target.closest('.cru-carte [data-ia]');
    if (ia) { var x = $('iaBtn'); if (x) { x.scrollIntoView({ block: 'center' }); x.click(); } else ia.textContent = 'IA momentanément indisponible'; return; }
    var c = e.target.closest('.cru-chip');
    if (c) { var t = document.querySelector('#gRes a.cru-tete[data-cru-g="' + c.getAttribute('data-g') + '"]'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  });

  /* ---------- Style ---------- */
  var st = document.createElement('style');
  st.textContent = '#cruSug{position:fixed;z-index:9999;max-height:60vh;overflow:auto;background:var(--card,var(--bg,#fff));color:inherit;border:1px solid rgba(127,127,127,.35);border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.22);padding:6px}'
    + '#cruSug .cru-l{display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:none;border:0;border-radius:8px;padding:8px 10px;min-height:44px;font:inherit;font-size:16px;color:inherit;cursor:pointer}'
    + '#cruSug .cru-l:hover,#cruSug .cru-l:focus{background:rgba(127,127,127,.15);outline:none}#cruSug small{opacity:.7;font-size:13px}#cruSug .cru-ic{font-size:18px;width:24px;text-align:center;flex:none}'
    + '#cruSug .cru-t{margin:4px 10px;font-size:13px;opacity:.75;display:flex;justify-content:space-between}#cruSug .cru-x{background:none;border:0;color:inherit;text-decoration:underline;cursor:pointer;font-size:13px}'
    + '.cru-partout{margin:4px 0 8px}.cru-partout[hidden]{display:none}.cru-tout{background:none;border:1px dashed rgba(127,127,127,.5);border-radius:10px;padding:8px 12px;min-height:44px;font:inherit;font-size:15px;color:inherit;cursor:pointer;text-align:left;max-width:100%}'
    + '#cruGroupes .cru-chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;-webkit-overflow-scrolling:touch}.cru-chip{flex:none;border:1px solid rgba(127,127,127,.4);background:none;color:inherit;border-radius:999px;padding:8px 12px;min-height:40px;font:inherit;font-size:14px;cursor:pointer}'
    + '#gRes a.cru-tete::before{content:attr(data-cru-titre);display:block;font-size:12px;letter-spacing:.06em;text-transform:uppercase;opacity:.65;margin:14px 0 4px;scroll-margin-top:80px}#gRes a.cru-tete{scroll-margin-top:90px}'
    + '.cru-dans .cru-l{display:flex;gap:10px;align-items:center;width:100%;text-align:left;background:rgba(255,196,0,.14);border:0;border-radius:8px;padding:8px 10px;margin-bottom:4px;min-height:44px;font:inherit;font-size:16px;color:inherit;cursor:pointer}.cru-dans small{opacity:.75;font-size:13px}.cru-dans .cru-ic{font-size:18px;width:24px;text-align:center;flex:none}'
    + '.cru-carte .specs{margin:6px 0}.cru-carte .code{word-break:break-all}';
  document.head.appendChild(st);

  /* La première lettre tapée dans la recherche de l'accueil ouvre la page Recherche : le champ de l'accueil disparaît
     et le clavier du téléphone se fermait après UNE lettre. On continue la frappe dans le champ visible (même texte). */
  function garderFocus(x) {
    if (x.offsetParent) return;
    var y = ['gq2', 'gq3', 'gq'].map($).filter(function (z) { return z && z !== x && z.offsetParent; })[0];
    if (!y) return;
    y.value = x.value;
    try { y.focus({ preventScroll: true }); var n = y.value.length; y.setSelectionRange(n, n); } catch (e) {}
    champActif = y;
  }

  /* ---------- Démarrage ---------- */
  function demarrer() {
    balayer();
    var g = $('gRes'), a = $('gAns');
    var t = null;
    var obs = new MutationObserver(function () { clearTimeout(t); t = setTimeout(apresRecherche, 60); });
    if (g) obs.observe(g, { childList: true }); if (a) obs.observe(a, { childList: true });
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(t); t = setTimeout(apresRecherche, 80); garderFocus(x); }); });
    setTimeout(balayer, 4000); setTimeout(balayer, 12000);  // champs ajoutés plus tard par les modules
    if (question()) apresRecherche();
  }
  window.CRU = { analyser: analyser, reconnaitre: { immat: trouverImmat, vol: volDe, date: dateDe, hex: estHex }, corriger: corriger, lancer: lancer, historique: histo };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
