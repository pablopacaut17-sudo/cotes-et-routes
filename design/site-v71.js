/* Cotes & Routes – APPLICATION HORS LIGNE (29/12/2026, demande de Pablo : « qu'elle marche hors ligne et se mette à jour
   toute seule dès qu'il y a une mise à jour, sans jamais réinstaller »). Va avec sw-site.js (v3) et hors-ligne.html.
   1. Enregistre sw-site.js (aussi pour une application déjà installée ; vérifie une nouvelle version à chaque retour).
   2. Bandeau « Nouvelle version — Recharger » quand le site a changé (liste des fichiers design/ de index.html comparée
      à celle de la page ouverte, + changement de service worker).
   3. Hors connexion : bandeau « données du … » en tête de la rubrique quand ce qu'on lit vient de la mémoire du téléphone,
      message clair « pas encore gardée » quand une donnée manque.
   4. Bouton « 📥 Garder hors ligne » sur les rubriques, la fiche avion (#avion=…), la fiche aéroport et la fiche compagnie ;
      fenêtre « Hors ligne sur ce téléphone » : pages gardées, place utilisée, « Oublier », « Tout oublier ».
   5. navigator.storage.persist() : demandé dans l'application installée et au premier « Garder ».
   window.CRHorsLigne = { ouvrir, garder, liste, oublierTout, verifierMaj } */
