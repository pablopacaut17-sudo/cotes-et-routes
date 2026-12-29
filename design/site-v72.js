/* Cargo d'après NOS archives de vols (chantier « Cargo », demande de Pablo du 28/12/2026, fait le 29/12).
   Données : data/cargo/ (robot cargo.yml, programme outils/cargo.py) = vols ADS-B de nos archives (ADSB.lol, ODbL)
   reconnus comme cargo par le préfixe OACI de l'indicatif (compagnies tout-cargo), la version cargo de l'avion
   (fiches des appareils : 777F, 747-8F, P2F, BCF, SF…) ou un type qui ne vole plus qu'en cargo. Militaires écartés.
   Ajoute :
   - rubrique « Avions-cargos et fret aérien » (#cargo) : bloc « Les vols cargo dans nos archives » (jour / mois / an,
     classement mondial des aéroports en NOMBRE DE VOLS, compagnies cargo, gros porteurs, top 100 des lignes cargo),
     fiche d'une compagnie cargo (#cargo?cie=FDX) et d'un aéroport (#cargo?ap=LGG) ;
   - section « 📦 Cargo » dans chaque fiche aéroport, « 📦 Vols cargo » dans la fiche compagnie,
     mention « Avion-cargo » dans la fiche complète d'un avion ;
   - window.CRCargo (repères du direct : carte en direct, design/site-v69.js) ;
   - recherche universelle : « cargo Liège », « FedEx flotte », « 747-8F », « vols cargo CDG ». */
