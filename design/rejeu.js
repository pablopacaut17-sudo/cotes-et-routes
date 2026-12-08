/* Cotes & Routes : rejeu d'un vol des 120 derniers jours (design/rejeu.js, 07/12/2026, marathon séance 2).
   Données : dépôts publics cotes-et-routes-trajectoires, -2, -3, -4 (outils/kit-trajectoires/robot.py) :
   jours/AAAA-MM-JJ/<2 car. icao24>.json.gz = {icao24: {r, t, v: [[indicatif, [[minute UTC, lat, lon, alt ft, vitesse kt], …]], …]}},
   un point toutes les 10 minutes ; jour rangé dans le dépôt n° (jours depuis le 01/01/1970) modulo 4.
   Source : ADSB.lol (ODbL 1.0) ; aviation militaire écartée par le robot.
   Affichage : bloc « Rejouer un vol » dans « Archives des vols » (#archives), et bouton « Rejouer ses vols » sur la carte d'une
   immatriculation dans la recherche. Fond de carte OpenStreetMap (Leaflet). */
(function () {
  "use strict";
  var DEP = ["", "-2", "-3", "-4"], R = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes-trajectoires";
  var SRC = "Source : ADSB.lol (licence ODbL 1.0), un point toutes les 10 minutes, depuis 2023 (archives par trimestre en cours de remplissage) ; aviation militaire écartée. Fond de carte © contributeurs OpenStreetMap.";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x) { return x == null ? "–" : Math.round(x).toLocaleString("fr-FR"); }
  function hm(min) { var m = ((min % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + " h " + String(m % 60).padStart(2, "0"); }
  function iso(d) { return d.toISOString().slice(0, 10); }
  function depot(j) {
    var n = Math.floor(Date.parse(j + "T00:00:00Z") / 864e5);
    if (Date.now() / 864e5 - n > 118) return "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes-traj-" + j.slice(0, 4) + "-" + Math.ceil(+j.slice(5, 7) / 3) + "/main/"; // archive par trimestre depuis 2023
    return R + DEP[n % 4] + "/main/";
  }
  var C = {};
  function lire(u, gz) {
    if (!C[u]) C[u] = fetch(u).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      if (!gz || typeof DecompressionStream === "undefined") return r.json();
      return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json();
    });
    return C[u];
  }
  /* immatriculation → adresse OACI 24 bits (data/immat, comme la recherche) */
  function hexDe(q) {
    q = String(q || "").trim().toUpperCase();
    if (/^[0-9A-F]{6}$/.test(q) && !/^[A-Z]-/.test(q)) return Promise.resolve({ hex: q.toLowerCase(), r: "" });
    var cands = [q, q.replace(/^([A-Z]{1,2})([A-Z0-9]{3,4})$/, "$1-$2"), q.replace("-", "")];
    var prefs = {}; cands.forEach(function (c) { prefs[(c + "-").slice(0, 2).replace(/[^A-Z0-9]/g, "_")] = 1; });
    return Promise.all(Object.keys(prefs).map(function (p) { return lire("data/immat/" + p + ".json").catch(function () { return {}; }); })).then(function (T) {
      for (var i = 0; i < T.length; i++) for (var j = 0; j < cands.length; j++) if (T[i][cands[j]]) return { hex: String(T[i][cands[j]][0]).toLowerCase(), r: cands[j] };
      return null;
    });
  }
  var leafletP = null;
  function leaflet() {
    if (window.L && window.L.map) return Promise.resolve(window.L);
    if (!leafletP) leafletP = new Promise(function (ok, ko) {
      var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(l);
      var s = document.createElement("script"); s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; s.onload = function () { ok(window.L); }; s.onerror = ko; document.head.appendChild(s);
    });
    return leafletP;
  }
  function construire(box, imInit) {
    if (box.querySelector(".rj-f")) return;
    var hier = new Date(Date.now() - 864e5), min = new Date("2023-01-01T00:00:00Z");
    box.innerHTML = '<div class="controls rj-f" style="display:flex;flex-wrap:wrap;gap:8px">' +
      '<input class="rj-im" placeholder="Immatriculation (ex. F-GKXA)" size="22" aria-label="Immatriculation ou adresse OACI">' +
      '<input class="rj-d" type="date" min="' + iso(min) + '" max="' + iso(hier) + '" value="' + iso(hier) + '" aria-label="Date">' +
      '<button type="button" class="rj-ok">Voir ses vols</button></div><div class="rj-res note"></div>' +
      '<div class="rj-carte" style="height:340px;max-width:100%;border-radius:10px;margin-top:8px;display:none"></div>' +
      '<div class="rj-ctl" style="display:none;margin-top:8px"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button type="button" class="rj-play">▶ Rejouer</button>' +
      '<input class="rj-sl" type="range" min="0" max="1000" value="0" style="flex:1;min-width:140px" aria-label="Position dans le vol"></div><p class="rj-info" style="margin:6px 0"></p></div>' +
      '<p class="note">' + esc(SRC) + "</p>";
    var im = box.querySelector(".rj-im"), dt = box.querySelector(".rj-d"), res = box.querySelector(".rj-res");
    if (imInit) im.value = imInit;
    var carte = null, couche = null, avion = null, P = [], anim = null;
    function arreter() { if (anim) { cancelAnimationFrame(anim); anim = null; box.querySelector(".rj-play").textContent = "▶ Rejouer"; } }
    function placer(f) {
      if (!P.length) return;
      var x = f * (P.length - 1), i = Math.min(P.length - 2, Math.floor(x)), k = x - i, a = P[i], b = P[i + 1] || a;
      var lat = a[1] + (b[1] - a[1]) * k, lon = a[2] + (b[2] - a[2]) * k;
      avion.setLatLng([lat, lon]);
      var q = k < 0.5 ? a : b;
      box.querySelector(".rj-info").textContent = hm(Math.round(a[0] + (b[0] - a[0]) * k)) + " UTC · " + (q[3] == null ? "altitude inconnue" : nb(q[3] * 0.3048) + " m (" + nb(q[3]) + " ft)") + (q[4] == null ? "" : " · " + nb(q[4] * 1.852) + " km/h");
    }
    function tracer(vol) {
      P = vol[1].filter(function (p) { return p[1] != null && p[2] != null; });
      if (P.length < 2) { res.textContent = "Trop peu de points pour ce vol."; return; }
      leaflet().then(function (L) {
        var el = box.querySelector(".rj-carte"); el.style.display = "block"; box.querySelector(".rj-ctl").style.display = "block";
        if (!carte) {
          carte = L.map(el, { worldCopyJump: true }); L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 12, attribution: "© OpenStreetMap" }).addTo(carte);
          couche = L.layerGroup().addTo(carte);
        }
        couche.clearLayers(); arreter();
        var ll = P.map(function (p) { return [p[1], p[2]]; });
        L.polyline(ll, { weight: 3, opacity: 0.85 }).addTo(couche);
        L.circleMarker(ll[0], { radius: 5, color: "#2E9D62" }).addTo(couche).bindTooltip("Départ " + hm(P[0][0]) + " UTC");
        L.circleMarker(ll[ll.length - 1], { radius: 5, color: "#C0392B" }).addTo(couche).bindTooltip("Arrivée " + hm(P[P.length - 1][0]) + " UTC");
        avion = L.circleMarker(ll[0], { radius: 7, color: "#1B6FD1", fillOpacity: 1 }).addTo(couche);
        setTimeout(function () { carte.invalidateSize(); carte.fitBounds(ll, { padding: [20, 20] }); }, 50);
        var sl = box.querySelector(".rj-sl"); sl.value = 0; placer(0);
        sl.oninput = function () { arreter(); placer(sl.value / 1000); };
        box.querySelector(".rj-play").onclick = function () {
          if (anim) { arreter(); return; }
          var t0 = performance.now(), d0 = +sl.value / 1000; if (d0 >= 1) d0 = 0; this.textContent = "⏸ Pause";
          (function pas(t) { var f = Math.min(1, d0 + (t - t0) / 20000); sl.value = Math.round(f * 1000); placer(f); anim = f < 1 ? requestAnimationFrame(pas) : null; if (!anim) box.querySelector(".rj-play").textContent = "▶ Rejouer"; })(t0);
        };
      }).catch(function () { res.textContent = "La carte n’a pas pu se charger."; });
    }
    function chercher() {
      var q = im.value.trim(), j = dt.value; if (!q || !j) { res.textContent = "Indiquez une immatriculation et une date."; return; }
      res.textContent = "Recherche…";
      hexDe(q).then(function (h) {
        if (!h) { res.textContent = "Immatriculation inconnue. Essayez avec le tiret (F-GKXA) ou l’adresse OACI à 6 caractères."; return; }
        return lire(depot(j) + "jours/" + j + "/" + h.hex.slice(0, 2) + ".json.gz", true).then(function (D) {
          var a = D[h.hex];
          if (!a || !a.v || !a.v.length) { res.textContent = (h.r || h.hex) + " : aucun vol enregistré ce jour-là."; return; }
          res.innerHTML = "<b>" + esc(a.r || h.r || h.hex) + "</b>" + (a.t ? " (" + esc(a.t) + ")" : "") + " · " + a.v.length + " vol" + (a.v.length > 1 ? "s" : "") + " le " + j.split("-").reverse().join("/") + " : " +
            a.v.map(function (v, i) { var p = v[1]; return '<button type="button" class="rj-v" data-i="' + i + '" style="margin:3px">' + esc(v[0] || "vol " + (i + 1)) + " · " + hm(p[0][0]) + " → " + hm(p[p.length - 1][0]) + "</button>"; }).join(" ");
          res.onclick = function (e) { var b = e.target.closest && e.target.closest(".rj-v"); if (b) tracer(a.v[+b.dataset.i]); };
          tracer(a.v[0]);
        }, function () { res.textContent = "Cette journée n’est pas encore archivée (les trajectoires se remplissent jour après jour, du plus récent au plus ancien)."; });
      }).catch(function () { res.textContent = "Recherche impossible pour le moment."; });
    }
    box.querySelector(".rj-ok").onclick = chercher;
    im.onkeydown = function (e) { if (e.key === "Enter") chercher(); };
    if (imInit) chercher();
  }
  var demande = "";
  function rubrique() {
    var sec = document.querySelector('section[data-view="archives"]');
    if (!sec) return;
    var d = document.getElementById("rejeu-vol");
    if (!d) {
      d = document.createElement("div"); d.id = "rejeu-vol"; d.className = "group"; d.style.marginTop = "24px";
      d.innerHTML = "<h2>🎬 Rejouer un vol (depuis 2023)</h2><p class=\"note\">Le trajet d’un avion jour par jour, sur une carte, avec son altitude et sa vitesse : choisissez l’avion et la date, puis rejouez le vol.</p><div class=\"rj-box\"></div>";
      var vue = sec.querySelector(".ey-vue"); if (vue && vue.parentNode === sec) vue.insertAdjacentElement("afterend", d); else sec.insertBefore(d, sec.children[2] || null);
      construire(d.querySelector(".rj-box"), demande);
    } else if (demande) { var i = d.querySelector(".rj-im"); i.value = demande; d.querySelector(".rj-ok").click(); }
    if (demande) { setTimeout(function () { d.scrollIntoView({ block: "start" }); }, 300); demande = ""; }
  }
  function vue() { if ((location.hash || "").replace("#", "").split(/[/?&=]/)[0] === "archives") [300, 1500, 4000].forEach(function (t) { setTimeout(rubrique, t); }); }
  /* Bouton sur la carte d'une immatriculation (recherche) */
  function boutons() {
    document.querySelectorAll(".rp-immat").forEach(function (c) {
      if (c.querySelector(".rj-go")) return;
      var p = c.querySelector(".rp-photo-im"), im = p && p.getAttribute("data-im"); if (!im) return;
      var b = document.createElement("a"); b.href = "#archives"; b.className = "rj-go"; b.style.cssText = "display:inline-block;margin:8px 0"; b.textContent = "🎬 Rejouer ses vols";
      b.onclick = function () { demande = im; setTimeout(rubrique, 400); };
      (c.firstElementChild || c).appendChild(b);
    });
  }
  function lancer() {
    vue(); window.addEventListener("hashchange", vue);
    var t = null; new MutationObserver(function () { clearTimeout(t); t = setTimeout(boutons, 500); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lancer); else lancer();
})();
