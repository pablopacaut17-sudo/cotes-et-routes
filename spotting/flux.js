/* Cotes & Routes — moteur de flux ADS-B partagé (21/12/2026, demande de Pablo du 15/12 : « le radar est trop long à se mettre à jour »).
   Utilisé par le radar spotting (spotting/radar.js) ET par la carte en direct du site (design/site-v69.js).
   - Sources interrogées en course : la dernière source gagnante part tout de suite ; si elle n'a pas répondu en 0,9 s, les
     suivantes partent en parallèle ; la première réponse valable (avec des avions) gagne, les autres sont annulées.
     Au premier appel, toutes partent ensemble (premier affichage rapide).
   - Politesse envers les services gratuits : une seule requête à la fois par source, jamais plus d'une toutes les 3 s ;
     (OpenSky n'est pas appelé depuis le navigateur : son API refuse les autres sites ; sa photographie mondiale, prise par le
     robot du site toutes les 5 min, sert de secours) ; délai d'attente de 4 s ; une source en erreur
     est mise de côté 30 s.
   - Dernières positions gardées (mémoire par avion) et extrapolation par cap et vitesse entre deux mises à jour.
   - Enrichissement par la base fait une seule fois par avion (cache).
   - Boucle de mise à jour : 5 s par défaut (minimum 3 s), en pause quand l'onglet est caché.
   - Aviation militaire et drones toujours écartés.
   30/12/2026 « Radar rapide » (Pablo, en Inde : « le radar est beaucoup trop lent ») :
   - une source annulée par nous (une autre a gagné, ou secours) n'est plus comptée en erreur ni mise de côté 30 s
     (c'était la cause des avions figés : en 4G lointaine, toutes les sources finissaient « de côté » et seule la
     photographie mondiale restait) ;
   - option provisoire(res) : la photographie mondiale est montrée tout de suite, mais la course continue jusqu'au direct ;
   - option completer : là où il y a peu d'antennes, les avions de la photographie mondiale absents du direct sont ajoutés
     (res.couverture = {faible, direct, monde, age}) ;
   - les avions de la photographie sont avancés selon leur cap et leur vitesse jusqu'à maintenant (15 min au plus). */