(function () {
  'use strict';
  var B = 'data/cargo/';
  var $ = function (id) { return document.getElementById(id); };
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var nf = function (n, d) { return Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: d || 0 }); };
  var N = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
  var dateFr = function (j) { return +j.slice(8, 10) + ' ' + MOIS[+j.slice(5, 7) - 1] + ' ' + j.slice(0, 4); };
  var cache = {};
  function J(u) {
    if (!cache[u]) cache[u] = fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete cache[u]; throw e; });
    return cache[u];
  }
  var resume = function () { return J(B + 'resume.json'); };

  /* ---------------- repères du direct (carte en direct ; le radar spotting a spotting/cargo.js) ---------------- */
  var R = null, RP = null;
  function charger() {
    return RP || (RP = J(B + 'reperes.json').then(function (d) {
      var o = { p: d.prefixes || {}, h: {}, i: {}, t: {} };
      (d.hex || []).forEach(function (x) { o.h[x] = 1; }); (d.immat || []).forEach(function (x) { o.i[x] = 1; }); (d.types || []).forEach(function (x) { o.t[x] = 1; });
      R = o; return o;
    }).catch(function () { RP = null; return null; }));
  }
  function est(a) {
    if (!R || !a) return false;
    var cs = String(a.flight || a.cs || '').trim().toUpperCase(), m = /^([A-Z]{3})\d/.exec(cs);
    return !!((m && R.p[m[1]]) || R.h[String(a.hex || '').toLowerCase()] || R.i[String(a.r || '').toUpperCase()] || R.t[String(a.t || '').toUpperCase()]);
  }
  function nomCie(a) { var m = /^([A-Z]{3})\d/.exec(String(a && a.flight || '').trim().toUpperCase()); return m && R && R.p[m[1]] || ''; }
  window.CRCargo = { charger: charger, est: est, nom: nomCie, pret: function () { return !!R; } };
  charger();

  /* ---------------- styles ---------------- */
  function styles() {
    if ($('cr72css')) return;
    var s = document.createElement('style'); s.id = 'cr72css';
    s.textContent = '.cr72{margin:26px 0;padding:16px;border:1px solid var(--line,#D5DEE5);border-radius:14px;background:var(--surface,#fff)}'
      + '.cr72 h3{margin:22px 0 8px}.cr72 h3:first-child{margin-top:0}.cr72 .note{font-size:.88rem;color:var(--muted,#5B6B7A)}'
      + '.cr72-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:10px;margin:10px 0}.cr72-k div{border:1px solid var(--line,#D5DEE5);border-radius:10px;padding:10px}'
      + '.cr72-k b{display:block;font-size:1.35rem}.cr72-k span{font-size:.85rem;color:var(--muted,#5B6B7A)}'
      + '.cr72 svg{width:100%;height:auto;display:block}.cr72 svg rect.b{fill:#2F6FA8}.cr72 svg rect.b:hover{fill:#174A7A}.cr72 svg text{fill:var(--muted,#5B6B7A);font-size:11px}'
      + '.cr72 .scroll{overflow-x:auto}.cr72 table{border-collapse:collapse;width:100%;font-size:.92rem}.cr72 th,.cr72 td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line,#D5DEE5);vertical-align:top}'
      + '.cr72 td.n,.cr72 th.n{text-align:right;white-space:nowrap}.cr72 a.cr72l,.cr72 button.cr72l{color:inherit;text-decoration:underline;background:none;border:0;padding:0;font:inherit;cursor:pointer;min-height:28px}'
      + '.cr72-bar{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.cr72-bar input{flex:1 1 180px;min-height:44px;padding:8px 10px;border:1px solid var(--line,#D5DEE5);border-radius:10px;font:inherit;background:var(--surface,#fff);color:inherit;min-width:0}'
      + '.cr72-bar button,.cr72 .cr72b{min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid var(--line,#D5DEE5);background:var(--paper,#EEF2F4);color:inherit;font:inherit;cursor:pointer}'
      + '.cr72-pan{margin-top:14px;padding:12px;border-left:4px solid #C26A00;background:var(--paper,#F6F8FA);border-radius:8px}'
      + '.cr72-tag{display:inline-block;padding:2px 8px;border-radius:99px;background:#C26A00;color:#fff;font-size:.8rem;font-weight:700;vertical-align:middle}'
      + '.cr72-ap,.cr72-ci,.cr72-av{margin:18px 0;padding:12px 14px;border:1px solid var(--line,#D5DEE5);border-left:4px solid #C26A00;border-radius:10px;background:var(--surface,#fff)}'
      + '.cr72-ap h3,.cr72-ci h3{margin:0 0 6px}#cr72r{margin:10px 0;padding:12px 14px;border:1px solid var(--line,#D5DEE5);border-left:4px solid #C26A00;border-radius:10px;background:var(--surface,#fff)}';
    document.head.appendChild(s);
  }

  /* ---------------- petits graphiques (barres, une seule série ; valeur au survol / toucher, tableau à côté) ---------------- */
  function barres(paires, etiq) {
    if (!paires.length) return '';
    var W = 640, H = 150, max = Math.max.apply(null, paires.map(function (p) { return p[1]; })) || 1, w = W / paires.length, g = paires.length > 40 ? 1 : 2;
    var r = paires.map(function (p, i) {
      var h = Math.max(1, Math.round(p[1] / max * (H - 22)));
      return '<rect class="b" x="' + (i * w + g / 2).toFixed(1) + '" y="' + (H - 16 - h) + '" width="' + Math.max(1, w - g).toFixed(1) + '" height="' + h + '" rx="' + (w > 8 ? 3 : 0) + '"><title>' + E(etiq(p[0])) + ' : ' + nf(p[1]) + ' vols cargo</title></rect>';
    }).join('');
    var l0 = etiq(paires[0][0]), l1 = etiq(paires[paires.length - 1][0]);
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Vols cargo, de ' + E(l0) + ' à ' + E(l1) + ' ; maximum ' + nf(max) + '">'
      + '<line x1="0" x2="' + W + '" y1="' + (H - 16) + '" y2="' + (H - 16) + '" stroke="#9AA9B6" stroke-width="1"/>' + r
      + '<text x="0" y="' + (H - 2) + '">' + E(l0) + '</text><text x="' + W + '" y="' + (H - 2) + '" text-anchor="end">' + E(l1) + '</text>'
      + '<text x="0" y="10">max. ' + nf(max) + '</text></svg>';
  }
  var moisFr = function (m) { return MOIS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); };
  function parAn(pa, jpa) {
    return '<div class="scroll"><table><tr><th>Année</th><th class="n">Vols cargo</th><th class="n">Jours archivés</th><th class="n">Par jour</th></tr>'
      + Object.keys(pa).sort().reverse().map(function (a) { var j = (jpa || {})[a] || 0; return '<tr><td>' + a + '</td><td class="n">' + nf(pa[a]) + '</td><td class="n">' + nf(j) + '</td><td class="n">' + (j ? nf(pa[a] / j) : '—') + '</td></tr>'; }).join('') + '</table></div>';
  }
  var lienCie = function (c, n) { return c && c !== '?' ? '<a class="cr72l" href="#cargo?cie=' + E(c) + '">' + E(n || c) + '</a> <small>(' + E(c) + ')</small>' : E(n || 'indicatif inconnu'); };
  var lienAp = function (c, v) { return '<a class="cr72l" href="#cargo?ap=' + E(c) + '">' + E(v ? v + ' (' + c + ')' : c) + '</a>'; };
  var SRC = '<p class="note">Vols observés dans les archives Cotes &amp; Routes des positions ADS-B (ADSB.lol, licence ODbL), pas les horaires officiels. Un vol est compté cargo par l’indicatif d’une compagnie tout-cargo, par la version cargo de l’avion (fiches des appareils : OpenSky Network, FAA…) ou par un type qui ne vole plus qu’en cargo. Aviation militaire écartée. Les avions sans réception ADS-B (océans, une partie de l’Afrique et de l’Asie) manquent.</p>';

  /* ---------------- fiche d'une compagnie cargo ---------------- */
  function ficheCie(code) {
    return J(B + 'cie/' + code + '.json').then(function (c) {
      var pm = Object.keys(c.par_mois).sort().map(function (m) { return [m, c.par_mois[m]]; });
      return '<h3>' + E(c.nom) + ' <small>(' + E(c.code) + ')</small> <span class="cr72-tag">' + E(c.genre === 'tout-cargo' ? 'compagnie tout-cargo' : c.genre === 'mixte' ? 'vols de ses avions-cargos' : c.genre === 'découverte' ? 'compagnie cargo (repérée par nos données)' : 'vols d’avions-cargos') + '</span></h3>'
        + '<div class="cr72-k"><div><b>' + nf(c.vols_12_mois) + '</b><span>vols cargo en 12 mois</span></div><div><b>' + nf(c.nb_avions) + '</b><span>avions vus (≥ 3 vols)</span></div>'
        + '<div><b>' + (c.age_moyen != null ? nf(c.age_moyen, 1) + ' ans' : '—') + '</b><span>âge moyen (année de construction connue)</span></div><div><b>' + E((c.hubs[0] || [])[1] || (c.hubs[0] || [])[0] || '—') + '</b><span>premier aéroport</span></div></div>'
        + '<h4>Flotte vue en vol (12 derniers mois)</h4><div class="scroll"><table><tr><th>Version</th><th class="n">Avions</th><th class="n">Âge moyen</th><th>Modèles des fiches</th></tr>'
        + c.flotte.map(function (f) { return '<tr><td>' + E(f[0]) + '</td><td class="n">' + nf(f[1]) + '</td><td class="n">' + (f[2] != null ? nf(f[2], 1) + ' ans' : '—') + '</td><td><small>' + E((f[3] || []).join(', ')) + '</small></td></tr>'; }).join('') + '</table></div>'
        + '<h4>Hubs et aéroports principaux</h4><p>' + c.hubs.map(function (h) { return lienAp(h[0], h[1]) + ' <small>' + nf(h[2]) + '</small>'; }).join(' · ') + '</p>'
        + '<h4>Lignes les plus fréquentées (aller + retour, 12 mois)</h4><div class="scroll"><table><tr><th>Ligne</th><th class="n">Vols</th></tr>'
        + c.lignes.map(function (l) { return '<tr><td>' + lienAp(l[0]) + ' ↔ ' + lienAp(l[1]) + '</td><td class="n">' + nf(l[2]) + '</td></tr>'; }).join('') + '</table></div>'
        + (c.gros_porteurs.length ? '<h4>Gros porteurs cargo</h4><p>' + c.gros_porteurs.map(function (g) { return E(g[0]) + ' : ' + nf(g[1]) + ' vols'; }).join(' · ') + '</p>' : '')
        + '<h4>Évolution mois par mois</h4>' + barres(pm, moisFr) + parAn(c.par_an, c.jours_par_an)
        + (c.avions && c.avions.length ? '<details><summary>Les ' + nf(c.avions.length) + ' avions les plus actifs</summary><div class="scroll"><table><tr><th>Immatriculation</th><th>Type</th><th>Modèle</th><th class="n">Construit</th><th class="n">Vols (12 mois)</th></tr>'
          + c.avions.map(function (a) { return '<tr><td>' + (a[0].charAt(0) === '#' ? E(a[0]) : '<a class="cr72l" href="#avion=' + encodeURIComponent(a[0]) + '">' + E(a[0]) + '</a>') + '</td><td>' + E(a[1]) + '</td><td><small>' + E(a[2]) + '</small></td><td class="n">' + E(a[3] || '—') + '</td><td class="n">' + nf(a[4]) + '</td></tr>'; }).join('') + '</table></div></details>' : '')
        + '<p class="note">Données du ' + E(c.maj) + ' UTC. Âge = année en cours − année de construction des fiches des appareils.</p>';
    });
  }
  /* ---------------- section cargo d'un aéroport ---------------- */
  function ficheAp(code, court) {
    return J(B + 'ap/' + code + '.json').then(function (a) {
      var pj = Object.keys(a.par_jour).sort().map(function (j) { return [j, a.par_jour[j]]; });
      var pm = Object.keys(a.par_mois).sort().map(function (m) { return [m, a.par_mois[m]]; });
      var moy = pj.length ? pj.reduce(function (s, x) { return s + x[1]; }, 0) / pj.length : 0;
      return '<h3>Cargo à ' + E(a.ville || a.nom || code) + ' (' + E(code) + ')</h3>'
        + '<div class="cr72-k"><div><b>' + nf(a.vols_12_mois) + '</b><span>vols cargo en 12 mois (départs + arrivées)</span></div><div><b>' + nf(moy) + '</b><span>par jour (60 derniers jours)</span></div>'
        + '<div><b>' + nf(a.rang) + '<sup>e</sup></b><span>au monde sur ' + nf(a.sur) + ' en nombre de vols cargo</span></div><div><b>' + E((a.compagnies[0] || [])[1] || '—') + '</b><span>première compagnie cargo</span></div></div>'
        + '<p class="note">Classement en NOMBRE DE VOLS d’après nos archives ; le classement en tonnes de fret reste celui d’ACI (rubrique <a href="#cargo">Avions-cargos et fret aérien</a>).</p>'
        + '<h4>Vols cargo par jour (60 derniers jours)</h4>' + barres(pj, dateFr)
        + '<h4>Compagnies cargo présentes (12 mois)</h4><div class="scroll"><table><tr><th>Compagnie</th><th class="n">Vols</th></tr>' + a.compagnies.slice(0, court ? 8 : 20).map(function (c) { return '<tr><td>' + lienCie(c[0], c[1]) + '</td><td class="n">' + nf(c[2]) + '</td></tr>'; }).join('') + '</table></div>'
        + (a.gros_porteurs.length ? '<h4>Gros porteurs cargo vus (toutes années)</h4><p>' + a.gros_porteurs.map(function (g) { return E(g[0]) + ' : ' + nf(g[1]); }).join(' · ') + '</p>' : '')
        + '<h4>Versions des avions</h4><p>' + a.types.slice(0, 10).map(function (g) { return E(g[0]) + ' ' + nf(g[1]); }).join(' · ') + '</p>'
        + '<h4>Destinations cargo (12 mois)</h4><p>' + a.destinations.map(function (d) { return lienAp(d[0], d[1]) + ' <small>' + nf(d[2]) + '</small>'; }).join(' · ') + '</p>'
        + (court ? '' : '<h4>Mois par mois</h4>' + barres(pm, moisFr)) + parAn(a.par_an, a.jours_par_an)
        + '<p class="note">Données du ' + E(a.maj) + ' UTC. <a href="#cargo?ap=' + E(code) + '">Tout le cargo de ' + E(code) + ' →</a></p>';
    });
  }

  /* ---------------- bloc de la rubrique #cargo ---------------- */
  function bloc() {
    var sec = document.querySelector('section[data-view="cargo"]'); if (!sec) return null;
    var b = $('cr72'); if (b) return b;
    styles();
    b = document.createElement('div'); b.id = 'cr72'; b.className = 'cr72';
    b.innerHTML = '<h3>Les vols cargo dans nos archives</h3><p><span class="eco-spin"></span> Chargement…</p>';
    var f = sec.querySelector('.figs'); if (f) f.after(b); else sec.appendChild(b);
    return b;
  }
  var rendu = false;
  function rendre() {
    var b = bloc(); if (!b) return;
    if (!rendu) {
      rendu = true;
      Promise.all([resume(), J(B + 'lignes.json').catch(function () { return null; })]).then(function (x) {
        var r = x[0], L = x[1], pj = Object.keys(r.par_jour).sort().map(function (j) { return [j, r.par_jour[j]]; });
        var pm = Object.keys(r.par_mois).sort().map(function (m) { return [m, r.par_mois[m]]; });
        var moy = pj.length ? pj.reduce(function (s, y) { return s + y[1]; }, 0) / pj.length : 0;
        var parts = Object.keys(r.part_jour || {}).map(function (k) { return r.part_jour[k]; }), part = parts.length ? parts.reduce(function (s, y) { return s + y; }, 0) / parts.length : 0;
        b.innerHTML = '<h3>Les vols cargo dans nos archives</h3>'
          + '<p>Ce qui suit vient de NOS données : chaque vol cargo reconnu dans les archives Cotes &amp; Routes des vols ADS-B, du ' + E(dateFr(r.premier_jour)) + ' au ' + E(dateFr(r.dernier_jour)) + ' (' + nf(r.jours) + ' jours). Les chiffres en tonnes plus haut et plus bas restent ceux d’ACI et de l’IATA.</p>'
          + '<div class="cr72-k"><div><b>' + nf(r.vols_12_mois) + '</b><span>vols cargo en 12 mois</span></div><div><b>' + nf(moy) + '</b><span>par jour (90 derniers jours)</span></div>'
          + '<div><b>' + nf(part, 1) + ' %</b><span>des vols archivés sont cargo</span></div><div><b>' + nf(r.nb_aeroports) + '</b><span>aéroports touchés</span></div><div><b>' + nf(r.compagnies.length) + '</b><span>compagnies avec ≥ 50 vols cargo</span></div></div>'
          + '<div class="cr72-bar"><input id="cr72q" list="cr72dl" placeholder="Aéroport ou compagnie : LGG, Liège, FedEx, CLX…" aria-label="Chercher un aéroport ou une compagnie cargo" autocomplete="off"><datalist id="cr72dl"></datalist><button type="button" id="cr72go">Voir</button></div>'
          + '<div id="cr72pan"></div>'
          + '<h3>Vols cargo par jour (90 derniers jours)</h3>' + barres(pj, dateFr)
          + '<h3>Mois par mois depuis ' + E(r.premier_jour.slice(0, 4)) + '</h3>' + barres(pm, moisFr) + parAn(r.par_an, r.jours_par_an)
          + '<h3>Classement mondial des aéroports en nombre de vols cargo (12 mois)</h3><p class="note">' + E(r.note_classement) + '</p>'
          + '<div class="scroll"><table><tr><th class="n">#</th><th>Aéroport</th><th>Pays</th><th class="n">Vols cargo</th></tr>' + r.aeroports.map(function (a, i) { return '<tr><td class="n">' + (i + 1) + '</td><td>' + (a.fiche ? lienAp(a.code, a.ville) : E(a.ville + ' (' + a.code + ')')) + '</td><td>' + E(a.pays) + '</td><td class="n">' + nf(a.n) + '</td></tr>'; }).join('') + '</table></div>'
          + '<h3>Compagnies cargo (12 mois)</h3><div class="scroll"><table><tr><th>Compagnie</th><th>Genre</th><th class="n">Vols cargo</th></tr>' + r.compagnies.slice(0, 60).map(function (c) { return '<tr><td>' + lienCie(c[0], c[1]) + '</td><td><small>' + E(c[2]) + '</small></td><td class="n">' + nf(c[3]) + '</td></tr>'; }).join('') + '</table></div>'
          + (Object.keys(r.decouvertes || {}).length ? '<p class="note">Repérées par nos données (≥ 70 % de leurs vols faits par des avions-cargos) : ' + Object.keys(r.decouvertes).map(function (k) { return lienCie(k, r.decouvertes[k]); }).join(', ') + '.</p>' : '')
          + '<h3>Gros porteurs cargo (vols en 12 mois)</h3><div class="scroll"><table><tr><th>Version</th><th class="n">Vols</th><th>Principales compagnies</th></tr>' + r.gros_porteurs.map(function (g) { return '<tr id="cr72-' + E(N(g[0]).replace(/ /g, '-')) + '"><td>' + E(g[0]) + '</td><td class="n">' + nf(g[1]) + '</td><td><small>' + ((r.gros_porteurs_cies || {})[g[0]] || []).slice(0, 4).map(function (c) { return lienCie(c[0], c[1]); }).join(', ') + '</small></td></tr>'; }).join('') + '</table></div>'
          + '<p class="note">L’A350F n’apparaît qu’une fois en service (livraisons prévues à partir de 2027).</p>'
          + (L ? '<h3>Les 100 lignes cargo les plus fréquentées (12 mois)</h3><p class="note">' + E(L.note) + '</p><div class="scroll"><table><tr><th class="n">#</th><th>Ligne</th><th class="n">Vols</th><th>Compagnies</th><th>Avions</th></tr>'
            + L.lignes.map(function (l, i) { return '<tr' + (i >= 20 ? ' class="cr72-plus" hidden' : '') + '><td class="n">' + (i + 1) + '</td><td>' + lienAp(l.a, l.va) + ' ↔ ' + lienAp(l.b, l.vb) + (l.km ? ' <small>' + nf(l.km) + ' km</small>' : '') + '</td><td class="n">' + nf(l.n) + '</td><td><small>' + l.cies.map(function (c) { return lienCie(c[0], c[1]) + ' ' + nf(c[2]); }).join(', ') + '</small></td><td><small>' + l.types.map(function (t) { return E(t[0]); }).join(', ') + '</small></td></tr>'; }).join('')
            + '</table></div><button type="button" class="cr72b" id="cr72tout">Voir les 100 lignes</button>' : '')
          + SRC + '<p class="note">Mis à jour chaque jour par le robot cargo.yml (données du ' + E(r.maj) + ' UTC).</p>';
        var dl = $('cr72dl');
        dl.innerHTML = (r.index_aeroports || []).slice(0, 400).map(function (a) { return '<option value="' + E(a[0]) + '">' + E(a[1] + ' – ' + a[2]) + '</option>'; }).join('') + r.compagnies.map(function (c) { return '<option value="' + E(c[0]) + '">' + E(c[1]) + '</option>'; }).join('');
        var go = function () { var c = trouver(r, $('cr72q').value); if (c) location.hash = '#cargo?' + c[0] + '=' + c[1]; else $('cr72pan').innerHTML = '<p class="note">Rien trouvé dans nos vols cargo pour « ' + E($('cr72q').value) + ' ».</p>'; };
        $('cr72go').onclick = go; $('cr72q').onkeydown = function (e) { if (e.key === 'Enter') go(); };
        var t = $('cr72tout'); if (t) t.onclick = function () { b.querySelectorAll('.cr72-plus').forEach(function (x) { x.hidden = false; }); t.remove(); };
        panneau();
      }).catch(function () { rendu = false; b.innerHTML = '<h3>Les vols cargo dans nos archives</h3><p class="note">Les données cargo ne sont pas encore disponibles (robot cargo.yml en cours de première construction).</p>'; });
    } else panneau();
  }
  function trouver(r, q) {
    var n = N(q).replace(/\b(cargo|cargos|fret|vols?|flotte|aeroport|de|du|la|le|a|en|des)\b/g, ' ').replace(/\s+/g, ' ').trim(), U = n.toUpperCase();
    if (!n) return null;
    var c = r.compagnies.filter(function (x) { return x[0] === U; })[0] || (r.index_aeroports || []).filter(function (x) { return x[0] === U || x[3] === U; }).map(function (x) { return ['ap', x[0]]; })[0];
    if (c) return c.length === 2 ? c : ['cie', c[0]];
    c = r.compagnies.filter(function (x) { var m = N(x[1]); return m === n || (' ' + m + ' ').indexOf(' ' + n + ' ') >= 0 || (n.length >= 4 && m.indexOf(n) === 0); })[0];
    if (c) return ['cie', c[0]];
    var a = (r.index_aeroports || []).filter(function (x) { var v = N(x[1]); return v === n || v.indexOf(n) === 0 || (n.length >= 4 && N(x[2]).indexOf(n) >= 0); })[0];
    return a ? ['ap', a[0]] : null;
  }
  // adresse directe #cargo?cie=FDX ou #cargo?ap=LGG : le routeur du site ne connaît que #cargo → on garde le paramètre et on revient à #cargo
  var PARAM = null;
  function adresse() {
    var m = /^#cargo[?&=\/](cie|ap)=([A-Za-z0-9]{3,4})$/.exec(location.hash || '');
    if (!m) return false;
    PARAM = [m[1].toLowerCase(), m[2].toUpperCase()];
    try { history.replaceState(null, '', '#cargo'); } catch (e) {}
    if (location.hash !== '#cargo') location.hash = '#cargo'; else window.dispatchEvent(new HashChangeEvent('hashchange'));
    return true;
  }
  function param() { return PARAM; }
  function panneau() {
    var p = param(), z = $('cr72pan'); if (!z) return;
    if (!p) { z.innerHTML = ''; return; }
    z.innerHTML = '<div class="cr72-pan"><p><span class="eco-spin"></span> Chargement…</p></div>';
    (p[0] === 'cie' ? ficheCie(p[1]) : ficheAp(p[1])).then(function (h) {
      z.innerHTML = '<div class="cr72-pan">' + h + '<p><button type="button" class="cr72b" id="cr72f">✕ Fermer</button></p></div>';
      $('cr72f').onclick = function () { PARAM = null; z.innerHTML = ''; };
      setTimeout(function () { z.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    }).catch(function () { z.innerHTML = '<div class="cr72-pan"><p class="note">Pas assez de vols cargo dans nos archives pour « ' + E(p[1]) + ' ».</p></div>'; });
  }
  function vue() { return (location.hash || '#accueil').slice(1).split(/[?&]/)[0]; }

  /* ---------------- fiche aéroport, fiche compagnie, fiche avion ---------------- */
  var tFi = 0;
  function fiches() {
    clearTimeout(tFi); tFi = setTimeout(function () {
      var ap = $('apRes');
      if (ap && ap.offsetParent && ap.querySelector('.eco-head') && !ap.querySelector('.cr72-ap')) {
        resume().then(function (r) {
          if (ap.querySelector('.cr72-ap')) return;
          var t = (($('apA') || {}).value || '') + ' ' + ap.textContent.slice(0, 600), set = {};
          r.fiches_aeroports.forEach(function (c) { set[c] = 1; });
          var oaci = {}; (r.index_aeroports || []).forEach(function (x) { if (x[3]) oaci[x[3]] = x[0]; });
          var m = t.toUpperCase().match(/\b[A-Z0-9]{3,4}\b/g) || [], code = null;
          for (var i = 0; i < m.length && !code; i++) code = set[m[i]] ? m[i] : (oaci[m[i]] || null);
          var d = document.createElement('div'); d.className = 'cr72-ap cr72';
          if (!code) { d.innerHTML = '<h3>Cargo</h3><p class="note">Pas assez de vols cargo dans nos archives pour cet aéroport (au moins 60 vols nécessaires). <a href="#cargo">Le cargo dans le monde →</a></p>'; ap.appendChild(d); return; }
          d.innerHTML = '<h3>Cargo</h3><p><span class="eco-spin"></span></p>'; ap.appendChild(d);
          ficheAp(code, true).then(function (h) { d.innerHTML = h; }).catch(function () { d.remove(); });
        }).catch(function () {});
      }
      var ci = $('ciRes');
      if (ci && ci.offsetParent && ci.querySelector('.eco-head') && !ci.querySelector('.cr72-ci')) {
        resume().then(function (r) {
          if (ci.querySelector('.cr72-ci')) return;
          var t = (($('ciA') || {}).value || '') + ' ' + ci.textContent.slice(0, 400), U = t.toUpperCase(), n = N(t), c = null;
          r.compagnies.forEach(function (x) { if (!c && (new RegExp('\\b' + x[0] + '\\b').test(U) || (N(x[1]).length > 4 && n.indexOf(N(x[1])) >= 0))) c = x; });
          if (!c) return;
          var d = document.createElement('div'); d.className = 'cr72-ci cr72'; d.innerHTML = '<p><span class="eco-spin"></span></p>'; ci.appendChild(d);
          ficheCie(c[0]).then(function (h) { d.innerHTML = h.replace('<h3>', '<h3>Vols cargo — '); }).catch(function () { d.remove(); });
        }).catch(function () {});
      }
      document.querySelectorAll('.cr-av').forEach(function (av) {
        var h = av.querySelector('.cr-av-h'); if (!h || av.querySelector('.cr72-av') || !R) return;
        var m = (h.textContent.toUpperCase().match(/\b[A-Z0-9]{1,3}-?[A-Z0-9]{2,6}\b/g) || []).filter(function (x) { return R.i[x]; })[0];
        if (!m) return;
        styles();
        var d = document.createElement('p'); d.className = 'cr72-av'; d.innerHTML = '<span class="cr72-tag">📦 Avion-cargo</span> ' + E(m) + ' fait des vols cargo (version cargo dans sa fiche ou vols d’une compagnie cargo dans nos archives). <a href="#cargo">Le cargo dans nos archives →</a>';
        h.after(d);
      });
    }, 300);
  }

  /* ---------------- recherche universelle ---------------- */
  var RX = /\b(cargo|cargos|fret|freighter|tout cargo|avions? cargos?|vols? cargos?|express|747 ?8 ?f|747f|777 ?f|777f|md ?11 ?f?|767 ?f|a330 ?p2f|a350 ?f|a300 ?f|p2f|bcf|fedex|ups|dhl|cargolux|atlas air|kalitta|aerologic|silk ?way|sf airlines|nippon cargo|lufthansa cargo|china cargo|cargojet|amerijet|asl airlines|air hong kong|mng)\b/;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var jet = 0, mt = 0;
  function recherche() {
    var g = $('gRes'), q = question(), n = N(q), b = $('cr72r');
    if (!g || q.length < 3 || !RX.test(n)) { if (b) b.remove(); return; }
    var k = ++jet;
    resume().then(function (r) {
      if (k !== jet) return;
      styles(); b = $('cr72r'); if (!b) { b = document.createElement('div'); b.id = 'cr72r'; }
      if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
      var fam = null, nn = n.replace(/\s/g, '');
      r.gros_porteurs.forEach(function (x) { var f = N(x[0]).replace(/\s/g, ''); if (!fam && (nn.indexOf(f) >= 0 || nn.indexOf(f.replace(/f$/, '') + 'f') >= 0)) fam = x; });
      if (!fam && /md11/.test(nn)) fam = r.gros_porteurs.filter(function (x) { return x[0] === 'MD-11F'; })[0];
      var c = trouver(r, q.replace(/\b(747|777|767|md ?11|a3[0-5]0)[- ]?[0-9]*f\b/ig, ''));
      if (fam && !c) {
        b.innerHTML = '<h3 style="margin-top:0">' + E(fam[0]) + ' dans nos vols cargo</h3><p><b>' + nf(fam[1]) + '</b> vols de ' + E(fam[0]) + ' en 12 mois dans nos archives. Principales compagnies : ' + ((r.gros_porteurs_cies || {})[fam[0]] || []).slice(0, 6).map(function (x) { return lienCie(x[0], x[1]) + ' ' + nf(x[2]); }).join(', ') + '.</p><p><a href="#cargo">Avions-cargos et gros porteurs →</a></p>';
        return;
      }
      if (c) {
        b.innerHTML = '<p><span class="eco-spin"></span></p>';
        (c[0] === 'cie' ? ficheCie(c[1]) : ficheAp(c[1], true)).then(function (h) {
          if (k !== jet) return;
          var tmp = document.createElement('div'); tmp.innerHTML = h;
          var kk = tmp.querySelector('.cr72-k'), t = tmp.querySelector('h3');
          b.innerHTML = (t ? t.outerHTML.replace('<h3', '<h3 style="margin-top:0"') : '') + (kk ? kk.outerHTML : '') + '<p><a href="#cargo?' + c[0] + '=' + E(c[1]) + '">' + (c[0] === 'cie' ? 'Flotte, hubs, lignes et évolution →' : 'Vols cargo par jour, compagnies, gros porteurs →') + '</a></p>';
          b.classList.add('cr72'); b.style.padding = '12px 14px';
        }).catch(function () { b.remove(); });
        return;
      }
      b.innerHTML = '<h3 style="margin-top:0">Les vols cargo dans nos archives</h3><p><b>' + nf(r.vols_12_mois) + '</b> vols cargo en 12 mois. Premier aéroport en nombre de vols : ' + E(r.aeroports[0].ville + ' (' + r.aeroports[0].code + ')') + ' ; première compagnie : ' + E(r.compagnies[0][1]) + '.</p><p><a href="#cargo">Avions-cargos et fret aérien →</a></p>';
    }).catch(function () {});
  }

  function demarrer() {
    var surVue = function () { if (vue() === 'cargo') rendre(); };
    if (!adresse()) surVue();
    window.addEventListener('hashchange', function () { if (adresse()) return; surVue(); fiches(); });
    var sec = document.querySelector('section[data-view="cargo"]');
    if (sec) new MutationObserver(function () { if (sec.offsetParent) rendre(); }).observe(sec, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    new MutationObserver(function (M) {
      for (var i = 0; i < M.length; i++) { var t = M[i].target; if (t.nodeType === 1 && t.closest && !t.closest('.cr72,.cr72-av') && t.closest('#apRes,#ciRes,.cr-av,section[data-view="avion"]')) { fiches(); return; } }
    }).observe(document.body, { childList: true, subtree: true });
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 400); }); });
    var g = $('gRes'); if (g) new MutationObserver(function () { clearTimeout(mt); mt = setTimeout(recherche, 150); }).observe(g, { childList: true });
    charger().then(fiches);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
