/* Cotes & Routes : FICHE AVION COMPLÈTE ET HISTORIQUE DE TOUS LES VOLS (site-v64, 15/12/2026, demande de Pablo du 14/12 :
   « quand je clique ou tape n'importe quelle immatriculation, je veux l'ensemble de l'historique des vols de l'appareil,
   et beaucoup plus d'informations : compagnie actuelle, historique des compagnies, âge, date de sortie, moteurs… »).
   - Toute immatriculation affichée sur le site (vols du jour, carte en direct, archives, accidents, aéroports, recherche…)
     devient un lien ; un clic ouvre la fiche par-dessus la page (fermeture : ✕, Échap ou retour). Lien direct : #avion=F-GKXA.
   - La recherche (avec ou sans tiret, minuscules, adresse OACI 24 bits) ajoute la fiche complète sous la carte de l'avion.
   - Données (toutes lues à la demande, petits fichiers par préfixe) :
       vols : branches « historique-avions » / « historique-avions-courant » (robot historique-avions.yml, ADSB.lol ODbL)
       fiche : branche « fiches-avions » (robot fiches-appareils.yml : OpenSky, FAA domaine public) + annuaire data/immat
       mois de vol : branche « index-vols » (robot index-vols-annees.yml) ; compagnies : data/registre/operateurs.json. */
