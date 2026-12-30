/* Cotes & Routes – site-v80 (30/12/2026, séance 5 FINALE du chantier « Trafic en direct comme Flightradar / Battre Flightradar »,
   demande de Pablo du 25/12 : « ajoute tout ce qui pourrait être intéressant pour battre et concurrencer Flightradar »).
   - Carte en direct : filtre « Âge de l'avion » (année de construction : base de l'avion transmise avec sa position, sinon
     annuaire data/immat ; avions d'âge inconnu masqués quand le filtre est choisi) et ligne « 👴 Plus vieil avion affiché ».
   - Fiche aéroport (#aeroport=XXX) : « 🕒 Tableau des vols observés » de la dernière journée complète de nos archives
     (départs et arrivées, heure locale, indicatif, compagnie, immatriculation, type, provenance / destination ; branche
     aeroports-jours/vols/<IATA>.json écrite par outils/fiches-aeroports.py) et bouton « 🆚 Comparer avec un autre aéroport ».
   - Records du jour (#gros-porteurs) : « 👴 Plus vieux avions de ligne en vol » et « 🆕 Avions jamais vus dans nos archives ».
   Gratuit, sans clé, aucune donnée ni photo de Flightradar24, aviation militaire écartée. Horaires prévus, retards, annulations,
   portes et tapis à bagages : impossibles sans données payantes (dit sur la fiche). */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { return Number(x).toLocaleString('fr-FR', { maximumFractionDigits: d || 0 }); }
  var RAW = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/aeroports-jours/';
  var C = {};
  function J(u) { return C[u] = C[u] || fetch(u).then(function (r) { if (!r.ok) throw r.status; return r.json(); }); }
  function Jo(u) { return J(u).catch(function () { delete C[u]; return null; }); }
  function vue() { var s = document.querySelector('section[data-view].on'); return s ? s.getAttribute('data-view') : ''; }
  function nomCie(cs, D) {
    var p = String(cs || '').slice(0, 3);
    if (D && D[p]) return D[p];
    try { var x = window.CRFicheVol && CRFicheVol.cie({ flight: p + '1' }); if (x && x.nom) return x.nom; } catch (e) {}
    try { if (window.ALX && ALX[p]) return ALX[p][0]; } catch (e) {}
    return '';
  }
  function jourFr(j) { var p = String(j || '').split('-'); return p.length === 3 ? (+p[2]) + '/' + p[1] + '/' + p[0] : j; }
  function styles() {
    if ($('cr80css')) return;
    var s = document.createElement('style'); s.id = 'cr80css';
    s.textContent = '.v80{max-width:100%;min-width:0;box-sizing:border-box}.v80-seg{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.v80-seg button{min-height:44px;padding:6px 14px;border-radius:99px;border:1px solid var(--line,#C2CED8);background:var(--bg,#fff);font:inherit;cursor:pointer}.v80-seg button.on{background:#1B6FD1;color:#fff;border-color:#1B6FD1}' +
      '.v80-t{width:100%;border-collapse:collapse;font-size:1rem}.v80-t td,.v80-t th{padding:7px 6px;border-bottom:1px solid var(--line,#C2CED8);text-align:left;vertical-align:top}.v80-t th{font-size:.9rem;opacity:.85}.v80-t small{display:block;opacity:.8}.v80-h{font-variant-numeric:tabular-nums;font-weight:700;white-space:nowrap}' +
      '.v80-note{font-size:.9rem;opacity:.85;margin:6px 0}.v80-b{display:inline-flex;align-items:center;min-height:44px;padding:6px 14px;border-radius:99px;border:1px solid var(--line,#C2CED8);background:var(--bg,#fff);font:inherit;cursor:pointer;text-decoration:none;margin:4px 6px 4px 0}' +
      '.v80-q{width:100%;box-sizing:border-box;min-height:44px;padding:8px 10px;border-radius:10px;border:1px solid var(--line,#C2CED8);font:inherit;margin:4px 0}';
    document.head.appendChild(s);
  }

  /* ---------------- 1. carte en direct : filtre « âge de l'avion » ---------------- */
  var AG = { v: '', Y: {}, charge: {}, file: {}, t: 0, vieux: null, n: 0, connus: 0, passe: 0 };
  try { AG.v = localStorage.getItem('cr_cd_age') || ''; } catch (e) {}
  function fichierImmat(im) { return 'data/immat/' + im.slice(0, 2).replace(/-/g, '_') + '.json'; }
  function annee(a) {
    var y = +String(a.year || '').slice(0, 4); if (y > 1920 && y < 2100) return y;
    var im = String(a.r || '').toUpperCase(); if (!im) return null;
    var f = fichierImmat(im);
    if (!(f in AG.charge)) { AG.file[f] = 1; clearTimeout(AG.t); AG.t = setTimeout(chargerImmat, 300); return null; }
    var z = AG.charge[f] && AG.charge[f][im]; y = z && +String(z[4] || '').slice(0, 4);
    return y > 1920 && y < 2100 ? y : null;
  }
  function chargerImmat() {
    var F = Object.keys(AG.file).slice(0, 12); AG.file = {};
    if (!F.length) return;
    Promise.all(F.map(function (f) { AG.charge[f] = null; return Jo(f).then(function (d) { AG.charge[f] = d || {}; }); })).then(rafraichir);
  }
  function rafraichir() { var al = $('cdAlt'); if (al && al.onchange) al.onchange(); }
  function ageOk(a) {
    var now = Date.now(); if (now - AG.passe > 400) { AG.vieux = null; AG.n = 0; AG.connus = 0; clearTimeout(AG.tl); AG.tl = setTimeout(ligneVieux, 450); } AG.passe = now;
    var y = annee(a); AG.n++;
    if (y) { AG.connus++; if (!AG.vieux || y < AG.vieux.y) AG.vieux = { y: y, a: a }; }
    if (!AG.v) return true;
    if (!y) return false;
    var age = new Date().getFullYear() - y;
    if (AG.v === 'neuf') return age <= 2;
    if (AG.v === 'jeune') return age < 10;
    if (AG.v === 'moyen') return age >= 10 && age < 20;
    if (AG.v === 'vieux') return age >= 20 && age < 30;
    if (AG.v === 'ancien') return age >= 30;
    return true;
  }
  function ligneVieux() {
    var e = $('v80vx'); if (!e) return;
    var v = AG.vieux;
    if (!v) { e.textContent = AG.v ? 'Aucun avion de cet âge (année de construction connue) dans la zone.' : AG.n ? 'Année de construction inconnue pour les ' + nf(AG.n) + ' avions affichés.' : ''; return; }
    var a = v.a, im = String(a.r || ''), cs = String(a.flight || '').trim(), age = new Date().getFullYear() - v.y;
    e.innerHTML = '👴 Plus vieil avion parmi ceux dont l’année est connue (' + nf(AG.connus) + ' sur ' + nf(AG.n) + ') : ' + (im ? '<a href="#avion=' + E(im) + '"><b>' + E(im) + '</b></a>' : '<b>' + E(a.hex) + '</b>') + ' ' + E(a.desc || a.t || '') + (cs ? ' · ' + E(cs) + (nomCie(cs) ? ' ' + E(nomCie(cs)) : '') : '') + ', construit en ' + v.y + ' (' + age + ' ans)';
  }
  function champAge() {
    if (vue() !== 'direct') return;
    var f = document.querySelector('.cd-f'); if (!f || $('v80age')) return;
    styles();
    var w = document.createElement('div'); w.style.cssText = 'flex:1 1 100%;min-width:0';
    w.innerHTML = '<select id="v80age" aria-label="Filtrer par âge de l’avion" style="min-height:44px;font:inherit;border-radius:10px;padding:6px 8px;max-width:100%"><option value="">Âge : tous</option><option value="neuf">Neufs (2 ans ou moins)</option><option value="jeune">Moins de 10 ans</option><option value="moyen">10 à 19 ans</option><option value="vieux">20 à 29 ans</option><option value="ancien">30 ans et plus</option></select> <small style="opacity:.8">année de construction connue pour une partie des avions seulement</small><small id="v80vx" style="display:block;margin-top:4px"></small>';
    var raz = $('cdRaz'); f.insertBefore(w, raz || null);
    var s = $('v80age'); s.value = AG.v;
    s.addEventListener('change', function () { AG.v = s.value; try { localStorage.setItem('cr_cd_age', AG.v); } catch (e) {} rafraichir(); });
    if (raz) raz.addEventListener('click', function () { s.value = ''; AG.v = ''; try { localStorage.setItem('cr_cd_age', ''); } catch (e) {} rafraichir(); });
    if (AG.v) setTimeout(rafraichir, 900);
  }
  function brancherFiltre() {
    if (window.CR80age) return;
    var vieux = window.CR78ligne;
    window.CR80age = ageOk;
    window.CR78ligne = function (a) { return (!vieux || vieux(a)) && ageOk(a); };
  }

  /* ---------------- 2. fiche aéroport : tableau des vols observés ---------------- */
  var TB = { code: '', d: null, sens: 'departs', q: '', n: 60 };
  function heureLoc(jour, hm, tz) {
    if (!/^\d\d:\d\d$/.test(hm || '')) return { h: hm || '—', u: '' };
    if (!tz) return { h: hm, u: 'UTC' };
    try {
      var t = new Date(jour + 'T' + hm + ':00Z');
      return { h: t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: tz }), u: hm + ' UTC' };
    } catch (e) { return { h: hm, u: 'UTC' }; }
  }
  function tableau(det) {
    var d = TB.d, APD = TB.apd || {}, me = APD[TB.code] || [], tz = me[5] || '';
    var L = (d[TB.sens] || []).map(function (x) { var h = heureLoc(d.jour, x[0], tz); return { r: x, h: h }; });
    L.sort(function (p, q) { return p.h.h < q.h.h ? -1 : p.h.h > q.h.h ? 1 : 0; });
    var q = TB.q.trim().toUpperCase();
    if (q) L = L.filter(function (o) { var x = o.r, ap = APD[x[4]] || []; return (x[1] + ' ' + x[2] + ' ' + x[3] + ' ' + x[4] + ' ' + (ap[1] || '') + ' ' + nomCie(x[1], d.cies)).toUpperCase().indexOf(q) >= 0; });
    var dep = TB.sens === 'departs';
    var h = '<table class="v80-t"><tr><th>' + (tz ? 'Heure locale' : 'Heure UTC') + '</th><th>Vol</th><th>' + (dep ? 'Destination' : 'Provenance') + '</th></tr>' + L.slice(0, TB.n).map(function (o) {
      var x = o.r, ap = APD[x[4]] || [], ci = /^[A-Z]{3}\d/.test(x[1]) ? nomCie(x[1], d.cies) : '';
      return '<tr><td class="v80-h">' + E(o.h.h) + (o.h.u && o.h.u !== 'UTC' ? '<small>' + E(o.h.u) + '</small>' : '') + '</td><td><b>' + E(x[1]) + '</b>' + (ci ? ' <a href="#compagnie?c=' + E(x[1].slice(0, 3)) + '">' + E(ci) + '</a>' : '') + '<small>' + (x[2] ? '<a href="#avion=' + E(x[2]) + '">' + E(x[2]) + '</a>' : 'immatriculation inconnue') + (x[3] ? ' · ' + E(x[3]) : '') + '</small></td><td>' + (x[4] ? '<a href="#aeroport=' + E(x[4]) + '"><b>' + E(x[4]) + '</b></a> ' + E(ap[1] || '') : '<span class="v80-note">non reconnu</span>') + '</td></tr>';
    }).join('') + '</table>' + (L.length > TB.n ? '<button type="button" class="v80-b" data-v80plus="1">Voir ' + nf(Math.min(100, L.length - TB.n)) + ' vols de plus (' + nf(L.length) + ' en tout)</button>' : '') + (!L.length ? '<p class="v80-note">Aucun vol ne correspond.</p>' : '');
    det.querySelector('.v80-z').innerHTML = h;
  }
  function ficheAp() {
    var a = $('a75'); if (!a || !a.dataset.code || a.dataset.v80 === a.dataset.code) return;
    var code = a.dataset.code; a.dataset.v80 = code;
    var apres = $('a75-direct') || $('a75-dest'); if (!apres) { a.dataset.v80 = ''; return; }
    styles();
    // comparer avec un autre aéroport (#cmpap existe : on préremplit le premier champ)
    var top = a.querySelector('.a75-top');
    if (top && !top.querySelector('.v80-cmp')) {
      var p = document.createElement('p'); p.className = 'v80-cmp'; p.style.margin = '8px 0 0';
      p.innerHTML = '<a class="v80-b" href="#cmpap" data-v80cmp="' + E(code) + '">🆚 Comparer ' + E(code) + ' avec un autre aéroport</a>';
      top.appendChild(p);
    }
    Promise.all([Jo(RAW + 'vols/' + code + '.json'), Jo('data/direct/aeroports.json')]).then(function (r) {
      var d = r[0]; if (!a.isConnected || a.dataset.code !== code || $('a80-tab')) return;
      if (!d) {  // 30/12 : aéroport peu capté près du sol (ex. Delhi) : on le dit au lieu de ne rien montrer
        var x = document.createElement('details'); x.id = 'a80-tab';
        x.innerHTML = '<summary>🕒 Tableau des vols observés <small>pas assez de vols reconnus</small></summary><div class="a75-in v80"><p class="v80-note">Moins de 10 décollages ou atterrissages reconnus ici la dernière journée de nos archives : les récepteurs ADS-B gratuits captent mal les avions près du sol autour de cet aéroport (vols vus en altitude seulement). Les vols en ce moment : section « En direct » ci-dessus.</p></div>';
        apres.parentNode.insertBefore(x, apres.nextSibling); return;
      }
      TB = { code: code, d: d, apd: r[1] || {}, sens: 'departs', q: '', n: 60 };
      var det = document.createElement('details'); det.id = 'a80-tab';
      det.innerHTML = '<summary>🕒 Tableau des vols observés <small>' + E(jourFr(d.jour)) + ' : ' + nf(d.n[0]) + ' départs · ' + nf(d.n[1]) + ' arrivées</small></summary><div class="a75-in v80">' +
        '<p class="v80-note">Comme un tableau d’affichage, mais avec les vols <b>réellement observés</b> par les récepteurs ADS-B la dernière journée complète de nos archives (' + E(jourFr(d.jour)) + ', minuit à minuit UTC) : heure de décollage ou d’atterrissage captée, indicatif, compagnie, avion, ' + 'destination ou provenance. Les vols d’aujourd’hui en ce moment : section « En direct » ci-dessus.</p>' +
        '<div class="v80-seg" role="group" aria-label="Départs ou arrivées"><button type="button" class="on" data-v80s="departs">🛫 Départs (' + nf(d.n[0]) + ')</button><button type="button" data-v80s="arrivees">🛬 Arrivées (' + nf(d.n[1]) + ')</button></div>' +
        '<input type="search" class="v80-q" placeholder="Filtrer : compagnie, vol, ville, type…" aria-label="Filtrer les vols du tableau"><div class="v80-z"></div>' +
        '<p class="v80-note">Heures prévues, retards, annulations, portes et tapis à bagages : impossibles sans données payantes (aucune source ouverte et gratuite) ; ici seulement ce que les avions ont réellement fait. Un vol mal capté près du sol peut manquer. Aviation militaire écartée.</p></div>';
      apres.parentNode.insertBefore(det, apres.nextSibling);
      tableau(det);
      det.addEventListener('click', function (e) {
        var b = e.target.closest('[data-v80s]');
        if (b) { TB.sens = b.getAttribute('data-v80s'); TB.n = 60; det.querySelectorAll('[data-v80s]').forEach(function (x) { x.classList.toggle('on', x === b); }); tableau(det); return; }
        if (e.target.closest('[data-v80plus]')) { TB.n += 100; tableau(det); }
      });
      var tq = 0; det.querySelector('.v80-q').addEventListener('input', function (e) { clearTimeout(tq); var v = e.target.value; tq = setTimeout(function () { TB.q = v; TB.n = 60; tableau(det); }, 250); });
      var som = a.querySelector('.a75-som');
      if (som && !som.querySelector('a[href="#a80-tab"]')) { var l = document.createElement('a'); l.href = '#a80-tab'; l.textContent = '🕒 Tableau des vols'; som.insertBefore(l, som.children[1] || null); }
    });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#a80-tab"]');
    if (a) { e.preventDefault(); var d = $('a80-tab'); if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); } return; }
    var c = e.target.closest && e.target.closest('[data-v80cmp]');
    if (c) {
      var code = c.getAttribute('data-v80cmp'), n = 0;
      (function remplir() { var A = $('caeA'); if (A && vue() === 'cmpap') { A.value = code; var B = $('caeB'); if (B) { B.value = ''; B.focus(); } return; } if (n++ < 30) setTimeout(remplir, 100); })();
    }
  }, true);

  /* ---------------- 3. records : plus vieux avions, avions jamais vus ---------------- */
  function records() {
    var z = $('rec75'); if (!z || $('rec80')) return;
    Jo('data/aeroports/records.json').then(function (R) {
      if (!R || $('rec80') || !z.isConnected) return;
      var V = R.plus_vieux || [], N = R.nouveaux || [];
      if (!V.length && !N.length && R.memoire_jours == null) return;
      styles();
      var ligne = function (x) { return (x[0] ? '<a href="#avion=' + E(x[0]) + '"><b>' + E(x[0]) + '</b></a> ' : '') + E(x[2] || x[1]) + ' · ' + E(x[3]) + (x[4] ? ' <a href="#compagnie?c=' + E(x[3].slice(0, 3)) + '">' + E(x[4]) + '</a>' : '') + (x[5] || x[6] ? ' · ' + (x[5] ? '<a href="#aeroport=' + E(x[5]) + '">' + E(x[5]) + '</a>' : '?') + ' → ' + (x[6] ? '<a href="#aeroport=' + E(x[6]) + '">' + E(x[6]) + '</a>' : '?') : ''); };
      var d = document.createElement('div'); d.id = 'rec80'; d.className = 'v80';
      d.innerHTML = (V.length ? '<h4>👴 Les plus vieux avions de ligne en vol ce jour-là</h4><ol>' + V.slice(0, 10).map(function (x) { return '<li><b>' + x[0] + '</b> (' + (new Date().getFullYear() - x[0]) + ' ans) : ' + ligne(x.slice(1)) + '</li>'; }).join('') + '</ol><p class="v80-note">Année de construction connue pour ' + nf(R.annees_connues || V.length) + ' des ' + nf(R.avions_ligne || 0) + ' avions de ligne vus ce jour-là (annuaire des immatriculations : base OpenSky et registres officiels) ; jets d’affaires et avions militaires écartés.</p>' : '') +
        (N.length ? '<h4>🆕 Avions jamais vus avant dans nos archives (' + nf(R.nouveaux_n || N.length) + ')</h4><p>' + N.slice(0, 25).map(ligne).join('<br>') + '</p><p class="v80-note">Premier vol capté depuis le ' + E(jourFr(R.memoire_depuis)) + ' : le plus souvent un avion neuf qui vient d’être livré, parfois un avion revenu après un long arrêt ou une nouvelle immatriculation.</p>'
          : R.memoire_jours != null ? '<p class="v80-note">🆕 Avions jamais vus : la mémoire de nos archives commence le ' + E(jourFr(R.memoire_depuis)) + ' ; la liste apparaît quand elle couvre 21 jours (' + nf(R.memoire_jours) + ' aujourd’hui).</p>' : '');
      var last = z.lastElementChild; z.insertBefore(d, last && last.classList.contains('a75-note') ? last : null);
    });
  }

  function demarrer() {
    brancherFiltre();
    var t = 0, ap = $('apRes');
    if (ap) new MutationObserver(function () { clearTimeout(t); t = setTimeout(ficheAp, 260); }).observe(ap, { childList: true, subtree: true });
    setInterval(function () {
      if (document.hidden) return;
      var v = vue();
      if (v === 'direct') champAge();
      else if (v === 'gros-porteurs') records();
      else if (v === 'aeroport' || $('a75')) ficheAp();
    }, 1500);
    ficheAp();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
