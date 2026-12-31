/* Archives de tout le site, jour par jour (demande de Pablo du 15/12/2026 : « des archives sur absolument tout »).
   Les données archivées par le robot archiveur.yml sont dans la branche « archives » du dépôt, lue directement par
   raw.githubusercontent.com : catalogue.json (tout ce qui est archivé), <thème>/<nom>/index.json (versions + courbes),
   <thème>/<nom>/AAAA/MM/AAAA-MM-JJ[-HH].json.gz (versions complètes) et ….resume.json.gz (résumés des changements).
   Ce module ajoute :
   1. en tête de la rubrique « Archives » : la liste de tout ce qui est archivé, par thème, depuis quand, avec liens ;
   2. sur les rubriques concernées (direct, météo, bourse, dangers, popularité…) : « 🗓️ Voir à une date passée » ;
   3. une visionneuse commune : calendrier, version la plus proche, tableau filtrable, courbe d'évolution ;
   4. dans la grande recherche : « bourse Air France le 3 décembre », « météo CDG archives », « urgences hier »… ;
   5. lien direct : #archive=data/officiel/bourse.json@2026-12-16 . */
(function () {
  'use strict';
  var RAW = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/archives/';
  var $ = function (id) { return document.getElementById(id); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9/.-]+/g, ' ').trim(); };
  var MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
  var MOISF = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var THEMES_ICONES = { direct: '📡', meteo: '🌦️', economie: '💶', trafic: '✈️', popularite: '👀', questions: '❓', actualite: '📰', securite: '🔎', registres: '🛩️', aeroports: '🛫', encyclopedie: '📚' };
  function aujourdhui() { return new Date().toISOString().slice(0, 10); }
  function dateFr(k) {
    if (!k) return '';
    var p = k.split('-'); var s = (+p[2]) + ' ' + MOISF[+p[1] - 1] + ' ' + p[0];
    return p[3] ? s + ' à ' + p[3] + ' h (UTC)' : s;
  }

  /* ---------- lecture ---------- */
  var cache = {};
  function lire(chemin) {
    if (cache[chemin]) return cache[chemin];
    var p = fetch(RAW + chemin, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      if (/\.gz$/.test(chemin)) {
        if (typeof DecompressionStream === 'undefined') throw new Error('navigateur trop ancien pour lire les archives compressées');
        return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text().then(JSON.parse);
      }
      return r.json();
    });
    p.catch(function () { delete cache[chemin]; });
    cache[chemin] = p;
    return p;
  }
  function catalogue() { return lire('catalogue.json'); }
  function base(e) { return e.t + '/' + e.s; }
  function cheminVersion(e, cle, type) { return base(e) + '/' + cle.slice(0, 4) + '/' + cle.slice(5, 7) + '/' + cle + (type === 'r' ? '.resume' : '') + '.json.gz'; }

  /* ---------- styles ---------- */
  function styles() {
    if ($('cr68-css')) return;
    var s = document.createElement('style'); s.id = 'cr68-css';
    s.textContent = '.cr68{border:1px solid var(--line,#d6dbe3);border-radius:10px;padding:10px 12px;margin:10px 0;background:var(--surface,transparent);min-width:0}'
      + '.cr68 h3{margin:4px 0 8px;font-size:1.05rem}.cr68 .cr68-l{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:6px 0}'
      + '.cr68 select,.cr68 input{min-height:44px;max-width:100%;box-sizing:border-box;font:inherit;padding:4px 8px;border:1px solid var(--line,#ccd);border-radius:8px;background:var(--paper,#fff);color:inherit}'
      + '.cr68 button,.cr68-bt>summary{min-height:44px;cursor:pointer;font:inherit;border:1px solid var(--line,#ccd);border-radius:8px;padding:4px 12px;background:var(--paper,#fff);color:inherit}'
      + '.cr68 button.on{font-weight:700;border-color:var(--ink,#333)}.cr68-bt{margin:6px 0 10px}.cr68-bt>summary{display:inline-flex;align-items:center;list-style:none;font-weight:600}'
      + '.cr68-bt>summary::-webkit-details-marker{display:none}.cr68 .scroll68{overflow-x:auto;max-width:100%}.cr68 table{border-collapse:collapse;font-size:.9rem;min-width:100%}'
      + '.cr68 td,.cr68 th{border-bottom:1px solid var(--line,#e3e6ea);padding:6px;text-align:left;vertical-align:top;overflow-wrap:anywhere;max-width:420px}'
      + '.cr68 .note68{color:var(--muted,#667);font-size:.88rem;margin:4px 0}.cr68 a.cr68-a{display:block;padding:10px 4px;min-height:44px;box-sizing:border-box;border-bottom:1px solid rgba(127,127,127,.18);text-decoration:none;overflow-wrap:anywhere}'
      + '.cr68 a.cr68-a:hover{text-decoration:underline}.cr68 svg{max-width:100%;height:auto;display:block}.cr68 code{overflow-wrap:anywhere;white-space:normal}'
      + '.cr68-th{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.cr68 details.cr68-g>summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:700}';
    document.head.appendChild(s);
  }

  /* ---------- rendu d'une version ---------- */
  function scal(v) { return v == null || typeof v !== 'object'; }
  function court(v) {
    if (v == null) return '';
    if (typeof v === 'number') return v.toLocaleString('fr-FR');
    if (typeof v === 'string') return v.length > 300 ? v.slice(0, 300) + '…' : v;
    var s = JSON.stringify(v); return s.length > 200 ? s.slice(0, 200) + '…' : s;
  }
  function tableObjets(lignes, filtre, cleNom) {
    // lignes : [[clé, objet]] ; colonnes = champs simples des 30 premiers objets
    var cols = [];
    lignes.slice(0, 30).forEach(function (l) { var o = l[1]; if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).forEach(function (k) { if (scal(o[k]) && cols.indexOf(k) < 0 && cols.length < 8) cols.push(k); }); });
    var f = N(filtre);
    var L = lignes.filter(function (l) { return !f || N((l[0] || '') + ' ' + JSON.stringify(l[1])).indexOf(f) >= 0; });
    var h = '<div class="scroll68"><table><thead><tr>' + (cleNom ? '<th>' + E(cleNom) + '</th>' : '') + (cols.length ? cols.map(function (c) { return '<th>' + E(c) + '</th>'; }).join('') : '<th>valeur</th>') + '</tr></thead><tbody>';
    L.slice(0, 150).forEach(function (l) {
      var o = l[1];
      h += '<tr>' + (cleNom ? '<td><b>' + E(l[0]) + '</b></td>' : '') + (cols.length && o && typeof o === 'object' && !Array.isArray(o) ? cols.map(function (c) { return '<td>' + E(court(o[c])) + '</td>'; }).join('') : '<td>' + E(court(o)) + '</td>') + '</tr>';
    });
    h += '</tbody></table></div><p class="note68">' + L.length.toLocaleString('fr-FR') + ' ligne(s)' + (L.length > 150 ? ', 150 premières affichées (affinez le filtre)' : '') + '.</p>';
    return h;
  }
  function rendreGenerique(d, filtre) {
    if (Array.isArray(d)) return tableObjets(d.map(function (x, i) { return [String(i + 1), x]; }), filtre, '');
    if (!d || typeof d !== 'object') return '<p>' + E(court(d)) + '</p>';
    var h = '', simples = [];
    Object.keys(d).forEach(function (k) {
      var v = d[k];
      if (scal(v)) { simples.push('<tr><th>' + E(k) + '</th><td>' + E(court(v)) + '</td></tr>'); return; }
      var lignes = Array.isArray(v) ? v.map(function (x, i) { return [String(i + 1), x]; }) : Object.keys(v).map(function (kk) { return [kk, v[kk]]; });
      if (!lignes.length) return;
      h += '<details class="cr68-g"' + (h ? '' : ' open') + '><summary>' + E(k) + ' (' + lignes.length.toLocaleString('fr-FR') + ')</summary>' + tableObjets(lignes, filtre, Array.isArray(v) ? '' : 'clé') + '</details>';
    });
    return (simples.length ? '<div class="scroll68"><table><tbody>' + simples.join('') + '</tbody></table></div>' : '') + h;
  }
  function rendreLot(d, filtre) { // 31/12 : dossiers de fiches archivés en lot (histoire des aéroports et compagnies)
    var L = Object.keys(d || {}).filter(function (k) { return k.charAt(0) !== '_'; }).map(function (k) { return [k, d[k]]; });
    return '<p class="note68">' + L.length.toLocaleString('fr-FR') + ' fiches dans cette version' + (d && d._maj ? ' (passage du robot du ' + E(d._maj) + ')' : '') + ' : tapez un code ou un nom dans le filtre.</p>' + tableObjets(L, filtre, 'code');
  }
  function rendreBourse(d, filtre, date) {
    var f = N(filtre), h = '<div class="scroll68"><table><thead><tr><th>Société</th><th>Clôture de la semaine</th><th>Semaine du</th><th>Devise</th></tr></thead><tbody>', n = 0;
    Object.keys(d.societes || {}).forEach(function (code) {
      var s = d.societes[code]; if (f && N(s.nom + ' ' + code).indexOf(f) < 0) return;
      var sem = Object.keys(s.semaines || {}).filter(function (k) { return !date || k <= date; }).sort();
      var k = sem[sem.length - 1]; if (!k) return; n++;
      h += '<tr><td><b>' + E(s.nom || code) + '</b> <span class="note68">' + E(code) + '</span></td><td>' + E(court(s.semaines[k])) + '</td><td>' + E(dateFr(k)) + '</td><td>' + E(s.devise || '') + '</td></tr>';
    });
    return n ? h + '</tbody></table></div><p class="note68">' + E(d.source || '') + '</p>' : '<p>Aucune société ne correspond à « ' + E(filtre) + ' ».</p>';
  }
  function rendreMeteo(d, filtre) {
    var A = d.airports || {}, f = String(filtre || '').trim().toUpperCase();
    var codes = Object.keys(A).filter(function (c) { return !f || c === f || N(c).indexOf(N(f)) >= 0; });
    var h = '<div class="scroll68"><table><thead><tr><th>Aéroport</th><th>Dernier METAR</th><th>Min / max (°C)</th></tr></thead><tbody>';
    codes.slice(0, 150).forEach(function (c) { var a = A[c] || {}; h += '<tr><td><b>' + E(c) + '</b></td><td><code>' + E((a.last || {}).raw || '') + '</code></td><td>' + E(court(a.tmin)) + ' / ' + E(court(a.tmax)) + '</td></tr>'; });
    return h + '</tbody></table></div><p class="note68">' + codes.length + ' aéroport(s). Mis à jour : ' + E(d.updated || '') + ' UTC.</p>';
  }
  function rendreResume(r, e) {
    var c = r.changements, h = '<p class="note68">Fichier lourd : instantané complet le ' + E(dateFr(r.depuis_complet)) + ' (bouton ci-dessous), et chaque jour un résumé de ce qui a changé depuis.</p>';
    if (typeof c === 'string' || !c) return h + '<p>' + E(c || '') + '</p>';
    function bloc(nom, x) {
      if (!x || typeof x !== 'object') return '';
      if (x.nouveau !== undefined) return '<li><b>' + E(nom) + '</b> (nouveau) : ' + E(court(x.nouveau)) + '</li>';
      if (x.type === 'valeur') return '<li><b>' + E(nom) + '</b> : ' + E(court(x.avant)) + ' → ' + E(court(x.apres)) + '</li>';
      var s = '<li><b>' + E(nom || 'ensemble') + '</b> : ' + (x.avant || 0).toLocaleString('fr-FR') + ' → ' + (x.apres || 0).toLocaleString('fr-FR') + ' éléments ; ' + (x.ajouts || 0) + ' ajout(s), ' + (x.retraits || 0) + ' retrait(s)' + (x.modifies != null ? ', ' + x.modifies + ' modification(s)' : '');
      if (x.parties) { s += '<ul>' + Object.keys(x.parties).map(function (k) { return bloc(k, x.parties[k]); }).join('') + '</ul>'; }
      var aj = x.ajoutes ? (Array.isArray(x.ajoutes) ? x.ajoutes : Object.keys(x.ajoutes).map(function (k) { return k + ' : ' + court(x.ajoutes[k]); })) : [];
      var mo = x.modifs ? Object.keys(x.modifs).map(function (k) { return k + ' : ' + court(x.modifs[k]); }) : [];
      if (aj.length) s += '<details><summary>Ajouts (' + aj.length + ')</summary><ul>' + aj.slice(0, 100).map(function (a) { return '<li>' + E(court(a)) + '</li>'; }).join('') + '</ul></details>';
      if (mo.length) s += '<details><summary>Modifications (' + mo.length + ')</summary><ul>' + mo.slice(0, 100).map(function (a) { return '<li>' + E(a) + '</li>'; }).join('') + '</ul></details>';
      if (x.retires && x.retires.length) s += '<details><summary>Retraits (' + x.retires.length + ')</summary><ul>' + x.retires.slice(0, 100).map(function (a) { return '<li>' + E(court(a)) + '</li>'; }).join('') + '</ul></details>';
      return s + '</li>';
    }
    return h + '<ul>' + bloc('', c) + '</ul>';
  }

  /* ---------- courbe ---------- */
  function courbe(S, nom) {
    var t = S.t || [], v = (S.m || {})[nom] || [], P = [];
    t.forEach(function (k, i) { if (typeof v[i] === 'number') P.push([k, v[i]]); });
    if (P.length < 2) return '<p class="note68">Pas encore assez de versions pour une courbe (' + P.length + ' point). Elle se remplira jour après jour.</p>';
    var W = 640, Hh = 200, m = 36, min = Math.min.apply(null, P.map(function (p) { return p[1]; })), max = Math.max.apply(null, P.map(function (p) { return p[1]; }));
    if (min === max) { min -= 1; max += 1; }
    var pts = P.map(function (p, i) { return (m + i * (W - 2 * m) / (P.length - 1)).toFixed(1) + ',' + (Hh - 24 - (p[1] - min) / (max - min) * (Hh - 44)).toFixed(1); }).join(' ');
    return '<svg viewBox="0 0 ' + W + ' ' + Hh + '" role="img" aria-label="Évolution de ' + E(nom) + '"><polyline fill="none" stroke="currentColor" stroke-width="2" points="' + pts + '"/>'
      + '<text x="2" y="16" font-size="12" fill="currentColor">' + E(max.toLocaleString('fr-FR')) + '</text><text x="2" y="' + (Hh - 26) + '" font-size="12" fill="currentColor">' + E(min.toLocaleString('fr-FR')) + '</text>'
      + '<text x="' + m + '" y="' + (Hh - 4) + '" font-size="12" fill="currentColor">' + E(P[0][0]) + '</text><text x="' + (W - m) + '" y="' + (Hh - 4) + '" font-size="12" text-anchor="end" fill="currentColor">' + E(P[P.length - 1][0]) + '</text></svg>'
      + '<p class="note68">' + P.length + ' versions archivées, de ' + E(dateFr(P[0][0])) + ' à ' + E(dateFr(P[P.length - 1][0])) + '. Dernière valeur : ' + E(P[P.length - 1][1].toLocaleString('fr-FR')) + '.</p>';
  }

  /* ---------- visionneuse ---------- */
  // ouvrir(boite, [sources], {date, filtre})
  function ouvrir(boite, sources, opt) {
    styles(); opt = opt || {};
    boite.classList.add('cr68');
    boite.innerHTML = '<p class="note68">Chargement des archives…</p>';
    catalogue().then(function (cat) {
      var F = cat.fichiers || {};
      var dispo = sources.filter(function (s) { return F[s]; });
      if (!dispo.length) { boite.innerHTML = '<p>Ces données ne sont pas encore archivées : le robot archiveur les prendra à leur prochain changement.</p><p><a href="#archives">Voir tout ce qui est archivé</a></p>'; return; }
      var id = 'cr68v' + Math.random().toString(36).slice(2, 7);
      var h = '<div class="cr68-l">' + (dispo.length > 1 ? '<select id="' + id + 's" aria-label="Donnée">' + dispo.map(function (s) { return '<option value="' + E(s) + '">' + E(F[s].f || s) + '</option>'; }).join('') + '</select>' : '<b>' + E(F[dispo[0]].f || dispo[0]) + '</b>') + '</div>'
        + '<div class="cr68-l"><label>Date <input type="date" id="' + id + 'd" max="' + aujourdhui() + '" value="' + E(opt.date || aujourdhui()) + '"></label>'
        + '<input type="search" id="' + id + 'f" placeholder="Filtrer : CDG, Air France…" aria-label="Filtrer" value="' + E(opt.filtre || '') + '">'
        + '<button type="button" id="' + id + 'b">Voir</button></div><div id="' + id + 'i" class="note68"></div><div id="' + id + 'r"></div><div id="' + id + 'c"></div>';
      boite.innerHTML = h;
      var sel = $(id + 's'), dIn = $(id + 'd'), fIn = $(id + 'f');
      function src() { return sel ? sel.value : dispo[0]; }
      function montrer() {
        var s = src(), e = F[s], date = dIn.value || aujourdhui(), filtre = fIn.value;
        $(id + 'i').innerHTML = 'Archivé depuis le ' + E(dateFr(e.p)) + ' · ' + (e.n || 0) + ' version(s) · dernière : ' + E(dateFr(e.d)) + ' · <a href="' + RAW + base(e) + '/index.json" target="_blank" rel="noopener">liste brute</a>';
        $(id + 'r').innerHTML = '<p class="note68">Chargement…</p>';
        lire(base(e) + '/index.json').then(function (idx) {
          var V = idx.versions || [];
          var avant = V.filter(function (v) { return v[0].slice(0, 10) <= date; });
          var v = avant[avant.length - 1];
          var html = '';
          if (s === 'data/officiel/bourse.json' || s === 'data/officiel/bourse-complement.json') {
            // les cours hebdomadaires remontent à 2021 dans le fichier lui-même : réponse même avant le début des archives
            var vv = v || V[V.length - 1];
            if (!vv) throw new Error('aucune version');
            return lire(cheminVersion(e, vv[0], vv[1])).then(function (d) {
              $(id + 'r').innerHTML = '<h3>' + E(idx.titre || '') + ' : cours au ' + E(dateFr(date)) + '</h3>' + rendreBourse(d, filtre, date) + '<p class="note68">Lu dans la version archivée du ' + E(dateFr(vv[0])) + '. ' + lienV(e, vv) + '</p>';
              graph(idx, filtre);
            });
          }
          if (!v) { html = '<p>Pas de version archivée le ' + E(dateFr(date)) + ' ou avant : les archives de cette donnée commencent le ' + E(dateFr(V.length ? V[0][0] : e.p)) + '.</p>'; $(id + 'r').innerHTML = html; graph(idx, filtre); return; }
          var duJour = V.filter(function (x) { return x[0].slice(0, 10) === date && x[1] === 'c'; });
          var liste = duJour.length > 1 ? '<p class="note68">Versions de ce jour : ' + duJour.map(function (x) { return '<a href="#" data-cr68k="' + E(x[0]) + '">' + E(x[0].slice(11) ? x[0].slice(11) + ' h' : x[0]) + '</a>'; }).join(' · ') + '</p>' : '';
          return lire(cheminVersion(e, v[0], v[1])).then(function (d) {
            var corps;
            if (v[1] === 'r') corps = rendreResume(d, e) + (e.c ? '<button type="button" data-cr68k="' + E(d.depuis_complet) + '" data-cr68t="c">Voir l’instantané complet du ' + E(dateFr(d.depuis_complet)) + '</button>' : '');
            else if (s === 'data/weather.json') corps = rendreMeteo(d, filtre);
            else if (/\/_lot\.json$/.test(s)) corps = rendreLot(d, filtre);
            else corps = rendreGenerique(d, filtre);
            $(id + 'r').innerHTML = '<h3>' + E(idx.titre || '') + ' — version du ' + E(dateFr(v[0])) + '</h3>' + (v[0].slice(0, 10) !== date ? '<p class="note68">Pas de changement archivé le ' + E(dateFr(date)) + ' : voici la version en vigueur ce jour-là.</p>' : '') + liste + corps + '<p class="note68">' + lienV(e, v) + '</p>';
            if (s === 'data/weather.json' && filtre && duJour.length > 1) releves(e, duJour, filtre);
            graph(idx, filtre);
          });
        }).catch(function (err) { $(id + 'r').innerHTML = '<p>Archive illisible pour le moment (' + E(err.message) + '). Réessayez dans quelques minutes.</p>'; });
      }
      function releves(e, duJour, filtre) {
        var f = filtre.trim().toUpperCase();
        Promise.all(duJour.map(function (x) { return lire(cheminVersion(e, x[0], 'c')).then(function (d) { return [x[0], ((d.airports || {})[f] || {}).last]; }, function () { return [x[0], null]; }); })).then(function (R) {
          var h = '<h3>Relevés archivés de ' + E(f) + ' ce jour-là</h3><div class="scroll68"><table><thead><tr><th>Archivé à</th><th>METAR</th></tr></thead><tbody>';
          R.forEach(function (r) { h += '<tr><td>' + E(r[0].slice(11) || '') + ' h</td><td><code>' + E(r[1] ? r[1].raw : '—') + '</code></td></tr>'; });
          $(id + 'r').insertAdjacentHTML('beforeend', h + '</tbody></table></div>');
        });
      }
      function lienV(e, v) { return '<a href="' + RAW + cheminVersion(e, v[0], v[1]) + '" target="_blank" rel="noopener">Télécharger cette version (JSON compressé)</a> · lien direct : <a href="#archive=' + encodeURIComponent(src()) + '@' + v[0].slice(0, 10) + '">#archive</a>'; }
      function graph(idx, filtre) {
        var S = idx.series || {}, noms = Object.keys(S.m || {});
        if (!noms.length) { $(id + 'c').innerHTML = ''; return; }
        var f = N(filtre), choix = noms.filter(function (n) { return f && N(n).indexOf(f) >= 0; })[0] || noms[0];
        $(id + 'c').innerHTML = '<h3>Courbe d’évolution</h3><div class="cr68-l"><select aria-label="Mesure">' + noms.map(function (n) { return '<option' + (n === choix ? ' selected' : '') + '>' + E(n) + '</option>'; }).join('') + '</select></div><div class="cr68-cb">' + courbe(S, choix) + '</div>';
        var se = $(id + 'c').querySelector('select');
        se.onchange = function () { $(id + 'c').querySelector('.cr68-cb').innerHTML = courbe(S, se.value); };
      }
      boite.addEventListener('click', function (ev) {
        var a = ev.target.closest && ev.target.closest('[data-cr68k]'); if (!a || !boite.contains(a)) return;
        ev.preventDefault();
        var k = a.getAttribute('data-cr68k'), e = F[src()];
        $(id + 'r').innerHTML = '<p class="note68">Chargement…</p>';
        lire(cheminVersion(e, k, 'c')).then(function (d) {
          $(id + 'r').innerHTML = '<h3>' + E(e.f || '') + ' — version du ' + E(dateFr(k)) + '</h3>' + (src() === 'data/weather.json' ? rendreMeteo(d, fIn.value) : /\/_lot\.json$/.test(src()) ? rendreLot(d, fIn.value) : rendreGenerique(d, fIn.value)) + '<p class="note68">' + lienV(e, [k, 'c']) + '</p>';
        }).catch(function (err) { $(id + 'r').innerHTML = '<p>Version illisible (' + E(err.message) + ').</p>'; });
      });
      $(id + 'b').onclick = montrer;
      if (sel) sel.onchange = montrer;
      dIn.onchange = montrer;
      fIn.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') montrer(); });
      montrer();
    }).catch(function (err) {
      boite.innerHTML = '<p>Les archives ne sont pas joignables pour le moment (' + E(err.message) + '). Le robot archiveur les remplit chaque heure.</p>';
    });
  }

  /* ---------- rubriques : bouton « Voir à une date passée » ---------- */
  var RUB = {
    'gros-porteurs': ['data/aeroports/gros-porteurs.json', 'data/aeroports/records.json'],  // 29/12 (site-v75)
    direct: ['data/officiel/en-vol.json', 'data/officiel/urgences.json', 'data/officiel/faa-statut.json'],
    carteciel: ['data/officiel/en-vol.json'],
    dangers: ['data/officiel/sigmet.json', 'data/officiel/pirep.json', 'data/officiel/meteo-spatiale.json'],
    'meteo-aero': ['data/officiel/sigmet.json', 'data/officiel/pirep.json', 'data/weather.json'],
    meteo: ['data/weather.json', 'data/taf.json'],
    metar: ['data/weather.json', 'data/taf.json'],
    bourse: ['data/officiel/bourse.json', 'data/officiel/bourse-complement.json', 'data/officiel/carburant.json', 'data/officiel/prix-billets.json', 'data/officiel/emploi.json'],
    economie: ['data/officiel/carburant.json', 'data/officiel/prix-billets.json', 'data/officiel/emploi.json', 'data/fx.json', 'data/fuel.json'],
    popularite: ['data/officiel/popularite.json', 'data/officiel/popularite-historique.json'],
    faq: ['data/faq/index.json'],
    actu: ['data/news/index.json'],
    compteur: ['data/counter.json'],
    accidents: ['data/accidents/index.json', 'data/accidents/2026.json', 'data/ntsb.json'],
    enquetes: ['data/officiel/enquetes-plus.json', 'data/ntsb.json'],
    registre: ['data/registre/evolution.json', 'data/registre/operateurs.json'],
    immat: ['data/registre/evolution.json', 'data/immat/F_.json'],
    trafic: ['data/opensky.json', 'data/flights/stats.json', 'data/trafic/heures', 'data/officiel/trafic-pays-europe.json'],
    mondial: ['data/trafic/heures', 'data/officiel/en-vol.json'],
    retards: ['data/officiel/retards-europe.json', 'data/officiel/faa-statut.json'],
    ponctualite: ['data/officiel/retards-europe.json', 'data/officiel/ponctualite-bresil.json', 'data/officiel/faa-statut.json'],
    cimetieres: ['data/officiel/cimetieres.json'],
    meetings: ['data/officiel/meetings.json'],
    espace: ['data/officiel/lancements.json'],
    culture: ['data/officiel/culture.json'],
    lignesobs: ['data/vols/nouvelles-lignes.json', 'data/routes.json'],
    tendances: ['data/flights/stats.json'],
    compagnies: ['data/fleet.json'],
    aeroports: ['data/airports.json'],
    classements: ['data/flights/stats.json', 'data/opensky.json'],
    palmares: ['data/flights/stats.json'],
    // 31/12/2026 : rubriques vivantes (robot rubriques-vivantes.yml, data/rubriques/) et histoire des compagnies et aéroports
    'accidents-marquants': ['data/rubriques/accidents-marquants.json', 'data/accidents/index.json'],
    'aeroports-remarquables': ['data/rubriques/aeroports-remarquables.json'],
    'aviation-loisir': ['data/rubriques/aviation-loisir.json'],
    ballons: ['data/rubriques/ballons.json'],
    'compagnies-disparues': ['data/rubriques/compagnies-disparues.json'],
    helicopteres: ['data/rubriques/helicopteres.json'],
    metiers: ['data/rubriques/metiers.json'],
    musees: ['data/rubriques/musees.json'],
    pionniers: ['data/rubriques/pionniers.json', 'data/officiel/personnalites.json'],
    histoire: ['data/histoire/index.json', 'data/histoire/ap/_lot.json', 'data/histoire/cie/_lot.json'],
    cargo: ['data/officiel/pays-banque-mondiale.json', 'data/eurostat.json'],
    constructeurs: ['data/calendrier-histoire.json', 'data/engine-emissions.json']
  };
  function boutons() {
    styles();
    Object.keys(RUB).forEach(function (v) {
      var sec = document.querySelector('section[data-view="' + v + '"]'); if (!sec || sec.querySelector('.cr68-bt')) return;
      var h2 = sec.querySelector('h2'); if (!h2) return;
      var d = document.createElement('details'); d.className = 'cr68-bt';
      d.innerHTML = '<summary>🗓️ Voir à une date passée</summary><div class="cr68-in"></div>';
      var lead = h2.nextElementSibling && h2.nextElementSibling.classList.contains('lead') ? h2.nextElementSibling : h2;
      lead.parentNode.insertBefore(d, lead.nextSibling);
      d.addEventListener('toggle', function () { if (d.open && !d.dataset.ok) { d.dataset.ok = '1'; ouvrir(d.querySelector('.cr68-in'), RUB[v]); } });
    });
  }

  /* ---------- rubrique « Archives » : tout ce qui est archivé ---------- */
  function rubrique() {
    var sec = document.querySelector('section[data-view="archives"]'); if (!sec || $('cr68tout')) return;
    styles();
    var b = document.createElement('div'); b.id = 'cr68tout'; b.className = 'cr68';
    b.innerHTML = '<h2 style="margin-top:0">🗄️ Archives de tout le site, jour par jour</h2>'
      + '<p class="lead">Chaque donnée qui change (bourse, vols en direct, urgences, statut FAA, météo et prévisions des aéroports, phénomènes dangereux, registres et flottes, prix, popularité, actualité, questions-réponses…) est gardée à chaque mise à jour au lieu d’être remplacée. Choisissez une donnée puis une date passée.</p>'
      + '<div id="cr68stat" class="note68">Chargement du catalogue…</div><div class="cr68-th" id="cr68th"></div>'
      + '<input type="search" id="cr68q" placeholder="Chercher une donnée : bourse, METAR, urgences, F-, accidents 2014…" aria-label="Chercher une donnée archivée" style="width:100%;margin:6px 0">'
      + '<div id="cr68vis"></div><div id="cr68liste"></div>';
    sec.insertBefore(b, sec.firstChild);
    var themeChoisi = '';
    catalogue().then(function (cat) {
      var F = cat.fichiers || {}, T = cat.themes || {}, cles = Object.keys(F);
      lire('stats.json').then(function (st) {
        var hier = new Date(Date.now() - 864e5).toISOString().slice(0, 10), j = (st.jours || {})[hier] || {};
        $('cr68stat').innerHTML = '<b>' + cles.length.toLocaleString('fr-FR') + '</b> données suivies, <b>' + (st.versions || 0).toLocaleString('fr-FR') + '</b> versions gardées depuis le ' + E(dateFr(st.premier)) + ' · hier : ' + (j.fichiers || 0) + ' fichier(s) archivé(s) · poids total ' + ((st.total_octets || 0) / 1048576).toFixed(0) + ' Mo · mis à jour ' + E(st.maj || '') + ' UTC' + (st.alerte ? '<br>' + E(st.alerte) : '');
      }).catch(function () { $('cr68stat').textContent = cles.length.toLocaleString('fr-FR') + ' données suivies.'; });
      var par = {};
      cles.forEach(function (k) { (par[F[k].t] = par[F[k].t] || []).push(k); });
      $('cr68th').innerHTML = '<button type="button" class="on" data-th="">Tout</button>' + Object.keys(T).filter(function (t) { return par[t]; }).map(function (t) { return '<button type="button" data-th="' + E(t) + '">' + (THEMES_ICONES[t] || '') + ' ' + E(T[t]) + ' (' + par[t].length + ')</button>'; }).join('');
      function liste() {
        var q = N($('cr68q').value), h = '';
        Object.keys(T).forEach(function (t) {
          if (!par[t] || (themeChoisi && t !== themeChoisi)) return;
          var L = par[t].filter(function (k) { return !q || N(k + ' ' + (F[k].f || '')).indexOf(q) >= 0; })
            .sort(function (a, b) { return (F[b].n || 0) - (F[a].n || 0) || a.localeCompare(b); });
          if (!L.length) return;
          var lim = themeChoisi || q ? 400 : 12;
          h += '<details class="cr68-g"' + (themeChoisi || q || t === 'direct' || t === 'meteo' || t === 'economie' ? ' open' : '') + '><summary>' + (THEMES_ICONES[t] || '') + ' ' + E(T[t]) + ' — ' + L.length + ' donnée(s)</summary>'
            + L.slice(0, lim).map(function (k) { var e = F[k]; return '<a href="#" class="cr68-a" data-src="' + E(k) + '"><b>' + E(e.f || k) + '</b><br><span class="note68">depuis le ' + E(dateFr(e.p)) + ' · ' + (e.n || 0) + ' version(s) · dernière ' + E(dateFr(e.d)) + ' · ' + E(k) + '</span></a>'; }).join('')
            + (L.length > lim ? '<p class="note68">… et ' + (L.length - lim) + ' autres : choisissez ce thème ou tapez un mot.</p>' : '') + '</details>';
        });
        $('cr68liste').innerHTML = h || '<p>Aucune donnée archivée ne correspond.</p>';
      }
      $('cr68th').addEventListener('click', function (ev) {
        var x = ev.target.closest('button'); if (!x) return;
        themeChoisi = x.getAttribute('data-th'); [].forEach.call($('cr68th').children, function (c) { c.classList.toggle('on', c === x); }); liste();
      });
      $('cr68q').addEventListener('input', liste);
      $('cr68liste').addEventListener('click', function (ev) {
        var a = ev.target.closest('a.cr68-a'); if (!a) return; ev.preventDefault();
        ouvrir($('cr68vis'), [a.getAttribute('data-src')]);
        try { $('cr68vis').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
      });
      liste();
    }).catch(function (err) { $('cr68stat').textContent = 'Catalogue des archives injoignable pour le moment (' + err.message + ').'; });
    // rubrique « Historique et archives » : renvoi
    var hs = document.querySelector('section[data-view="historique"]');
    if (hs && !hs.querySelector('.cr68-renvoi')) {
      var p = document.createElement('p'); p.className = 'lead cr68-renvoi';
      p.innerHTML = '🗄️ <a href="#archives">Toutes les données du site à une date passée (bourse, météo, vols en direct, urgences, registres…)</a>';
      var h2 = hs.querySelector('h2'); if (h2) h2.parentNode.insertBefore(p, h2.nextSibling);
    }
  }

  /* ---------- lien direct #archive=source@date ---------- */
  function lienDirect() {
    var m = /^#archive=([^@]+)(?:@(\d{4}-\d{2}-\d{2}))?/.exec(location.hash); if (!m) return;
    if (typeof window.go === 'function') { try { window.go('archives'); } catch (e) {} }
    else { document.querySelectorAll('section[data-view]').forEach(function (s) { s.classList.toggle('on', s.dataset.view === 'archives'); }); }
    rubrique();
    setTimeout(function () { var v = $('cr68vis'); if (v) { ouvrir(v, [decodeURIComponent(m[1])], { date: m[2] }); try { v.scrollIntoView({ block: 'start' }); } catch (e) {} } }, 80);
  }

  /* ---------- grande recherche ---------- */
  var MOTS = [
    [/\b(bourse|action|actions|cours de|cotation|cac)\b/, ['data/officiel/bourse.json', 'data/officiel/bourse-complement.json'], 'societe'],
    [/\b(metar|meteo|temps qu il faisait|vent|temperature)\b/, ['data/weather.json'], 'aeroport'],
    [/\b(taf|previsions? meteo|prevision)\b/, ['data/taf.json'], 'aeroport'],
    [/\b(sigmet|phenomenes? dangereux|turbulences?|givrage|pirep|meteo spatiale)\b/, ['data/officiel/sigmet.json', 'data/officiel/pirep.json', 'data/officiel/meteo-spatiale.json'], ''],
    [/\b(urgences?|7700|7600|7500|squawk)\b/, ['data/officiel/urgences.json'], ''],
    [/\b(en vol|avions en vol|direct|positions)\b/, ['data/officiel/en-vol.json'], ''],
    [/\b(faa|retards? (aux )?etats unis|retards? americains?|ground stop|ground delay)\b/, ['data/officiel/faa-statut.json'], 'aeroport'],
    [/\b(popularite|populaires?)\b/, ['data/officiel/popularite.json'], ''],
    [/\b(actualite|actu|nouvelles|infos du jour)\b/, ['data/news/index.json'], ''],
    [/\b(carburant|kerosene|brent|petrole)\b/, ['data/officiel/carburant.json'], ''],
    [/\b(prix des billets|prix billets?|billets? d avion)\b/, ['data/officiel/prix-billets.json'], ''],
    [/\b(compteur)\b/, ['data/counter.json'], ''],
    [/\b(questions reponses|faq)\b/, ['data/faq/index.json'], ''],
    [/\b(trafic mondial|trafic)\b/, ['data/trafic/heures', 'data/opensky.json'], ''],
    [/\b(registre|immatriculations?)\b/, ['data/registre/evolution.json'], '']
  ];
  var INTENTION = /\b(archives?|archive|historique|a une date|a la date|ce jour la|hier|avant hier|il y a \d+ jours?|le \d{1,2}(er)? (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)|\d{1,2}\/\d{1,2}(\/\d{2,4})?|\d{4}-\d{2}-\d{2}|date passee|a une date passee)\b/;
  function dateDe(n) {
    var auj = new Date(), m;
    if (/\bavant hier\b/.test(n)) return new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
    if (/\bhier\b/.test(n)) return new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    if ((m = /\bil y a (\d+) jours?\b/.exec(n))) return new Date(Date.now() - (+m[1]) * 864e5).toISOString().slice(0, 10);
    if ((m = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(n))) return m[0];
    function an(j, mo, a) {
      var y = a ? (a.length === 2 ? 2000 + +a : +a) : auj.getUTCFullYear();
      var s = y + '-' + String(mo).padStart(2, '0') + '-' + String(j).padStart(2, '0');
      if (!a && s > aujourdhui()) s = (y - 1) + s.slice(4);
      return s;
    }
    if ((m = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/.exec(n))) return an(+m[1], +m[2], m[3]);
    if ((m = new RegExp('\\b(\\d{1,2})(?:er)? (' + MOIS.join('|') + ')(?: (\\d{4}))?\\b').exec(n))) return an(+m[1], MOIS.indexOf(m[2]) + 1, m[3]);
    return '';
  }
  function filtreDe(q, n, genre) {
    if (genre === 'aeroport') { var m = /\b([A-Z]{3,4})\b/.exec(q); if (m && !/^(TAF|FAA|METAR)$/.test(m[1])) return m[1]; return ''; }
    if (genre === 'societe') {
      var r = n.replace(/\b(bourse|action|actions|cours de|cours|cotation|le|la|les|de|du|des|en|au|archives?|historique|hier|avant hier|il y a \d+ jours?|\d{1,2}(er)?|janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre|\d{4}(-\d{2}-\d{2})?|\d{1,2}\/\d{1,2}(\/\d{2,4})?)\b/g, ' ').replace(/\s+/g, ' ').trim();
      return r;
    }
    return '';
  }
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var derniere = null, minuteur = 0;
  function recherche() {
    var q = question(), g = $('gRes');
    if (q === derniere) { var bb = $('cru68'); if (bb && g && bb.nextElementSibling !== g) g.parentNode.insertBefore(bb, g); return; }
    derniere = q;
    var b = $('cru68'); if (b) b.innerHTML = '';
    if (!g || q.length < 4) return;
    var n = N(q);
    var mot = MOTS.filter(function (m) { return m[0].test(n); })[0];
    if (!mot || !INTENTION.test(n)) return;
    if (!b) { b = document.createElement('div'); b.id = 'cru68'; b.setAttribute('aria-live', 'polite'); }
    if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
    var date = dateDe(n), filtre = filtreDe(q, n, mot[2]);
    b.innerHTML = '<div class="cr68"><h3 style="margin-top:0">🗓️ Archives' + (date ? ' du ' + E(dateFr(date)) : '') + (filtre ? ' — ' + E(filtre) : '') + '</h3><div class="cr68-in"></div><p class="note68"><a href="#archives">Toutes les archives du site</a></p></div>';
    ouvrir(b.querySelector('.cr68-in'), mot[1], { date: date || aujourdhui(), filtre: filtre });
  }

  function demarrer() {
    styles(); boutons(); rubrique();
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(minuteur); minuteur = setTimeout(recherche, 650); }); });
    var g = $('gRes'); if (g) new MutationObserver(function () { clearTimeout(minuteur); minuteur = setTimeout(recherche, 120); }).observe(g, { childList: true });
    window.addEventListener('hashchange', lienDirect);
    lienDirect();
    window.CRArchives = { ouvrir: ouvrir, catalogue: catalogue, lire: lire, RAW: RAW };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
