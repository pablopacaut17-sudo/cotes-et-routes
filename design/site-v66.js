/* Fiches avion, aéroport, compagnie et vol : MÊME STRUCTURE PARTOUT (Grand chantier du 15/12/2026, point d).
   En haut : un résumé de 3 lignes (l'essentiel). Puis six parties toujours dans le même ordre :
   Résumé · Vols · Carte et trajet · Données techniques · Historique · Sources, avec une barre d'onglets collante.
   Rien n'est supprimé ni recalculé : les blocs déjà affichés par les autres scripts (site-v17/21/23/28, fiche-avion,
   site-v64, horaires-vol…) sont seulement RANGÉS dans ces parties (CSS « order » dans une colonne flex), y compris
   ceux qui arrivent plus tard. Une partie sans donnée le dit (« rien de publié… »), elle n'est jamais cachée. */
(function () {
  'use strict';
  var E = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var G = [['resume', 'Résumé'], ['vols', 'Vols'], ['carte', 'Carte et trajet'], ['tech', 'Données techniques'], ['histo', 'Historique'], ['sources', 'Sources']];
  var IDX = {}; G.forEach(function (g, i) { IDX[g[0]] = i; });
  var VIDE = {
    vols: 'Aucun vol publié pour cette fiche dans les sources ouvertes du site.',
    carte: 'Pas de carte pour cette fiche.',
    tech: 'Pas de données techniques publiées dans les sources ouvertes.',
    histo: 'Pas d’historique publié dans les sources ouvertes.',
    sources: 'Sources indiquées sous chaque bloc.'
  };
  // Règles de rangement, testées dans l'ordre sur le titre du bloc (h2/h3/h4/summary).
  var R = [
    ['sources', /^\s*sources?\b|sources et licences/i],
    ['vols', /tous les vols|vols intérieurs|vols observés|activité réellement|départs|arrivées|ponctualit|retard|horaires|destinations|lignes au départ|^\s*(les )?lignes|vols?\b/i],
    ['carte', /\bcarte\b(?! d[’']identité| vac)|trajet|en vol en ce moment|avions autour|animation|accès à l|spotting|\bposition/i],
    ['histo', /historique|évolution|anciennes immat|successives|commandes|vacances|trafic officiel|passagers (par|transportés)|article|wikip|📖|bourse/i],
    ['tech', /identité|pistes|fréquences|flotte|caractéristiques|moteur|prévision météo|taf\b|vac\b|fret|configuration|sécurité|alliance|heure locale|météo|note de synthèse|consignes|difficultés|collisions/i],
    ['histo', /trafic|passagers|registre/i]
  ];
  // 01/01/2027 : fiche pays (#fpRes) rangée comme les autres ; ses propres règles passent d'abord.
  var RP = [
    ['sources', /^\s*sources?\b/i],
    ['vols', /connect|vers quels pays|^\s*(les )?lignes|destinations|vols par jour|départs de vols/i],
    ['histo', /long terme|accident|incident|passagers transportés|touristes|co₂|co2|prix des billets|emplois|histoire/i],
    ['tech', /météo|compagnies|flotte|aéroports|pistes/i]
  ];
  function ranger(t, type) {
    t = String(t || '');
    if (type === 'pays') for (var j = 0; j < RP.length; j++) if (RP[j][1].test(t)) return RP[j][0];
    for (var i = 0; i < R.length; i++) if (R[i][1].test(t)) return R[i][0]; return '';
  }
  function titre(el) {
    if (/^(H2|H3|H4|SUMMARY)$/.test(el.tagName)) return el.textContent;
    var h = el.querySelector && el.querySelector('h2,h3,h4,summary'); return h ? h.textContent : '';
  }
  function styles() {
    if (document.getElementById('cr66-css')) return;
    var s = document.createElement('style'); s.id = 'cr66-css';
    s.textContent = '.cr66{display:flex!important;flex-direction:column;min-width:0}'
      + '.cr66>*{min-width:0;max-width:100%}'
      + '.cr66-dc{display:contents!important}'
      + '.cr66>.v28-tabs,.cr66 .cr66-dc>.v28-tabs{display:none!important}'
      + '.cr66-res{margin:6px 0 4px;padding:10px 12px;border-radius:12px;background:var(--surface,#fff);border:1px solid var(--line,#d6dbe3);border-left:4px solid var(--fam,#1B6FD1);font-size:1rem;line-height:1.45}'
      + '.cr66-res p{margin:0;overflow-wrap:anywhere}.cr66-res p+p{margin-top:2px}.cr66-res .l1{font-weight:700;font-size:1.08rem}.cr66-res .l3{color:var(--muted,#5b6472)}'
      + '.cr66-tabs{position:sticky;top:0;z-index:45;display:flex;gap:6px;overflow-x:auto;padding:8px 2px;margin:4px 0 6px;background:var(--paper,#EEF2F4);border-bottom:1px solid var(--line,#d6dbe3);scrollbar-width:none}'
      + '.cr66-tabs::-webkit-scrollbar{display:none}'
      + '.cr66-tabs a{flex:none;display:inline-flex;align-items:center;min-height:40px;padding:0 13px;border-radius:99px;border:1px solid var(--line,#d6dbe3);background:var(--surface,#fff);color:var(--ink,#16202c);text-decoration:none;font-size:.92rem;white-space:nowrap}'
      + '.cr66-tabs a.on{background:var(--fam,#1B6FD1);border-color:var(--fam,#1B6FD1);color:#fff}'
      + '.cr66-tabs a.vide{opacity:.6}'
      + '.cr66-g{margin:18px 0 6px;padding-top:8px;border-top:2px solid var(--line,#d6dbe3);font-size:1.15rem;scroll-margin-top:64px}'
      + '.cr66-g:first-of-type{margin-top:8px}'
      + '.cr66-v{margin:0 0 6px}'
      + '.cr66 .cr-av-h h2 + p,.cr66>.eco-head p.note:first-of-type{display:none}'
      + 'body.cr66-on #v28Res{display:none!important}'
      + '.cr66 .cr66-act{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 8px}.cr66 .cr66-act button{min-height:44px;padding:0 14px;border-radius:10px;cursor:pointer;font-size:.95rem}';
    document.head.appendChild(s);
  }
  // --- Résumé de 3 lignes, selon le type de fiche ---------------------------------------------------------
  function txt(el) { return el ? el.textContent.replace(/\s+/g, ' ').replace(/☆ Ajouter aux favoris|★ Dans vos favoris/g, '').trim() : ''; }
  function kpis(box) {
    return [].slice.call(box.querySelectorAll('.eco-kpis'), 0, 1).map(function (k) {
      return [].slice.call(k.children, 0, 3).map(function (d) {
        var b = d.querySelector('b'), sp = d.querySelector('span,small');
        return b ? (txt(b) + (sp ? ' ' + txt(sp) : '')) : txt(d);
      }).filter(Boolean).join(' · ');
    })[0] || '';
  }
  function resume(box, type) {
    var L = ['', '', ''];
    if (type === 'avion') {
      L[0] = txt(box.querySelector('.cr-av-h h2 + p')) || txt(box.querySelector('.cr-av-h h2'));
      var row = function (n) { var th = [].filter.call(box.querySelectorAll('.cr-av-idc th'), function (t) { return t.textContent === n; })[0]; return th ? txt(th.nextElementSibling) : ''; };
      L[1] = [row('Fabrication') ? 'construit ' + row('Fabrication') : '', row('Âge') && !/non publiée/.test(row('Âge')) ? row('Âge').replace(/\s*\(.*$/, '') : '', row('Numéro de série (MSN)') ? 'MSN ' + row('Numéro de série (MSN)') : '', row('Statut')].filter(Boolean).join(' · ') || 'Âge et numéro de série : non publiés dans les sources ouvertes';
      var ch = box.querySelectorAll('.cr-av-vc .chiffres > div');
      L[2] = ch.length ? [].slice.call(ch, 0, 5).filter(function (d, i) { return i !== 2; }).map(txt).join(' · ').replace(/(\d)([a-zé])/g, '$1 $2') : 'Historique des vols : chargement de l’archive…';
    } else if (type === 'vol') {
      L[0] = txt(box.querySelector('h3'));
      var li = box.querySelector('li'); L[1] = li ? txt(li.querySelector('b')) + ' ' + txt(li).replace(txt(li.querySelector('b')), '').split('(heure')[0].trim() : '';
      var n = li && li.querySelector('.note'); L[2] = n ? txt(n).replace(/^\(heure locale[^)]*\)\s*·\s*/, '') : 'Horaires observés par les antennes ADSB.lol';
    } else if (type === 'pays') {
      L[0] = txt(box.querySelector(':scope > h3'));
      var tu = [].slice.call(box.querySelectorAll('.eco-tiles > div')).map(function (d) { return txt(d).replace(/^(\d[\d\s ]*)/, '$1 ').replace(/\s+/g, ' ').trim(); });
      L[1] = tu.slice(0, 2).join(' · '); L[2] = tu.slice(2, 4).join(' · ');
    } else {
      L[0] = txt(box.querySelector('.eco-head h3') || box.querySelector('h3'));
      L[1] = txt(box.querySelector('.eco-head p.note'));
      L[2] = kpis(box);
    }
    return L;
  }
  // --- Partie « Carte et trajet » propre à l'avion et au vol (boutons vers le rejeu existant) --------------
  function actions(box, type) {
    if (!window.CRTrajet) return '';
    if (type === 'avion') {
      var h = txt(box.querySelector('.cr-av-h h2')); if (!h || /^Adresse/.test(h)) return '';
      return '<div class="cr66-act" data-im="' + E(h) + '"><button type="button" class="cr-btn j" data-a="dernier">🧭 Voir le trajet du dernier vol capté</button></div>'
        + '<p class="note">Chaque vol de la partie « Vols » a aussi son bouton 🧭 « Voir le trajet » (archives depuis le 17/02/2023 : carte, cap, altitude, vitesse).</p>';
    }
    if (type === 'vol') {
      var m = /Vol\s+([A-Z0-9]+)/.exec(txt(box.querySelector('h3'))); if (!m) return '';
      return '<div class="cr66-act" data-cs="' + E(m[1]) + '"><button type="button" class="cr-btn j" data-a="vol">🧭 Voir le trajet du dernier vol ' + E(m[1]) + '</button></div>';
    }
    return '';
  }
  // Fiche vol : type d'avion observé (Données techniques) et jours où le vol a été vu (Historique), tirés des lignes affichées.
  function volExtra(box, g) {
    var notes = [].map.call(box.querySelectorAll('li .note'), txt);
    if (g === 'tech') {
      var T = {}; notes.forEach(function (n) { n.split('·').forEach(function (x) { x = x.trim(); if (/^[A-Z][A-Z0-9]{2,3}$/.test(x)) T[x] = 1; }); });
      var L = Object.keys(T); if (!L.length) return '';
      return '<p>Type d’avion observé (code OACI) : <b>' + L.map(E).join(', ') + '</b>. La fiche de l’avion du jour (immatriculation, âge, moteurs) s’ouvre depuis le trajet.</p>';
    }
    if (g === 'histo') {
      var m = notes.map(function (n) { return /vu (\d+) jours?.*dernier le ([\d\/]+)/.exec(n); }).filter(Boolean)[0];
      if (!m) return '';
      return '<p>Vu <b>' + E(m[1]) + ' jour' + (+m[1] > 1 ? 's' : '') + '</b> ces dernières semaines, dernier passage le <b>' + E(m[2]) + '</b>. Les jours plus anciens (depuis 2023) se rejouent dans « Trajet détaillé d’un vol » en choisissant une date.</p>';
    }
    return '';
  }
  // --- Rangement --------------------------------------------------------------------------------------------
  function aplatir(box) {
    [].forEach.call(box.children, function (c) {
      if (/^cr66-/.test(c.className) || c.classList.contains('cr66-dc')) return;
      if (c.classList.contains('eco-head') || c.classList.contains('cr-av-h')) return;
      if (c.querySelectorAll('h3').length >= 2 && !/^(DETAILS|TABLE|UL)$/.test(c.tagName)) { c.classList.add('cr66-dc'); aplatir(c); }
    });
  }
  function elements(box) {
    var out = [];
    (function f(p) { [].forEach.call(p.children, function (c) { if (c.classList.contains('cr66-dc')) f(c); else out.push(c); }); })(box);
    return out;
  }
  function traiter(box, type) {
    styles();
    box.classList.add('cr66'); aplatir(box);
    var els = elements(box).filter(function (c) { return !/(^| )cr66-(res|tabs|g|v|ca)( |$)/.test(c.className); });
    if (!els.length) return;
    var cur = 'resume', vuTitre = false, vuTete = false, compte = {}, seq = 0;
    els.forEach(function (c) {
      var g, t;
      if (c.classList.contains('cr-av-h') || (type === 'pays' && c.tagName === 'H3' && c.parentNode === box && !vuTete && (vuTete = true))) g = 'tete';
      else if (type === 'pays' && (c.classList.contains('v28-act') || c.classList.contains('eco-tiles'))) g = 'resume';
      else if (c.classList.contains('eco-head') || c.classList.contains('cr-av-photo') || c.id === 'v28Sc' || c.id === 'apLiveR') g = 'resume';
      else if (c.classList.contains('eco-map')) g = 'carte';
      else if (type === 'vol' && c.tagName === 'P' && c.classList.contains('note') && c === els[els.length - 1]) g = 'sources';
      else if (c.tagName === 'P' && c.classList.contains('note') && /^\s*Sources?\s*:/.test(c.textContent) && c.parentNode === box) g = 'sources';
      else if (c.tagName === 'H3' || c.tagName === 'H2') {
        t = c.textContent;
        if (!vuTitre && type === 'vol') { vuTitre = true; g = 'resume'; }
        else { g = ranger(t, type) || (cur === 'resume' ? 'tech' : cur); cur = g; }
      } else if (c.tagName === 'H4' && type === 'vol') { g = ranger(c.textContent) || cur; cur = g; }
      else if (type === 'pays' && c.tagName !== 'DETAILS' && !c.classList.contains('cr-mgrid') && !(c.firstElementChild && /^(H2|H3|H4)$/.test(c.firstElementChild.tagName))) g = cur; /* bloc sans titre à lui : reste sous le titre qui le précède */
      else { t = titre(c); g = (t && ranger(t, type)) || cur; if (c.tagName === 'DETAILS') cur = g === 'sources' ? cur : g; }
      if (g === 'tete') { c.style.order = '0'; return; }
      compte[g] = (compte[g] || 0) + 1;
      c.style.order = String((IDX[g] + 1) * 10000 + (++seq));
    });
    // Résumé (3 lignes) + barre d'onglets
    var res = box.querySelector(':scope > .cr66-res'), L = resume(box, type);
    if (!res) { res = document.createElement('div'); res.className = 'cr66-res'; res.setAttribute('aria-label', 'Résumé'); box.insertBefore(res, box.firstChild); }
    var h = '<p class="l1">' + E(L[0] || '—') + '</p><p class="l2">' + E(L[1] || '') + '</p><p class="l3">' + E(L[2] || '') + '</p>';
    if (res.dataset.h !== h) { res.innerHTML = h; res.dataset.h = h; }
    res.style.order = '1';
    var nav = box.querySelector(':scope > .cr66-tabs');
    if (!nav) {
      nav = document.createElement('nav'); nav.className = 'cr66-tabs'; nav.setAttribute('aria-label', 'Parties de la fiche');
      nav.innerHTML = G.map(function (g) { return '<a href="#" data-g="' + g[0] + '">' + g[1] + '</a>'; }).join('');
      nav.addEventListener('click', function (e) {
        var a = e.target.closest('a[data-g]'); if (!a) return; e.preventDefault();
        var cible = box.querySelector(':scope > .cr66-g[data-g="' + a.dataset.g + '"]');
        if (a.dataset.g === 'resume') cible = res;
        if (cible) cible.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      box.insertBefore(nav, res.nextSibling);
    }
    nav.style.order = '2';
    // Titres de parties (et « rien de publié » quand une partie est vide)
    G.forEach(function (g, i) {
      if (g[0] === 'resume') { compte.resume = 1; return; }
      var t = box.querySelector(':scope > .cr66-g[data-g="' + g[0] + '"]');
      if (!t) { t = document.createElement('h3'); t.className = 'cr66-g'; t.dataset.g = g[0]; t.textContent = g[1]; box.appendChild(t); }
      t.style.order = String((i + 1) * 10000);
      var extra = g[0] === 'carte' ? actions(box, type) : type === 'vol' ? volExtra(box, g[0]) : '';
      var ca = box.querySelector(':scope > .cr66-ca[data-g="' + g[0] + '"]');
      if (extra && !ca) { ca = document.createElement('div'); ca.className = 'cr66-ca'; ca.dataset.g = g[0]; ca.innerHTML = extra; box.appendChild(ca); ca.addEventListener('click', clicAction); }
      if (ca) { ca.style.order = String((i + 1) * 10000 + 1); compte[g[0]] = (compte[g[0]] || 0) + 1; }
      var v = box.querySelector(':scope > .cr66-v[data-g="' + g[0] + '"]');
      if (!compte[g[0]]) {
        if (!v) { v = document.createElement('p'); v.className = 'note cr66-v'; v.dataset.g = g[0]; v.textContent = VIDE[g[0]]; box.appendChild(v); }
        v.style.order = String((i + 1) * 10000 + 1);
      } else if (v) v.remove();
      var a = nav.querySelector('a[data-g="' + g[0] + '"]'); if (a) a.classList.toggle('vide', !compte[g[0]]);
    });
  }
  function clicAction(e) {
    var b = e.target.closest('button[data-a]'); if (!b || !window.CRTrajet) return;
    var w = b.parentNode;
    try {
      var o = document.getElementById('cr-av'); if (o && !o.hidden && o.contains(b)) { var x = o.querySelector('.cr-av-x'); if (x) x.click(); }
      if (b.dataset.a === 'dernier') window.CRTrajet.ouvrir({ im: w.dataset.im });
      else window.CRTrajet.ouvrir({ cs: w.dataset.cs, q: w.dataset.cs });
    } catch (err) {}
  }
  // Onglet actif selon la position de lecture
  var tic = 0;
  window.addEventListener('scroll', function () {
    if (tic) return; tic = requestAnimationFrame(function () {
      tic = 0;
      document.body.classList.toggle('cr66-on', [].some.call(document.querySelectorAll('.cr66'), function (x) { return !!x.offsetParent; }));
      document.querySelectorAll('.cr66-tabs').forEach(function (nav) {
        if (!nav.offsetParent) return;
        var box = nav.parentNode, on = 'resume';
        G.forEach(function (g) { var t = box.querySelector(':scope > .cr66-g[data-g="' + g[0] + '"]'); if (t && t.getBoundingClientRect().top < 130) on = g[0]; });
        nav.querySelectorAll('a').forEach(function (a) { a.classList.toggle('on', a.dataset.g === on); });
      });
    });
  }, { passive: true });
  // --- Repérage des fiches ------------------------------------------------------------------------------------
  function cibles() {
    var L = [];
    ['apRes', 'ciRes'].forEach(function (id) { var b = document.getElementById(id); if (b && b.querySelector('.eco-head')) L.push([b, id === 'apRes' ? 'aeroport' : 'compagnie']); });
    var fp = document.getElementById('fpRes'); if (fp && fp.querySelector(':scope > h3') && fp.querySelector('.eco-tiles')) L.push([fp, 'pays']);
    document.querySelectorAll('.cr-av').forEach(function (b) { if (b.querySelector('.cr-av-h')) L.push([b, 'avion']); });
    document.querySelectorAll('.hv-carte > div').forEach(function (b) { if (b.querySelector('h3')) L.push([b, 'vol']); });
    return L;
  }
  var t = null, enCours = false, dernier = 0;
  function passe() { if (enCours) return; enCours = true; try { var C = cibles(); document.body.classList.toggle('cr66-on', C.some(function (x) { return !!x[0].offsetParent; })); C.forEach(function (x) { try { traiter(x[0], x[1]); } catch (e) {} }); } finally { setTimeout(function () { enCours = false; }, 0); } }
  function lancer() {
    new MutationObserver(function (M) {
      for (var i = 0; i < M.length; i++) {
        var n = M[i].target; if (n.nodeType !== 1) continue;
        if (n.closest && n.closest('.cr66-res,.cr66-tabs')) continue;
        var bc = n.closest && n.closest('#apRes,#ciRes,#fpRes,.cr-av,.hv-carte');
        /* 30/12/2026 (séance 2 « Finition et vitesse ») : premier rangement d'une fiche fait TOUT DE SUITE (avant le prochain dessin) :
           la fiche n'apparaît plus en vrac 0,25 s puis rangée (saut de mise en page ≈ 0,35 sur la fiche avion au téléphone). */
        if (bc && bc.matches('.cr-av') && !bc.querySelector('.cr66-tabs') && Date.now() - dernier > 120) { dernier = Date.now(); passe(); }
        if (bc) { clearTimeout(t); t = setTimeout(passe, 250); return; }
        if (M[i].addedNodes.length && [].some.call(M[i].addedNodes, function (a) { return a.nodeType === 1 && a.querySelector && (a.matches('.cr-av,.hv-carte,#hv-zone') || a.querySelector('.cr-av,.hv-carte')); })) { clearTimeout(t); t = setTimeout(passe, 250); return; }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
    passe();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', lancer); else lancer();
  window.CRFiches66 = { passe: passe, ranger: ranger };
})();
