/* Cotes & Routes — site-v78 (30/12/2026, séance « Trafic en direct comme Flightradar » n° 4 : destinations par pays et par ville).
   Demande de Pablo (30/12) : sur chaque fiche aéroport, destinations intérieures et internationales, rangées par pays (les pays rattachés,
   Martinique, Guadeloupe, Réunion…, comptés à part et signalés « outre-mer ») ; une fiche « ville » (#ville=paris) qui regroupe tous les
   aéroports commerciaux d'une même ville (Paris : CDG, ORY, BVA ; Londres : LHR, LGW, STN, LTN, LCY, SEN…), destinations différentes sans
   double compte, rangées par pays, avec l'aéroport de la ville qui dessert chacune et la part de chaque aéroport.
   - Fiche aéroport (#a75 de site-v75) : section « 🌍 Destinations par pays » juste après « Aéroports et pays desservis », lien
     « 🏙️ Tous les aéroports de Paris → ».
   - Page #ville (liste des villes) et #ville=<nom> (fiche d'une ville).
   - Recherche universelle : « Paris destinations », « aéroports de Londres », « destinations New York ».
   - Carte en direct (#direct) : bouton « 🌬️ Vents en altitude » (Open-Meteo, gratuit, sans clé : 36 flèches sur la zone visible, 5 niveaux).
   - Carte en direct : filtre « Départ ou arrivée : CDG, ou ligne CDG-NCE » (base ouverte des routes d'ADSB.lol, par lots, seulement quand le filtre est rempli).
   - Page #gros-porteurs : « 📅 Records des jours passés » (branche aeroports-jours/records/) et « 🗺️ Carte des A380 du jour » (records.json → a380_vols, Leaflet + OpenStreetMap chargés à la demande).
   Données : data/aeroports/ap/<IATA>.json (dest_tout), data/villes/ (robot aeroports-fiches.yml → outils/villes.py ; regroupement :
   data/villes/groupes.json corrigé à la main, puis Wikidata P931, CC0). Aucune donnée de Flightradar24. */