(function () {
  'use strict';
  if (window.CRAvion) return;
  var RAW = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/';
  var HA = RAW + 'historique-avions/', HC = RAW + 'historique-avions-courant/', FA = RAW + 'fiches-avions/', IX = RAW + 'index-vols/';
  var MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var MILITAIRE = /^(A400|F16|F15|F18|F35|EUFI|RFAL|C130|C30J|C17|K35R|KC10|MRTT|C160|C295|CN35|E3TF|E3CF|P8|P3|TOR|HAWK|M346|PC21|TEX2|U2|B52|B1|B2|H47|H60|UH1|EH10|NH90|TIGR|A10|MIR2|M2KD|F5|T38)$/;
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var nb = function (x) { return Number(x || 0).toLocaleString('fr-FR'); };
  var cache = {};
  function json(u) { if (!(u in cache)) cache[u] = fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); return cache[u]; }
  function gz(u) {
    if (!(u in cache)) cache[u] = fetch(u).then(function (r) {
      if (!r.ok) return null;
      if (typeof DecompressionStream === 'undefined') return null;
      return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
    }).catch(function () { return null; });
    return cache[u];
  }
  function pref(k) { return k.charAt(0) === '#' ? 'h_' + (k.slice(1, 3) + '00').slice(0, 2) : (k.slice(0, 3).replace(/[^A-Z0-9]/g, '_') + '___').slice(0, 3); }
  function dfr(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso); }
  function hm(m) { m = +m; return ('0' + Math.floor(m / 60) % 24).slice(-2) + ':' + ('0' + m % 60).slice(-2); }

  /* ---------- Préfixes de nationalité (pour reconnaître une immatriculation dans un texte) ---------- */
  var PFX = ('A2 A3 A4O A5 A6 A7 A8 A9C AP B C C2 C3 C5 C6 C9 CC CN CP CS CU CX D D2 D4 D6 DQ E3 E5 E7 EC EI EK EL EP ER ES ET EW EX EY EZ F G H4 HA HB HC HH HI HK HL HP HR HS HZ I J2 J3 J5 J6 J7 J8 JA JU JY LN LV LX LY LZ M OB OD OE OH OK OM OO OY P2 P4 PH PJ PK PP PR PS PT PU PZ RA RP S2 S5 S7 S9 SE SP ST SU SX T7 T8A T9 TC TF TG TI TJ TL TN TR TS TT TU TY TZ UK UN UP UR V2 V3 V4 V5 V6 V7 V8 VH VN VP VQ VT XA XB XC XT XU XY YA YI YJ YK YL YN YR YS YU YV Z3 ZA ZK ZP ZS 3A 3B 3C 3D 3X 4K 4L 4O 4R 4X 5A 5B 5H 5N 5R 5T 5U 5V 5W 5X 5Y 6O 6V 6Y 7O 7P 7Q 7T 8P 8Q 8R 9A 9G 9H 9J 9K 9L 9M 9N 9Q 9U 9V 9XR 9Y').split(' ');
  var RE_T = new RegExp('(^|[^A-Za-z0-9-])((?:' + PFX.slice().sort(function (a, b) { return b.length - a.length; }).join('|') + ')-[A-Z0-9]{2,5})(?![A-Za-z0-9-])', 'g');
  // 01/01/2027 : immatriculations SANS tiret au milieu d'un texte : Japon (JA801A, JA8089, JA01KZ), Corée (HL7782),
  // États-Unis avec lettres finales ou 5 chiffres (N123AB, N12345) ; « N95 » ou « N2 » ne sont pas pris.
  var RE_S = /(^|[^A-Za-z0-9-])(JA(?:\d{4}|\d{3}[A-Z]|\d{2}[A-Z]{2})|HL\d{4}|N[1-9]\d{0,4}[A-HJ-NP-Z]{1,2}|N[1-9]\d{4})(?![A-Za-z0-9-])/g;
  // 01/01/2027 : D-30KU, PS-90A (moteurs), G-IV (Gulfstream) ne sont pas des immatriculations : forme exacte pour ces pays.
  var FORME = { D: /^([A-Z]{4}|\d{4}|[A-Z]\d{4})$/, G: /^[A-Z]{4}$/, F: /^[A-Z]{4}$/, PP: /^[A-Z]{3}$/, PR: /^[A-Z]{3}$/, PS: /^[A-Z]{3}$/, PT: /^[A-Z]{3}$/, PU: /^[A-Z]{3}$/ };
  function plausible(s) { var p = s.split('-'); if (p.length === 2 && FORME[p[0]] && !FORME[p[0]].test(p[1])) return false; return p.length === 2 && p[1].length <= 5 && /[A-Z]/.test(p[1]) || /^B-\d{4,5}$/.test(s); }  // « BOEING777 » n'est pas « B-OEING777 »

  /* ---------- Ce qui a été tapé → clés possibles ---------- */
  function cles(q) {
    var s = String(q || '').trim();
    if (/^#?[0-9a-f]{6}$/i.test(s) && /\d/.test(s) && (/[a-f]/.test(s) || /^[0-9]{6}$/.test(s) === false)) return { hex: s.replace('#', '').toLowerCase(), L: [] };
    s = s.toUpperCase().replace(/^(IMMATRICULATION|IMMAT|HISTORIQUE( DE| DU)?|FICHE( DE)?|AVION)\s+/, '').replace(/\s+/g, '');
    if (!/^[A-Z0-9-]{3,10}$/.test(s) || /^\d+$/.test(s)) return { L: [] };
    var c = s.replace(/-/g, ''), L = [];
    if (s.indexOf('-') > 0) L.push(s);
    if (/^N[1-9]/.test(c)) L.push(c);
    [1, 2, 3].forEach(function (n) { if (c.length > n + 1 && PFX.indexOf(c.slice(0, n)) >= 0) L.push(c.slice(0, n) + '-' + c.slice(n)); });
    if (!L.length || /^(JA|HL|N)\d/.test(c)) L.push(c);
    return { L: L.filter(function (x, i) { return L.indexOf(x) === i; }) };
  }
  function fiche(k) { return k.charAt(0) === '#' ? Promise.resolve(null) : gz(FA + 'f/' + pref(k) + '.json.gz').then(function (d) { return d && d[k] || null; }); }
  function annuaire(k) { return json('data/immat/' + k.slice(0, 2).replace(/-/g, '_') + '.json').then(function (d) { return d && d[k] || null; }); }
  function etat() { return json(HC + 'etat.json'); }
  function bitmapMois(k) {   // mois où l'avion a volé, d'après l'index des jours de vol
    return json(IX + 'index.json').then(function (ix) {
      var ans = Object.keys((ix && ix.annees) || {});
      return Promise.all(ans.map(function (an) {
        return json(IX + an + '/a/' + pref(k) + '.json').then(function (d) {
          var b64 = d && d[k]; if (!b64) return [];
          var b = atob(b64), m = {}, t0 = Date.UTC(+an, 0, 1);
          for (var i = 0; i < b.length * 8; i++) if (b.charCodeAt(i >> 3) >> (i & 7) & 1) { var j = new Date(t0 + i * 864e5).toISOString(); m[j.slice(0, 7)] = (m[j.slice(0, 7)] || 0) + 1; }
          return Object.keys(m).map(function (x) { return [x, m[x]]; });
        });
      })).then(function (R) { var o = {}; R.forEach(function (L) { L.forEach(function (x) { o[x[0]] = x[1]; }); }); if (ans.length) Object.defineProperty(o, '__ok', { value: true }); return o; });
    }).catch(function () { return {}; });
  }
  /* Résout ce qui a été tapé : {k: immatriculation ou #hex, a: annuaire, f: fiche} ou null */
  function resoudre(q) {
    var c = cles(q);
    if (c.hex) {
      return gz(HC + 'alias/h_' + c.hex.slice(0, 2) + '.json.gz').then(function (al) {
        var regs = al && al[c.hex] ? Object.keys(al[c.hex]).sort(function (a, b) { return al[c.hex][b][1].localeCompare(al[c.hex][a][1]); }) : [];
        if (regs.length) return resoudre(regs[0]).then(function (r) { return r || { k: regs[0] }; });
        return json('data/icao24-type.json').then(function (t) { return { k: '#' + c.hex, hexSeul: true, typeHex: t && t[c.hex] }; });
      });
    }
    if (!c.L.length) return Promise.resolve(null);
    return Promise.all(c.L.map(function (k) { return Promise.all([annuaire(k), fiche(k)]).then(function (x) { return x[0] || x[1] ? { k: k, a: x[0], f: x[1] } : null; }); }))
      .then(function (R) {
        var r = R.filter(Boolean)[0]; if (r) return r;
        // ni annuaire ni fiche : peut-être seulement dans les vols archivés
        return Promise.all(c.L.map(function (k) { return bitmapMois(k).then(function (m) { return Object.keys(m).length ? { k: k, mois: m } : null; }); }))
          .then(function (R2) { return R2.filter(Boolean)[0] || null; });
      });
  }

  /* ---------- Décodage des vols d'un mois ---------- */
  function decoder(m, val) {
    if (!val) return { v: [] };
    var p = val.split(';'), hex = '', type = '', s = val;
    if (p.length >= 3) { hex = p[0]; type = p[1]; s = p.slice(2).join(';'); }
    var out = [], j = 0, pa = '';
    s.split('|').forEach(function (e) {
      var f = e.split(' '); if (f.length < 6) return;
      if (f[0] !== '') j = +f[0];
      var dep = f[3] === '' ? pa : (f[3] === '?' ? '' : f[3]);
      out.push({ j: m + '-' + ('0' + j).slice(-2), h: +f[1], d: +f[2], de: dep, a: f[4], cs: f[5], hex: hex });
      pa = f[4];
    });
    return { v: out, hex: hex, type: type };
  }
  function volsMois(k, m, b) {
    var u = (b === 'h' ? HA : HC + 'courant/') + m + '/' + pref(k) + '.json.gz';
    return gz(u).then(function (d) { return decoder(m, d && d[k]); });
  }

  /* ---------- Noms ---------- */
  var APTS = null, OPS = null;
  function aeroports() {
    if (!APTS) APTS = json('data/airports.json').then(function (d) { var m = {}; ((d && d.airports) || []).forEach(function (a) { var v = String(a[3] || a[2] || '').split(/[(,\/]/)[0].trim(); if (a[0]) m[a[0]] = v; if (a[1]) m[a[1]] = v; if (a[7] != null && a[8] != null) { var g = [+a[7], +a[8], a[4] || '']; if (a[0]) G[a[0]] = g; if (a[1]) G[a[1]] = g; } }); return m; });
    return APTS;
  }
  var TDM = null;
  function chargeCarte(js, css) {
    return new Promise(function (ok, ko) {
      if (window.L && L.map) return ok();
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; document.head.appendChild(l);
      var sc = document.createElement('script'); sc.src = js; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc);
    });
  }
  // Carte de tous les aéroports de l'avion (chargée seulement au toucher du bouton : rien de plus à lire sinon)
  window.CRTourDuMonde = function (b) {
    var T = TDM; if (!T) return;
    var w = b.parentNode, el = document.createElement('div');
    el.style.cssText = 'height:360px;border-radius:12px;border:1px solid var(--line,#C2CED8);margin:6px 0';
    w.parentNode.insertBefore(el, w.nextSibling); w.remove();
    chargeCarte('design/vendor/leaflet/leaflet-cr.js', 'design/vendor/leaflet/leaflet.css').then(function () {
      var M = L.map(el, { worldCopyJump: true, minZoom: 1 }), pts = [];
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 9, attribution: '© contributeurs OpenStreetMap' }).addTo(M);
      Object.keys(T.lg).slice(0, 600).forEach(function (k) {
        var c = k.split('-'); L.polyline([G[c[0]].slice(0, 2), G[c[1]].slice(0, 2)], { color: '#7A5AE0', weight: 1 + Math.min(T.lg[k], 5) * 0.6, opacity: .55 })
          .bindPopup('<b>' + E(T.A[c[0]] || c[0]) + ' ↔ ' + E(T.A[c[1]] || c[1]) + '</b><br>' + nb(T.lg[k]) + ' vol' + (T.lg[k] > 1 ? 's' : '')).addTo(M);
      });
      Object.keys(T.ap).forEach(function (c) {
        var g = G[c]; pts.push(g.slice(0, 2));
        L.circleMarker(g.slice(0, 2), { radius: 3 + Math.min(12, Math.sqrt(T.ap[c]) * 1.2), color: '#C2187A', weight: 1, fillOpacity: .75 })
          .bindPopup('<b>' + E(T.A[c] || c) + '</b> (' + E(c) + ')<br>' + nb(T.ap[c]) + ' décollages et atterrissages<br><a href="#aeroport=' + E(c) + '">Fiche de l’aéroport</a>').addTo(M);
      });
      if (pts.length > 1) M.fitBounds(pts, { padding: [20, 20], maxZoom: 6 }); else M.setView(pts[0] || [30, 0], pts.length ? 5 : 2);
      var n = document.createElement('p'); n.className = 'note'; n.textContent = 'Lignes droites entre aéroports de départ et d’arrivée reconnus. Source : archives ADSB.lol (ODbL 1.0) ; fond de carte © contributeurs OpenStreetMap.'; el.parentNode.insertBefore(n, el.nextSibling);
    }).catch(function () { el.textContent = 'Carte indisponible pour le moment.'; });
  };
  var G = {}; // code IATA ou OACI → [latitude, longitude, pays] (01/01/2027, « Le tour du monde d'un avion »)
  function km(p, q) { var r = Math.PI / 180, x = Math.pow(Math.sin((q[0] - p[0]) * r / 2), 2) + Math.cos(p[0] * r) * Math.cos(q[0] * r) * Math.pow(Math.sin((q[1] - p[1]) * r / 2), 2); return 12742 * Math.asin(Math.sqrt(x)); }
  var NP = null; try { NP = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch (e) {}
  function nomPays(c) { try { return (NP && c && NP.of(c)) || c; } catch (e) { return c; } }
  /* « Le tour du monde d'un avion » (idée du Regard du passionné, 31/12/2026) : pays, kilomètres et plus longue étape
     des vols chargés, d'après les aéroports de départ et d'arrivée (data/airports.json). */
  function tourDuMonde(V, A) {
    var pays = {}, tot = 0, n = 0, max = null, ap = {};
    V.forEach(function (v) {
      var p = G[v.de], q = G[v.a];
      if (p) { pays[p[2]] = (pays[p[2]] || 0) + 1; ap[v.de] = 1; } if (q) { pays[q[2]] = (pays[q[2]] || 0) + 1; ap[v.a] = 1; }
      if (p && q && v.de !== v.a) { var d = km(p, q); tot += d; n++; if (!max || d > max[0]) max = [d, v]; }
    });
    var P = Object.keys(pays).filter(Boolean).sort(function (a, b) { return pays[b] - pays[a]; });
    if (!P.length) return '';
    var cpt = {}, LG = {};
    V.forEach(function (v) { [v.de, v.a].forEach(function (c) { if (c && G[c]) cpt[c] = (cpt[c] || 0) + 1; }); if (v.de && v.a && v.de !== v.a && G[v.de] && G[v.a]) { var k = [v.de, v.a].sort().join('-'); LG[k] = (LG[k] || 0) + 1; } });
    TDM = { ap: cpt, lg: LG, A: A };
    return '<div class="cr-av-tdm"><p><b>🌍 Le tour du monde de cet avion</b> (vols chargés) : <b>' + nb(Object.keys(ap).length) + '</b> aéroports dans <b>' + nb(P.length) + '</b> pays'
      + (n ? ', environ <b>' + nb(Math.round(tot)) + ' km</b> parcourus sur ' + nb(n) + ' étapes connues (distance à vol d’oiseau)' : '') + '.</p>'
      + (max ? '<p>Plus longue étape : <b>' + E(A[max[1].de] || max[1].de) + ' → ' + E(A[max[1].a] || max[1].a) + '</b> (' + nb(Math.round(max[0])) + ' km, le ' + E(dfr(max[1].j)) + ').</p>' : '')
      + '<p><button type="button" class="cr-btn tdm-c" onclick="window.CRTourDuMonde&&CRTourDuMonde(this)">🗺️ Voir la carte de ses aéroports</button></p>'
      + '<p>Pays (décollages et atterrissages) : ' + P.slice(0, 25).map(function (c) { return E(nomPays(c)) + ' (' + nb(pays[c]) + ')'; }).join(' · ') + (P.length > 25 ? ' · …' : '') + '</p></div>';
  }
  function operateurs() { if (!OPS) OPS = json('data/registre/operateurs.json').then(function (d) { return (d && d.operateurs) || {}; }); return OPS; }
  function lieu(A, c) { return c ? '<span title="' + E(c) + '">' + E(A[c] || c) + '</span> <span class="note">' + E(c) + '</span>' : '<span class="note">inconnu</span>'; }

  /* ---------- Styles ---------- */
  function styles() {
    if (document.getElementById('cr-av-css')) return;
    var st = document.createElement('style'); st.id = 'cr-av-css';
    st.textContent = '.cr-im-l{color:inherit;text-decoration:underline dotted;text-underline-offset:3px;cursor:pointer}'
      + '#cr-av{position:fixed;inset:0;z-index:9000;background:rgba(10,15,25,.55);display:flex;justify-content:center;align-items:flex-start;overflow-y:auto;-webkit-overflow-scrolling:touch}'
      + '#cr-av .cr-av-p{background:var(--bg,#fff);color:var(--ink,#111);width:100%;max-width:880px;min-height:100%;box-sizing:border-box;padding:14px 16px 40px}'
      + '@media(min-width:900px){#cr-av .cr-av-p{margin:24px 0;min-height:0;border-radius:14px}}'
      + '.cr-av-h{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}'
      + '.cr-av-x{min-width:44px;min-height:44px;font-size:1.3rem;border-radius:10px;cursor:pointer}'
      + '.cr-av details{border:1px solid var(--line,#d6dbe3);border-radius:10px;margin:10px 0;padding:6px 12px;min-width:0}'
      + '.cr-av summary{font-weight:700;cursor:pointer;min-height:40px;display:flex;align-items:center;font-size:1.05rem}'
      + '.cr-av table{border-collapse:collapse;width:100%;font-size:.95rem}.cr-av td,.cr-av th{padding:5px 8px 5px 0;vertical-align:top;text-align:left}'
      + '.cr-av .kv th{font-weight:600;width:11em}.cr-av .kv td{overflow-wrap:anywhere}'
      + '.cr-av .defile{overflow-x:auto;max-width:100%}.cr-av .defile table{min-width:620px}'
      + '.cr-av .vols tr{border-top:1px solid rgba(127,140,160,.25)}'
      + '.cr-av .chiffres{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:8px 0}'
      + '.cr-av .chiffres div{border:1px solid var(--line,#d6dbe3);border-radius:10px;padding:8px}.cr-av .chiffres b{display:block;font-size:1.25rem}'
      + '.cr-av .filtres{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.cr-av .filtres select,.cr-av .filtres input,.cr-av button{min-height:44px;font-size:1rem}'
      + '.cr-av .rj{min-height:36px;min-width:40px;cursor:pointer}'
      + '.cr-av-inline{margin:12px 0;padding:10px 12px;border:2px solid var(--accent,#2b6cb0);border-radius:12px;min-width:0;max-width:100%;box-sizing:border-box}';
    document.head.appendChild(st);
  }

  /* ---------- Rendu de la fiche ---------- */
  function ligne(t, v) { return v ? '<tr><th scope="row">' + t + '</th><td>' + v + '</td></tr>' : ''; }
  function age(an) { var a = parseInt(an, 10); if (!(a > 1900)) return ''; var n = new Date().getFullYear() - a; return n + ' an' + (n > 1 ? 's' : ''); }
  function rendre(box, q, inline) {
    styles();
    box.classList.add('cr-av');
    box.innerHTML = '<p class="note">Recherche de l’avion ' + E(q) + '…</p>';
    return resoudre(q).then(function (r) {
      if (!r) {
        var c = cles(q);
        box.innerHTML = '<h3 style="margin:0">' + E(String(q).toUpperCase()) + '</h3><p>Cette immatriculation n’est ni dans l’annuaire des avions vus en vol, ni dans les registres ouverts (OpenSky, FAA), ni dans l’archive des vols depuis 2023.</p>'
          + '<ul><li>Vérifiez l’écriture : une immatriculation commence par le préfixe du pays (F- France, D- Allemagne, G- Royaume-Uni, EI- Irlande, N États-Unis…), par exemple <b>F-GKXA</b>, <b>D-AIMA</b> ou <b>N12004</b>.</li>'
          + '<li>Vous pouvez aussi taper l’adresse OACI du transpondeur (6 caractères hexadécimaux, par exemple <b>3944ef</b>).</li>'
          + (c.L.length ? '<li>Formes essayées : ' + c.L.map(E).join(', ') + '.</li>' : '') + '</ul>';
        return;
      }
      var k = r.k, a = r.a || [], f = r.f || {}, faa = f.faa || {};
      var type = a[1] || f.t || r.typeHex || '';
      if (MILITAIRE.test(type)) { box.innerHTML = '<h3 style="margin:0">' + E(k) + '</h3><p>Cet appareil est un avion militaire : il est en dehors du périmètre de Cotes & Routes, consacré à l’aviation civile.</p>'; return; }
      var T = (window.CRFicheAvion && window.CRFicheAvion.types) || {}, tt = T[type] || null;
      var nomType = tt ? tt[0] : (a[3] || ((f.fab || faa.fab || '') + ' ' + (f.mod || faa.mod || '')).trim() || type);
      var wd = f.wd || {}, an = (f.b || '').slice(0, 4) || faa.an || (wd.an || '').slice(0, 4) || f.anr || a[4] || '';  // 15/12 : + Wikidata (CC0) et registres IAA / ANAC / Transports Canada
      var id = 'av' + Math.random().toString(36).slice(2, 8);
      box.innerHTML = '<div class="cr-av-h"><div style="min-width:0"><p class="note" style="margin:0">Fiche de l’avion</p><h2 style="margin:2px 0;font-size:1.5rem">' + E(k.charAt(0) === '#' ? 'Adresse ' + k.slice(1).toUpperCase() : k) + '</h2>'
        + '<p style="margin:0"><b>' + E(nomType) + '</b>' + (an ? ' · construit en ' + E(an) + ' (' + age(an) + ')' : '') + '<span class="cr-av-cie"></span></p></div>'
        + (inline ? '' : '<button type="button" class="cr-av-x" aria-label="Fermer la fiche">✕</button>') + '</div>'
        + '<div class="cr-av-photo"></div>'
        + '<details open class="cr-av-id"><summary>Identité de l’appareil</summary><div class="cr-av-idc"></div></details>'
        + '<details open class="cr-av-vols"><summary>Historique de tous les vols</summary><div class="cr-av-vc"><p class="note">Chargement de l’archive…</p></div></details>'
        + '<details open class="cr-av-cies"><summary>Compagnies successives</summary><div class="cr-av-cc"><p class="note">Calcul à partir des vols archivés…</p></div></details>'
        + (/^N[1-9]/.test(k) ? '<details class="cr-av-usa"><summary>Vols intérieurs américains depuis 1995 (BTS)</summary><div class="cr-av-uc"><p class="note">Ouverture…</p></div></details>' : '')
        + '<details class="cr-av-regs"><summary>Anciennes immatriculations</summary><div class="cr-av-rc"><p class="note">…</p></div></details>'
        + '<details class="cr-av-src"><summary>Sources et licences</summary><div>'
        + '<p>Vols : archive ADSB.lol (antennes bénévoles, licence ODbL 1.0), rangée avion par avion depuis 2023 par les robots du site ; la couverture n’est pas complète partout (océans, Afrique, Russie…). Heures en temps universel (UTC).</p>'
        + '<p>Appareil : base des appareils OpenSky Network (plusieurs éditions, créditée), registre de la FAA (États-Unis, domaine public), registres nationaux IAA (Irlande), ANAC (Brésil) et Transports Canada, Wikidata (CC0, date de mise en service quand l’immatriculation ET le numéro de série concordent), annuaire des avions vus en vol. Moteurs « proposés pour ce type » : articles Wikipédia des types (CC BY-SA). Photos : Wikimedia Commons (auteur et licence sous chaque photo).</p>'
        + '<p>Aucune donnée inventée : ce qui n’est pas publié dans ces sources est indiqué comme tel. Les noms des particuliers ne sont jamais affichés.</p></div></details>';
      if (!inline) box.querySelector('.cr-av-x').onclick = fermer;
      // Identité
      operateurs().then(function (OP) {
        var oi = f.oi || a[2] || '', nomOp = f.op || (OP[oi] && OP[oi][0]) || '';
        var cie = nomOp ? nomOp + (oi ? ' (' + oi + ')' : '') : (oi ? (OP[oi] ? OP[oi][0] + ' (' + oi + ')' : oi) : '');
        if (cie) box.querySelector('.cr-av-cie').innerHTML = ' · <b>' + E(cie) + '</b>';
        var mot = faa.mot ? E(faa.mot) + (faa.mt ? ' (' + E(faa.mt) + ')' : '') + (faa.pous ? ' · ' + E(faa.pous) : '') + ' <span class="note">(registre FAA)</span>'
          : f.e ? E(f.e) + ' <span class="note">(base OpenSky)</span>'
          : tt ? E(tt[1]) + ' <span class="note">(moteurs proposés pour ce type ; le modèle exact de cet avion n’est pas publié)</span>' : '';
        var hex = f.i || faa.i || a[0] || (k.charAt(0) === '#' ? k.slice(1) : '');
        var st = faa.st ? ({ V: 'immatriculation valide', R: 'immatriculation en cours de renouvellement', T: 'immatriculation en transit', D: 'radiation demandée', E: 'radiée', N: 'non renouvelée', X: 'radiée', Z: 'permis expiré' }[faa.st] || 'code FAA ' + faa.st) : (f.st || (f.rad ? 'radiée le ' + dfr(f.rad) : ''));
        var rows = ligne('Immatriculation', k.charAt(0) === '#' ? '<span class="note">inconnue (seule l’adresse OACI a été captée)</span>' : '<b>' + E(k) + '</b>')
          + ligne('Adresse OACI (icao24)', hex ? '<code>' + E(hex) + '</code>' : '')
          + ligne('Constructeur', E(f.fab || faa.fab || ''))
          + ligne('Type', E(nomType) + (type ? ' <span class="note">(code OACI ' + E(type) + ')</span>' : ''))
          + ligne('Version exacte', E(f.mod || faa.mod || a[3] || ''))
          + ligne('Numéro de série (MSN)', E(f.msn || faa.msn || ''))
          + ligne('Numéro de ligne', E(f.ln || ''))
          + ligne('Fabrication', f.b ? E(dfr(f.b)) : (faa.an ? E(faa.an) : wd.an ? E(dfr(wd.an)) + ' <span class="note">(Wikidata)</span>' : f.anr ? E(f.anr) + ' <span class="note">(' + E(f.anrs || 'registre national') + ')</span>' : (a[4] ? E(a[4]) : '')))
          + ligne('Premier vol', E(dfr(f.pv || wd.pv || '')))
          + ligne('Mise en service (livraison)', wd.ms ? E(dfr(wd.ms)) + ' <span class="note">(<a href="https://www.wikidata.org/wiki/' + E(wd.q) + '" target="_blank" rel="noopener">Wikidata</a>, CC0)</span>' : '<span class="note">date de livraison non publiée dans les sources ouvertes</span>')
          + ligne('Âge', an ? '<b>' + age(an) + '</b>' : '<span class="note">année de construction non publiée dans les sources ouvertes</span>')
          + ligne('Immatriculé depuis', E(dfr(f.ri || faa.cert || '')))
          + ligne('Navigabilité (FAA)', E(dfr(faa.nav || '')))
          + ligne('Moteurs', mot)
          + ligne('Nombre de moteurs', E(faa.nm || ''))
          + ligne('Sièges', E(faa.si || f.sc || ''))
          + ligne('Catégorie', E(faa.cat || f.cat || ''))
          + ligne('Pays d’immatriculation', E(f.pays || (faa.mod ? 'États-Unis' : '')))
          + ligne('Compagnie / exploitant actuel', cie ? E(cie) : '')
          + ligne('Propriétaire (société)', (function (pr) { var nn = function (x) { return String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(inc|llc|ltd|sa|sas|ag|gmbh|co|corp|corporation|company|airlines?|airways|lines)\b|[^a-z0-9]/g, ''); }; return pr && cie && nn(pr) && (nn(cie).indexOf(nn(pr)) >= 0 || nn(pr).indexOf(nn(cie)) >= 0) ? '' : E(pr); })(faa.pr || f.pr || ''))  // 21/12 : pas de doublon quand le propriétaire est l'exploitant
          + ligne('Statut', E(st));
        box.querySelector('.cr-av-idc').innerHTML = '<table class="kv">' + rows + '</table>'
          + (f.ed ? '<p class="note">Base OpenSky, édition ' + E(f.ed) + '.</p>' : '')
          + '<div class="fa-config"></div>';
        anciennes(box, k, f, hex);
        // Année absente des fiches : annuaire, registres nationaux et flottes déjà utilisés par fiche-avion.js
        if (!an && window.CRFicheAvion && k.charAt(0) !== '#') window.CRFicheAvion.infos(k).then(function (o) {
          var y = parseInt(o && o.annee, 10); if (!(y > 1900)) return;
          var td = [].filter.call(box.querySelectorAll('.cr-av-idc th'), function (t) { return t.textContent === 'Âge'; })[0];
          if (td) td.nextElementSibling.innerHTML = '<b>' + age(y) + '</b> <span class="note">(construit en ' + y + ', ' + E(o.srcAn || '') + ')</span>';
        }).catch(function () {});
      });
      var du = box.querySelector('.cr-av-usa'); if (du) du.addEventListener('toggle', function () { if (du.open) usa(du.querySelector('.cr-av-uc'), k); });
      if (k.charAt(0) !== '#') photo(box.querySelector('.cr-av-photo'), k);
      // Vols
      historiqueVols(box, k, r, id);
    });
  }
  /* Photo libre de l'avion lui-même : catégorie Wikimedia Commons « <immatriculation> (aircraft) », auteur et licence. */
  function photo(el, im) {
    var u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=categorymembers&gcmtype=file&gcmlimit=12'
      + '&gcmtitle=' + encodeURIComponent('Category:' + im + ' (aircraft)') + '&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=640&iiextmetadatafilter=Artist|LicenseShortName|DateTimeOriginal';
    fetch(u).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var P = d && d.query && d.query.pages; if (!P || !el) return;
      var L = Object.keys(P).map(function (x) { return P[x]; }).filter(function (p) { var i = (p.imageinfo || [])[0]; return i && /jpeg|png|webp/.test(i.mime || '') && i.thumburl; });
      if (!L.length) return;
      var v = function (p, n) { return ((p.imageinfo[0].extmetadata || {})[n] || {}).value || ''; };
      L.sort(function (a, b) { return String(v(b, 'DateTimeOriginal')).localeCompare(String(v(a, 'DateTimeOriginal'))); });
      var i = L[0].imageinfo[0], txt = function (h) { var t = document.createElement('div'); t.innerHTML = String(h || ''); return (t.textContent || '').replace(/\s+/g, ' ').trim(); };
      el.innerHTML = '<figure style="margin:10px 0 4px"><a href="' + E(i.descriptionurl) + '" target="_blank" rel="noopener"><img src="' + E(i.thumburl) + '" alt="' + E(im) + ' (photo Wikimedia Commons)" loading="lazy" style="width:100%;max-width:520px;height:auto;border-radius:10px;display:block"></a>'
        + '<figcaption class="note">Photo de ' + E(im) + ' : ' + E(txt(v(L[0], 'Artist')).slice(0, 80) || 'auteur sur Wikimedia Commons') + (txt(v(L[0], 'LicenseShortName')) ? ' · ' + E(txt(v(L[0], 'LicenseShortName'))) : '')
        + ' · <a href="' + E(i.descriptionurl) + '" target="_blank" rel="noopener">Wikimedia Commons</a></figcaption></figure>';
    }).catch(function () {});
  }
  /* Vols intérieurs des grandes compagnies américaines (BTS « On-Time Performance », domaine public), dépôts cotes-et-routes-usa-1…5 :
     index/<année>/<préfixe>.json = {immatriculation: {mois: [jours]}} ; jours/<année>/<date>.json.gz = vols du jour (lu à la demande). */
  var USA = 'https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes-usa-';
  function depotUsa(an) { an = +an; return an <= 1995 ? 1 : an <= 2003 ? 2 : an <= 2011 ? 3 : an <= 2018 ? 4 : 5; }
  function usa(z, k) {
    if (z.dataset.ok) return; z.dataset.ok = 1;
    var ans = []; for (var a = new Date().getFullYear(); a >= 1995; a--) ans.push(a);
    z.innerHTML = '<p class="note">Recherche de ' + E(k) + ' dans ' + ans.length + ' années de vols déclarés au ministère américain des Transports…</p>';
    var p = k.slice(0, 3).replace(/[^A-Z0-9]/g, '_');
    Promise.all(ans.map(function (a) { return json(USA + depotUsa(a) + '/main/index/' + a + '/' + p + '.json').then(function (d) { return d && d[k] ? [a, d[k]] : null; }); })).then(function (R) {
      R = R.filter(Boolean);
      if (!R.length) { z.innerHTML = '<p>' + E(k) + ' n’apparaît pas dans les vols intérieurs des grandes compagnies américaines (1995 → ' + ans[0] + ') : avion privé, d’affaires, cargo ou étranger, ou petite compagnie non déclarante.</p>'; return; }
      var tot = 0;
      var h = R.map(function (x) {
        var m = x[1], n = 0;
        var det = Object.keys(m).sort().map(function (mm) { n += m[mm].length; return '<p style="margin:4px 0"><b>' + MOIS[+mm - 1] + '</b> : ' + m[mm].map(function (j) { var d = x[0] + '-' + mm + '-' + ('0' + j).slice(-2); return '<button type="button" class="rj us-j" data-d="' + d + '">' + j + '</button>'; }).join(' ') + '</p>'; }).join('');
        tot += n;
        return '<details><summary>' + x[0] + ' : ' + nb(n) + ' jour' + (n > 1 ? 's' : '') + ' de vol</summary>' + det + '</details>';
      }).join('');
      z.innerHTML = '<p><b>' + nb(tot) + ' jours de vol</b> de ' + R[R.length - 1][0] + ' à ' + R[0][0] + '. Touchez un jour pour voir ses vols (heures locales, retard, annulation).</p>' + h + '<div class="us-v"></div>'
        + '<p class="note">Bureau of Transportation Statistics (BTS), « On-Time Performance », domaine public : vols intérieurs des grandes compagnies américaines seulement.</p>';
      z.onclick = function (e) {
        var b = e.target.closest && e.target.closest('.us-j'); if (!b) return;
        var out = z.querySelector('.us-v'); out.innerHTML = '<p class="note">Chargement du ' + dfr(b.dataset.d) + '…</p>';
        gz(USA + depotUsa(b.dataset.d.slice(0, 4)) + '/main/jours/' + b.dataset.d.slice(0, 4) + '/' + b.dataset.d + '.json.gz').then(function (J) {
          var L = ((J && J.vols) || []).filter(function (v) { return String(v[2] || '').toUpperCase() === k; });
          out.innerHTML = '<h4 style="margin:10px 0 4px">' + dfr(b.dataset.d) + ' : ' + nb(L.length) + ' vol' + (L.length > 1 ? 's' : '') + '</h4>' + (L.length ? '<div class="defile"><table class="vols"><thead><tr><th>Cie</th><th>Vol</th><th>De</th><th>À</th><th>Départ prévu</th><th>Réel</th><th>Arrivée prévue</th><th>Réelle</th><th>Retard</th><th>État</th></tr></thead><tbody>'
            + L.map(function (v) { var et = v[10] ? 'annulé' : v[11] ? 'dérouté' : ''; return '<tr><td>' + E(v[0]) + '</td><td>' + E(v[1]) + '</td><td>' + E(v[3]) + '</td><td>' + E(v[4]) + '</td><td>' + E(v[5] || '') + '</td><td>' + E(v[6] || '–') + '</td><td>' + E(v[7] || '') + '</td><td>' + E(v[8] || '–') + '</td><td>' + (v[9] == null ? '–' : (v[9] > 0 ? '+' : '') + v[9] + ' min') + '</td><td>' + et + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p>Journée illisible.</p>');
        });
      };
    });
  }
  function anciennes(box, k, f, hex) {
    var z = box.querySelector('.cr-av-rc'), L = [];
    (f.hr || []).forEach(function (x) { if (x[0] !== k) L.push([x[0], 'éditions ' + x[1] + ' à ' + x[2] + ' de la base OpenSky (même numéro de série)']); });
    if (f.prev) L.push([f.prev, 'immatriculation précédente (OpenSky)']);
    if (f.next) L.push([f.next, 'immatriculation suivante (OpenSky)']);
    ((f.faa || {}).anc || []).forEach(function (x) { L.push([x[0], 'radiée' + (x[1] ? ' le ' + dfr(x[1]) : '') + ' (registre FAA, même numéro de série)']); });
    var fin = function () {
      var vu = {}; L = L.filter(function (x) { if (vu[x[0]] || x[0] === k) return false; vu[x[0]] = 1; return true; });
      z.innerHTML = L.length ? '<ul>' + L.map(function (x) { return '<li><a href="#avion=' + E(x[0]) + '" class="cr-im-l" data-im="' + E(x[0]) + '">' + E(x[0]) + '</a> : ' + E(x[1]) + '</li>'; }).join('') + '</ul>'
        : '<p>Aucune autre immatriculation connue pour cet appareil dans les sources ouvertes.</p>';
      if (L.length) box.querySelector('.cr-av-regs').open = true;
    };
    if (!/^[0-9a-f]{6}$/.test(hex || '')) return fin();
    gz(HC + 'alias/h_' + hex.slice(0, 2) + '.json.gz').then(function (al) {
      var x = al && al[hex]; if (x) Object.keys(x).forEach(function (im) { if (im !== k) L.push([im, 'même adresse OACI ' + hex + ', vue en vol du ' + dfr(x[im][0]) + ' au ' + dfr(x[im][1])]); });
      fin();
    });
  }
  function historiqueVols(box, k, r, id) {
    var z = box.querySelector('.cr-av-vc');
    Promise.all([etat(), bitmapMois(k), aeroports(), operateurs()]).then(function (x) {
      var et = x[0] || { mois: {} }, bm = x[1] || {}, A = x[2] || {}, OP = x[3] || {};
      var dispo = et.mois || {};
      // mois à lire : ceux où l'avion a volé (index des jours), sinon tous les mois rangés
      // index des jours de vol lisible et vide : l'avion n'a pas été capté depuis 2023, rien à télécharger
      var avec = Object.keys(bm).length ? Object.keys(bm) : (bm.__ok ? [] : Object.keys(dispo));
      var lus = avec.filter(function (m) { return dispo[m]; }).sort().reverse();
      var pasRanges = Object.keys(bm).filter(function (m) { return !dispo[m]; }).sort().reverse();
      var S = { vols: [], charges: {}, page: 0, an: '', apt: '' };
      var PAR = 50;
      function charger(ms) {
        return Promise.all(ms.map(function (m) { return volsMois(k, m, dispo[m].b).then(function (d) { S.charges[m] = 1; S.vols = S.vols.concat(d.v); }); }));
      }
      function cie(cs) { var c = String(cs || '').slice(0, 3); return /^[A-Z]{3}$/.test(c) && /\d/.test(String(cs).slice(3, 4) || 'x') && OP[c] ? c : ''; }
      function dessiner() {
        var V = S.vols.slice().sort(function (a, b) { return (b.j + ('000' + b.h).slice(-4)).localeCompare(a.j + ('000' + a.h).slice(-4)); });
        var Vf = V.filter(function (v) { return (!S.an || v.j.slice(0, 4) === S.an) && (!S.apt || v.de === S.apt || v.a === S.apt); });
        var reste = lus.filter(function (m) { return !S.charges[m]; });
        // totaux
        var apt = {}, cies = {}, jours = {}, min = 0;
        V.forEach(function (v) { if (v.de) apt[v.de] = (apt[v.de] || 0) + 1; if (v.a) apt[v.a] = (apt[v.a] || 0) + 1; var c = cie(v.cs); if (c) cies[c] = (cies[c] || 0) + 1; jours[v.j] = 1; min += v.d; });
        var top = function (o, n) { return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).slice(0, n); };
        var ans = {}; V.forEach(function (v) { ans[v.j.slice(0, 4)] = 1; }); lus.forEach(function (m) { ans[m.slice(0, 4)] = 1; });
        var html = '';
        if (!V.length && !reste.length && !pasRanges.length) {
          html = '<p>Aucun vol de ' + E(k) + ' n’a été capté par les antennes ADSB.lol depuis 2023' + (Object.keys(dispo).length ? '' : ' (archive en cours de rangement)') + '. L’avion est peut-être stocké, retiré, ou vole hors de portée des antennes.</p>';
          z.innerHTML = html; compagnies(box, V, OP, r); return;
        }
        html += '<div class="chiffres"><div><b>' + nb(V.length) + '</b>vols chargés</div><div><b>' + nb(Object.keys(jours).length) + '</b>jours de vol</div>'
          + '<div><b>' + nb(Math.round(min / 60)) + ' h</b>de vol (approx.)</div>'
          + (V.length ? '<div><b>' + E(dfr(V[V.length - 1].j)) + '</b>premier vol chargé</div><div><b>' + E(dfr(V[0].j)) + '</b>dernier vol capté</div>' : '') + '</div>';
        if (V.length) html += '<p><b>Aéroports les plus fréquents</b> : ' + top(apt, 8).map(function (c) { return E(A[c] || c) + ' (' + E(c) + ') ' + nb(apt[c]); }).join(' · ') + '</p>'
          + (top(cies, 5).length ? '<p><b>Compagnies (indicatifs radio)</b> : ' + top(cies, 5).map(function (c) { return E(OP[c][0]) + ' (' + c + ') ' + nb(cies[c]); }).join(' · ') + '</p>' : '')
          + tourDuMonde(V, A);
        html += '<div class="filtres"><label>Année <select class="f-an"><option value="">toutes</option>' + Object.keys(ans).sort().reverse().map(function (y) { return '<option' + (y === S.an ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select></label>'
          + '<label>Aéroport <input class="f-apt" size="6" maxlength="4" placeholder="CDG" value="' + E(S.apt) + '" style="text-transform:uppercase"></label></div>';
        if (reste.length) html += '<p class="note">' + nb(lus.length - reste.length) + ' mois chargés sur ' + nb(lus.length) + '. <button type="button" class="f-plus">Charger les ' + nb(reste.length) + ' mois plus anciens</button></p>';
        if (S.an && reste.some(function (m) { return m.slice(0, 4) === S.an; })) html += '<p class="note">Chargement de ' + E(S.an) + '…</p>';
        var page = Vf.slice(S.page * PAR, S.page * PAR + PAR);
        html += Vf.length ? '<div class="defile"><table class="vols"><thead><tr><th>Date</th><th>Départ</th><th>Arrivée</th><th>De</th><th>À</th><th>Vol</th><th>Durée</th><th>Trajet</th></tr></thead><tbody>'
          + page.map(function (v) {
            var recent = v.j >= '2023-02-17';  // 15/12 : tous les vols archivés (dépôts tournants + archives traj- par trimestre / par mois)
            return '<tr><td>' + E(dfr(v.j)) + '</td><td>' + hm(v.h) + '</td><td>' + (v.d ? hm(v.h + v.d) : '') + '</td><td>' + lieu(A, v.de) + '</td><td>' + lieu(A, v.a) + '</td><td>' + E(v.cs || '') + '</td><td>' + (v.d ? Math.floor(v.d / 60) + ' h ' + ('0' + v.d % 60).slice(-2) : '') + '</td>'
              + '<td>' + (recent && window.CRTrajet ? '<button type="button" class="rj" title="Voir le trajet de ce vol (carte, cap, altitude, vitesse)" data-j="' + v.j + '" data-cs="' + E(v.cs) + '" data-hex="' + E(v.hex) + '" style="white-space:nowrap;min-height:40px">🧭 Voir le trajet</button>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div>'
          + '<p class="note">Vols ' + nb(S.page * PAR + 1) + ' à ' + nb(Math.min(Vf.length, S.page * PAR + PAR)) + ' sur ' + nb(Vf.length) + ' (du plus récent au plus ancien). Heures UTC.</p>'
          + '<div class="filtres">' + (S.page > 0 ? '<button type="button" class="f-prec">← Plus récents</button>' : '') + ((S.page + 1) * PAR < Vf.length ? '<button type="button" class="f-suiv">Plus anciens →</button>' : '') + '</div>'
          : '<p>Aucun vol pour ce filtre' + (reste.length ? ' dans les mois chargés' : '') + '.</p>';
        if (pasRanges.length) html += '<p class="note">' + nb(pasRanges.length) + ' mois de vol (' + pasRanges.slice(0, 3).map(function (m) { return MOIS[+m.slice(5) - 1] + ' ' + m.slice(0, 4); }).join(', ') + (pasRanges.length > 3 ? '…' : '') + ') sont encore en cours de rangement par le robot : ils apparaîtront ici automatiquement dans les prochaines heures. Le détail jour par jour reste lisible dans « Archives des vols ».</p>';
        z.innerHTML = html;
        z.querySelector('.f-an').onchange = function () { S.an = this.value; S.page = 0; var ms = lus.filter(function (m) { return !S.charges[m] && m.slice(0, 4) === S.an; }); dessiner(); if (ms.length) charger(ms).then(dessiner); };
        var ia = z.querySelector('.f-apt'); ia.onchange = function () { S.apt = this.value.trim().toUpperCase(); S.page = 0; dessiner(); };
        var p = z.querySelector('.f-plus'); if (p) p.onclick = function () { p.disabled = true; p.textContent = 'Chargement…'; charger(reste).then(dessiner); };
        var a1 = z.querySelector('.f-prec'); if (a1) a1.onclick = function () { S.page--; dessiner(); };
        var a2 = z.querySelector('.f-suiv'); if (a2) a2.onclick = function () { S.page++; dessiner(); };
        z.querySelectorAll('.rj').forEach(function (b) { b.onclick = function () { fermer(); try { window.CRTrajet.ouvrir({ hex: b.dataset.hex, im: k.charAt(0) === '#' ? '' : k, j: b.dataset.j, cs: b.dataset.cs }); } catch (e) {} }; });
        compagnies(box, V, OP, r);
      }
      // les 12 mois les plus récents d'abord, puis tout le reste par paquets de 6 (toute l'histoire, sans clic)
      var suite = function () { var r = lus.filter(function (m) { return !S.charges[m]; }).slice(0, 6); if (!r.length || !document.body.contains(z)) return; charger(r).then(function () { dessiner(); setTimeout(suite, 300); }); };
      charger(lus.slice(0, 12)).then(function () { dessiner(); setTimeout(suite, 800); });
    });
  }
  function compagnies(box, V, OP, r) {
    var z = box.querySelector('.cr-av-cc'), f = r.f || {}, per = {};
    V.forEach(function (v) {
      var c = String(v.cs || '').slice(0, 3); if (!/^[A-Z]{3}$/.test(c) || !OP[c] || !/\d/.test(String(v.cs).charAt(3))) return;
      var p = per[c] || (per[c] = [v.j, v.j, 0]); if (v.j < p[0]) p[0] = v.j; if (v.j > p[1]) p[1] = v.j; p[2]++;
    });
    var L = Object.keys(per).filter(function (c) { return per[c][2] >= 2; }).sort(function (a, b) { return per[b][1].localeCompare(per[a][1]); });
    var html = '';
    if (L.length) html += '<p>D’après les indicatifs radio de ses vols archivés :</p><div class="defile"><table><thead><tr><th>Compagnie</th><th>Du</th><th>Au</th><th>Vols</th></tr></thead><tbody>'
      + L.map(function (c) { return '<tr><td><b>' + E(OP[c][0]) + '</b> <span class="note">' + c + '</span></td><td>' + dfr(per[c][0]) + '</td><td>' + dfr(per[c][1]) + '</td><td>' + nb(per[c][2]) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    if ((f.ho || []).length) html += '<p>D’après les éditions de la base OpenSky (même numéro de série) :</p><ul>' + f.ho.slice().reverse().map(function (x) { return '<li><b>' + E(x[0]) + '</b> : éditions ' + E(x[1]) + (x[2] !== x[1] ? ' à ' + E(x[2]) : '') + '</li>'; }).join('') + '</ul>';
    z.innerHTML = html || '<p>Aucune compagnie identifiable dans les vols chargés (vols privés, d’affaires ou sans indicatif de compagnie).</p>';
  }

  /* ---------- Fenêtre ---------- */
  var retour = null, avant = '';
  function ouvrir(q) {
    styles();
    var o = document.getElementById('cr-av');
    if (!o) {
      o = document.createElement('div'); o.id = 'cr-av'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Fiche de l’avion');
      o.innerHTML = '<div class="cr-av-p" tabindex="-1"></div>';
      o.addEventListener('click', function (e) { if (e.target === o) fermer(); });
      document.body.appendChild(o);
    }
    retour = document.activeElement;
    if (!/^#avion=/.test(location.hash)) avant = location.hash;
    o.hidden = false; document.documentElement.style.overflow = 'hidden';
    var p = o.querySelector('.cr-av-p'); p.scrollTop = 0; o.scrollTop = 0;
    rendre(p, q, false).then(function () { scan(); });
    try { p.focus({ preventScroll: true }); } catch (e) {}
    try { history.replaceState(history.state, '', location.pathname + location.search + '#avion=' + encodeURIComponent(String(q).toUpperCase())); } catch (e) {}
  }
  function fermer() {
    var o = document.getElementById('cr-av'); if (!o || o.hidden) return;
    o.hidden = true; document.documentElement.style.overflow = '';
    try { if (/^#avion=/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search + (avant || '#accueil')); } catch (e) {}
    try { if (retour && retour.focus) retour.focus(); } catch (e) {}
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fermer(); });

  /* ---------- Liens sur toutes les immatriculations ---------- */
  // 01/01/2027 : comparaison exacte (avant, indexOf sur la chaîne rejetait aussi P, B, I, U, S : « P » est dans « SCRIPT »,
  // « B » dans « BUTTON » : aucune immatriculation d'un paragraphe n'était liée).
  var SAUF = ',SCRIPT,STYLE,TEXTAREA,INPUT,SELECT,OPTION,BUTTON,A,CODE,H1,TITLE,svg,LABEL,';
  function lier(racine) {
    var w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var t = n.nodeValue; if (!t || t.length < 4 || t.indexOf('-') < 0 && !/^\s*N[1-9]\d{0,4}[A-Z]{0,2}\s*$/.test(t) && !/(JA\d|HL\d|N[1-9])/.test(t)) return NodeFilter.FILTER_REJECT;
        for (var p = n.parentNode; p && p !== racine.parentNode; p = p.parentNode) { if (p.nodeType === 1 && (SAUF.indexOf(',' + p.nodeName + ',') >= 0 || p.id === 'cr-av-css' || p.isContentEditable || p.classList && p.classList.contains('cr-im-l'))) return NodeFilter.FILTER_REJECT; }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var L = [], n; while ((n = w.nextNode())) L.push(n);
    L.slice(0, 4000).forEach(function (t) {
      var s = t.nodeValue, m, out = [], last = 0;
      if (/^\s*N[1-9]\d{0,4}[A-Z]{0,2}\s*$/.test(s) && /^(TD|B|STRONG|SPAN|DD|LI)$/.test(t.parentNode.nodeName)) { out.push(['', s.trim(), s]); }
      else {
        RE_T.lastIndex = 0;
        var tr = [];
        while ((m = RE_T.exec(s))) { if (!plausible(m[2])) continue; tr.push([m.index + m[1].length, m[2]]); }
        RE_S.lastIndex = 0;
        while ((m = RE_S.exec(s))) tr.push([m.index + m[1].length, m[2]]);
        tr.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (x) { if (x[0] < last) return; out.push([s.slice(last, x[0]), x[1]]); last = x[0] + x[1].length; });
        if (!out.length) return;
        out.push([s.slice(last), null]);
      }
      var fr = document.createDocumentFragment();
      out.forEach(function (x) {
        if (x[2] !== undefined) { var lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0]; if (lead) fr.appendChild(document.createTextNode(lead)); fr.appendChild(lien(x[1])); if (trail) fr.appendChild(document.createTextNode(trail)); return; }
        if (x[0]) fr.appendChild(document.createTextNode(x[0]));
        if (x[1]) fr.appendChild(lien(x[1]));
      });
      t.parentNode.replaceChild(fr, t);
    });
  }
  function lien(im) { var a = document.createElement('a'); a.className = 'cr-im-l'; a.href = '#avion=' + im; a.setAttribute('data-im', im); a.title = 'Fiche et historique de ' + im; a.textContent = im; return a; }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.cr-im-l, [data-cr-avion]'); if (!a) return;
    e.preventDefault(); e.stopPropagation();
    ouvrir(a.getAttribute('data-im') || a.getAttribute('data-cr-avion'));
  }, true);

  /* ---------- Recherche : fiche complète sous la carte de l'avion ---------- */
  function cartes() {
    document.querySelectorAll('.rp-immat .rp-photo-im[data-im]:not(.cr-av-photo)').forEach(function (el) {
      var card = el.closest('.rp-immat'); if (!card || card.dataset.crav) return; card.dataset.crav = 1;
      var im = el.getAttribute('data-im'); if (!im) return;
      var deja = card.parentNode.querySelector('.cr-av-inline'); if (deja && !deja.parentNode.querySelector('.rp-immat ~ .cr-av-inline')) deja.remove();
      var d = document.createElement('div'); d.className = 'cr-av-inline';
      card.parentNode.insertBefore(d, card.nextSibling);
      rendre(d, im, true);
    });
    document.querySelectorAll('.cru-hex:not([data-crav])').forEach(function (c) {
      c.setAttribute('data-crav', 1);
      var h3 = c.querySelector('h3'), h = ((h3 ? h3.textContent : '').match(/\b[0-9A-Fa-f]{6}\b/) || [])[0]; if (!h) return;
      var d = document.createElement('div'); d.className = 'cr-av-inline'; c.parentNode.insertBefore(d, c.nextSibling); rendre(d, h.toLowerCase(), true);
    });
  }
  // Recherche d'une immatriculation inconnue de l'annuaire : la fiche (ou le message « inconnue ») s'affiche quand même en tête.
  var vuQ = ['', 0];
  function rechercheTapee() {
    var sec = document.querySelector('section[data-view="recherche"].on'), i = document.getElementById('gq'); if (!sec || !i) return;
    var q = String(i.value || '').trim(); if (!q || q.length > 12) return;
    var c = cles(q), ok = c.hex || c.L.some(function (k) { return /^N[1-9]\d{0,4}[A-Z]{0,2}$/.test(k) || k.indexOf('-') > 0 && PFX.indexOf(k.split('-')[0]) >= 0 && plausible(k); });
    if (!ok || sec.querySelector('.cr-av-inline, .rp-immat, .cru-hex')) return;
    if (vuQ[0] !== q) { vuQ = [q, Date.now()]; setTimeout(scan, 2600); return; }
    if (Date.now() - vuQ[1] < 2500) return;
    var cible = sec.querySelector('.sheet, .cru-carte'); if (!cible) return;
    var d = document.createElement('div'); d.className = 'cr-av-inline'; cible.parentNode.insertBefore(d, cible); rendre(d, q, true);
  }
  var tmr = null;
  function scan() {
    clearTimeout(tmr);
    tmr = setTimeout(function () {
      try { cartes(); } catch (e) {}
      try { rechercheTapee(); } catch (e) {}
      try { document.querySelectorAll('section[data-view].on, #cr-av, .leaflet-popup-content').forEach(function (s) { lier(s); }); } catch (e) {}
    }, 400);
  }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  function depuisAdresse() { var m = /^#avion=(.+)$/.exec(location.hash); if (m) ouvrir(decodeURIComponent(m[1])); }
  window.addEventListener('hashchange', depuisAdresse);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { depuisAdresse(); scan(); }); else { depuisAdresse(); scan(); }
  window.CRAvion = { ouvrir: ouvrir, fermer: fermer, rendre: rendre, resoudre: resoudre, cles: cles };
})();
