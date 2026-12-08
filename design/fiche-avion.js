/* Fiche d'un avion « comme Flightradar24 » (marathon du 08/12/2026, objectif de la semaine, point 7) :
   sous chaque carte d'immatriculation (élément .rp-photo-im de la recherche), un bloc « Fiche de l'avion » :
   type et version exacte, exploitant, adresse OACI, année de construction et âge (annuaire data/immat, registres
   officiels FAA / Transports Canada / ANAC / IAA déjà collectés, flottes OpenSky), moteurs possibles pour ce type
   (tableau tiré des articles Wikipédia des types), et une photo libre du TYPE (Wikimedia Commons, auteur et licence)
   quand l'avion lui-même n'a pas de photo. Aucune donnée inventée : ce qui n'est pas connu est dit comme tel. */
(function () {
  'use strict';
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var cache = {};
  var lire = function (u) { if (!cache[u]) cache[u] = fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); return cache[u]; };
  // Noms usuels et moteurs proposés par type (codes OACI) – d'après les articles Wikipédia de chaque type.
  var T = {
    A318: ['Airbus A318', 'CFM International CFM56-5B ou Pratt & Whitney PW6000'],
    A319: ['Airbus A319', 'CFM International CFM56-5B ou IAE V2500'],
    A320: ['Airbus A320', 'CFM International CFM56-5B ou IAE V2500'],
    A321: ['Airbus A321', 'CFM International CFM56-5B ou IAE V2500'],
    A19N: ['Airbus A319neo', 'CFM International LEAP-1A ou Pratt & Whitney PW1100G'],
    A20N: ['Airbus A320neo', 'CFM International LEAP-1A ou Pratt & Whitney PW1100G'],
    A21N: ['Airbus A321neo', 'CFM International LEAP-1A ou Pratt & Whitney PW1100G'],
    BCS1: ['Airbus A220-100', 'Pratt & Whitney PW1500G'],
    BCS3: ['Airbus A220-300', 'Pratt & Whitney PW1500G'],
    A306: ['Airbus A300-600', 'General Electric CF6-80C2 ou Pratt & Whitney PW4000'],
    A310: ['Airbus A310', 'General Electric CF6-80C2 ou Pratt & Whitney JT9D / PW4000'],
    A332: ['Airbus A330-200', 'General Electric CF6-80E1, Pratt & Whitney PW4000 ou Rolls-Royce Trent 700'],
    A333: ['Airbus A330-300', 'General Electric CF6-80E1, Pratt & Whitney PW4000 ou Rolls-Royce Trent 700'],
    A338: ['Airbus A330-800neo', 'Rolls-Royce Trent 7000'],
    A339: ['Airbus A330-900neo', 'Rolls-Royce Trent 7000'],
    A342: ['Airbus A340-200', 'CFM International CFM56-5C'],
    A343: ['Airbus A340-300', 'CFM International CFM56-5C'],
    A345: ['Airbus A340-500', 'Rolls-Royce Trent 500'],
    A346: ['Airbus A340-600', 'Rolls-Royce Trent 500'],
    A359: ['Airbus A350-900', 'Rolls-Royce Trent XWB'],
    A35K: ['Airbus A350-1000', 'Rolls-Royce Trent XWB-97'],
    A388: ['Airbus A380-800', 'Rolls-Royce Trent 900 ou Engine Alliance GP7200'],
    B712: ['Boeing 717', 'Rolls-Royce BR715'],
    B733: ['Boeing 737-300', 'CFM International CFM56-3'],
    B734: ['Boeing 737-400', 'CFM International CFM56-3'],
    B735: ['Boeing 737-500', 'CFM International CFM56-3'],
    B736: ['Boeing 737-600', 'CFM International CFM56-7B'],
    B737: ['Boeing 737-700', 'CFM International CFM56-7B'],
    B738: ['Boeing 737-800', 'CFM International CFM56-7B'],
    B739: ['Boeing 737-900', 'CFM International CFM56-7B'],
    B37M: ['Boeing 737 MAX 7', 'CFM International LEAP-1B'],
    B38M: ['Boeing 737 MAX 8', 'CFM International LEAP-1B'],
    B39M: ['Boeing 737 MAX 9', 'CFM International LEAP-1B'],
    B3XM: ['Boeing 737 MAX 10', 'CFM International LEAP-1B'],
    B744: ['Boeing 747-400', 'General Electric CF6-80C2, Pratt & Whitney PW4000 ou Rolls-Royce RB211-524'],
    B748: ['Boeing 747-8', 'General Electric GEnx-2B'],
    B752: ['Boeing 757-200', 'Rolls-Royce RB211-535 ou Pratt & Whitney PW2000'],
    B753: ['Boeing 757-300', 'Rolls-Royce RB211-535 ou Pratt & Whitney PW2000'],
    B762: ['Boeing 767-200', 'General Electric CF6-80 ou Pratt & Whitney JT9D / PW4000'],
    B763: ['Boeing 767-300', 'General Electric CF6-80C2, Pratt & Whitney PW4000 ou Rolls-Royce RB211-524'],
    B764: ['Boeing 767-400ER', 'General Electric CF6-80C2'],
    B772: ['Boeing 777-200', 'General Electric GE90, Pratt & Whitney PW4000 ou Rolls-Royce Trent 800'],
    B77L: ['Boeing 777-200LR / 777F', 'General Electric GE90-110B / -115B'],
    B773: ['Boeing 777-300', 'Pratt & Whitney PW4000 ou Rolls-Royce Trent 800'],
    B77W: ['Boeing 777-300ER', 'General Electric GE90-115B'],
    B778: ['Boeing 777-8', 'General Electric GE9X'],
    B779: ['Boeing 777-9', 'General Electric GE9X'],
    B788: ['Boeing 787-8', 'General Electric GEnx-1B ou Rolls-Royce Trent 1000'],
    B789: ['Boeing 787-9', 'General Electric GEnx-1B ou Rolls-Royce Trent 1000'],
    B78X: ['Boeing 787-10', 'General Electric GEnx-1B ou Rolls-Royce Trent 1000'],
    MD11: ['McDonnell Douglas MD-11', 'General Electric CF6-80C2 ou Pratt & Whitney PW4000'],
    MD82: ['McDonnell Douglas MD-82', 'Pratt & Whitney JT8D-200'],
    MD83: ['McDonnell Douglas MD-83', 'Pratt & Whitney JT8D-200'],
    MD88: ['McDonnell Douglas MD-88', 'Pratt & Whitney JT8D-200'],
    MD90: ['McDonnell Douglas MD-90', 'IAE V2500'],
    E170: ['Embraer 170', 'General Electric CF34-8E'],
    E75L: ['Embraer 175', 'General Electric CF34-8E'],
    E75S: ['Embraer 175', 'General Electric CF34-8E'],
    E190: ['Embraer 190', 'General Electric CF34-10E'],
    E195: ['Embraer 195', 'General Electric CF34-10E'],
    E290: ['Embraer 190-E2', 'Pratt & Whitney PW1900G'],
    E295: ['Embraer 195-E2', 'Pratt & Whitney PW1900G'],
    E135: ['Embraer ERJ 135', 'Rolls-Royce AE 3007'],
    E145: ['Embraer ERJ 145', 'Rolls-Royce AE 3007'],
    CRJ2: ['Bombardier CRJ200', 'General Electric CF34-3B'],
    CRJ7: ['Bombardier CRJ700', 'General Electric CF34-8C'],
    CRJ9: ['Bombardier CRJ900', 'General Electric CF34-8C'],
    CRJX: ['Bombardier CRJ1000', 'General Electric CF34-8C'],
    AT43: ['ATR 42-300', 'Pratt & Whitney Canada PW120'],
    AT45: ['ATR 42-500', 'Pratt & Whitney Canada PW127'],
    AT46: ['ATR 42-600', 'Pratt & Whitney Canada PW127'],
    AT72: ['ATR 72', 'Pratt & Whitney Canada PW124 / PW127'],
    AT75: ['ATR 72-500', 'Pratt & Whitney Canada PW127'],
    AT76: ['ATR 72-600', 'Pratt & Whitney Canada PW127'],
    DH8A: ['De Havilland Canada Dash 8-100', 'Pratt & Whitney Canada PW120'],
    DH8C: ['De Havilland Canada Dash 8-300', 'Pratt & Whitney Canada PW123'],
    DH8D: ['De Havilland Canada Dash 8-400', 'Pratt & Whitney Canada PW150A'],
    SU95: ['Soukhoï Superjet 100', 'PowerJet SaM146'],
    C919: ['COMAC C919', 'CFM International LEAP-1C'],
    F100: ['Fokker 100', 'Rolls-Royce Tay'],
    F70: ['Fokker 70', 'Rolls-Royce Tay'],
    RJ85: ['Avro RJ85', 'Honeywell LF507'],
    RJ1H: ['Avro RJ100', 'Honeywell LF507'],
    B463: ['BAe 146-300', 'Lycoming ALF502'],
    SF34: ['Saab 340', 'General Electric CT7'],
    JS41: ['BAe Jetstream 41', 'Honeywell TPE331'],
    D328: ['Dornier 328', 'Pratt & Whitney Canada PW119'],
    DHC6: ['De Havilland Canada Twin Otter', 'Pratt & Whitney Canada PT6A'],
    C208: ['Cessna 208 Caravan', 'Pratt & Whitney Canada PT6A'],
    PC12: ['Pilatus PC-12', 'Pratt & Whitney Canada PT6A'],
    B190: ['Beechcraft 1900', 'Pratt & Whitney Canada PT6A']
  };
  var REG = [[/^N[1-9][0-9A-Z]{0,4}$/, 'us'], [/^C-[FGI][A-Z]{3}$/, 'ca'], [/^P[PRSTU]-/, 'br'], [/^EI-/, 'ie']];
  function fichier(im) { return 'data/immat/' + (im.slice(0, 2).replace(/-/g, '_')) + '.json'; }
  function infos(im) {
    var r = REG.filter(function (x) { return x[0].test(im); })[0];
    return Promise.all([
      lire(fichier(im)),
      r ? lire('data/registres/' + r[1] + (r[1] === 'us' ? '/' + im[1] : '') + '.json') : Promise.resolve(null)
    ]).then(function (x) {
      var a = x[0] && x[0][im], g = x[1] && x[1].avions && x[1].avions[im], o = { im: im };
      if (a && Array.isArray(a)) { o.icao = a[0]; o.type = a[1]; o.op = a[2]; o.modele = a[3]; o.annee = a[4]; o.srcA = 'annuaire OpenSky / ADSB.lol'; }
      if (g) { o.regModele = g[0]; if (!o.annee && g[1]) { o.annee = g[1]; o.srcAn = x[1].source; } o.regSource = x[1].source; }
      if (o.annee && !o.srcAn) o.srcAn = 'base des appareils OpenSky';
      if (o.annee || !o.op) return o;
      return lire('data/flottes/' + o.op + '.json').then(function (f) {
        var l = f && (f.avions || []).filter(function (v) { return v[0] === im; })[0];
        if (l && l[3]) { o.annee = l[3]; o.srcAn = f.source || 'base des appareils OpenSky'; }
        return o;
      });
    });
  }
  function photoType(el, nom, im) {
    if (!nom) return;
    var u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=8'
      + '&gsrsearch=' + encodeURIComponent('"' + nom + '" filetype:bitmap') + '&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640&iiextmetadatafilter=Artist|LicenseShortName';
    fetch(u).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var P = d && d.query && d.query.pages; if (!P || el.querySelector('img')) return;
      var L = Object.keys(P).map(function (k) { return P[k]; }).sort(function (a, b) { return (a.index || 0) - (b.index || 0); })
        .filter(function (p) { var i = (p.imageinfo || [])[0]; return i && /jpeg|png|webp/.test(i.mime || '') && i.thumburl && !/(military|air force|navy|armée|luftwaffe|drone)/i.test(p.title); });
      if (!L.length) return;
      var i = L[0].imageinfo[0], m = i.extmetadata || {};
      var txt = function (h) { var t = document.createElement('div'); t.innerHTML = String(h || ''); return (t.textContent || '').replace(/\s+/g, ' ').trim(); };
      el.innerHTML = '<figure style="margin:10px 0 4px"><a href="' + E(i.descriptionurl) + '" target="_blank" rel="noopener"><img src="' + E(i.thumburl) + '" alt="' + E(nom) + ' (photo Wikimedia Commons)" loading="lazy" style="width:100%;max-width:480px;height:auto;border-radius:10px;display:block"></a>'
        + '<figcaption class="note">Un ' + E(nom) + ' (photo du type, pas forcément ' + E(im) + ') : ' + E(txt((m.Artist || {}).value).slice(0, 80) || 'auteur sur Wikimedia Commons')
        + (txt((m.LicenseShortName || {}).value) ? ' · ' + E(txt(m.LicenseShortName.value)) : '') + ' · <a href="' + E(i.descriptionurl) + '" target="_blank" rel="noopener">Wikimedia Commons</a></figcaption></figure>';
    }).catch(function () {});
  }
  // Configuration habituelle de la compagnie pour ce type (data/configurations.json, tableaux de flotte Wikipédia, CC BY-SA).
  function coeur(nom) { return String(nom || '').replace(/^(Airbus|Boeing|Embraer|Bombardier|ATR|De Havilland Canada|McDonnell Douglas|COMAC|Soukhoï|Fokker|Avro)\s+/i, '').toLowerCase(); }
  function configuration(o, nom, z) {
    if (!z) return;
    var pasConnu = function () { z.innerHTML = '<p class="note" style="margin:6px 0 0">Configuration des sièges : propre à chaque compagnie, non publiée avion par avion dans les sources ouvertes.</p>'; };
    if (!o.op) return pasConnu();
    lire('data/configurations.json').then(function (d) {
      var c = d && d.compagnies && d.compagnies[o.op]; if (!c) return pasConnu();
      var k = coeur(nom).split(' /')[0], re = new RegExp('(^|[^a-z0-9])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9]|-\\d00\\b)', 'i');
      var L = c.types.filter(function (x) { var n = coeur(x[0]); return re.test(n) && !(/neo$/.test(k) === false && /neo|max/i.test(n) && !/neo|max/.test(k)); });
      if (!L.length) return pasConnu();
      var NOMS = { F: 'première', J: 'affaires', W: 'premium', 'Y+': 'éco +', Y: 'économique' };
      var txt = L.slice(0, 4).map(function (x) {
        var s = x[2], cl = Object.keys(NOMS).filter(function (q) { return s[q]; }).map(function (q) { return NOMS[q] + ' ' + s[q]; }).join(' · '); if (Object.keys(s).length === 2 && s.Y === s.total) cl = '';
        return (cl ? cl + ' = ' : '') + '<b>' + s.total + ' sièges</b>' + (cl ? '' : ' (classes non détaillées)');
      }).filter(function (v, i, a) { return a.indexOf(v) === i; });
      z.innerHTML = '<p style="margin:8px 0 0"><b>Configuration habituelle</b> de cette compagnie pour ce type' + (L[0][1] ? ' (' + L[0][1] + ' en service)' : '') + ' :<br>' + txt.join('<br>') + '</p>'
        + '<p class="note" style="margin:4px 0 0">D’après le tableau de flotte de <a href="' + E(c.article) + '" target="_blank" rel="noopener">l’article Wikipédia de la compagnie</a> (CC BY-SA 4.0, ' + E(d.maj) + ') ; la configuration exacte de cet avion-ci peut différer.</p>';
    });
  }
  function ligne(t, v) { return v ? '<tr><th scope="row" style="text-align:left;font-weight:600;padding:4px 10px 4px 0;vertical-align:top;white-space:normal">' + t + '</th><td style="padding:4px 0;white-space:normal;overflow-wrap:anywhere">' + v + '</td></tr>' : ''; }
  function fiche(el) {
    if (!el || el.dataset.fiche) return; el.dataset.fiche = 1;
    var im = String(el.getAttribute('data-im') || '').toUpperCase(); if (!im) return;
    var bloc = document.createElement('div'); bloc.className = 'fa-fiche';
    bloc.innerHTML = '<p class="note">Fiche de l’avion…</p>';
    el.parentNode.insertBefore(bloc, el.nextSibling);
    infos(im).then(function (o) {
      var t = T[o.type] || null, nom = t ? t[0] : (o.regModele || o.modele || '');
      var an = parseInt(o.annee, 10), age = an > 1900 ? new Date().getFullYear() - an : null;
      var rows = ligne('Type', nom ? E(nom) + (o.type ? ' <span class="note">(' + E(o.type) + ')</span>' : '') : '')
        + ligne('Version exacte', o.modele && o.modele !== nom ? E(o.modele) : '')
        + ligne('Registre officiel', o.regModele ? E(o.regModele) + ' <span class="note">(' + E(o.regSource) + ')</span>' : '')
        + ligne('Exploitant', o.op ? 'code OACI <b>' + E(o.op) + '</b>' : '')
        + ligne('Adresse OACI', o.icao ? '<code>' + E(o.icao) + '</code>' : '')
        + ligne('Construit en', an > 1900 ? E(an) + ' · <b>' + age + ' an' + (age > 1 ? 's' : '') + '</b> <span class="note">(' + E(o.srcAn) + ')</span>' : '<span class="note">année non publiée dans les sources ouvertes</span>')
        + ligne('Moteurs', t ? E(t[1]) + ' <span class="note">(moteurs proposés pour ce type, d’après Wikipédia ; le modèle exact de cet avion n’est pas publié)</span>' : '');
      if (!o.type && !o.regModele) { bloc.innerHTML = '<p class="note">Fiche de l’avion : ' + E(im) + ' ne figure ni dans l’annuaire des avions vus en vol ni dans les registres ouverts (États-Unis, Canada, Brésil, Irlande).</p>'; return; }
      bloc.innerHTML = '<div style="margin:10px 0;padding:10px 12px;min-width:0;max-width:100%;box-sizing:border-box;border:1px solid var(--line,#d6dbe3);border-radius:10px;overflow-x:auto"><h4 style="margin:0 0 6px;font-size:1rem">Fiche de l’avion ' + E(im) + '</h4><table style="border-collapse:collapse;font-size:.95rem;width:100%;table-layout:fixed;overflow-wrap:anywhere"><colgroup><col style="width:7.5em"><col></colgroup>' + rows + '</table>'
        + (t ? '<div class="fa-config"></div>' : '') + '</div>';
      if (t) configuration(o, t[0], bloc.querySelector('.fa-config'));
      // Photo du type si l'avion lui-même n'en a pas sur Commons (essai après la recherche par immatriculation).
      setTimeout(function () { if (!el.querySelector('img')) photoType(el, nom, im); }, 3500);
    });
  }
  // Carte d'une compagnie (« lignes d'Air France ») : sa flotte et ses configurations (tableau de flotte Wikipédia).
  function flotte(c) {
    if (c.dataset.flotte) return; c.dataset.flotte = 1;
    lire('data/configurations.json').then(function (d) {
      var f = d && d.compagnies && d.compagnies[c.getAttribute('data-code')]; if (!f || !f.types.length) return;
      var NOMS = { F: 'Première', J: 'Affaires', W: 'Premium', 'Y+': 'Éco +', Y: 'Éco' }, vu = {};
      var rows = f.types.map(function (x) {
        var s = x[2], cl = Object.keys(NOMS).filter(function (q) { return s[q]; }).map(function (q) { return NOMS[q] + ' ' + s[q]; }).join(' · '); if (Object.keys(s).length === 2 && s.Y === s.total) cl = '';
        var cle = x[0] + '|' + s.total + '|' + cl; if (vu[cle]) return ''; vu[cle] = 1;
        return '<tr style="border-top:1px solid rgba(127,140,160,.25)"><td style="white-space:normal">' + E(x[0]) + '</td><td style="text-align:center">' + (x[1] == null ? '—' : x[1]) + '</td><td style="white-space:normal">' + (cl || '—') + '</td><td style="text-align:center"><b>' + s.total + '</b></td></tr>';
      }).join('');
      var z = document.createElement('div'); z.className = 'fa-flotte';
      z.innerHTML = '<h4 style="margin:12px 0 4px">Flotte et configurations des sièges</h4><div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.9rem;min-width:420px"><thead><tr><th style="text-align:left">Appareil</th><th>En service</th><th style="text-align:left">Sièges par classe</th><th>Total</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        + '<p class="note">D’après le tableau de flotte de <a href="' + E(f.article) + '" target="_blank" rel="noopener">l’article Wikipédia</a> (CC BY-SA 4.0, ' + E(d.maj) + ') ; avions cargo non comptés. Un même type peut avoir plusieurs configurations.</p>';
      (c.firstElementChild || c).appendChild(z);
    });
  }
  function scan() { document.querySelectorAll('.rp-photo-im[data-im]').forEach(fiche); document.querySelectorAll('.rp-cp[data-code]').forEach(flotte); }
  new MutationObserver(function () { scan(); }).observe(document.documentElement, { childList: true, subtree: true });
  scan();
  window.CRFicheAvion = { infos: infos, types: T };
})();
