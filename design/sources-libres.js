/* Nouvelles sources libres (séance « Nouvelles sources », 08/12/2026 au soir, demande de Pablo).
   1. Consignes de navigabilité de la FAA (Airworthiness Directives), lues au Federal Register (domaine public US),
      robot .github/workflows/consignes-faa.yml → data/officiel/consignes-faa.json et data/officiel/consignes-faa/<famille>.json
   2. Rapports de difficultés en service de la FAA (SDR, domaine public US),
      robot .github/workflows/difficultes-faa.yml → data/officiel/difficultes-faa.json et data/officiel/difficultes-faa/<famille>.json
   3. Popularité depuis 2015 (pages vues Wikipédia, CC0), robot popularite-historique.yml → data/officiel/popularite-historique.json
   4. Ponctualité des vols réguliers au Brésil (ANAC VRA), robot ponctualite-bresil.yml → data/officiel/ponctualite-bresil.json
   6. Collisions avec la faune (FAA Wildlife Strike Database), robot faune-faa.yml → data/officiel/collisions-faune.json
   7. Trafic annuel des aéroports britanniques depuis 1990 (UK CAA, OGL v3), robot trafic-gb-annuel.yml → data/officiel/aeroports-gb-annuel.json
   8. Passagers embarqués et fret des aéroports américains depuis 2001 (FAA, domaine public), robot enplanements-faa.yml → data/officiel/enplanements-faa.json
   9. Caractéristiques des types d'avions (FAA Aircraft Characteristics Database, domaine public), robot caracteristiques-faa.yml → data/officiel/caracteristiques-faa.json
   5. Mouvements d'avions au Canada (StatCan 23-10-0296), robot trafic-mouvements.yml → data/officiel/mouvements-ca.json
      (le même robot écrit data/officiel/aeroports-au.json, affiché par site-v21.js)
   Affichage : fiche complète d'un avion (#avSheet), rubrique « Sécurité », rubrique « Popularité », fiche aéroport (#apRes)
   et grande recherche (« consignes de navigabilité A320 », « difficultés en service 787 », « popularité Air France »,
   « ponctualité Gol », « retards à GRU »). */