(function () {
  'use strict';
  if (window.CRHorsLigne) return;
  var GARDE = 'cr-garde-v1', CLE = 'cr-garde-liste', aSW = 'serviceWorker' in navigator && window.isSecureContext;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var mo = function (n) { n = +n || 0; if (!n) return '0 Mo'; return n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' Ko' : (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: n < 1e7 ? 1 : 0 }) + ' Mo'; };
  var quand = function (t) { var d = new Date(t); if (!t || isNaN(d)) return ''; return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) + ' à ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h '); };
  var installee = function () { try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
  function lire() { try { return JSON.parse(localStorage.getItem(CLE) || '[]') || []; } catch (e) { return []; } }
  function ecrire(l) { try { localStorage.setItem(CLE, JSON.stringify(l)); } catch (e) {} }

  /* ---------- Styles ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#cr-av[hidden]{display:none!important}' + /* fiche avion : « Échap » ou ✕ la cachait sans l'effacer (display:flex de site-v64) */
    '.crg-l{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 4px}' +
    '.crg-b,.crg-v{min-height:40px;border-radius:12px;padding:8px 14px;font:700 .9rem inherit;font-family:inherit;cursor:pointer;border:1.5px solid #1B6FD1;background:var(--surface,#fff);color:var(--ink,#0E2235)}' +
    '.crg-b.ok{border-color:#2E7D4F;background:color-mix(in srgb,#2E7D4F 14%,var(--surface,#fff))}.crg-v{border-color:rgba(127,140,155,.55);background:transparent;color:inherit;font-weight:600}' +
    '.crg-b[disabled]{opacity:.6;cursor:wait}.crg-n{font-size:.82rem;opacity:.8}' +
    '.crg-hl{margin:10px 0;padding:10px 14px;border-radius:12px;background:#FFF3CD;color:#3B2F04;border:1px solid #E8C65A;font-size:.92rem;line-height:1.45}' +
    '.crg-hl.manque{background:#FDE7E7;color:#5A1616;border-color:#E3A0A0}' +
    '#crMaj{position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top,0px));z-index:100000;display:flex;gap:10px;align-items:center;max-width:calc(100% - 20px);box-sizing:border-box;padding:10px 12px 10px 16px;border-radius:14px;background:#1B2A38;color:#fff;box-shadow:0 6px 24px rgba(0,0,0,.3);font:600 .95rem system-ui,-apple-system,Arial,sans-serif}' +
    '#crMaj span{white-space:nowrap}#crMaj button{min-height:40px;border:0;border-radius:10px;padding:8px 14px;font:800 .95rem inherit;font-family:inherit;cursor:pointer;background:#FFC72C;color:#111}#crMaj button.x{background:transparent;color:#fff;padding:8px 10px}' +
    '#crgFen{position:fixed;inset:0;z-index:100001;background:rgba(10,20,30,.55);display:flex;align-items:flex-end;justify-content:center}' +
    '#crgFen>div{background:var(--surface,#fff);color:var(--ink,#0E2235);width:100%;max-width:620px;max-height:88vh;overflow:auto;border-radius:18px 18px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));box-sizing:border-box;font-family:system-ui,-apple-system,Arial,sans-serif}' +
    '@media(min-width:700px){#crgFen{align-items:center}#crgFen>div{border-radius:18px}}' +
    '#crgFen h3{margin:0 0 6px;font-size:1.2rem}#crgFen ul{list-style:none;padding:0;margin:10px 0}#crgFen li{display:flex;gap:8px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line,#DCE3E9)}' +
    '#crgFen li span{flex:1;min-width:0}#crgFen li small{display:block;color:var(--muted,#4C6075)}#crgFen button{min-height:40px;border-radius:10px;border:1.5px solid var(--line,#C9D3DB);background:var(--surface,#fff);color:var(--ink,#0E2235);padding:6px 12px;font:700 .88rem inherit;font-family:inherit;cursor:pointer}' +
    '#crgFen .fin{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}#crgFen .rouge{border-color:#C0392B;color:#9B2116}#crgFen .p{font-size:.92rem;color:var(--muted,#33475B);margin:.4em 0}';
  document.head.appendChild(css);

  /* ---------- 1. Service worker + 2. Nouvelle version ---------- */
  var reg = null, avaitControleur = aSW && !!navigator.serviceWorker.controller;
  /* Nouvelle version = index.html (lu sur le réseau) appelle un fichier design/ que la page ouverte n'a pas
     (nouveau site-vNN.js ou nouveau ?v=). Les fichiers ajoutés par les scripts eux-mêmes ne gênent pas. */
  function fichiers(html) {
    var l = [], re = /(?:src|href)\s*=\s*["']((?:design\/)[^"'#]+)["']/g, m;
    while ((m = re.exec(html))) l.push(m[1]);
    return l;
  }
  function presents() {
    var o = {};
    document.querySelectorAll('script[src],link[href]').forEach(function (n) { var a = n.getAttribute('src') || n.getAttribute('href') || ''; o[a.replace(/^\.\//, '')] = 1; });
    return o;
  }
  var derniere = 0, bandeauMontre = false;
  function bandeau(raison) {
    if (bandeauMontre || $('#crMaj')) return; bandeauMontre = true;
    var b = document.createElement('div'); b.id = 'crMaj'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>🔄 Nouvelle version</span><button type="button" class="r">Recharger</button><button type="button" class="x" aria-label="Plus tard">✕</button>';
    b.querySelector('.r').onclick = function () { location.reload(); };
    b.querySelector('.x').onclick = function () { b.remove(); };
    b.dataset.raison = raison || '';
    document.body.appendChild(b);
  }
  var dernierEtag = ''; try { dernierEtag = sessionStorage.getItem('cr_maj_etag') || ''; } catch (e) {}
  function verifierMaj(force) {
    if (!navigator.onLine) return Promise.resolve(false);
    var t = Date.now(); if (!force && t - derniere < 4 * 60e3) return Promise.resolve(false); derniere = t;
    if (reg) reg.update().catch(function () {});
    // 31/12/2026 : d'abord une demande HEAD (quelques octets) ; la page entière (≈ 330 Ko compressés) n'est relue que si son
    // ETag a changé depuis la dernière vérification complète (gardée le temps de l'onglet, sessionStorage) (avant : à CHAQUE visite et toutes les 20 min).
    var etag = function (r) { return r && r.ok ? (r.headers.get('etag') || r.headers.get('last-modified') || '') : ''; };
    return fetch('index.html?cr-maj=' + t, { method: 'HEAD', cache: 'no-store' }).then(etag, function () { return ''; }).then(function (e) {
      if (e && e === dernierEtag) return false;
      // 01/01/2027 : première vérification de l'onglet alors que la page vient d'arriver du réseau (pas de la mémoire du
      // téléphone) et depuis moins de 10 min : elle EST la version en ligne → son ETag sert de référence, sans relire ≈ 330 Ko.
      if (e && !dernierEtag) { var nv = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
        if (nv.transferSize > 0 && performance.now() < 10 * 60e3) { dernierEtag = e; try { sessionStorage.setItem('cr_maj_etag', e); } catch (x) {} return false; } }
      return fetch('index.html?cr-maj=' + t + 1, { cache: 'no-store' }).then(function (r) { var e2 = etag(r); return r.ok ? r.text().then(function (h) { return [h, e2]; }) : ['', '']; }).then(function (x) {
        var h = x[0], l = h ? fichiers(h) : [], p = presents(), neufs = l.filter(function (u) { return !p[u]; });
        if (l.length > 5 && neufs.length) { bandeau('site:' + neufs.slice(0, 3).join(',')); return true; }
        if (l.length > 5 && x[1]) { dernierEtag = x[1]; try { sessionStorage.setItem('cr_maj_etag', x[1]); } catch (e) {} }
        return false;
      });
    }).catch(function () { return false; });
  }
  if (aSW) {
    navigator.serviceWorker.register('sw-site.js', { scope: './' }).then(function (r) { reg = r; }).catch(function () {});
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (avaitControleur) bandeau('sw'); avaitControleur = true; });
    navigator.serviceWorker.addEventListener('message', function (e) { recu(e.data || {}); });
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') verifierMaj(); });
  window.addEventListener('online', function () { for (var k in etat) delete etat[k]; document.querySelectorAll('.crg-hl').forEach(function (n) { n.remove(); }); verifierMaj(true); });
  window.addEventListener('offline', majBandeaux);
  setInterval(function () { if (document.visibilityState === 'visible') verifierMaj(); }, 20 * 60e3);
  setTimeout(function () { verifierMaj(true); }, 15e3);
  if (installee() && navigator.storage && navigator.storage.persist) setTimeout(function () { navigator.storage.persist().catch(function () {}); }, 3000);

  /* ---------- 3. Hors connexion : « données du … » et « pas encore gardée » ---------- */
  var etat = {}; // par rubrique : { le: plus ancienne date servie de la mémoire, manque: nombre de données absentes }
  function vue() {
    if (/^#avion=/.test(location.hash) && $('#cr-av') && !$('#cr-av').hidden) return 'avion';
    var s = $('section[data-view].on'); return s ? s.dataset.view : 'accueil';
  }
  function utile(u) { try { var x = new URL(u); return x.origin === location.origin && /\/data\/|\.json|\.gz$/.test(x.pathname); } catch (e) { return false; } }
  function recu(m) {
    if (m.t === 'cache' && utile(m.u)) {
      [vue(), '_tout'].forEach(function (v) { var e = etat[v] || (etat[v] = {}); if (m.le && (!e.le || m.le < e.le)) e.le = m.le; e.cause = m.cause; });
      planifier();
    }
    if (m.t === 'manque' && utile(m.u)) { var w = vue(), f = etat[w] || (etat[w] = {}); f.manque = (f.manque || 0) + 1; manques.push(w + ' ' + m.u.replace(location.origin, '')); planifier(); }
    if (m.t === 'quand' && attente[m.id]) { attente[m.id](m.le || []); delete attente[m.id]; }
    if (m.t === 'etat') { etatSW = m; majVoyant(); }
  }
  var attente = {}, nId = 0, manques = [];
  function demanderDates(urls) {
    return new Promise(function (ok) {
      var c = aSW && navigator.serviceWorker.controller; if (!c) return ok([]);
      var id = ++nId; attente[id] = ok; c.postMessage({ t: 'quand', id: id, u: urls }); setTimeout(function () { if (attente[id]) { delete attente[id]; ok([]); } }, 2500);
    });
  }
  var tPlan = 0; function planifier() { clearTimeout(tPlan); tPlan = setTimeout(majBandeaux, 250); }
  function cible(v) {
    if (v === 'avion') return $('#cr-av .cr-av-p');
    return $('section[data-view="' + v + '"]');
  }
  function majBandeaux() {
    document.querySelectorAll('.crg-hl').forEach(function (n) { if (navigator.onLine && !n.classList.contains('lent')) n.remove(); });
    var v = vue(), e = etat[v] || (etat._tout && { le: etat._tout.le, cause: etat._tout.cause }), c = cible(v); if (!c) return;
    var hl = navigator.onLine === false;
    if (!e && !hl) return;
    var n = c.querySelector(':scope > .crg-hl') || null;
    var texte = '', cls = 'crg-hl';
    if (e && e.manque && (hl || e.cause === 'reseau')) { texte = '📴 <b>Hors connexion</b> : une partie de cette page n’a pas encore été gardée sur ce téléphone. Elle s’affichera dès le retour du réseau. <small>Astuce : la prochaine fois, touchez « 📥 Garder hors ligne ».</small>'; cls += ' manque'; }
    else if (e && e.le) { texte = (hl ? '📴 <b>Hors connexion</b> : ' : '🐢 <b>Réseau lent ou absent</b> : ') + 'données du ' + esc(quand(e.le)) + ', gardées sur ce téléphone.'; if (!hl) cls += ' lent'; }
    else if (hl && v !== 'accueil') { texte = '📴 <b>Hors connexion</b> : vous lisez la version gardée sur ce téléphone.'; }
    if (!texte) { if (n) n.remove(); return; }
    if (!n) { n = document.createElement('div'); n.setAttribute('role', 'status'); var band = c.querySelector(':scope > .v26-band'); if (band) band.insertAdjacentElement('afterend', n); else c.insertBefore(n, c.firstChild); }
    n.className = cls; n.innerHTML = texte;
  }
  window.addEventListener('hashchange', function () { fermerFen(); setTimeout(majBandeaux, 300); setTimeout(boutons, 400); });
  if (navigator.onLine === false) demanderDates(['index.html']).then(function (l) { if (l[0]) { var e = etat.accueil || (etat.accueil = {}); e.le = l[0]; } majBandeaux(); });

  /* ---------- 4. Garder hors ligne ---------- */
  var ressources = [], marque = { v: null, t: 0 };
  try { performance.setResourceTimingBufferSize(4000); } catch (e) {}
  function noter(l) { l.forEach(function (x) { if (x.entryType === 'resource') ressources.push({ u: x.name, t: x.startTime, n: x.decodedBodySize || 0 }); }); }
  try { new PerformanceObserver(function (l) { noter(l.getEntries()); }).observe({ type: 'resource', buffered: true }); }
  catch (e) { try { noter(performance.getEntriesByType('resource')); } catch (x) {} }
  function marquer() { var v = vue() + '|' + location.hash; if (v !== marque.v) marque = { v: v, t: performance.now() - 50 }; }
  var LIES = {
    aeroport: /airports|wikidata|routes|metar|taf|osm-airports|weather|climate|pistes|navaids|flights\//,
    compagnie: /routes|wikidata|fleet|flottes|airports|fleetage|officiel\//,
    avion: /immat|registre|fleet|fiches|icao24|photos|flottes/
  };
  var EXTERNES = /cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|fonts\.(googleapis|gstatic)\.com|upload\.wikimedia\.org/;
  function urlsDeLaPage(type) {
    var l = {}, re = LIES[type];
    ressources.forEach(function (r) {
      var u; try { u = new URL(r.u); } catch (e) { return; }
      var local = u.origin === location.origin, ext = EXTERNES.test(u.hostname);
      if (!local && !ext) return;
      if (local && (u.pathname.indexOf('/spotting/') >= 0 || u.searchParams.has('cr-maj'))) return;
      var recent = r.t >= marque.t, donnee = local && /\/data\//.test(u.pathname);
      if (recent || (donnee && re && re.test(u.pathname)) || (donnee && r.n && r.n < 3e5)) l[u.href] = 1;
    });
    l[new URL('index.html', location.href).href] = 1;
    return Object.keys(l);
  }
  function identite() {
    var v = vue();
    if (v === 'avion') { var m = /^#avion=(.+)$/.exec(location.hash), im = m ? decodeURIComponent(m[1]).toUpperCase() : ''; return im && { id: 'avion:' + im, type: 'avion', k: im, titre: 'Avion ' + im, hash: '#avion=' + encodeURIComponent(im) }; }
    var s = $('section[data-view="' + v + '"]'), h2 = s && s.querySelector('h2'), nom = h2 ? h2.textContent.trim() : v;
    if (v === 'aeroport') {
      var code = String(($('#apA') || {}).value || '').trim().toUpperCase(), l1 = $('#apRes .l1') || $('#apRes h3'), t = l1 ? l1.textContent.replace(/^\W+/, '').trim() : code;
      var c3 = (/\b([A-Z]{3})\b/.exec(t) || /\b([A-Z0-9]{3,4})\b/.exec(code) || [])[1] || code;
      if (c3) return { id: 'aeroport:' + c3, type: 'aeroport', k: c3, titre: 'Aéroport : ' + (t || c3).slice(0, 80), hash: '#aeroport=' + c3 };
    }
    if (v === 'compagnie') {
      var ci = String(($('#ciA') || {}).value || '').trim(); if (!ci) try { ci = localStorage.getItem('cr_ci_dernier') || ''; } catch (e) {}
      var h3 = s && s.querySelector('h3'), tc = h3 ? h3.textContent.trim() : ci;
      if (ci) return { id: 'compagnie:' + ci.toUpperCase(), type: 'compagnie', k: ci, titre: 'Compagnie : ' + (tc || ci).slice(0, 80), hash: '#compagnie' };
    }
    if (v === 'avions') {
      var sel = null; try { sel = typeof avSel !== 'undefined' ? avSel : null; } catch (e) {}
      var h3t = $('#avSheet .sheet h3');
      if (sel != null && h3t) return { id: 'type:' + sel, type: 'typeavion', k: sel, titre: 'Fiche ' + h3t.textContent.trim().slice(0, 70), hash: '#avions' };
    }
    if (v === 'accueil') return null;
    return { id: 'rubrique:' + v, type: 'rubrique', k: v, titre: nom.slice(0, 80), hash: '#' + v };
  }
  function copier(cache, u) {
    var ext = new URL(u).origin !== location.origin;
    var reseau = navigator.onLine ? fetch(u, ext ? { mode: 'no-cors' } : {}).then(function (r) { if (r.ok || r.type === 'opaque') return r; throw 0; }) : Promise.reject(0);
    return reseau.catch(function () { return caches.match(u, { ignoreSearch: true }).then(function (r) { if (r) return r; throw 0; }); })
      .then(function (r) {
        if (r.type === 'opaque') return cache.put(u, r).then(function () { return 0; });
        return r.clone().blob().then(function (b) {
          var h = new Headers(r.headers); if (!h.get('x-cr-le') || navigator.onLine) h.set('x-cr-le', String(Date.now())); h.set('x-cr-taille', String(b.size));
          return cache.put(u, new Response(b, { status: r.status, statusText: r.statusText, headers: h })).then(function () {
            // une seule copie sur le téléphone : la version gardée remplace celle des « pages déjà vues »
            return caches.open('cr-data-v1').then(function (d) { return d.delete(u, { ignoreSearch: true }); }).catch(function () {}).then(function () { return b.size; });
          });
        });
      }).catch(function () { return -1; });
  }
  /* 30/12/2026 : les gros fichiers mis de côté par design/charge-vite.js partent d'abord, pour que la page gardée soit complète. */
  function lourdsLus() {
    var V = window.CRVite; if (!V || !V.libererLourds) return Promise.resolve();
    var avait = V.lourdsEnAttente ? V.lourdsEnAttente() : 0; V.libererLourds('garder');
    if (!avait && !(V.occupe && V.occupe())) return Promise.resolve();
    return new Promise(function (ok) { var t0 = Date.now(); (function att() { if (!(V.occupe && V.occupe()) || Date.now() - t0 > 20000) return setTimeout(ok, 400); setTimeout(att, 300); })(); });
  }
  function garder(btn) {
    if (!window.caches) return Promise.resolve(null);
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Enregistrement…'; }
    return lourdsLus().then(function () { return garder2(btn); });
  }
  function garder2(btn) {
    var id = identite(); if (!id) { if (btn) majBouton(btn); return Promise.resolve(null); }
    var urls = urlsDeLaPage(id.type);
    /* 30/12 (séance 2) : fichiers propres à l'aéroport ajoutés d'office (même s'ils n'ont pas encore été lus au moment du toucher) */
    if (id.type === 'aeroport' && /^[A-Z0-9]{3}$/.test(id.k)) ['data/aeroports/ap/', 'data/cargo/ap/'].forEach(function (d) { var u = new URL(d + id.k + '.json', location.href).href; if (urls.indexOf(u) < 0) urls.push(u); });
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    return caches.open(GARDE).then(function (c) { return Promise.all(urls.map(function (u) { return copier(c, u); })); }).then(function (t) {
      var ok = [], oct = 0; t.forEach(function (n, i) { if (n >= 0) { ok.push(urls[i]); oct += n; } });
      var l = lire().filter(function (x) { return x.id !== id.id; });
      id.urls = ok; id.octets = oct; id.le = Date.now(); l.unshift(id); ecrire(l.slice(0, 200));
      if (btn) majBouton(btn);
      return id;
    });
  }
  function oublier(id) {
    var l = lire(), x = l.filter(function (e) { return e.id === id; })[0]; if (!x) return Promise.resolve();
    var reste = l.filter(function (e) { return e.id !== id; }), garde = {};
    reste.forEach(function (e) { (e.urls || []).forEach(function (u) { garde[u] = 1; }); });
    ecrire(reste);
    return caches.open(GARDE).then(function (c) { return Promise.all((x.urls || []).filter(function (u) { return !garde[u]; }).map(function (u) { return c.delete(u, { ignoreSearch: true }); })); });
  }
  function oublierTout() {
    ecrire([]);
    return caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return /^cr-(garde|data|ext)-/.test(n); }).map(function (n) { return caches.delete(n); })); });
  }
  function ouvrirPage(x) {
    fermerFen();
    if (x.url && !x.hash) { location.href = x.url; return; }
    if (x.type === 'compagnie' && window.CR_PAGES) { try { CR_PAGES.compagnie(x.k); return; } catch (e) {} }
    if (x.type === 'typeavion') { try { go('avions'); setTimeout(function () { openSheet(x.k); var a = $('#avSheet'); if (a) a.scrollIntoView({ behavior: 'smooth' }); }, 150); return; } catch (e) {} }
    if (location.hash === x.hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x.hash;
  }
  function majBouton(b) {
    var id = identite(), x = id && lire().filter(function (e) { return e.id === id.id; })[0];
    b.disabled = false; b.classList.toggle('ok', !!x);
    b.textContent = x ? '✅ Gardée hors ligne ✓' : '📥 Garder hors ligne';
    var n = b.parentNode && b.parentNode.querySelector('.crg-n');
    if (n) n.textContent = x ? mo(x.octets) + ' · le ' + quand(x.le) + (navigator.onLine ? ' · toucher pour mettre à jour' : '') : '';
  }
  function ligne() {
    var d = document.createElement('div'); d.className = 'crg-l';
    d.innerHTML = '<button type="button" class="crg-b">📥 Garder hors ligne</button><button type="button" class="crg-v">Pages gardées</button><span class="crg-n"></span>';
    d.querySelector('.crg-b').onclick = function () { garder(this); };
    d.querySelector('.crg-v').onclick = ouvrir;
    return d;
  }
  function boutons() {
    marquer();
    var v = vue();
    if (v === 'avion') {
      var p = $('#cr-av .cr-av-p');
      if (p && p.children.length > 1 && !p.querySelector('.crg-l')) { var h = p.querySelector('h2,h3'); var d0 = ligne(); if (h) h.insertAdjacentElement('afterend', d0); else p.insertBefore(d0, p.firstChild); }
      var b0 = p && p.querySelector('.crg-b'); if (b0 && !b0.disabled) majBouton(b0);
      return;
    }
    if (v === 'accueil') return accueil();
    var s = $('section[data-view="' + v + '"]'); if (!s) return;
    var l = s.querySelector('.crg-l');
    if (!l) { l = ligne(); var band = s.querySelector(':scope > .v26-band'), h2 = s.querySelector('h2'); if (band) band.appendChild(l); else if (h2) h2.insertAdjacentElement('afterend', l); else s.insertBefore(l, s.firstChild); }
    var h3s = v === 'avions' && $('#avSheet .sheet h3');
    if (h3s && !$('#avSheet .crg-l')) h3s.insertAdjacentElement('afterend', ligne());
    s.querySelectorAll('.crg-b').forEach(function (b) { if (!b.disabled) majBouton(b); });
  }
  function accueil() {
    var s = $('section[data-view="accueil"]'); if (!s) return;
    var l = lire(), a = $('#crgAcc');
    if (!l.length && navigator.onLine !== false) { if (a) a.remove(); return; }
    if (!a) {
      a = document.createElement('p'); a.id = 'crgAcc'; a.className = 'crg-l'; a.innerHTML = '<button type="button" class="crg-v"></button>';
      a.querySelector('button').onclick = ouvrir;
      var t = s.querySelector('.toc') || s.querySelector('h2'); if (t) t.insertAdjacentElement('beforebegin', a); else s.appendChild(a);
    }
    a.querySelector('button').textContent = '📥 Hors ligne : ' + (l.length ? l.length + ' page' + (l.length > 1 ? 's' : '') + ' gardée' + (l.length > 1 ? 's' : '') : 'pages déjà consultées');
  }

  /* ---------- Fenêtre « Hors ligne sur ce téléphone » ---------- */
  function fermerFen() { var f = $('#crgFen'); if (f) f.remove(); }
  function ouvrir() {
    fermerFen();
    var f = document.createElement('div'); f.id = 'crgFen'; f.setAttribute('role', 'dialog'); f.setAttribute('aria-modal', 'true'); f.setAttribute('aria-label', 'Hors ligne sur ce téléphone');
    f.innerHTML = '<div><h3>📥 Hors ligne sur ce téléphone</h3><p class="p">Sans réseau, l’application s’ouvre toujours ; tout ce que vous avez déjà consulté reste lisible. Les pages gardées sont mises à jour à chaque passage en ligne.</p><p class="p crg-place">Calcul de la place utilisée…</p><ul></ul><div class="fin"><button type="button" class="rouge crg-tout">🗑️ Tout oublier</button><button type="button" class="crg-f">Fermer</button></div></div>';
    f.addEventListener('click', function (e) { if (e.target === f) fermerFen(); });
    f.querySelector('.crg-f').onclick = fermerFen;
    f.querySelector('.crg-tout').onclick = function () {
      if (!confirm('Oublier toutes les pages et données gardées sur ce téléphone ? L’application restera installée et s’ouvrira toujours.')) return;
      oublierTout().then(function () { remplir(f); boutons(); var a = $('#crgAcc'); if (a) a.remove(); });
    };
    document.body.appendChild(f); remplir(f);
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { fermerFen(); document.removeEventListener('keydown', k); } });
  }
  function remplir(f) {
    var l = lire(), ul = f.querySelector('ul');
    ul.innerHTML = l.length ? l.map(function (x, i) {
      return '<li><span><b>' + esc(x.titre) + '</b><small>' + mo(x.octets) + ' · gardée le ' + esc(quand(x.le)) + '</small></span><button type="button" data-o="' + i + '">Ouvrir</button><button type="button" data-x="' + i + '" aria-label="Oublier ' + esc(x.titre) + '">Oublier</button></li>';
    }).join('') : '<li><span>Aucune page gardée pour l’instant. Touchez « 📥 Garder hors ligne » en haut d’une rubrique, d’une fiche avion, aéroport ou compagnie.</span></li>';
    ul.querySelectorAll('[data-o]').forEach(function (b) { b.onclick = function () { ouvrirPage(l[+b.dataset.o]); }; });
    ul.querySelectorAll('[data-x]').forEach(function (b) { b.onclick = function () { oublier(l[+b.dataset.x].id).then(function () { remplir(f); boutons(); }); }; });
    place().then(function (t) { var p = f.querySelector('.crg-place'); if (p) p.innerHTML = t; });
  }
  function tailleCache(nom) {
    return caches.open(nom).then(function (c) { return c.keys().then(function (k) { return Promise.all(k.map(function (r) { return c.match(r).then(function (x) { return x ? +(x.headers.get('x-cr-taille') || x.headers.get('content-length') || 0) : 0; }); })); }); })
      .then(function (l) { return l.reduce(function (a, b) { return a + b; }, 0); }).catch(function () { return 0; });
  }
  function place() {
    if (!window.caches) return Promise.resolve('Ce navigateur ne permet pas de garder des pages.');
    var est = navigator.storage && navigator.storage.estimate ? navigator.storage.estimate().catch(function () { return {}; }) : Promise.resolve({});
    var per = navigator.storage && navigator.storage.persisted ? navigator.storage.persisted().catch(function () { return false; }) : Promise.resolve(false);
    return Promise.all([est, per, tailleCache(GARDE), tailleCache('cr-data-v1'), caches.keys().then(function (k) { return tailleCache(k.filter(function (n) { return /^cr-site-v/.test(n); }).sort().pop() || 'cr-site-v4'); })]).then(function (r) {
      var e = r[0] || {}, t = '<b>Place utilisée</b> : ' + (e.usage ? mo(e.usage) : mo(r[2] + r[3] + r[4])) + (e.quota ? ' sur ' + mo(e.quota) + ' disponibles' : '') +
        ' — pages gardées ' + mo(r[2]) + ', pages déjà vues ' + mo(r[3]) + ', application ' + mo(r[4]) + '.';
      t += '<br>' + (r[1] ? '🔒 Protégé : le téléphone ne l’effacera pas tout seul.' : 'ℹ️ Le téléphone peut effacer ces données s’il manque de place.');
      return t;
    });
  }

  /* ---------- 6. Voyant « Hors ligne » (30/12/2026, séance « Réparation hors ligne ») ----------
     Toujours visible et discret, sur l'accueil et dans le menu : « ✈️ Hors ligne : prêt — X pages gardées » (le service worker
     a tout l'essentiel : l'application s'ouvre sans réseau), « Hors ligne : en préparation… » (installation en cours : garder
     l'application ouverte avec du réseau) ou « Hors ligne : pas disponible sur ce navigateur ». Toucher → aide-hors-ligne.html. */
  var etatSW = null, tEtat = 0;
  css.textContent += '.cr-voyant{display:flex;align-items:center;gap:6px;width:fit-content;max-width:100%;box-sizing:border-box;margin:6px 0 10px;padding:5px 11px;border-radius:999px;font:600 .82rem/1.3 system-ui,-apple-system,Arial,sans-serif;text-decoration:none;border:1px solid rgba(127,140,155,.45);color:inherit;background:transparent;opacity:.92}' +
    '.cr-voyant.pret{border-color:#2E7D4F;color:#2E7D4F}.cr-voyant.prep{border-color:#B7791F;color:#8A5A12}.cr-voyant.non{opacity:.75}' +
    'html.dark .cr-voyant.pret,[data-theme=dark] .cr-voyant.pret{color:#7FD3A0;border-color:#7FD3A0}html.dark .cr-voyant.prep,[data-theme=dark] .cr-voyant.prep{color:#F2C46B;border-color:#F2C46B}' +
    '#v62Feuille .cr-voyant{margin:14px 0 4px}';
  function pagesGardees() { return 1 + ((etatSW && etatSW.fiches) || 0) + lire().length; }
  function texteVoyant() {
    if (!aSW || !window.caches) return ['non', 'Hors ligne : pas disponible sur ce navigateur'];
    if (etatSW && etatSW.pret) { var n = pagesGardees(); return ['pret', '✈️ Hors ligne : prêt — ' + n + ' page' + (n > 1 ? 's' : '') + ' gardée' + (n > 1 ? 's' : '')]; }
    if (navigator.onLine === false && navigator.serviceWorker.controller) return ['pret', '✈️ Hors ligne : version gardée sur ce téléphone'];
    return ['prep', '⏳ Hors ligne : en préparation…' + (etatSW && etatSW.manque ? ' (' + etatSW.manque + ' fichiers)' : '')];
  }
  function voyant(id) {
    var a = document.createElement('a'); a.id = id; a.href = 'aide-hors-ligne.html'; a.className = 'cr-voyant'; a.setAttribute('role', 'status');
    a.title = 'Ce qui marche sans réseau, et comment préparer le téléphone'; return a;
  }
  function majVoyant() {
    var t = texteVoyant(), acc = $('section[data-view="accueil"]'), v = $('#crVoyant');
    if (acc && !v) { v = voyant('crVoyant'); var band = acc.querySelector(':scope > .v26-band'); if (band) band.insertAdjacentElement('afterend', v); else acc.insertBefore(v, acc.firstChild); }
    var fp = $('#v62Feuille .v62-fp'), w = fp && fp.querySelector('.cr-voyant');
    if (fp && !w) { w = voyant('crVoyantMenu'); fp.appendChild(w); }
    [v, w].forEach(function (n) { if (n) { n.className = 'cr-voyant ' + t[0]; if (n.textContent !== t[1]) n.textContent = t[1]; } });
  }
  function demanderEtat() {
    clearTimeout(tEtat);
    var c = aSW && navigator.serviceWorker.controller;
    if (c) c.postMessage({ t: 'etat' });
    majVoyant();
    tEtat = setTimeout(demanderEtat, etatSW && etatSW.pret ? 60e3 : 2500);
  }
  if (aSW) navigator.serviceWorker.addEventListener('controllerchange', function () { setTimeout(demanderEtat, 300); });
  document.addEventListener('click', function () { setTimeout(majVoyant, 60); setTimeout(majVoyant, 450); }, true); // menu ouvert ou redessiné

  /* Boutons posés sur la page affichée (rubriques, fiches) */
  var tB = 0, obs = new MutationObserver(function () { clearTimeout(tB); tB = setTimeout(boutons, 400); });
  function demarrer() {
    boutons(); majBandeaux(); demanderEtat();
    obs.observe(document.body, { childList: true, subtree: false });
    var av = $('#cr-av'); if (av) obs.observe(av, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    setInterval(function () { var a = $('#cr-av'); if (a && !a.dataset.crg) { a.dataset.crg = 1; obs.observe(a, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); } }, 1500);
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#crgFen,.crg-l')) return; clearTimeout(tB); tB = setTimeout(boutons, 450); }, true);
  /* 30/12/2026 (séance 2 « Finition et vitesse ») : boutons posés dès DOMContentLoaded (et non 0,9 s plus tard) : la ligne
     « 📥 Garder hors ligne · Pages gardées » ne fait plus descendre toute la rubrique d'≈ 100 px au téléphone (cause commune des
     sauts de mise en page ≈ 0,2-0,3 mesurés par le robot mesure-vitesse sur presque toutes les pages). */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();

  window.CRHorsLigne = { ouvrir: ouvrir, garder: garder, liste: lire, oublierTout: oublierTout, verifierMaj: verifierMaj, place: place, manques: manques };
})();