(function () {
  'use strict';
  if (window.CR78) return;
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { if (x == null || isNaN(x)) return '—'; return Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d == null ? 0 : d }); }
  function vj(x) { return nf(x, x < 10 ? 1 : 0); }
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).catch(function (e) { delete C[u]; throw e; }); }
  function Jo(u) { return J(u).catch(function () { return null; }); }
  var DN = null; try { DN = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch (e) {}
  function pays(iso) { try { return DN && iso && iso !== '?' ? DN.of(iso) : (iso === '?' ? 'Pays inconnu' : iso); } catch (e) { return iso || ''; } }
  function drap(iso) { return iso && /^[A-Z]{2}$/.test(iso) ? String.fromCodePoint(127397 + iso.charCodeAt(0), 127397 + iso.charCodeAt(1)) : ''; }
  function court(v) { return String(v || '').split(/[(,\/]/)[0].trim(); }
  function duree(m) { return m ? (m >= 60 ? Math.floor(m / 60) + ' h ' + ('0' + m % 60).slice(-2) : m + ' min') : '—'; }
  var B = 'data/villes/', NOMS = {};
  /* nom lisible d'un aéroport (« Marseille Provence » plutôt que la commune « Marignane ») d'après data/airports.json (OurAirports) */
  function noms() { return Jo('data/airports.json').then(function (d) { ((d || {}).airports || []).forEach(function (x) { NOMS[x[0]] = x[2]; }); }); }
  function nomAp(code, ville) {
    var n = String(NOMS[code] || '').replace(/\b(International|Intl\.?|Airport|Airfield|Aéroport|Aeroport|Aeroporto|Aeropuerto|Flughafen|Lufthavn|Regional|Municipal|Intercontinental)\b/gi, '').replace(/\s*[-–,]\s*$/, '').replace(/\s{2,}/g, ' ').trim();
    var v = court(ville); if (!n) return [v || code, ''];
    return [n, v && N(n).indexOf(N(v).split(' ')[0]) < 0 ? v : ''];
  }
  function lienAp(code, ville) { var x = nomAp(code, ville); return '<a href="#aeroport=' + E(code) + '">' + E(x[0]) + '</a> <small>' + E(code) + (x[1] ? ' · ' + E(x[1]) : '') + '</small>'; }
  /* territoires rattachés (comme outils/villes.py) */
  var SOUV = { FR: 'GP MQ GF RE YT PM BL MF NC PF WF TF', US: 'PR VI GU AS MP UM', GB: 'GI BM KY VG TC AI MS FK SH IO GG JE IM', NL: 'AW CW SX BQ', DK: 'GL FO', NO: 'SJ', AU: 'CX CC NF', NZ: 'CK NU' }, ETAT = {};
  Object.keys(SOUV).forEach(function (k) { SOUV[k].split(' ').forEach(function (t) { ETAT[t] = k; }); });
  function etat(p) { return ETAT[p] || p; }
  function cat(a, b) { if (!a || !b) return 'i'; if (a === b) return 'd'; return etat(a) === etat(b) ? 'o' : 'i'; }
  function etiqOM(p) { return ETAT[p] ? '<span class="v78-om">outre-mer · ' + E(pays(ETAT[p])) + '</span>' : ''; }

  function styles() {
    if ($('cr78css')) return;
    var s = document.createElement('style'); s.id = 'cr78css';
    s.textContent = '.v78{max-width:100%;min-width:0;box-sizing:border-box}.v78-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:10px 0}.v78-k div{background:var(--bg,#fff);border:1px solid var(--line,#C2CED8);border-radius:12px;padding:8px 10px}.v78-k b{display:block;font-size:1.25rem}.v78-k span{font-size:.84rem;opacity:.85}' +
      '.v78 details.v78-p{border:1px solid var(--line,#C2CED8);border-radius:12px;margin:6px 0;background:var(--bg,#fff)}.v78 details.v78-p>summary{cursor:pointer;padding:10px 12px;font-weight:700;list-style:none;min-height:24px;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}.v78 details.v78-p>summary::-webkit-details-marker{display:none}' +
      '.v78 details.v78-p>summary small{font-weight:400;opacity:.8;margin-left:auto}.v78-l{padding:0 12px 10px;margin:0;list-style:none}.v78-l li{padding:6px 0;border-bottom:1px solid var(--line,#C2CED8);display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline}.v78-l li:last-child{border-bottom:0}.v78-l li a{font-weight:600}.v78-l li .v78-n{margin-left:auto;white-space:nowrap}' +
      '.v78-om{display:inline-block;font-size:.74rem;font-weight:700;padding:1px 8px;border-radius:99px;background:#7A5AE0;color:#fff}.v78-ch{display:inline-block;font-size:.78rem;padding:1px 7px;border-radius:99px;border:1px solid var(--line,#C2CED8);margin:1px 2px 1px 0;white-space:nowrap}' +
      '.v78-bar{height:8px;border-radius:4px;background:#1B6FD1;display:block;min-width:2px}.v78 table{border-collapse:collapse;width:100%;font-size:.9rem}.v78 td,.v78 th{padding:5px 6px;border-bottom:1px solid var(--line,#C2CED8);text-align:left;vertical-align:top}.v78 td.n,.v78 th.n{text-align:right;white-space:nowrap}' +
      '.v78-note{font-size:.82rem;opacity:.78;margin:6px 0}.v78-b{display:inline-flex;align-items:center;min-height:40px;padding:6px 14px;border-radius:99px;border:1px solid #1B6FD1;font-weight:700;text-decoration:none;margin:4px 6px 4px 0}' +
      '.v78-q{width:100%;margin:6px 0;padding:9px;border-radius:10px;border:1px solid var(--line,#C2CED8);box-sizing:border-box;font:inherit}.v78-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px}.v78-grid a{display:block;border:1px solid var(--line,#C2CED8);border-radius:12px;padding:10px;text-decoration:none;color:inherit;background:var(--bg,#fff)}.v78-grid a b{display:block}.v78-grid a small{opacity:.8}' +
      '.v78-t{overflow-x:auto;max-width:100%}.v78 td small{word-break:break-word}.v78-l li{min-width:0;word-break:break-word}#vl78r{border:2px solid #1B6FD1;border-radius:14px;padding:12px;margin:10px 0;background:var(--surface,#F6F8FA)}@media (max-width:520px){.v78 td,.v78 th{padding:4px;font-size:.84rem}}';
    document.head.appendChild(s);
  }

  /* ---------- destinations rangées par pays (commun à la fiche aéroport et à la fiche ville) ---------- */
  /* L = [[code, ville, pays, vols/jour, cat, par]] ; par = [[aéroport de la ville, vols/jour, durée]] (ville seulement) */
  function parPays(L, avecPar) {
    var P = {};
    L.forEach(function (x) { var p = x[2] || '?'; (P[p] = P[p] || { p: p, n: 0, v: 0, L: [], c: x[4] }); P[p].n++; P[p].v += x[3]; P[p].L.push(x); });
    var K = Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return b.n - a.n || b.v - a.v; });
    return K.map(function (g, i) {
      return '<details class="v78-p" data-q="' + E(N(pays(g.p) + ' ' + g.L.map(function (x) { return x[0] + ' ' + x[1]; }).join(' '))) + '"' + (i === 0 && K.length < 4 ? ' open' : '') + '><summary>' + drap(g.p) + ' ' + E(pays(g.p)) + ' ' + (g.c === 'o' ? etiqOM(g.p) || '<span class="v78-om">outre-mer</span>' : '') +
        (g.c === 'd' ? '<span class="v78-ch">intérieur</span>' : '') + '<small>' + g.n + ' aéroport' + (g.n > 1 ? 's' : '') + ' · ' + vj(g.v) + ' vols / jour</small></summary><ul class="v78-l">' +
        g.L.map(function (x) {
          return '<li><span>' + lienAp(x[0], x[1]) + '</span>' +
            (avecPar ? '<span>' + x[5].map(function (a) { return '<span class="v78-ch">' + E(a[0]) + ' ' + vj(a[1]) + '</span>'; }).join('') + '</span>' : (x[6] ? '<small>' + duree(x[6]) + '</small>' : '')) +
            '<span class="v78-n"><b>' + vj(x[3]) + '</b> / jour</span></li>';
        }).join('') + '</ul></details>';
    }).join('');
  }
  function cartes(n, d, o, i, np) {
    return '<div class="v78-k"><div><b>' + nf(n) + '</b><span>destinations différentes · ' + nf(np) + ' pays</span></div>' +
      '<div><b>' + nf(d[0]) + '</b><span>intérieures · ' + vj(d[1]) + ' vols / jour</span></div>' +
      (o[0] ? '<div><b>' + nf(o[0]) + '</b><span>outre-mer · ' + vj(o[1]) + ' vols / jour</span></div>' : '') +
      '<div><b>' + nf(i[0]) + '</b><span>internationales · ' + vj(i[1]) + ' vols / jour</span></div></div>';
  }
  function filtre(box, inp) {
    inp.addEventListener('input', function () {
      var q = N(inp.value);
      box.querySelectorAll('details.v78-p').forEach(function (d) {
        var ok = !q || d.dataset.q.indexOf(q) >= 0; d.hidden = !ok; if (q && ok) d.open = true;
        d.querySelectorAll('li').forEach(function (li) { li.hidden = !!q && N(li.textContent).indexOf(q) < 0 && N(d.querySelector('summary').textContent).indexOf(q) < 0; });
      });
    });
  }

  /* ---------- fiche aéroport ---------- */
  function ficheAp() {
    var a = $('a75'); if (!a || !a.dataset.code || a.dataset.v78 === a.dataset.code) return;
    var dst = $('a75-dest'); if (!dst) return;
    var code = a.dataset.code; a.dataset.v78 = code;
    Promise.all([Jo('data/aeroports/ap/' + code + '.json'), Jo(B + 'index.json'), noms()]).then(function (r) {
      var F = r[0], I = r[1]; if (!a.isConnected || a.dataset.code !== code) return;
      styles();
      var top = a.querySelector('.a75-top'), sl = I && I.ap && I.ap[code], V = sl && (I.villes || []).filter(function (x) { return x[0] === sl; })[0];
      if (V && top && !top.querySelector('.v78-lv')) {
        var p = document.createElement('p'); p.className = 'v78-lv'; p.style.margin = '8px 0 0';
        p.innerHTML = '<a class="v78-b" href="#ville=' + E(sl) + '">🏙️ Tous les aéroports de ' + E(court(V[1])) + ' → <small style="font-weight:400;margin-left:6px">' + V[3].join(', ') + ' · ' + nf(V[5]) + ' destinations</small></a>';
        top.appendChild(p);
      }
      if (!F || $('a78-pays')) return;
      var D = F.dest_tout || F.destinations || [], me = F.pays, L = D.map(function (x) { return [x[0], x[1], x[2], x[5], cat(me, x[2]), null, x[6]]; });
      var S = { d: [0, 0], o: [0, 0], i: [0, 0] }, np = {};
      L.forEach(function (x) { S[x[4]][0]++; S[x[4]][1] += x[3]; np[x[2] || '?'] = 1; });
      var partiel = !F.dest_tout && F.r30 && F.r30.destinations > D.length;
      var det = document.createElement('details'); det.id = 'a78-pays';
      det.innerHTML = '<summary>🌍 Destinations par pays <small>' + nf(S.d[0]) + ' intérieures · ' + (S.o[0] ? nf(S.o[0]) + ' outre-mer · ' : '') + nf(S.i[0]) + ' internationales</small></summary><div class="a75-in v78">' +
        cartes(L.length, S.d, S.o, S.i, Object.keys(np).length) +
        (partiel ? '<p class="v78-note">⏳ Les ' + nf(D.length) + ' premières destinations seulement (sur ' + nf(F.r30.destinations) + ') : la liste complète arrive au prochain passage du robot.</p>' : '') +
        '<input type="search" class="v78-q" placeholder="Filtrer : pays, ville, code…" aria-label="Filtrer les destinations par pays">' + parPays(L, false) +
        '<p class="v78-note">Pays triés par nombre d’aéroports desservis. Vols / jour = décollages + atterrissages vers et depuis chaque destination, moyenne des 30 derniers jours (nos archives ADS-B : un vol mal capté n’est pas compté). « Outre-mer » : territoire rattaché à un autre État (Martinique, Guadeloupe, Réunion, Porto Rico, Groenland…), compté à part.' +
        (V ? ' <a href="#ville=' + E(sl) + '">Toutes les destinations de ' + E(court(V[1])) + ', tous aéroports confondus →</a>' : '') + '</p></div>';
      dst.parentNode.insertBefore(det, dst.nextSibling);
      filtre(det, det.querySelector('.v78-q'));
      var som = a.querySelector('.a75-som a[data-a75s="dest"]');
      if (som && !a.querySelector('.a75-som a[href="#a78-pays"]')) {
        var l = document.createElement('a'); l.href = '#a78-pays'; l.textContent = '🌍 Par pays'; som.parentNode.insertBefore(l, som.nextSibling);
        if (V) { var l2 = document.createElement('a'); l2.href = '#ville=' + sl; l2.textContent = '🏙️ ' + court(V[1]); l.parentNode.insertBefore(l2, l.nextSibling); }
      }
    });
  }
  document.addEventListener('click', function (e) { // « Toutes les villes » : l'adresse reste #ville, la page doit quand même changer
    var a = e.target.closest && e.target.closest('a[href="#ville"]'); if (!a) return;
    VS = ''; setTimeout(page, 60);
  }, true);
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#a78-pays"]'); if (!a) return;
    e.preventDefault(); var d = $('a78-pays'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }, true);

  /* ---------- page #ville et #ville=<nom> ---------- */
  var VS = '';
  function adresse() {
    var m = /^#ville[=\/?](?:v=)?([a-z0-9-]+)$/i.exec(location.hash || '');
    if (!m) return false;
    VS = m[1].toLowerCase();
    try { history.replaceState(null, '', '#ville'); } catch (e) {}
    if (typeof window.show === 'function') { try { window.show('ville'); } catch (e) {} }
    if (location.hash !== '#ville') location.hash = '#ville';
    setTimeout(page, 30);
    return true;
  }
  function page() {
    var box = $('vl78'); if (!box) return;
    var s = document.querySelector('section[data-view="ville"]'); if (s && !s.classList.contains('on')) return;
    styles(); box.className = 'v78';
    var k = VS;
    if (box.dataset.v === k && box.dataset.ok) return;
    box.dataset.v = k; box.dataset.ok = '';
    J(B + 'index.json').then(function (I) {
      if (box.dataset.v !== k) return;
      if (!k) { box.innerHTML = liste(I); box.dataset.ok = '1'; var q = box.querySelector('.v78-q'); if (q) q.addEventListener('input', function () { var n = N(q.value); box.querySelectorAll('.v78-grid a').forEach(function (a) { a.hidden = !!n && a.dataset.q.indexOf(n) < 0; }); }); return; }
      var V = (I.villes || []).filter(function (x) { return x[0] === k; })[0];
      if (!V) { box.innerHTML = '<p>Ville inconnue : « ' + E(k) + ' ». Seules les villes à plusieurs aéroports commerciaux ont une fiche.</p>' + liste(I); box.dataset.ok = '1'; return; }
      box.innerHTML = '<p class="v78-note">Chargement de ' + E(V[1]) + '…</p>';
      return Promise.all([J(B + 'v/' + k + '.json'), noms()]).then(function (rr) { var d = rr[0]; if (box.dataset.v !== k) return; box.innerHTML = fiche(d); box.dataset.ok = '1'; filtre(box, box.querySelector('.v78-q')); try { document.title = '🏙️ ' + d.nom + ' : destinations – Cotes & Routes'; } catch (e) {} });
    }).catch(function () { box.innerHTML = '<p>Les destinations par ville ne sont pas encore calculées (robot « Fiches aéroport » : chaque jour). Réessayez plus tard.</p>'; });
  }
  function liste(I) {
    return '<input type="search" class="v78-q" placeholder="Chercher une ville : Paris, Londres, Tokyo…" aria-label="Chercher une ville"><div class="v78-grid">' + (I.villes || []).map(function (x) {
      return '<a href="#ville=' + E(x[0]) + '" data-q="' + E(N(x[1] + ' ' + (x[8] || []).join(' ') + ' ' + x[3].join(' ') + ' ' + pays(x[2]))) + '"><b>' + drap(x[2]) + ' ' + E(x[1]) + '</b><small>' + E(x[3].join(' · ')) + '</small><br>' + nf(x[5]) + ' destinations · ' + nf(x[6]) + ' internationales · ' + nf(x[7]) + ' pays</a>';
    }).join('') + '</div><p class="v78-note">' + E(I.source) + ' Mise à jour ' + E(I.maj) + ' UTC.</p>';
  }
  function fiche(d) {
    var A = d.aeroports, mx = Math.max.apply(null, A.map(function (a) { return a.part; }));
    var h = '<h3 style="margin:4px 0">' + drap(d.pays) + ' ' + E(d.nom) + ' : tous ses aéroports</h3><p style="margin:0 0 6px">' + A.map(function (a) { return '<a href="#aeroport=' + E(a.code) + '"><b>' + E(a.code) + '</b></a>'; }).join(' · ') + ' — ' + nf(d.par_jour) + ' mouvements par jour au total.</p>' +
      cartes(d.n_dest, d.interieur, d.outremer, d.international, d.pays_desservis.length);
    h += '<h4>Part de chaque aéroport</h4><div class="v78-t"><table><tr><th>Aéroport</th><th class="n">Mvts / j</th><th style="width:28%">Part</th><th class="n">Dest.</th><th class="n">Lui seul</th></tr>' + A.map(function (a) {
      return '<tr><td><a href="#aeroport=' + E(a.code) + '"><b>' + E(a.code) + '</b></a><br><small>' + E(nomAp(a.code, '')[0] || a.nom) + '</small></td><td class="n">' + nf(a.par_jour) + '</td><td><span class="v78-bar" style="width:' + Math.max(1, 100 * a.part / (mx || 1)).toFixed(1) + '%"></span><small>' + nf(a.part, 1) + ' %</small></td><td class="n">' + nf(a.destinations) + '</td><td class="n">' + nf(a.seul) + '</td></tr>';
    }).join('') + '</table></div><p class="v78-note">Mvts / j : décollages + atterrissages par jour ; Dest. : destinations ; « Lui seul » : destinations desservies par cet aéroport et par aucun autre de la ville.</p>';
    var L = d.destinations;
    h += '<h4>Destinations rangées par pays</h4><input type="search" class="v78-q" placeholder="Filtrer : pays, ville, code…" aria-label="Filtrer les destinations">' + parPays(L, true);
    var top = L.slice(0, 15);
    h += '<h4>Les 15 destinations les plus desservies</h4><div class="v78-t"><table><tr><th>Destination</th><th class="n">Vols / jour</th><th>Depuis</th></tr>' + top.map(function (x) {
      return '<tr><td>' + drap(x[2]) + ' ' + lienAp(x[0], x[1]) + '</td><td class="n"><b>' + vj(x[3]) + '</b></td><td>' + x[5].map(function (a) { return '<span class="v78-ch">' + E(a[0]) + ' ' + vj(a[1]) + '</span>'; }).join('') + '</td></tr>';
    }).join('') + '</table></div>';
    h += '<p class="v78-note">Destinations DIFFÉRENTES : un aéroport desservi depuis plusieurs aéroports de la ville ne compte qu’une fois ; les vols entre aéroports de la même ville sont écartés. Vols / jour = décollages + atterrissages, moyenne des ' + nf(d.jours) + ' derniers jours. ' + E(d.source) + ' Dernière journée : ' + E(d.dernier_jour) + ' · mise à jour ' + E(d.maj) + ' UTC.</p><p><a href="#ville">Toutes les villes à plusieurs aéroports →</a></p>';
    return h;
  }

  /* ---------- recherche universelle ---------- */
  var RX = /\b(destinations?|aeroports|airports|ville|villes|desservies?|ou aller|depart de)\b/;
  function question() { var q = ''; ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  var jet = 0, mt = 0;
  function recherche() {
    var g = $('gRes'), q = question(), b = $('vl78r'), n = ' ' + N(q) + ' ';
    if (!g || q.length < 5 || !RX.test(n)) { if (b) b.remove(); return; }
    var k = ++jet;
    J(B + 'index.json').then(function (I) {
      if (k !== jet) return;
      var best = null, lg = 0;
      (I.villes || []).forEach(function (x) { [x[0].replace(/-/g, ' '), N(x[1])].concat(x[8] || []).forEach(function (a) { a = N(a); if (a.length >= 2 && n.indexOf(' ' + a + ' ') >= 0 && a.length > lg) { lg = a.length; best = x; } }); });
      b = $('vl78r');
      if (!best) { if (b) b.remove(); return; }
      styles();
      if (!b) { b = document.createElement('div'); b.id = 'vl78r'; b.className = 'v78'; }
      if (b.nextElementSibling !== g) g.parentNode.insertBefore(b, g);
      b.innerHTML = '<h3 style="margin:0 0 4px">🏙️ ' + drap(best[2]) + ' ' + E(best[1]) + ' : ' + nf(best[5]) + ' destinations</h3><p style="margin:0">' + nf(best[6]) + ' internationales · ' + nf(best[7]) + ' pays · aéroports ' + best[3].map(function (c) { return '<a href="#aeroport=' + E(c) + '">' + E(c) + '</a>'; }).join(', ') + '</p>' +
        '<p style="margin:6px 0 0"><a class="v78-b" href="#ville=' + E(best[0]) + '">Toutes les destinations de ' + E(court(best[1])) + ' →</a></p>';
    }).catch(function () {});
  }

  /* ---------- carte des A380 du jour (Battre Flightradar : records) : page #gros-porteurs ---------- */
  var pL = null, MAP = null;
  function charge(js, css) {
    return new Promise(function (ok, ko) {
      if (css) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; document.head.appendChild(l); }
      var sc = document.createElement('script'); sc.src = js; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc);
    });
  }
  function leaflet() { return window.L && L.map ? Promise.resolve() : (pL = pL || charge('https://unpkg.com/leaflet@1.9.4/dist/leaflet.js', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css').catch(function (e) { pL = null; throw e; })); }
  function arc(a, b) {
    var r = Math.PI / 180, la1 = a[0] * r, lo1 = a[1] * r, la2 = b[0] * r, lo2 = b[1] * r, P = [];
    var d = 2 * Math.asin(Math.sqrt(Math.pow(Math.sin((la2 - la1) / 2), 2) + Math.cos(la1) * Math.cos(la2) * Math.pow(Math.sin((lo2 - lo1) / 2), 2)));
    if (!d) return [a, b];
    for (var i = 0; i <= 32; i++) {
      var f = i / 32, A = Math.sin((1 - f) * d) / Math.sin(d), Bb = Math.sin(f * d) / Math.sin(d);
      var x = A * Math.cos(la1) * Math.cos(lo1) + Bb * Math.cos(la2) * Math.cos(lo2), y = A * Math.cos(la1) * Math.sin(lo1) + Bb * Math.cos(la2) * Math.sin(lo2), z = A * Math.sin(la1) + Bb * Math.sin(la2);
      P.push([Math.atan2(z, Math.sqrt(x * x + y * y)) / r, Math.atan2(y, x) / r]);
    }
    for (var k = 1; k < P.length; k++) { while (P[k][1] - P[k - 1][1] > 180) P[k][1] -= 360; while (P[k][1] - P[k - 1][1] < -180) P[k][1] += 360; }
    return P;
  }
  function blocA380() {
    var gp = $('gp75'); if (!gp || $('a78a380')) return;
    styles();
    var d = document.createElement('div'); d.id = 'a78a380'; d.className = 'v78';
    d.innerHTML = '<h3 style="margin:22px 0 4px">🗺️ Carte des A380 du jour</h3><p class="v78-note" style="opacity:1">Tous les vols d’Airbus A380 de la dernière journée complète de nos archives : trajets entre les deux aéroports reconnus et aéroports touchés.</p><button type="button" class="v78-b" id="a78a380b" style="background:transparent;color:inherit;cursor:pointer;font:inherit;font-weight:700">Afficher la carte des A380</button><div id="a78a380m"></div>';
    gp.parentNode.insertBefore(d, gp.nextSibling);
    $('a78a380b').onclick = function () { this.remove(); carteA380(); };
    blocArchives();
  }
  function carteA380() {
    var mz = $('a78a380m'); if (!mz) return;
    mz.innerHTML = '<p class="v78-note">Chargement…</p>';
    Promise.all([J('data/aeroports/records.json'), J('data/direct/aeroports.json'), leaflet()]).then(function (r) {
      var R = r[0], A = r[1], V = R.a380_vols || [], comp = 0, AP = {}, LG = {};
      function pos(c) { var x = A[c]; return x && x[3] != null ? [x[3], x[4]] : null; }
      V.forEach(function (v) {
        [v[2], v[3]].forEach(function (c) { if (c && pos(c)) AP[c] = (AP[c] || 0) + 1; });
        if (v[2] && v[3] && pos(v[2]) && pos(v[3]) && v[2] !== v[3]) { comp++; var k = [v[2], v[3]].sort().join('-'); (LG[k] = LG[k] || []).push(v); }
      });
      var K = Object.keys(AP).sort(function (a, b) { return AP[b] - AP[a]; });
      mz.innerHTML = '<p><b>' + nf(R.a380) + '</b> vols d’A380 le ' + E(R.jour) + ' · <b>' + nf(K.length) + '</b> aéroports touchés · ' + nf(comp) + ' trajets complets (départ et arrivée reconnus).</p><div id="a78a380c" style="height:420px;border-radius:12px;border:1px solid var(--line,#C2CED8)"></div>' +
        '<p class="v78-note">Aéroports les plus touchés : ' + K.slice(0, 8).map(function (c) { return '<a href="#aeroport=' + E(c) + '">' + E(court((A[c] || [])[1]) || c) + '</a> ' + AP[c]; }).join(' · ') + '. Un vol dont le départ ou l’arrivée n’a pas été capté n’a qu’un point. Source : archives Cotes & Routes (ADSB.lol, ODbL 1.0) ; fond de carte © contributeurs OpenStreetMap.</p>';
      var el = $('a78a380c'); if (MAP) { try { MAP.remove(); } catch (e) {} }
      MAP = L.map(el, { worldCopyJump: true, minZoom: 1 }).setView([30, 40], 2);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 9, attribution: '© contributeurs OpenStreetMap' }).addTo(MAP);
      Object.keys(LG).forEach(function (k) {
        var c = k.split('-'), L1 = LG[k];
        L.polyline(arc(pos(c[0]), pos(c[1])), { color: '#7A5AE0', weight: 1.5 + Math.min(L1.length, 6), opacity: .7 })
          .bindPopup('<b>' + E(court(A[c[0]][1])) + ' ↔ ' + E(court(A[c[1]][1])) + '</b><br>' + L1.length + ' vol' + (L1.length > 1 ? 's' : '') + ' : ' + L1.slice(0, 6).map(function (v) { return E(v[0]) + (v[1] ? ' (' + E(v[1]) + ')' : ''); }).join(', ')).addTo(MAP);
      });
      K.forEach(function (c) {
        L.circleMarker(pos(c), { radius: 3 + Math.min(12, Math.sqrt(AP[c]) * 1.6), color: '#C2187A', weight: 1, fillOpacity: .75 })
          .bindPopup('<b>' + E(court(A[c][1])) + '</b> (' + E(c) + ')<br>' + AP[c] + ' vol' + (AP[c] > 1 ? 's' : '') + ' d’A380<br><a href="#aeroport=' + E(c) + '">Fiche de l’aéroport</a>').addTo(MAP);
      });
      setTimeout(function () { try { MAP.invalidateSize(); } catch (e) {} }, 200);
    }).catch(function (e) { if (window.console) console.warn('carte des A380', e); mz.innerHTML = '<p class="v78-note">La carte n’a pas pu être chargée (réseau).</p>'; });
  }

  /* ---------- archives des records (un jour passé) : page #gros-porteurs ---------- */
  var RAW = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/aeroports-jours/records/';
  function blocArchives() {
    var ap = $('a78a380'); if (!ap || $('a78rec')) return;
    var d = document.createElement('div'); d.id = 'a78rec'; d.className = 'v78';
    d.innerHTML = '<h3 style="margin:22px 0 4px">📅 Records des jours passés</h3><div id="a78recl"><p class="v78-note">Chargement…</p></div><div id="a78recj"></div>';
    ap.parentNode.insertBefore(d, ap.nextSibling);
    J(RAW + 'index.json').then(function (I) {
      var L = (I.jours || []).slice().reverse();
      if (!L.length) throw 0;
      $('a78recl').innerHTML = '<div class="v78-t"><table><tr><th>Jour</th><th class="n">Vols</th><th class="n">Gros porteurs</th><th class="n">A380</th><th>Vol le plus long</th></tr>' + L.map(function (x) {
        return '<tr><td><a href="#gros-porteurs" data-a78j="' + E(x[0]) + '">' + E(x[0].slice(8, 10) + '/' + x[0].slice(5, 7) + '/' + x[0].slice(0, 4)) + '</a></td><td class="n">' + nf(x[1]) + '</td><td class="n">' + nf(x[2]) + '</td><td class="n">' + nf(x[3]) + '</td><td>' + (x[4] ? E(x[4]) + ' <small>' + E(x[6]) + ' → ' + E(x[7]) + ' · ' + nf(x[5]) + ' km</small>' : '—') + '</td></tr>';
      }).join('') + '</table></div><p class="v78-note">Touchez un jour pour tous ses records. Archives gardées jour après jour (branche « aeroports-jours » du dépôt, dossier records/). Vols = vols civils de nos archives ADS-B ce jour-là.</p>';
    }).catch(function () { $('a78recl').innerHTML = '<p class="v78-note">Les archives des records se remplissent à chaque passage du robot « Fiches aéroport » (60 derniers jours).</p>'; });
  }
  function jourRec(j) {
    var box = $('a78recj'); if (!box) return;
    box.innerHTML = '<p class="v78-note">Chargement du ' + E(j) + '…</p>';
    J(RAW + j + '.json').then(function (R) {
      var C = {}; (R.a380_vols || []).forEach(function (v) { var p = String(v[0] || '').slice(0, 3); if (/^[A-Z]{3}$/.test(p)) C[p] = (C[p] || 0) + 1; });
      var K = Object.keys(C).sort(function (a, b) { return C[b] - C[a]; });
      box.innerHTML = '<div style="border:1px solid var(--line,#C2CED8);border-radius:14px;padding:12px;margin:10px 0;background:var(--surface,#F6F8FA)"><h4 style="margin:0 0 6px">🏅 Records du ' + E(j.slice(8, 10) + '/' + j.slice(5, 7) + '/' + j.slice(0, 4)) + '</h4>' +
        '<div class="v78-k"><div><b>' + nf(R.vols) + '</b><span>vols civils</span></div><div><b>' + nf(R.gros_porteurs) + '</b><span>vols de gros porteurs</span></div><div><b>' + nf(R.a380) + '</b><span>vols d’A380</span></div><div><b>' + nf(R.types_vus) + '</b><span>types d’avions</span></div></div>' +
        '<h4>✈️ Vols les plus longs</h4><ol>' + (R.plus_longs || []).slice(0, 5).map(function (x) { return '<li><b>' + E(x[1]) + '</b> ' + E(court(x[2])) + ' · ' + E(x[4]) + ' : <a href="#aeroport=' + E(x[5]) + '">' + E(court(x[6]) || x[5]) + '</a> → <a href="#aeroport=' + E(x[7]) + '">' + E(court(x[8]) || x[7]) + '</a> · ' + nf(x[0]) + ' km' + (x[9] ? ' · ' + duree(x[9]) : '') + '</li>'; }).join('') + '</ol>' +
        '<h4>🛫 Aéroports les plus fréquentés</h4><ol>' + (R.aeroports || []).slice(0, 5).map(function (x) { return '<li><a href="#aeroport=' + E(x[0]) + '">' + E(court(x[1]) || x[0]) + '</a> ' + drap(x[2]) + ' : ' + nf(x[3]) + ' mouvements</li>'; }).join('') + '</ol>' +
        ((R.affluence || []).length ? '<h4>📈 Affluence inhabituelle</h4><p>' + R.affluence.slice(0, 5).map(function (x) { return '<a href="#aeroport=' + E(x[0]) + '">' + E(court(x[1]) || x[0]) + '</a> +' + nf(x[5]) + ' %'; }).join(' · ') + '</p>' : '') +
        (K.length ? '<h4>🐋 A380 par compagnie</h4><p>' + K.slice(0, 10).map(function (p) { var n = ''; try { n = (window.CRFicheVol && CRFicheVol.cie({ flight: p + '1' }).nom) || ''; } catch (e) {} return E(court(n) || p) + ' ' + C[p]; }).join(' · ') + '</p>' : '') +
        ((R.types_rares || []).length ? '<h4>✨ Avions rares vus</h4><p>' + R.types_rares.slice(0, 10).map(function (x) { return '<b>' + E(x[1]) + '</b> <small>(' + E(x[0]) + ', ' + x[2] + ' vol' + (x[2] > 1 ? 's' : '') + ')</small>'; }).join(' · ') + '</p>' : '') +
        '<p class="v78-note">' + E(R.source) + '</p></div>';
      box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function () { box.innerHTML = '<p class="v78-note">Ce jour n’est pas (encore) dans les archives.</p>'; });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-a78j]'); if (!a) return;
    e.preventDefault(); e.stopPropagation(); jourRec(a.getAttribute('data-a78j'));
  }, true);

  /* ---------- vents en altitude sur la carte en direct (#direct) : Open-Meteo (gratuit, sans clé, usage non commercial) ---------- */
  var VT = { on: false, n: 250, g: null, t: 0, jet: 0 };
  try { VT.on = localStorage.getItem('cr_cd_vents') === '1'; VT.n = +localStorage.getItem('cr_cd_vents_n') || 250; } catch (e) {}
  var NIV = [[700, 'FL100 · 3 000 m'], [500, 'FL180 · 5 500 m'], [300, 'FL300 · 9 000 m'], [250, 'FL340 · 10 400 m'], [200, 'FL390 · 11 800 m']];
  function vue() { return (location.hash || '#accueil').slice(1).split(/[?&=]/)[0]; }
  function coulV(v) { return v < 50 ? '#2E9D62' : v < 100 ? '#1B6FD1' : v < 150 ? '#7A5AE0' : v < 200 ? '#F2853A' : '#C2187A'; }
  function vents() {
    var carte = window.CRCarte && CRCarte.carte && CRCarte.carte(); if (!carte || !window.L) return;
    if (VT.g) { try { carte.removeLayer(VT.g); } catch (e) {} VT.g = null; }
    legV(); if (!VT.on) return;
    var g = L.layerGroup().addTo(carte); VT.g = g; var k = ++VT.jet;
    var b = carte.getBounds(), s = b.getSouth(), n = b.getNorth(), w = b.getWest(), e = b.getEast(), LA = [], LO = [], NB = 6;
    if (e - w > 360) { w = -180; e = 180; }
    for (var i = 0; i < NB; i++) for (var j = 0; j < NB; j++) {
      var la = Math.max(-85, Math.min(85, s + (n - s) * (i + .5) / NB)), lo = w + (e - w) * (j + .5) / NB; lo = ((lo + 540) % 360) - 180;
      LA.push(la.toFixed(2)); LO.push(lo.toFixed(2));
    }
    var v = 'wind_speed_' + VT.n + 'hPa,wind_direction_' + VT.n + 'hPa';
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + LA.join(',') + '&longitude=' + LO.join(',') + '&hourly=' + v + '&forecast_days=1&timezone=GMT&wind_speed_unit=kmh').then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (R) {
      if (k !== VT.jet || VT.g !== g) return;
      var h = new Date().getUTCHours(); R = Array.isArray(R) ? R : [R];
      R.forEach(function (x, i) {
        var H = x.hourly || {}, sp = (H['wind_speed_' + VT.n + 'hPa'] || [])[h], di = (H['wind_direction_' + VT.n + 'hPa'] || [])[h];
        if (sp == null || di == null) return;
        var c = coulV(sp), ic = L.divIcon({ className: 'v78-vent', iconSize: [46, 46], iconAnchor: [23, 23], html: '<div style="transform:rotate(' + ((di + 180) % 360) + 'deg);font:700 26px/46px system-ui;color:' + c + ';text-align:center;text-shadow:0 0 3px #fff,0 0 3px #fff">↑</div><div style="position:absolute;left:0;right:0;top:34px;text-align:center;font:700 10px system-ui;color:' + c + ';text-shadow:0 0 2px #fff,0 0 2px #fff">' + Math.round(sp) + '</div>' });
        L.marker([+LA[i], +LO[i]], { icon: ic, interactive: true, bubblingMouseEvents: false, keyboard: false }).bindPopup('<b>🌬️ Vent à ' + E((NIV.filter(function (z) { return z[0] === VT.n; })[0] || [0, VT.n + ' hPa'])[1]) + '</b><br>' + Math.round(sp) + ' km/h (' + Math.round(sp / 1.852) + ' kt), venant ' + (window.CR75 && CR75.cardinal ? ((/^[eo]/.test(CR75.cardinal(di)) ? 'de l’' : 'du ') + CR75.cardinal(di)) : 'de ' + Math.round(di) + '°') + ' (' + Math.round(di) + '°)<br><small>Prévision Open-Meteo (modèles météo nationaux) pour ' + h + ' h UTC.</small>').addTo(g);
      });
    }).catch(function () { legV('⚠️ Vents en altitude indisponibles pour le moment (Open-Meteo ne répond pas).'); });
  }
  function legV(msg) {
    var z = $('cdCarte'), l = $('v78leg'); if (!z) return;
    if (!VT.on) { if (l) l.remove(); return; }
    if (!l) { l = document.createElement('div'); l.id = 'v78leg'; l.style.cssText = 'margin:6px 0;font-size:.84rem'; (z.closest('.cd-wrap') || z).after(l); }
    l.innerHTML = '🌬️ Vents en altitude : <select id="v78niv" aria-label="Altitude des vents" style="min-height:36px;border-radius:8px;font:inherit">' + NIV.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === VT.n ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select> · flèche = sens du vent, chiffre = km/h : ' +
      [[0, '< 50'], [60, '50–100'], [120, '100–150'], [170, '150–200'], [220, '> 200 (courant-jet)']].map(function (x) { return '<span style="color:' + coulV(x[0]) + ';font-weight:700">●</span> ' + x[1]; }).join(' · ') + '. Prévision <a href="https://open-meteo.com/" rel="noopener">Open-Meteo</a> (CC BY 4.0) de l’heure en cours, 36 points sur la zone visible.' + (msg ? '<br>' + E(msg) : '');
    $('v78niv').onchange = function () { VT.n = +this.value; try { localStorage.setItem('cr_cd_vents_n', VT.n); } catch (e) {} vents(); };
  }
  function ventsBouton() {
    if (vue() !== 'direct') return;
    var f = document.querySelector('.cd-f'); if (!f || $('cdVents')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'cr-btn' + (VT.on ? ' j' : ''); b.id = 'cdVents'; b.setAttribute('aria-pressed', VT.on ? 'true' : 'false'); b.textContent = '🌬️ Vents en altitude';
    var raz = $('cdRaz'); f.insertBefore(b, raz || null);
    b.onclick = function () { VT.on = !VT.on; b.setAttribute('aria-pressed', VT.on ? 'true' : 'false'); b.classList.toggle('j', VT.on); try { localStorage.setItem('cr_cd_vents', VT.on ? '1' : '0'); } catch (e) {} vents(); };
    var carte = window.CRCarte && CRCarte.carte && CRCarte.carte();
    if (carte && !carte._v78) { carte._v78 = 1; carte.on('moveend', function () { if (VT.on) { clearTimeout(VT.t); VT.t = setTimeout(vents, 700); } }); }
    if (VT.on) setTimeout(vents, 500);
  }

  /* ---------- carte en direct : filtre « départ / arrivée » (un aéroport, ou une ligne CDG-NCE) ----------
     Routes par indicatif : base ouverte d'ADSB.lol (données « standing data » de Virtual Radar Server, CC0), interrogée par lots
     de 40 avions seulement quand le filtre est rempli ; réponses gardées 20 min. Un vol sans route connue est masqué par ce filtre. */
  var LG = { q: [], R: {}, file: {}, t: 0, enCours: 0 };
  window.CR78ligne = function (a) {
    if (!LG.q.length) return true;
    var cs = String(a.flight || '').trim().toUpperCase(); if (!/^[A-Z]{2,3}\d/.test(cs)) return false;
    var r = LG.R[cs];
    if (!r || Date.now() - r.t > 20 * 60e3) { LG.file[cs] = [a.lat, a.lon]; clearTimeout(LG.t); LG.t = setTimeout(lots, 300); if (!r) return false; }
    return LG.q.every(function (c) { return r.c.indexOf(c) >= 0; });
  };
  function lots() {
    if (LG.enCours) return;
    var K = Object.keys(LG.file).slice(0, 40); if (!K.length) return;
    var P = K.map(function (cs) { var p = LG.file[cs]; delete LG.file[cs]; return { callsign: cs, lat: p[0] || 0, lng: p[1] || 0 }; });
    LG.enCours = 1; etatL('Recherche des routes… (' + Object.keys(LG.R).length + ' vols connus)');
    fetch('https://api.adsb.lol/api/0/routeset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ planes: P }) }).then(function (r) { if (!r.ok) throw r.status; return r.json(); }).then(function (j) {
      var vus = {};
      (Array.isArray(j) ? j : []).forEach(function (x) {
        var cs = String(x.callsign || '').toUpperCase(); if (!cs) return; vus[cs] = 1;
        var c = []; (x._airports || []).forEach(function (p) { if (p.iata) c.push(p.iata.toUpperCase()); if (p.icao) c.push(p.icao.toUpperCase()); });
        LG.R[cs] = { t: Date.now(), c: x.airport_codes === 'unknown' ? [] : c };
      });
      P.forEach(function (p) { if (!vus[p.callsign]) LG.R[p.callsign] = { t: Date.now(), c: [] }; });
    }).catch(function () { P.forEach(function (p) { LG.R[p.callsign] = { t: Date.now() - 18 * 60e3, c: [] }; }); etatL('⚠️ La base des routes ne répond pas : nouvel essai dans 2 minutes.'); })
      .then(function () { LG.enCours = 0; var al = $('cdAlt'); if (al && al.onchange) al.onchange(); if (Object.keys(LG.file).length) setTimeout(lots, 400); else etatL(''); });
  }
  function etatL(m) { var e = $('v78lgE'); if (e) e.textContent = m || (LG.q.length ? 'Vols dont la route connue passe par ' + LG.q.join(' et ') + ' (base ouverte ADSB.lol). Vols sans route connue masqués.' : ''); }
  function ligneChamp() {
    if (vue() !== 'direct') return;
    var f = document.querySelector('.cd-f'); if (!f || $('v78lg')) return;
    var w = document.createElement('div'); w.style.cssText = 'flex:1 1 100%;min-width:0';
    w.innerHTML = '<input id="v78lg" type="search" placeholder="Départ ou arrivée : CDG, ou ligne CDG-NCE" aria-label="Filtrer par aéroport de départ ou d’arrivée" style="width:100%;box-sizing:border-box;min-height:44px;padding:8px 10px;border-radius:10px;border:1px solid var(--line,#C2CED8);font:inherit"><small id="v78lgE" style="display:block;opacity:.8;margin-top:2px"></small>';
    var raz = $('cdRaz'); f.insertBefore(w, raz || null);
    var inp = $('v78lg'), tm = 0;
    try { inp.value = localStorage.getItem('cr_cd_ligne') || ''; } catch (e) {}
    function lire() {
      LG.q = inp.value.toUpperCase().split(/[^A-Z0-9]+/).filter(function (c) { return /^[A-Z0-9]{3,4}$/.test(c); }).slice(0, 2);
      try { localStorage.setItem('cr_cd_ligne', inp.value); } catch (e) {}
      etatL(); var al = $('cdAlt'); if (al && al.onchange) al.onchange();
    }
    inp.addEventListener('input', function () { clearTimeout(tm); tm = setTimeout(lire, 500); });
    if (raz) raz.addEventListener('click', function () { inp.value = ''; lire(); });
    if (inp.value) setTimeout(lire, 800);
  }

  function demarrer() {
    adresse();
    window.addEventListener('hashchange', function () { if (adresse()) return; setTimeout(page, 40); });
    var s = document.querySelector('section[data-view="ville"]');
    if (s) new MutationObserver(function () { if (s.classList.contains('on')) page(); }).observe(s, { attributes: true, attributeFilter: ['class'] });
    var t = 0, ap = $('apRes');
    if (ap) new MutationObserver(function () { clearTimeout(t); t = setTimeout(ficheAp, 200); }).observe(ap, { childList: true, subtree: true });
    ['gq', 'gq2', 'gq3'].forEach(function (id) { var x = $(id); if (x) x.addEventListener('input', function () { clearTimeout(mt); mt = setTimeout(recherche, 420); }); });
    var g = $('gRes'); if (g) new MutationObserver(function (M) { for (var i = 0; i < M.length; i++) if (!(M[i].target.closest && M[i].target.closest('#vl78r'))) { clearTimeout(mt); mt = setTimeout(recherche, 170); return; } }).observe(g, { childList: true });
    var sg = document.querySelector('section[data-view="gros-porteurs"]');
    if (sg) new MutationObserver(function () { if (sg.classList.contains('on')) setTimeout(blocA380, 300); }).observe(sg, { attributes: true, attributeFilter: ['class'] });
    if (sg && sg.classList.contains('on')) setTimeout(blocA380, 300);
    setInterval(function () { if (!document.hidden) { ventsBouton(); ligneChamp(); } }, 2000);
    page(); ficheAp();
  }
  window.CR78 = { page: page, ficheAp: ficheAp };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