(function () {
  'use strict';
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var nb = function (x) { return x == null ? '–' : Number(x).toLocaleString('fr-FR'); };
  var dt = function (s) { var p = String(s || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : (s || ''); };
  var cache = {};
  var lire = function (u) { if (!cache[u]) cache[u] = fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); return cache[u]; };
  var AD = 'data/officiel/consignes-faa', SDR = 'data/officiel/difficultes-faa';

  // Familles reconnues dans une question (ordre : le plus précis d'abord)
  var MOTS = [
    [/a ?220|cseries|bcs[13]/, 'a220'], [/a ?3(19|20|21) ?neo|a ?321 ?xlr|a(19|20|21)n\b/, 'a320neo'], [/a ?3(18|19|20|21)/, 'a320'],
    [/a ?330 ?(neo|-?[89]00)|a33[89]\b/, 'a330neo'], [/a ?330|a33[23]\b/, 'a330'], [/a ?340/, 'a340'], [/a ?350/, 'a350'], [/a ?380/, 'a380'],
    [/a ?300/, 'a300'], [/a ?310/, 'a310'], [/737 ?max|b3[789x]m\b|737 ?-?[89]\b/, 'b737max'], [/737 ?-?[345]00|737 classic|b73[345]\b/, 'b737c'],
    [/737|b73[6789]\b/, 'b737ng'], [/717/, 'b717'], [/747/, 'b747'], [/757/, 'b757'], [/767/, 'b767'], [/777/, 'b777'], [/787|dreamliner/, 'b787'],
    [/md ?-?11/, 'md11'], [/dc ?-?10/, 'dc10'], [/md ?-?8\d|md ?-?90|dc ?-?9/, 'md80'], [/e ?19[05] ?-?e2|e2\b/, 'e2'],
    [/e ?-?1[79][05]|embraer 1[79]|e ?jet/, 'e170'], [/erj|e ?1[34]5/, 'erj145'], [/atr/, 'atr'], [/dash ?8|q ?400|dhc ?-?8/, 'dash8'],
    [/crj/, 'crj'], [/fokker/, 'f100'], [/bae ?146|avro/, 'bae146'], [/saab/, 'saab340'], [/dornier 328|do ?328/, 'd328']
  ];
  function familleQ(q) { var n = N(q); for (var i = 0; i < MOTS.length; i++) if (MOTS[i][0].test(n)) return MOTS[i][1]; return null; }

  function barres(annees, couleur) {
    var ks = Object.keys(annees || {}).sort().slice(-25); if (!ks.length) return '';
    var mx = Math.max.apply(null, ks.map(function (k) { return annees[k]; })) || 1, w = 100 / ks.length;
    return '<svg viewBox="0 0 100 34" preserveAspectRatio="none" style="width:100%;height:70px;display:block" role="img" aria-label="Nombre par année, ' + ks[0] + ' à ' + ks[ks.length - 1] + '">' +
      ks.map(function (k, i) { var h = 30 * annees[k] / mx; return '<rect x="' + (i * w + w * 0.12).toFixed(2) + '" y="' + (32 - h).toFixed(2) + '" width="' + (w * 0.76).toFixed(2) + '" height="' + h.toFixed(2) + '" fill="' + couleur + '"><title>' + k + ' : ' + annees[k] + '</title></rect>'; }).join('') +
      '</svg><div style="display:flex;justify-content:space-between;font-size:.78rem;opacity:.7"><span>' + ks[0] + '</span><span>' + ks[ks.length - 1] + '</span></div>';
  }
  function blocAD(k) {
    return Promise.all([lire(AD + '.json'), lire(AD + '/' + k + '.json')]).then(function (r) {
      var I = r[0], F = r[1]; if (!I || !I.familles || !I.familles[k]) return '';
      var f = I.familles[k], L = (F && F.liste) || [];
      return '<div class="sl-bloc"><h4 style="margin:.2em 0">Consignes de navigabilité de la FAA – ' + E(f.nom) + '</h4>' +
        '<p class="note" style="margin:.2em 0">' + nb(f.total) + ' consignes définitives publiées depuis 1995' + (f.derniere ? ', la dernière le ' + dt(f.derniere) : '') +
        '. Une consigne (« Airworthiness Directive ») rend obligatoire une inspection, une réparation ou une modification sur tous les avions concernés.</p>' +
        barres(f.annees, 'var(--accent,#2563eb)') +
        (L.length ? (function () {
          var li = function (e) { return '<li style="margin:.3em 0;overflow-wrap:anywhere"><b>' + dt(e[0]) + '</b> – <a href="https://www.federalregister.gov/d/' + encodeURIComponent(e[1]) + '" target="_blank" rel="noopener">texte officiel</a>' +
            (e[4] ? '<br><span class="note" lang="en">' + E(e[4]) + '</span>' : '') + '</li>'; };
          return '<ul style="padding-left:1.1em;margin:.5em 0">' + L.slice(0, 3).map(li).join('') + '</ul>' +
            (L.length > 3 ? '<details><summary>' + Math.min(L.length - 3, 27) + ' consignes précédentes</summary><ul style="padding-left:1.1em;margin:.4em 0">' + L.slice(3, 30).map(li).join('') + '</ul></details>' : '');
        })() : '') +
        '<p class="note" style="font-size:.8rem">Source : FAA, consignes publiées au <a href="https://www.federalregister.gov/" target="_blank" rel="noopener">Federal Register</a> (domaine public, administration américaine), mise à jour du ' + dt(I.maj) +
        '. Consignes moteurs et équipements non comptées ; motifs en anglais (texte officiel).</p></div>';
    });
  }
  function blocSDR(k) {
    return Promise.all([lire(SDR + '.json'), lire(SDR + '/' + k + '.json')]).then(function (r) {
      var I = r[0], F = r[1]; if (!I || !I.familles || !I.familles[k] || !I.familles[k].total) return '';
      var f = I.familles[k], L = (F && F.derniers) || [];
      return '<div class="sl-bloc"><h4 style="margin:.2em 0">Rapports de difficultés en service (FAA) – ' + E(f.nom) + '</h4>' +
        '<p class="note" style="margin:.2em 0">' + nb(f.total) + ' rapports reçus par la FAA depuis 1995 (pannes, criques, corrosion trouvées en vol ou en entretien, surtout sur des avions américains). Un rapport n’est pas un incident, et leur nombre suit la taille de la flotte.</p>' +
        barres(f.annees, '#d97706') +
        (f.pieces && f.pieces.length ? '<p style="margin:.4em 0"><b>Pièces les plus citées :</b> ' + f.pieces.slice(0, 8).map(function (p) { return E(p[0].toLowerCase()) + ' (' + nb(p[1]) + ')'; }).join(', ') + '</p>' : '') +
        (L.length ? '<details><summary>Derniers rapports</summary><ul style="padding-left:1.1em;margin:.4em 0">' + L.slice(0, 10).map(function (e) {
          return '<li style="margin:.3em 0;overflow-wrap:anywhere"><b>' + dt(e[0]) + '</b> ' + E(e[1]) + (e[2] ? ' – ' + E(e[2]) : '') + (e[3] ? ' (' + E(e[3]) + ')' : '') +
            (e[5] ? '<br><span class="note" lang="en">' + E(e[5]) + '</span>' : '') + '</li>';
        }).join('') + '</ul></details>' : '') +
        '<p class="note" style="font-size:.8rem">Source : FAA, <a href="https://www.faa.gov/av-info/download_SDR" target="_blank" rel="noopener">Service Difficulty Reporting System</a> (domaine public), mise à jour du ' + dt(I.maj) + '. Textes des rapports en anglais.</p></div>';
    });
  }
  var FN = 'data/officiel/collisions-faune.json';
  function blocFaune(titre, e, maj, extra) {
    return '<div class="sl-bloc"><h4 style="margin:.2em 0">' + titre + '</h4><p class="note" style="margin:.2em 0">' + nb(e.total) + ' collisions déclarées depuis 1990, dont ' + nb(e.degats) + ' avec dégâts à l’avion.</p>' +
      barres(e.annees, '#059669') + (extra || '') +
      '<p class="note" style="font-size:.8rem">Source : FAA, <a href="https://wildlife.faa.gov/" target="_blank" rel="noopener">National Wildlife Strike Database</a> (domaine public), déclarations surtout aux États-Unis' + (maj ? ', mise à jour du ' + dt(maj) : '') + '.</p></div>';
  }
  function blocFauneFam(k) {
    return lire(FN).then(function (F) {
      var e = F && F.familles && F.familles[k]; if (!e || !e.total) return '';
      return blocFaune('Collisions avec des oiseaux et la faune (FAA)', e, F.maj, e.phases && e.phases.length ? '<p style="margin:.4em 0"><b>Phases de vol :</b> ' + e.phases.map(function (p) { return E(p[0]) + ' (' + nb(p[1]) + ')'; }).join(', ') + '</p>' : '');
    });
  }
  function blocFauneAp(icao) {
    return lire(FN).then(function (F) {
      var e = F && F.aeroports && F.aeroports[icao]; if (!e) return '';
      return blocFaune('Collisions avec des oiseaux et la faune' + (e.nom ? ' – ' + E(e.nom) : ''), e, F.maj, e.especes && e.especes.length ? '<p style="margin:.4em 0"><b>Espèces les plus touchées (noms anglais) :</b> ' + e.especes.map(function (p) { return E(p[0]) + ' (' + nb(p[1]) + ')'; }).join(', ') + '</p>' : '');
    });
  }
  function tout(k) { return Promise.all([blocAD(k), blocSDR(k), blocFauneFam(k)]).then(function (r) { return r.join(''); }); }
  var STYLE = '.sl-zone{min-width:0;max-width:100%}.sl-bloc{border-top:1px solid rgba(127,127,127,.25);padding-top:.6em;margin-top:.8em;min-width:0}';
  function style() { if (document.getElementById('sl-style')) return; var s = document.createElement('style'); s.id = 'sl-style'; s.textContent = STYLE; document.head.appendChild(s); }

  // 1. Sous la fiche complète d'un avion
  function codeAvion() {
    try { if (typeof avSel !== 'undefined' && avSel && typeof TYPEMAP !== 'undefined') return TYPEMAP[avSel] || null; } catch (e) {}
    return null;
  }
  function famCode(code, I) { if (!code || !I) return null; for (var k in I.familles) if ((I.familles[k].codes || []).indexOf(code) >= 0) return k; return null; }
  // Caractéristiques FAA du type (Aircraft Characteristics Database, robot caracteristiques-faa.yml)
  function blocCarac(code, C) {
    var L = code && C && C.types && C.types[code]; if (!L || !L.length) return '';
    var m = function (x, u) { return x == null ? '–' : Number(x).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' ' + u; };
    return '<div class="sl-bloc"><h4 style="margin:.2em 0">Caractéristiques du type ' + E(code) + ' (FAA)</h4><div style="overflow-x:auto"><table class="tbl" style="font-size:.85rem"><thead><tr><th>Version</th><th>Envergure</th><th>Longueur</th><th>Hauteur</th><th>Masse max. au décollage</th><th>Vitesse d’approche</th><th>Catégories</th></tr></thead><tbody>' +
      L.map(function (e) { return '<tr><td>' + E((e.constr && (e.modele || '').indexOf(e.constr) !== 0 ? e.constr + ' ' : '') + (e.modele || '')) + '</td><td class="num">' + m(e.env, 'm') + (e.env_w && e.env_w !== e.env ? '<br><small>' + m(e.env_w, 'm') + ' avec winglets</small>' : '') + '</td><td class="num">' + m(e.long, 'm') + '</td><td class="num">' + m(e.haut, 'm') + '</td><td class="num">' + m(e.mtow, 'kg') + '</td><td class="num">' + m(e.vapp, 'nœuds') + '</td><td>' + E([e.aac ? 'approche ' + e.aac : '', e.adg ? 'conception ' + e.adg : '', e.sillage ? 'sillage ' + e.sillage : ''].filter(Boolean).join(', ')) + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="note" style="font-size:.8rem">Valeurs de planification des aéroports, converties des pieds et des livres. Catégorie d’approche : A (lente) à E (rapide) ; catégorie de conception : I (petite envergure) à VI. Source : <a href="https://www.faa.gov/airports/engineering/aircraft_char_database/" target="_blank" rel="noopener">FAA, Aircraft Characteristics Database</a>, domaine public, mise à jour du ' + dt(C.maj) + '.</p></div>';
  }
  var dernierSheet = '';
  function fiche() {
    var s = document.getElementById('avSheet'); if (!s || !s.firstChild) return;
    var id = (typeof avSel !== 'undefined' ? avSel : '') || ''; if (s.querySelector('#sl-fiche') && dernierSheet === id) return;
    dernierSheet = id;
    var h = s.querySelector('h3'), code = codeAvion();
    Promise.all([lire(AD + '.json'), lire('data/officiel/caracteristiques-faa.json')]).then(function (d0) {
      var I = d0[0], k = famCode(code, I) || familleQ(h ? h.textContent : '');
      var old = s.querySelector('#sl-fiche'); if (old) old.remove();
      var ca = blocCarac(code, d0[1]);
      if (!k && !ca) return;
      return (k ? tout(k) : Promise.resolve('')).then(function (html) {
        html = ca + (html || '');
        if (!html || s.querySelector('#sl-fiche')) return;
        style(); var d = document.createElement('div'); d.id = 'sl-fiche'; d.className = 'sl-zone'; d.innerHTML = html; s.appendChild(d);
      });
    });
  }
  // 2. Rubrique « Sécurité » : bloc avec choix de la famille
  function securite() {
    var sec = document.querySelector('section[data-view="securite"]'); if (!sec || sec.querySelector('#sl-securite')) return;
    lire(AD + '.json').then(function (I) {
      if (!I || !I.familles || sec.querySelector('#sl-securite')) return;
      style();
      var g = document.createElement('div'); g.className = 'group sl-zone'; g.id = 'sl-securite';
      var opts = Object.keys(I.familles).filter(function (k) { return I.familles[k].total; }).sort(function (a, b) { return I.familles[b].total - I.familles[a].total; });
      g.innerHTML = '<h2>Consignes de navigabilité et difficultés en service <small>FAA, domaine public</small></h2>' +
        '<p>Les consignes obligatoires publiées par l’autorité américaine pour chaque famille d’avions de ligne depuis 1995 (' + nb(I.total) + ' au total), et les rapports de pannes et défauts découverts en service.</p>' +
        '<div class="controls"><select id="slFam" aria-label="Famille d’avions">' + opts.map(function (k) { return '<option value="' + k + '">' + E(I.familles[k].nom) + ' (' + nb(I.familles[k].total) + ')</option>'; }).join('') + '</select></div><div id="slSortie"></div>';
      var h = Array.prototype.filter.call(sec.children, function (e) { return e.tagName === 'HR' || e.classList.contains('group'); })[0];
      if (h) sec.insertBefore(g, h); else sec.appendChild(g);
      var sel = g.querySelector('#slFam'), out = g.querySelector('#slSortie');
      var maj = function () { out.innerHTML = '<p class="note">Chargement…</p>'; tout(sel.value).then(function (x) { out.innerHTML = x || '<p class="note">Pas de données.</p>'; }); };
      sel.addEventListener('change', maj); maj();
    });
  }
  // 3. Grande recherche
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = document.getElementById(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var derniere = '';
  function recherche() {
    var ans = document.getElementById('gAns'), q = question();
    if (!ans || !q || q === derniere) return; derniere = q;
    var old = document.getElementById('rp-sources-libres'); if (old) old.remove();
    var n = N(q);
    var veutAD = /consigne|navigabilite|airworthiness|\bads?\b/.test(n), veutSDR = /difficulte|\bsdr\b|panne|defaut|service difficulty/.test(n);
    if (!veutAD && !veutSDR) return;
    var k = familleQ(q); if (!k) return;
    (veutAD && veutSDR ? tout(k) : veutAD ? blocAD(k) : blocSDR(k)).then(function (html) {
      if (!html || question() !== q || document.getElementById('rp-sources-libres')) return;
      style(); var z = document.createElement('div'); z.id = 'rp-sources-libres'; z.className = 'card sl-zone'; z.style.cssText = 'margin:12px 0;padding:12px';
      z.innerHTML = html; ans.insertBefore(z, ans.firstChild);
    });
  }
  // 4. Fiche aéroport : mouvements d'avions (Canada) et ponctualité (Brésil)
  var POP = 'data/officiel/popularite-historique.json', PB = 'data/officiel/ponctualite-bresil.json', MC = 'data/officiel/mouvements-ca.json';
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var mo = function (k) { var p = k.split('-'); return MOIS[+p[1] - 1] + ' ' + p[0]; };
  var pct = function (a, b) { return b ? (100 * a / b).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' %' : '–'; };
  function tableauBR(serie, titre) {
    var ks = Object.keys(serie || {}).sort(); if (!ks.length) return '';
    var der = ks.slice(-12), an = {};
    ks.forEach(function (k) { var y = k.slice(0, 4), v = serie[k]; an[y] = an[y] || [0, 0, 0, 0]; an[y][0] += v[0]; an[y][1] += v[1]; an[y][2] += v[2]; an[y][3] += v[3]; });
    var pctRet = {}; Object.keys(an).forEach(function (y) { pctRet[y] = an[y][1] ? Math.round(1000 * an[y][3] / an[y][1]) / 10 : 0; });
    return '<div class="sl-bloc"><h4 style="margin:.2em 0">' + titre + '</h4>' +
      '<div class="scroll"><table><thead><tr><th>Mois</th><th class="num">Vols prévus</th><th class="num">Annulés</th><th class="num">Retard &gt; 15 min</th><th class="num">Retard moyen</th></tr></thead><tbody>' +
      der.reverse().map(function (k) { var v = serie[k]; return '<tr><td>' + mo(k) + '</td><td class="num">' + nb(v[0]) + '</td><td class="num">' + pct(v[2], v[0]) + '</td><td class="num">' + pct(v[3], v[5] || v[1]) + '</td><td class="num">' + (v[4] == null ? '–' : nb(v[4]) + ' min') + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="note" style="margin:.4em 0 .1em">Part des départs avec plus de 15 min de retard, par année :</p>' + barres(pctRet, '#dc2626') +
      '<p class="note" style="font-size:.8rem">Source : ANAC, <a href="https://sistemas.anac.gov.br/dadosabertos/" target="_blank" rel="noopener">données ouvertes « Voo Regular Ativo »</a> (vols réguliers, heures prévues et réelles).</p></div>';
  }
  function blocMvtCA(e, maj) {
    var ks = Object.keys(e.serie).sort(), an = {}; ks.forEach(function (k) { var y = k.slice(0, 4); an[y] = (an[y] || 0) + (e.serie[k][2] || 0); });
    var d = ks.slice(-12).reverse();
    return '<div class="sl-bloc"><h4 style="margin:.2em 0">Mouvements d’avions (décollages + atterrissages)</h4>' + barres(an, 'var(--accent,#2563eb)') +
      '<div class="scroll"><table><thead><tr><th>Mois</th><th class="num">Itinérants</th><th class="num">Locaux</th><th class="num">Total</th></tr></thead><tbody>' +
      d.map(function (k) { var v = e.serie[k]; return '<tr><td>' + mo(k) + '</td><td class="num">' + nb(v[0]) + '</td><td class="num">' + nb(v[1]) + '</td><td class="num">' + nb(v[2]) + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="note" style="font-size:.8rem">Itinérant : vol vers un autre aérodrome ; local : tours de piste et vols restant près de l’aérodrome. Source : <a href="https://www150.statcan.gc.ca/t1/tbl1/fr/tv.action?pid=2310029601" target="_blank" rel="noopener">Statistique Canada, tableau 23-10-0296</a>, Licence du gouvernement ouvert – Canada' + (maj ? ', mise à jour du ' + dt(maj) : '') + '.</p></div>';
  }
  var dernierAp = '';
  function aeroport() {
    var r = document.getElementById('apRes'), i = document.getElementById('apA'); if (!r || !i || !r.querySelector('h3')) return;
    var s = String(i.value || '').trim().toUpperCase(); if (!s) return;
    if (dernierAp === s && r.querySelector('#sl-ap')) return; dernierAp = s;
    Promise.all([lire('data/airports.json'), lire(MC), lire(PB), lire('data/officiel/aeroports-gb-annuel.json'), lire('data/officiel/enplanements-faa.json')]).then(function (d) {
      var a = ((d[0] || {}).airports || []).filter(function (x) { return x[0] === s || x[1] === s; })[0]; if (!a) return;
      var html = '';
      var gb = d[3] && d[3].aeroports && (d[3].aeroports[a[0]] || d[3].aeroports[a[1]]);
      if (gb && Object.keys(gb.serie).length > 2) {
        var ks = Object.keys(gb.serie).sort();
        html += '<div class="sl-bloc"><h4 style="margin:.2em 0">Passagers par année depuis ' + ks[0] + '</h4>' + barres(gb.serie, 'var(--accent,#2563eb)') +
          '<p class="note" style="margin:.3em 0">' + ks.slice(-4).map(function (k) { return k + ' : ' + nb(gb.serie[k]); }).join(' · ') + '</p>' +
          '<p class="note" style="font-size:.8rem">Passagers terminaux et en transit. Source : <a href="https://www.caa.co.uk/data-and-analysis/uk-aviation-market/airports/uk-airport-data/" target="_blank" rel="noopener">UK Civil Aviation Authority</a>, Open Government Licence v3.0, mise à jour du ' + dt(d[3].maj) + '.</p></div>';
      }
      var us = d[4] && d[4].aeroports && (d[4].aeroports[a[0]] || d[4].aeroports[a[1]]);
      if (us && us.pax && Object.keys(us.pax).length) {
        var ku = Object.keys(us.pax).sort(), fr = us.fret || {}, kf = Object.keys(fr).sort();
        html += '<div class="sl-bloc"><h4 style="margin:.2em 0">Passagers embarqués par année' + (ku.length > 1 ? ' depuis ' + ku[0] : '') + ' (FAA)</h4>' + (ku.length > 1 ? barres(us.pax, 'var(--accent,#2563eb)') : '') +
          '<p class="note" style="margin:.3em 0">' + ku.slice(-4).map(function (k) { return k + ' : ' + nb(us.pax[k]); }).join(' · ') + '</p>' +
          (kf.length ? '<p class="note" style="margin:.3em 0"><b>Fret (avions tout-cargo, masse à l’atterrissage) :</b> ' + kf.slice(-3).map(function (k) { return k + ' : ' + nb(Math.round(fr[k] * 0.45359 / 1000)) + ' t'; }).join(' · ') + '</p>' : '') +
          '<p class="note" style="font-size:.8rem">Passagers montés à bord à cet aéroport (les arrivées ne sont pas comptées). Source : <a href="https://www.faa.gov/airports/planning_capacity/passenger_allcargo_stats/passenger" target="_blank" rel="noopener">FAA, Passenger Boarding and All-Cargo Data</a>, domaine public, mise à jour du ' + dt(d[4].maj) + '.</p></div>';
      }
      var mc = d[1] && d[1].aeroports && (d[1].aeroports[a[0]] || d[1].aeroports[a[1]]);
      if (mc) html += blocMvtCA(mc, d[1].maj);
      var pb = d[2] && d[2].aeroports && d[2].aeroports[a[1]];
      if (pb) html += tableauBR(pb.serie, 'Ponctualité des vols réguliers au départ');
      return blocFauneAp(a[1]).then(function (fa) {
        html += fa;
        var old = r.querySelector('#sl-ap'); if (old) old.remove();
        if (!html || String(i.value || '').trim().toUpperCase() !== s) return;
        style(); var z = document.createElement('div'); z.id = 'sl-ap'; z.className = 'sl-zone'; z.innerHTML = html; r.appendChild(z);
      });
    });
  }
  // 5. Popularité depuis 2015 (rubrique « Popularité » et recherche)
  function courbe(m) {
    var ks = Object.keys(m).sort(); if (ks.length < 2) return '';
    var mx = Math.max.apply(null, ks.map(function (k) { return m[k]; })) || 1;
    var pts = ks.map(function (k, i) { return (100 * i / (ks.length - 1)).toFixed(2) + ',' + (38 - 36 * m[k] / mx).toFixed(2); }).join(' ');
    return '<svg viewBox="0 0 100 40" preserveAspectRatio="none" style="width:100%;height:110px;display:block" role="img" aria-label="Consultations par mois de ' + mo(ks[0]) + ' à ' + mo(ks[ks.length - 1]) + '"><polyline points="' + pts + '" fill="none" stroke="var(--accent,#2563eb)" stroke-width="0.8" vector-effect="non-scaling-stroke"/></svg>' +
      '<div style="display:flex;justify-content:space-between;font-size:.78rem;opacity:.7"><span>' + mo(ks[0]) + '</span><span>max. ' + nb(mx) + ' vues/mois</span><span>' + mo(ks[ks.length - 1]) + '</span></div>';
  }
  var GR = { types: 'Avions', compagnies: 'Compagnies', aeroports: 'Aéroports' };
  function somme12(v) { var ks = Object.keys(v.m).sort().slice(-12); return ks.reduce(function (s, k) { return s + v.m[k]; }, 0); }
  function blocPop(P, g, c) {
    var v = P[g][c]; if (!v) return '';
    var ks = Object.keys(v.m).sort(), an = {}; ks.forEach(function (k) { an[k.slice(0, 4)] = (an[k.slice(0, 4)] || 0) + v.m[k]; });
    return '<div class="sl-bloc"><h4 style="margin:.2em 0">« ' + E(v.t) + ' » sur Wikipédia</h4><p class="note" style="margin:.2em 0">' + nb(somme12(v)) + ' consultations sur les 12 derniers mois ; ' + nb(ks.reduce(function (s, k) { return s + v.m[k]; }, 0)) + ' depuis ' + mo(ks[0]) + '.</p>' + courbe(v.m) +
      '<p class="note" style="font-size:.8rem">Source : Wikimedia, consultations mensuelles de l’article de Wikipédia en français (lecteurs humains), <a href="https://wikimedia.org/api/rest_v1/" target="_blank" rel="noopener">API Pageviews</a>, données CC0, mise à jour du ' + dt(P.maj) + '.</p></div>';
  }
  function popularite() {
    // 01/01/2027 : construit seulement quand la rubrique est ouverte (avant : 0,4 Mo lus sur TOUTES les pages, même cachée)
    var sec = document.querySelector('section[data-view="popularite"]'); if (!sec || !sec.classList.contains('on') || sec.querySelector('#sl-pop')) return;
    lire(POP).then(function (P) {
      if (!P || sec.querySelector('#sl-pop')) return;
      style(); var g = document.createElement('div'); g.className = 'group sl-zone'; g.id = 'sl-pop';
      var top = function (grp) { return Object.keys(P[grp] || {}).map(function (c) { return [c, somme12(P[grp][c])]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 10); };
      var liste = function (grp) { return '<ol style="padding-left:1.4em;margin:.3em 0">' + top(grp).map(function (x) { return '<li><a href="#" data-slp="' + grp + '|' + E(x[0]) + '">' + E(P[grp][x[0]].t) + '</a> – ' + nb(x[1]) + '</li>'; }).join('') + '</ol>'; };
      var opts = []; Object.keys(GR).forEach(function (grp) { Object.keys(P[grp] || {}).forEach(function (c) { opts.push([grp, c, P[grp][c].t]); }); });
      opts.sort(function (a, b) { return a[2].localeCompare(b[2], 'fr'); });
      g.innerHTML = '<h2>Popularité depuis 2015 <small>pages vues Wikipédia</small></h2><p>Combien de fois l’article de Wikipédia en français de chaque avion, compagnie et aéroport est lu chaque mois, depuis juillet 2015 : un bon thermomètre de la curiosité du public.</p>' +
        '<div class="controls"><select id="slPopSel" aria-label="Choisir un avion, une compagnie ou un aéroport" style="max-width:100%">' + opts.map(function (o) { return '<option value="' + o[0] + '|' + E(o[1]) + '">' + E(o[2]) + ' (' + GR[o[0]].toLowerCase().replace(/s$/, '') + ')</option>'; }).join('') + '</select></div><div id="slPopOut"></div>' +
        '<div class="cols2" style="min-width:0"><div style="min-width:0"><h3>Compagnies les plus lues (12 mois)</h3>' + liste('compagnies') + '</div><div style="min-width:0"><h3>Aéroports les plus lus (12 mois)</h3>' + liste('aeroports') + '</div></div>';
      sec.appendChild(g);
      var sel = g.querySelector('#slPopSel'), out = g.querySelector('#slPopOut');
      var aff = function (v) { var p = v.split('|'); sel.value = v; out.innerHTML = blocPop(P, p[0], p[1]); };
      sel.addEventListener('change', function () { aff(sel.value); });
      g.addEventListener('click', function (ev) { var a = ev.target.closest('[data-slp]'); if (a) { ev.preventDefault(); aff(a.getAttribute('data-slp')); out.scrollIntoView({ block: 'nearest' }); } });
      var t1 = top('types')[0]; aff(t1 ? 'types|' + t1[0] : sel.value);
    });
  }
  function popQ(q) {
    return lire(POP).then(function (P) {
      if (!P) return '';
      var n = ' ' + N(q).replace(/[^a-z0-9]+/g, ' ').replace(/\b(popularite|populaire|consultations?|pages? vues|wikipedia|de|du|des|d|l|la|le|les|compagnie|aeroport|avion)\b/g, ' ').replace(/\s+/g, ' ') + ' ', best = null, lg = 0;
      Object.keys(GR).forEach(function (g) { Object.keys(P[g] || {}).forEach(function (c) {
        var t = N(P[g][c].t).replace(/\(.*\)/, '').replace(/aeroport (international )?(de |d ')?/, '').trim();
        if (t.length > 2 && n.indexOf(' ' + t + ' ') >= 0 && t.length > lg) { lg = t.length; best = [g, c]; }
        else if (c.length >= 3 && n.indexOf(' ' + c.toLowerCase() + ' ') >= 0 && c.length > lg) { lg = c.length; best = [g, c]; }
        else if (g === 'aeroports') { // « aéroport de Nice » : la ville avant le tiret ; à égalité, l'article le plus lu
          var v = t.split(/[-–(,]/)[0].trim();
          if (v.length > 2 && n.indexOf(' ' + v + ' ') >= 0 && (v.length > lg || (v.length === lg && best && best[0] === 'aeroports' && somme12(P[g][c]) > somme12(P[g][best[1]])))) { lg = v.length; best = [g, c]; }
        }
      }); });
      return best ? blocPop(P, best[0], best[1]) : '';
    });
  }
  function ponctQ(q) {
    return Promise.all([lire(PB), lire('data/airports.json')]).then(function (d) {
      var P = d[0]; if (!P) return '';
      var n = ' ' + N(q) + ' ', mots = q.toUpperCase().match(/\b[A-Z]{3,4}\b/g) || [];
      for (var i = 0; i < mots.length; i++) {
        if (P.compagnies[mots[i]]) return tableauBR(P.compagnies[mots[i]].serie, 'Ponctualité de la compagnie ' + mots[i] + ' au Brésil');
        var a = ((d[1] || {}).airports || []).filter(function (x) { return x[0] === mots[i] || x[1] === mots[i]; })[0];
        if (a && P.aeroports[a[1]]) return tableauBR(P.aeroports[a[1]].serie, 'Ponctualité des départs – ' + E(a[2]));
      }
      var CIE = { latam: 'TAM', gol: 'GLO', azul: 'AZU', voepass: 'PTB', passaredo: 'PTB' };
      for (var k in CIE) if (n.indexOf(' ' + k + ' ') >= 0 && P.compagnies[CIE[k]]) return tableauBR(P.compagnies[CIE[k]].serie, 'Ponctualité de ' + k.charAt(0).toUpperCase() + k.slice(1) + ' au Brésil (vols intérieurs et internationaux)');
      var ap = ((d[1] || {}).airports || []).filter(function (x) { return x[4] === 'BR' && P.aeroports[x[1]] && x[3] && n.indexOf(' ' + N(x[3]) + ' ') >= 0; })
        .sort(function (x, y) { var sx = P.aeroports[x[1]].serie, sy = P.aeroports[y[1]].serie; var l = function (s) { var k = Object.keys(s).sort().pop(); return s[k][0]; }; return l(sy) - l(sx); })[0];
      if (ap) return tableauBR(P.aeroports[ap[1]].serie, 'Ponctualité des départs – ' + E(ap[2]));
      return '';
    });
  }
  var derniere2 = '';
  function recherche2() {
    var ans = document.getElementById('gAns'), q = question();
    if (!ans || !q || q === derniere2) return; derniere2 = q;
    var old = document.getElementById('rp-sources-libres2'); if (old) old.remove();
    var n = N(q), p = null;
    if (/popularite|populaire|pages? vues|consultations/.test(n)) p = popQ(q);
    else if (/oiseau|faune|bird ?strike|peril aviaire|collision.*(animal|oiseau)/.test(n)) p = lire('data/airports.json').then(function (A) {
      var mots = q.toUpperCase().match(/\b[A-Z]{3,4}\b/g) || [], k = familleQ(q);
      for (var i = 0; i < mots.length; i++) { var a = ((A || {}).airports || []).filter(function (x) { return x[0] === mots[i] || x[1] === mots[i]; })[0]; if (a) return blocFauneAp(a[1]); }
      return k ? blocFauneFam(k) : '';
    });
    else if (/ponctualite|retard|annul/.test(n) && /bresil|sao paulo|rio|brasilia|gol\b|azul|latam|\bgru\b|\bgig\b|\bbsb\b|\bcgh\b|\bsb[a-z]{2}\b|\bglo\b|\bazu\b|\btam\b/.test(n)) p = ponctQ(q);
    if (!p) return;
    p.then(function (html) {
      if (!html || question() !== q || document.getElementById('rp-sources-libres2')) return;
      style(); var z = document.createElement('div'); z.id = 'rp-sources-libres2'; z.className = 'card sl-zone'; z.style.cssText = 'margin:12px 0;padding:12px';
      z.innerHTML = html; ans.insertBefore(z, ans.firstChild);
    });
  }
  // 6. Rubrique « Sources » : liste des sources ajoutées, avec licence
  var SRC = [
    ['FAA, consignes de navigabilité (Federal Register)', 'https://www.federalregister.gov/', 'Domaine public (États-Unis)', 'fiche de chaque avion, Sécurité'],
    ['FAA, rapports de difficultés en service (SDR)', 'https://www.faa.gov/av-info/download_SDR', 'Domaine public (États-Unis)', 'fiche de chaque avion, Sécurité'],
    ['FAA, collisions avec la faune (Wildlife Strike Database)', 'https://wildlife.faa.gov/', 'Domaine public (États-Unis)', 'fiches avion et aéroport'],
    ['Wikimedia, pages vues de Wikipédia depuis 2015', 'https://wikimedia.org/api/rest_v1/', 'CC0', 'Popularité'],
    ['ANAC (Brésil), Voo Regular Ativo', 'https://sistemas.anac.gov.br/dadosabertos/', 'Données ouvertes (ANAC)', 'fiche aéroport, recherche'],
    ['Statistique Canada, mouvements d’aéronefs (23-10-0296)', 'https://www150.statcan.gc.ca/t1/tbl1/fr/tv.action?pid=2310029601', 'Licence du gouvernement ouvert – Canada', 'fiche aéroport'],
    ['BITRE (Australie), Airport traffic data', 'https://data.gov.au/data/dataset/airport-traffic-data', 'CC BY 3.0 Australie', 'fiche aéroport'],
    ['UK Civil Aviation Authority, données annuelles des aéroports', 'https://www.caa.co.uk/data-and-analysis/uk-aviation-market/airports/uk-airport-data/', 'Open Government Licence v3.0', 'fiche aéroport'],
    ['FAA, passagers embarqués et fret des aéroports américains (depuis 2001)', 'https://www.faa.gov/airports/planning_capacity/passenger_allcargo_stats/passenger', 'Domaine public (États-Unis)', 'fiche aéroport'],
    ['FAA, caractéristiques des types d’avions (Aircraft Characteristics Database)', 'https://www.faa.gov/airports/engineering/aircraft_char_database/', 'Domaine public (États-Unis)', 'fiche de chaque avion']
  ];
  function sources() {
    var sec = document.querySelector('section[data-view="sources"]'); if (!sec || sec.querySelector('#sl-sources')) return;
    var g = document.createElement('div'); g.className = 'group sl-zone'; g.id = 'sl-sources';
    g.innerHTML = '<h2>Sources ajoutées en décembre 2026 <small>libres et gratuites</small></h2><ul style="padding-left:1.1em">' + SRC.map(function (x) {
      return '<li style="margin:.3em 0;overflow-wrap:anywhere"><a href="' + x[1] + '" target="_blank" rel="noopener">' + E(x[0]) + '</a> – ' + E(x[2]) + ' <span class="note">(' + E(x[3]) + ')</span></li>'; }).join('') + '</ul>';
    sec.appendChild(g);
  }
  var t = null;
  function go() { clearTimeout(t); t = setTimeout(function () { fiche(); securite(); recherche(); aeroport(); popularite(); recherche2(); sources(); }, 250); }
  var lancer = function () { new MutationObserver(go).observe(document.body, { childList: true, subtree: true }); go(); };
  window.addEventListener('hashchange', function () { setTimeout(go, 80); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', lancer); else lancer();
  window.CRSourcesLibres = { famille: familleQ };
})();