(function (g) {
  'use strict';
  var RELAIS = 'https://radar-spotting.pablopacaut17.workers.dev';
  var MONDE = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/direct/monde.json';
  var MIL = /^(C17|C5M?|C130|C30J|C160|C295|CN35|A400|K35R|K35E|KC10|KC46|MRTT|A3TT|E3TF|E3CF|E6|E8|P3|P8|F15|F16|F18|F22|F35|FA18|EUFI|RFAL|MIR2|M2KD|TOR|HAWK|T38|B1|B2|B52|U2|H47|CH47|H53|H60|UH60|NH90|EH10|TIGR|MI24|MI8|IL78|AN12|AN26|TU95|TU22|SU24|SU27|SU30|SU34|SU35|MG29|MG31|J10|JF17|GRIF|ALPJ|PC21|TEX2|T6|G2CA|Q4|Q9|MQ9|RQ4|HRON|TB2)$/;
  function nm2deg(e, r) { return { a: r * 1.852 / 110.57, b: r * 1.852 / (111.32 * Math.cos(e * Math.PI / 180)) }; }
  var SOURCES = [
    { id: 'relais', nom: 'relais Cotes & Routes', site: 'https://pablopacaut17-sudo.github.io/cotes-et-routes/', min: 3000,
      url: function (la, lo, r, q) { return (q.relais || RELAIS).replace(/\/$/, '') + '/adsb?lat=' + la + '&lon=' + lo + '&nm=' + r; },
      chemin: function (c, q) { return (q.relais || RELAIS).replace(/\/$/, '') + '/v2/' + c; } },
    { id: 'adsblol', nom: 'adsb.lol', site: 'https://adsb.lol', min: 3000,
      url: function (la, lo, r) { return 'https://api.adsb.lol/v2/point/' + la + '/' + lo + '/' + r; },
      chemin: function (c) { return 'https://api.adsb.lol/v2/' + c; } },
    { id: 'adsbfi', nom: 'adsb.fi', site: 'https://adsb.fi', min: 3000,
      url: function (la, lo, r) { return 'https://opendata.adsb.fi/api/v3/lat/' + la + '/lon/' + lo + '/dist/' + r; } },
    { id: 'aplive', nom: 'airplanes.live', site: 'https://airplanes.live', min: 3000,
      url: function (la, lo, r) { return 'https://api.airplanes.live/v2/point/' + la + '/' + lo + '/' + r; },
      chemin: function (c) { return 'https://api.airplanes.live/v2/' + c; } }
  ];
  var ET = {}; SOURCES.forEach(function (s) { ET[s.id] = { occupe: false, t: 0, ms: 0, ok: 0, err: 0, vide: 0, horsJeu: 0, dernierEtat: '' }; });
  var gagnant = null, enCours = {}, journal = [], DERN = {};

  function militaire(a) {
    if (!a) return true;
    if (1 & (a.dbFlags || 0)) return true;
    if (a.category === 'B6') return true; // drones
    return MIL.test(String(a.t || '').toUpperCase());
  }
  /* Format commun : celui de readsb (adsb.lol, adsb.fi, airplanes.live, relais) ; OpenSky converti. */
  function normaliser(j) {
    if (j && Array.isArray(j.states)) j = { ac: j.states.map(function (s) { return { hex: s[0], flight: s[1] || '', lat: s[6], lon: s[5], alt_baro: s[8] ? 'ground' : (s[7] != null ? Math.round(s[7] / 0.3048) : undefined), alt_geom: s[13] != null ? Math.round(s[13] / 0.3048) : undefined, gs: s[9] != null ? s[9] * 1.94384 : undefined, track: s[10], baro_rate: s[11] != null ? Math.round(s[11] * 196.85) : undefined, squawk: s[14], pays: s[2], seen_pos: s[3] ? Math.max(0, Date.now() / 1e3 - s[3]) : 0 }; }) };
    return ((j && (j.ac || j.aircraft)) || []).filter(function (a) { return typeof a.lat === 'number' && typeof a.lon === 'number' && !militaire(a); });
  }
  function appel(s, url, delai) {
    var e = ET[s.id], now = Date.now();
    if (e.occupe) return Promise.reject('occupée');
    if (now - e.t < s.min) return Promise.reject('attente');
    if (now < e.horsJeu) return Promise.reject('mise de côté');
    e.occupe = true; e.t = now;
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, annule = false;
    var minu = setTimeout(function () { if (ctl) ctl.abort(); }, delai || 4000);
    var p = fetch(url, ctl ? { signal: ctl.signal, cache: 'no-store' } : { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw 'erreur ' + r.status; return r.json();
    }).then(function (j) {
      var ms = Date.now() - now; e.ms = e.ms ? Math.round(e.ms * 0.6 + ms * 0.4) : ms;
      var L = normaliser(j); if (L.length) { e.ok++; e.dernierEtat = L.length + ' avions en ' + ms + ' ms'; } else { e.vide++; e.dernierEtat = 'vide en ' + ms + ' ms'; }
      return { avions: L, json: j, source: s, ms: ms, brut: (j && j.ac) ? j.ac.length : L.length };
    }, function (x) {
      if (annule) { e.dernierEtat = 'annulée (une autre source a répondu)'; throw e.dernierEtat; }
      e.err++; e.horsJeu = Date.now() + 30000;
      e.dernierEtat = x && x.name === 'AbortError' ? 'trop lente (> ' + ((delai || 4000) / 1000) + ' s)' : (typeof x === 'string' ? x : 'bloquée');
      throw e.dernierEtat;
    });
    p.annuler = function () { annule = true; if (ctl) try { ctl.abort(); } catch (x) {} };
    p.then(fin, fin);
    function fin() { clearTimeout(minu); e.occupe = false; }
    return p;
  }
  /* Course entre les sources. q = {lat, lon, nm} ou {chemin:'type/A388'} ; options relais (adresse du Worker). */
  function charger(q) {
    var cle = q.chemin || (q.lat.toFixed(2) + ',' + q.lon.toFixed(2) + ',' + q.nm);
    if (enCours[cle]) return enCours[cle];
    var la = (+q.lat).toFixed(4), lo = (+q.lon).toFixed(4), r = Math.max(1, Math.min(250, Math.round(q.nm || 40)));
    var liste = SOURCES.filter(function (s) { return q.chemin ? !!s.chemin : true; });
    if (q.relais === '') liste = liste.filter(function (s) { return s.id !== 'relais'; });
    liste.sort(function (a, b) {
      if (gagnant && a.id === gagnant) return -1; if (gagnant && b.id === gagnant) return 1;
      if (!!a.dernier !== !!b.dernier) return a.dernier ? 1 : -1;
      return (ET[a.id].err - ET[b.id].err) || ((ET[a.id].ms || 9e3) - (ET[b.id].ms || 9e3));
    });
    var t0 = Date.now(), premiere = !gagnant;
    var p = new Promise(function (ok, ko) {
      var lances = [], finis = 0, fini = false, videMeilleur = null, raisons = [], idx = 0, minuteurs = [];
      function lancer() {
        if (fini || idx >= liste.length) return;
        var s = liste[idx++], url = q.chemin ? s.chemin(q.chemin, q) : s.url(la, lo, r, q), pr;
        try { pr = appel(s, url, q.delai || 4000); } catch (x) { pr = Promise.reject('erreur'); }
        lances.push(pr);
        pr.then(function (res) {
          if (fini) return;
          if (res.avions.length || q.chemin) { gagner(res); }
          else { videMeilleur = videMeilleur || res; raisons.push(s.nom + ' : vide'); suivant(); }
        }, function (x) { raisons.push(s.nom + ' : ' + x); suivant(); });
      }
      function suivant() {
        finis++;
        if (fini) return;
        if (finis >= liste.length) { fini = true; nettoyer(); if (videMeilleur) finir(videMeilleur); else secours(); return; }
        if (finis >= idx) lancer();
      }
      function gagner(res) {
        fini = true; gagnant = res.source.id; nettoyer();
        lances.forEach(function (x) { if (x.annuler) x.annuler(); });
        finir(res);
      }
      /* direct reçu : complété par la photographie mondiale là où il y a peu d'antennes (option completer) */
      function finir(res) {
        if (!q.completer || q.chemin) { ok(fin(res)); return; }
        var peu = res.avions.length < 15;
        if (mondeD || !peu) {
          if (peu && Date.now() - mondeT > 120000) monde().catch(function () {}); // photographie rafraîchie en arrière-plan
          ok(fin(fusion(res, mondeD, q, r))); return;
        }
        if (q.provisoire) try { q.provisoire(fin(res)); } catch (x) {}
        monde().then(function (M) { ok(fin(fusion(res, M, q, r))); }, function () { ok(fin(res)); });
      }
      function secours() {
        // toutes les sources sont en attente (appel trop rapproché) : dernière réponse gardée ; sinon photographie mondiale
        var d = DERN[cle]; if (d && Date.now() - d.t < 30000) { ok(d.res); return; }
        if (q.chemin) { ko(new Error('aucune source joignable (' + raisons.join(', ') + ')')); return; }
        monde().then(function (M) {
          var L = autourMaintenant(M, +q.lat, +q.lon, r), age = Math.round((Date.now() / 1e3 - M.t) / 60);
          var res = { couverture: { faible: true, direct: 0, monde: L.length, age: age }, avions: L, json: { ac: L }, source: { id: 'monde', nom: 'photographie OpenSky du site (il y a ' + age + ' min)', site: 'https://opensky-network.org' }, ms: 0, brut: L.length, secours: true };
          ok(fin(res));
        }).catch(function () { ko(new Error('aucune source joignable (' + raisons.join(', ') + ')')); });
      }
      function nettoyer() { minuteurs.forEach(clearTimeout); }
      function fin(res) {
        res.total = Date.now() - t0; res.raisons = raisons; if (!q.chemin) res.lieu = { lat: +q.lat, lon: +q.lon };
        res.credit = 'Données : <a href="' + res.source.site + '" target="_blank" rel="noopener">' + res.source.nom + '</a> (réseau ADS-B communautaire, usage personnel non commercial) · réponse en ' + (res.total / 1000).toFixed(1).replace('.', ',') + ' s';
        memoriser(res.avions); if (!res.secours) DERN[cle] = { t: Date.now(), res: res };
        if (!q.chemin && !res.provisoire) try { if ((res.couverture && res.couverture.faible) || res.secours || res.avions.length < 5) localStorage.setItem('cr_peu', String(Date.now())); else localStorage.removeItem('cr_peu'); } catch (x) {}
        journal.push({ t: Date.now(), source: res.source.nom, ms: res.total, n: res.avions.length }); if (journal.length > 30) journal.shift();
        return res;
      }
      // premier appel : toutes les sources (sauf OpenSky, gardée en dernier recours) partent ensemble
      var nbPremier = premiere ? liste.filter(function (s) { return !s.dernier; }).length : 1;
      for (var i = 0; i < nbPremier; i++) lancer();
      // puis : relance des suivantes si rien n'est arrivé en 0,9 s, puis 2,2 s (OpenSky en dernier)
      minuteurs.push(setTimeout(function () { if (!fini) { lancer(); lancer(); } }, 900));
      minuteurs.push(setTimeout(function () { while (!fini && idx < liste.length) lancer(); }, 2200));
      if (!q.chemin) {
        // 31/12 : photographie demandée tout de suite là où le direct manquait la dernière fois (Chine…), sinon à 0,6 s
        var peu = false; try { peu = Date.now() - (+localStorage.getItem('cr_peu') || 0) < 864e5 || Date.now() < rawKo(); } catch (x) {}
        if (peu) monde().catch(function () {}); else minuteurs.push(setTimeout(function () { if (!fini) monde().catch(function () {}); }, 600));
        minuteurs.push(setTimeout(function () {
          if (fini) return;
          monde().then(function (M) {
            if (fini) return;
            var L = autourMaintenant(M, +q.lat, +q.lon, r), age = Math.round((Date.now() / 1e3 - M.t) / 60);
            var pr = { provisoire: true, couverture: { faible: false, direct: 0, monde: L.length, age: age }, avions: L, json: { ac: L }, source: { id: 'monde', nom: 'photographie OpenSky du site (il y a ' + age + ' min), en attendant le direct', site: 'https://opensky-network.org' }, ms: 0, brut: L.length, secours: true };
            // radar : on montre la photographie tout de suite, mais la course continue jusqu'au direct
            if (q.provisoire) { try { q.provisoire(fin(pr)); } catch (x) {} return; }
            fini = true; nettoyer(); lances.forEach(function (x) { if (x.annuler) x.annuler(); });
            ok(fin({ avions: L, json: { ac: L }, source: { id: 'monde', nom: 'photographie OpenSky du site (il y a ' + age + ' min), en attendant le direct', site: 'https://opensky-network.org' }, ms: 0, brut: L.length, secours: true }));
          }).catch(function () {});
        }, 1200));
      }
    });
    enCours[cle] = p;
    var lib = function () { delete enCours[cle]; };
    p.then(lib, lib);
    return p;
  }

  /* Mémoire des dernières positions (par avion) et extrapolation. */
  var MEM = {};
  function memoriser(L) {
    var now = Date.now();
    L.forEach(function (a) {
      var h = String(a.hex || '').toLowerCase(); if (!h) return;
      var t = now - 1000 * (+a.seen_pos || 0), m = MEM[h];
      if (!m) m = MEM[h] = { piste: [] };
      m.a = a; m.t = t;
      var dern = m.piste[m.piste.length - 1];
      if (!dern || Math.abs(dern[0] - a.lat) + Math.abs(dern[1] - a.lon) > 0.004) { m.piste.push([a.lat, a.lon, t, typeof a.alt_baro === 'number' ? a.alt_baro : 0]); if (m.piste.length > 400) m.piste.shift(); }
    });
    for (var k in MEM) if (now - MEM[k].t > 15 * 60000) delete MEM[k];
  }
  function extrapoler(a, t, maxS) {
    var m = MEM[String(a.hex || '').toLowerCase()], t0 = m && m.a === a ? m.t : (a._t || Date.now());
    var dt = Math.max(0, Math.min((maxS || 60), ((t || Date.now()) - t0) / 1000));
    if (a.alt_baro === 'ground' || typeof a.gs !== 'number' || typeof a.track !== 'number' || a.gs < 40 || !dt) return [a.lat, a.lon];
    var km = a.gs * 1.852 * dt / 3600, c = a.track * Math.PI / 180;
    return [a.lat + km * Math.cos(c) / 110.57, a.lon + km * Math.sin(c) / (111.32 * Math.cos(a.lat * Math.PI / 180))];
  }

  /* Enrichissement une seule fois par avion. */
  var ENR = {};
  function enrichirUneFois(a, fn) {
    var h = String(a.hex || '').toLowerCase(), c = ENR[h];
    if (c && c.f === (a.flight || '')) { a._cr = c.cr; if (!a.t && c.t) a.t = c.t; return a._cr; }
    var cr = fn(a); ENR[h] = { f: a.flight || '', cr: cr, t: a.t }; return cr;
  }

  /* Boucle de mise à jour : période en secondes (≥ 3), en pause quand l'onglet est caché, sans chevauchement. */
  function boucle(tick, periode) {
    var b = { actif: true, minu: null };
    function pas() {
      if (!b.actif) return;
      var s = Math.max(3, +(typeof periode === 'function' ? periode() : periode) || 5);
      if (document.hidden) { b.minu = null; return; }
      var r, t0 = Date.now(); try { r = tick(); } catch (e) {}
      Promise.resolve(r).then(suite, suite);
      // 30/12 : la période compte depuis le début de la mise à jour (une réponse lente ne rallonge plus l'intervalle), 1 s d'écart au moins
      function suite() { if (b.actif && !document.hidden) b.minu = setTimeout(pas, Math.max(1000, s * 1000 - (Date.now() - t0))); else b.minu = null; }
    }
    b.vis = function () { if (b.actif && !document.hidden && !b.minu) pas(); };
    document.addEventListener('visibilitychange', b.vis);
    b.minu = setTimeout(pas, Math.max(3, +(typeof periode === 'function' ? periode() : periode) || 5) * 1000);
    return b;
  }
  function arreter(b) {
    if (!b) return;
    if (typeof b === 'number') { clearInterval(b); return; }
    b.actif = false; clearTimeout(b.minu); document.removeEventListener('visibilitychange', b.vis);
  }

  /* Photographie du trafic mondial (OpenSky, toutes les 5 min, robot monde-direct.yml) : dernier recours et mode « Monde ». */
  var mondeP = null, mondeT = 0, mondeD = null;
  /* 31/12 « Radar rapide 2 » (Chine) : raw.githubusercontent.com est souvent bloqué ou pendant en Chine. Copie servie par le site
     lui-même (spotting/monde-site.json, même origine, publiée par monde-direct.yml toutes les 30 min, zones hors Europe et
     Amérique du Nord, là où le direct manque) ; la photographie complète (raw) est préférée si elle répond en 2 s, abandonnée à
     2,5 s, et mise de côté 30 min après un échec (souvenir gardé d'une ouverture à l'autre). Jamais d'attente sans fin. */
  var BASE = (function () {
    try { var sc = document.currentScript && document.currentScript.src; if (sc) return sc.replace(/[^\/]*$/, ''); } catch (x) {}
    try { return location.pathname.indexOf('/spotting/') >= 0 ? './' : 'spotting/'; } catch (x) { return 'spotting/'; }
  })();
  var MONDE_SITE = BASE + 'monde-site.json';
  function rawKo() { try { return +localStorage.getItem('cr_raw_ko') || 0; } catch (x) { return 0; } }
  function noterRawKo(v) { try { if (v) localStorage.setItem('cr_raw_ko', String(v)); else localStorage.removeItem('cr_raw_ko'); } catch (x) {} }
  /* ms : délai pour obtenir la RÉPONSE (en-têtes) : un service bloqué qui ne répond jamais est abandonné vite ; une fois la réponse
     commencée, le téléchargement a 20 s (réseau lent mais joignable). */
  function lireJson(url, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, minu;
    function stop() { if (ctl) try { ctl.abort(); } catch (x) {} }
    return new Promise(function (ok, ko) {
      minu = setTimeout(function () { stop(); ko(new Error('ne répond pas')); }, ms);
      fetch(url, ctl ? { signal: ctl.signal, cache: 'no-store' } : { cache: 'no-store' }).then(function (r) {
        clearTimeout(minu); if (!r.ok) throw new Error('absente');
        minu = setTimeout(function () { stop(); ko(new Error('trop lente')); }, 20000);
        return r.json();
      }).then(function (j) { clearTimeout(minu); ok(j); }, function (e) { clearTimeout(minu); ko(e); });
    });
  }
  function convertir(j, origine) {
    var t = (j.t || Date.now() / 1e3);
    return { t: t, origine: origine, partielle: !!j.partielle, avions: (j.avions || []).map(function (x) { return { hex: x[0], flight: x[1] || '', lat: x[2], lon: x[3], alt_baro: x[5] ? 'ground' : (x[4] == null ? undefined : Math.round(x[4] / 0.3048)), gs: x[6] == null ? undefined : x[6] / 1.852, track: x[7], pays: x[8], seen_pos: Math.max(0, Date.now() / 1e3 - t), _monde: 1 }; }).filter(function (a) { return typeof a.lat === 'number' && typeof a.lon === 'number'; }) };
  }
  function monde() {
    if (mondeP && Date.now() - mondeT < 120000) return mondeP;
    if (mondeD && Date.now() - mondeT < 120000) return Promise.resolve(mondeD);
    mondeT = Date.now();
    var minute = Math.floor(Date.now() / 6e4);
    mondeP = new Promise(function (ok, ko) {
      var fini = false, site = null, rawFini = false, siteFini = false, essaiRaw = Date.now() > rawKo(), debut = Date.now();
      function rendre(M) { if (!fini) { fini = true; ok(M); } else if (!mondeD || M.t > mondeD.t || (mondeD.partielle && !M.partielle)) mondeD = M; }
      function verifier() {
        if (fini) return;
        if (rawFini && site) return rendre(site);
        if (rawFini && siteFini) { fini = true; ko(new Error('photographie du trafic mondial absente')); }
      }
      if (essaiRaw) {
        lireJson(MONDE + '?t=' + minute, 2500).then(function (j) { noterRawKo(0); rawFini = true; rendre(convertir(j, 'raw')); },
          function () { noterRawKo(Date.now() + 30 * 60000); rawFini = true; verifier(); });
        setTimeout(function () { if (site && !fini) rendre(site); }, 1500); // raw lente : la copie du site d'abord (raw la remplace dès qu'elle arrive)
      } else rawFini = true;
      lireJson(MONDE_SITE + '?t=' + Math.floor(minute / 5), 6000).then(function (j) {
        siteFini = true; site = convertir(j, 'site'); site.partielle = true;
        if (rawFini || Date.now() - debut >= 1500) rendre(site); else verifier();
      }, function () { siteFini = true; verifier(); });
    });
    mondeP.then(function (M) { if (!mondeD || M.t >= mondeD.t || mondeD.partielle) mondeD = M; }, function () { mondeP = null; });
    return mondeP;
  }
  /* avions de la photographie avancés selon leur cap et leur vitesse jusqu'à maintenant (15 min au plus) */
  function autourMaintenant(M, lat, lon, nm) {
    var dt = Math.max(0, Math.min(900, Date.now() / 1e3 - M.t)), age = Math.round((Date.now() / 1e3 - M.t) / 60);
    return autour(M.avions, lat, lon, nm + 270).map(function (a) {
      var b = {}; for (var k in a) b[k] = a[k];
      b.seen_pos = 0; b._monde = 1; b._age = age;
      if (a.alt_baro !== 'ground' && typeof a.gs === 'number' && typeof a.track === 'number' && a.gs >= 40 && dt) {
        var km = a.gs * 1.852 * dt / 3600, c = a.track * Math.PI / 180;
        b.lat = a.lat + km * Math.cos(c) / 110.57; b.lon = a.lon + km * Math.sin(c) / (111.32 * Math.cos(a.lat * Math.PI / 180)); b._estime = 1;
      }
      return b;
    }).filter(function (a) { var x = (a.lon - lon) * 111.32 * Math.cos(lat * Math.PI / 180), y = (a.lat - lat) * 110.57, km = nm * 1.852; return x * x + y * y <= km * km; });
  }
  /* peu d'antennes : le direct a nettement moins d'avions que la photographie → on ajoute ceux qui manquent */
  function fusion(res, M, q, nm) {
    if (!M || !res) return res;
    var Lm = autourMaintenant(M, +q.lat, +q.lon, nm), n = res.avions.length, age = Math.round((Date.now() / 1e3 - M.t) / 60);
    if (age > 75 || Lm.length < 3 || n >= 0.6 * Lm.length) { res.couverture = { faible: false, direct: n, monde: 0, age: age }; return res; }
    var vu = {}; res.avions.forEach(function (a) { vu[String(a.hex || '').toLowerCase()] = 1; });
    var plus = Lm.filter(function (a) { return !vu[String(a.hex || '').toLowerCase()]; });
    var o = {}; for (var k in res) o[k] = res[k];
    o.avions = res.avions.concat(plus); o.json = { ac: o.avions }; o.brut = o.avions.length;
    o.couverture = { faible: true, direct: n, monde: plus.length, age: age };
    o.source = { id: res.source.id, nom: res.source.nom + ' + photographie OpenSky du site (il y a ' + age + ' min)', site: res.source.site };
    return o;
  }
  function autour(L, lat, lon, nm) {
    var km = nm * 1.852; return L.filter(function (a) { var x = (a.lon - lon) * 111.32 * Math.cos(lat * Math.PI / 180), y = (a.lat - lat) * 110.57; return x * x + y * y <= km * km; });
  }

  /* Pays d'immatriculation d'après l'adresse OACI 24 bits (plages attribuées par l'OACI), sinon d'après le préfixe. */
  var PLAGES = [[0x008000, 0x00FFFF, 'Afrique du Sud'], [0x010000, 0x017FFF, 'Égypte'], [0x020000, 0x027FFF, 'Maroc'], [0x028000, 0x02FFFF, 'Tunisie'], [0x034000, 0x034FFF, 'Cameroun'], [0x038000, 0x038FFF, 'Côte d’Ivoire'], [0x040000, 0x040FFF, 'Éthiopie'], [0x04C000, 0x04C3FF, 'Kenya'], [0x064000, 0x064FFF, 'Nigeria'], [0x06A000, 0x06A3FF, 'Qatar'], [0x070000, 0x070FFF, 'Sénégal'], [0x0A0000, 0x0A7FFF, 'Algérie'], [0x0AC000, 0x0ACFFF, 'Colombie'], [0x0B0000, 0x0B0FFF, 'Cuba'], [0x0D0000, 0x0D7FFF, 'Mexique'], [0x0D8000, 0x0DFFFF, 'Venezuela'], [0x100000, 0x1FFFFF, 'Russie'], [0x300000, 0x33FFFF, 'Italie'], [0x340000, 0x37FFFF, 'Espagne'], [0x380000, 0x3BFFFF, 'France'], [0x3C0000, 0x3FFFFF, 'Allemagne'], [0x400000, 0x43FFFF, 'Royaume-Uni'], [0x440000, 0x447FFF, 'Autriche'], [0x448000, 0x44FFFF, 'Belgique'], [0x450000, 0x457FFF, 'Bulgarie'], [0x458000, 0x45FFFF, 'Danemark'], [0x460000, 0x467FFF, 'Finlande'], [0x468000, 0x46FFFF, 'Grèce'], [0x470000, 0x477FFF, 'Hongrie'], [0x478000, 0x47FFFF, 'Norvège'], [0x480000, 0x487FFF, 'Pays-Bas'], [0x488000, 0x48FFFF, 'Pologne'], [0x490000, 0x497FFF, 'Portugal'], [0x498000, 0x49FFFF, 'Tchéquie'], [0x4A0000, 0x4A7FFF, 'Roumanie'], [0x4A8000, 0x4AFFFF, 'Suède'], [0x4B0000, 0x4B7FFF, 'Suisse'], [0x4B8000, 0x4BFFFF, 'Turquie'], [0x4C0000, 0x4C7FFF, 'Serbie'], [0x4C8000, 0x4C83FF, 'Chypre'], [0x4CA000, 0x4CAFFF, 'Irlande'], [0x4CC000, 0x4CCFFF, 'Islande'], [0x4D0000, 0x4D03FF, 'Luxembourg'], [0x4D2000, 0x4D23FF, 'Malte'], [0x4D4000, 0x4D43FF, 'Monaco'], [0x501C00, 0x501FFF, 'Croatie'], [0x502C00, 0x502FFF, 'Lettonie'], [0x503C00, 0x503FFF, 'Lituanie'], [0x505C00, 0x505FFF, 'Slovaquie'], [0x506C00, 0x506FFF, 'Slovénie'], [0x508000, 0x50FFFF, 'Ukraine'], [0x511000, 0x5113FF, 'Estonie'], [0x514000, 0x5143FF, 'Géorgie'], [0x600000, 0x6003FF, 'Arménie'], [0x600800, 0x600BFF, 'Azerbaïdjan'], [0x683000, 0x6833FF, 'Kazakhstan'], [0x700000, 0x700FFF, 'Afghanistan'], [0x702000, 0x702FFF, 'Bangladesh'], [0x706000, 0x706FFF, 'Koweït'], [0x70C000, 0x70C3FF, 'Oman'], [0x710000, 0x717FFF, 'Arabie saoudite'], [0x718000, 0x71FFFF, 'Corée du Sud'], [0x728000, 0x72FFFF, 'Irak'], [0x730000, 0x737FFF, 'Iran'], [0x738000, 0x73FFFF, 'Israël'], [0x740000, 0x747FFF, 'Jordanie'], [0x748000, 0x74FFFF, 'Liban'], [0x750000, 0x757FFF, 'Malaisie'], [0x758000, 0x75FFFF, 'Philippines'], [0x760000, 0x767FFF, 'Pakistan'], [0x768000, 0x76FFFF, 'Singapour'], [0x770000, 0x777FFF, 'Sri Lanka'], [0x780000, 0x7BFFFF, 'Chine'], [0x7C0000, 0x7FFFFF, 'Australie'], [0x800000, 0x83FFFF, 'Inde'], [0x840000, 0x87FFFF, 'Japon'], [0x880000, 0x887FFF, 'Thaïlande'], [0x888000, 0x88FFFF, 'Viêt Nam'], [0x894000, 0x894FFF, 'Bahreïn'], [0x896000, 0x896FFF, 'Émirats arabes unis'], [0x899000, 0x8993FF, 'Taïwan'], [0x8A0000, 0x8A7FFF, 'Indonésie'], [0xA00000, 0xAFFFFF, 'États-Unis'], [0xC00000, 0xC3FFFF, 'Canada'], [0xC80000, 0xC87FFF, 'Nouvelle-Zélande'], [0xE00000, 0xE3FFFF, 'Argentine'], [0xE40000, 0xE7FFFF, 'Brésil'], [0xE80000, 0xE80FFF, 'Chili'], [0xE84000, 0xE84FFF, 'Pérou']];
  var PREF = { 'F-': 'France', 'D-': 'Allemagne', 'G-': 'Royaume-Uni', 'EC-': 'Espagne', 'I-': 'Italie', 'EI-': 'Irlande', 'HB-': 'Suisse', 'OO-': 'Belgique', 'PH-': 'Pays-Bas', 'OE-': 'Autriche', 'LX-': 'Luxembourg', 'CS-': 'Portugal', 'SE-': 'Suède', 'LN-': 'Norvège', 'OY-': 'Danemark', 'OH-': 'Finlande', 'SP-': 'Pologne', 'OK-': 'Tchéquie', 'HA-': 'Hongrie', 'YR-': 'Roumanie', 'LZ-': 'Bulgarie', 'SX-': 'Grèce', 'TC-': 'Turquie', '9H-': 'Malte', 'C-': 'Canada', 'VH-': 'Australie', 'B-': 'Chine', 'A6-': 'Émirats arabes unis', 'A7-': 'Qatar', 'HZ-': 'Arabie saoudite', 'VT-': 'Inde', 'CN-': 'Maroc', '7T-': 'Algérie', 'TS-': 'Tunisie', 'LV-': 'Argentine', '9V-': 'Singapour', '4X-': 'Israël', 'SU-': 'Égypte', 'ZS-': 'Afrique du Sud', 'PR-': 'Brésil', 'PP-': 'Brésil', 'PT-': 'Brésil', 'PS-': 'Brésil', 'XA-': 'Mexique', '2-': 'Guernesey', 'M-': 'Île de Man', 'T7-': 'Saint-Marin', '9A-': 'Croatie', 'S5-': 'Slovénie', 'YU-': 'Serbie', 'UR-': 'Ukraine', 'RA-': 'Russie' };
  function pays(a) {
    var h = parseInt(String(a.hex || '').replace(/^~/, ''), 16);
    if (!isNaN(h)) for (var i = 0; i < PLAGES.length; i++) if (h >= PLAGES[i][0] && h <= PLAGES[i][1]) return PLAGES[i][2];
    var r = String(a.r || '').toUpperCase();
    if (/^N\d/.test(r)) return 'États-Unis';
    if (/^JA/.test(r)) return 'Japon';
    if (/^HL/.test(r)) return 'Corée du Sud';
    for (var p in PREF) if (r.indexOf(p) === 0) return PREF[p];
    return a.pays || '';
  }
  var CARD = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
  var CARDL = { N: 'nord', NNE: 'nord-nord-est', NE: 'nord-est', ENE: 'est-nord-est', E: 'est', ESE: 'est-sud-est', SE: 'sud-est', SSE: 'sud-sud-est', S: 'sud', SSO: 'sud-sud-ouest', SO: 'sud-ouest', OSO: 'ouest-sud-ouest', O: 'ouest', ONO: 'ouest-nord-ouest', NO: 'nord-ouest', NNO: 'nord-nord-ouest' };
  function cardinal(d) { var c = CARD[Math.round(((+d % 360) + 360) % 360 / 22.5) % 16]; return { court: c, long: CARDL[c] }; }

  function stats() {
    var o = { gagnant: gagnant, sources: {}, journal: journal.slice(-8) };
    SOURCES.forEach(function (s) { var e = ET[s.id]; o.sources[s.nom] = { ms: e.ms, ok: e.ok, err: e.err, vide: e.vide, etat: e.dernierEtat }; });
    return o;
  }
  g.CRFlux = { SOURCES: SOURCES, RELAIS: RELAIS, charger: charger, autourMaintenant: autourMaintenant, normaliser: normaliser, militaire: militaire, extrapoler: extrapoler, memoire: MEM,
    enrichirUneFois: enrichirUneFois, boucle: boucle, arreter: arreter, monde: monde, autour: autour, pays: pays, cardinal: cardinal, stats: stats };
})(typeof self !== 'undefined' ? self : this);
