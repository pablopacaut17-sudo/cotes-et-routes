/* site-v98 (02/01/2027) : journées anciennes des « vols par aéroport » (data/flights/AAAA-MM-JJ.json.gz) rangées dans
   la branche archives du dépôt par le robot vols-jours-archives.yml (place du site). Si le site ne les a plus (404),
   on les relit à l'identique par raw.githubusercontent.com. Chargé tôt (sans defer) pour couvrir tous les scripts. */
(function () {
  "use strict";
  if (!window.fetch || window.__v98) return;
  window.__v98 = 1;
  var f0 = window.fetch.bind(window);
  var RE = /(?:^|\/)data\/flights\/((\d{4})-(\d\d)-\d\d)\.json\.gz(?:\?.*)?$/;
  var ARC = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/archives/vols-jours/";
  /* Les anciennes recherches « dans les archives de vols » (site-v11 : un avion ; site-v12 : une zone) lisent TOUTES les
     journées présentes (≈ 2,2 Mo chacune, jusqu'à 90) : pour elles seules, la liste est ramenée aux 21 derniers jours
     (l'historique complet d'un avion est dans sa fiche, branche historique-avions). Le choix du jour (site-v13) garde tout. */
  var RI = /(?:^|\/)data\/flights\/index\.json(?:\?.*)?$/, LOURDS = /site-v1[12]\.js/;
  function poserLimite() {  // posé APRÈS les autres enveloppes de fetch (site-v16, site-v58 gardent des copies) : il voit l'appelant
    var f1 = window.fetch;
    window.fetch = function (u, o) {
      var s = typeof u === "string" ? u : (u && u.url) || "";
      if (!RI.test(s)) return f1(u, o);
      var pile = ""; try { pile = String(new Error().stack || ""); } catch (e) {}
      if (!LOURDS.test(pile)) return f1(u, o);
      return f1(u, o).then(function (r) {
        if (!r.ok) return r;
        return r.clone().json().then(function (j) {
          if (j && j.online && j.online.length > 21) j.online = j.online.slice().sort().slice(-21);
          return new Response(JSON.stringify(j), { status: 200, headers: { "Content-Type": "application/json" } });
        }, function () { return r; });
      });
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poserLimite); else poserLimite();
  /* 02/01/2027 (soir, ?v=4) : même chose pour le trafic mondial heure par heure (data/trafic/AAAA-MM-JJ/HH.json.gz,
     robot trafic-heures-archives.yml → branche archives, trafic-heures/…) ; l'index du site est complété par
     data/trafic/archives.json : les heures rangées restent dans le choix du jour de la rubrique (design/trafic.js). */
  var RT = /(?:^|\/)data\/trafic\/(\d{4}-\d\d-\d\d)\/(\d\d)\.json\.gz(?:\?.*)?$/, RTI = /(?:^|\/)data\/trafic\/index\.json(?:\?.*)?$/;
  var ART = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/archives/trafic-heures/";
  window.fetch = function (u, o) {
    var s = typeof u === "string" ? u : (u && u.url) || "";
    var t = RT.exec(s);
    if (t) return f0(u, o).then(function (r) {
      if (r.ok || r.status !== 404) return r;
      return f0(ART + t[1] + "/" + t[2] + ".json.gz").then(function (r2) { return r2.ok ? r2 : r; }, function () { return r; });
    });
    if (RTI.test(s)) return f0(u, o).then(function (r) {
      if (!r.ok) return r;
      return Promise.all([r.clone().json(), f0("data/trafic/archives.json").then(function (x) { return x.ok ? x.json() : {}; }, function () { return {}; })]).then(function (R) {
        var I = R[0] || {}, A = (R[1] && R[1].jours) || {}, J = I.jours || {};
        Object.keys(A).forEach(function (j) { var h = {}; (J[j] || []).concat(A[j] || []).forEach(function (x) { h[x] = 1; }); J[j] = Object.keys(h).sort(); });
        I.jours = J;
        return new Response(JSON.stringify(I), { status: 200, headers: { "Content-Type": "application/json" } });
      }, function () { return r; });
    });
    var m = RE.exec(s);
    if (!m) return f0(u, o);
    return f0(u, o).then(function (r) {
      if (r.ok || r.status !== 404) return r;
      return f0(ARC + m[2] + "/" + m[3] + "/" + m[1] + ".json.gz").then(function (r2) { return r2.ok ? r2 : r; }, function () { return r; });
    });
  };
  /* Journées rangées dans la branche archives : proposées aussi dans le choix du jour de la rubrique Vols (#voJ, site-v13),
     après les journées présentes sur le site (règle « lisible et trouvable »). */
  var fait = false;
  function jours() {
    if (fait) return;
    var sel = document.getElementById("voJ");
    if (!sel || !sel.options.length) return;
    fait = true;
    Promise.all([f0("data/flights/archives.json").then(function (r) { return r.ok ? r.json() : {}; }),
                 f0("data/flights/index.json").then(function (r) { return r.ok ? r.json() : {}; })]).then(function (R) {
      var A = (R[0].jours || []).slice().sort().reverse(), D = R[1].days || {}, deja = {};
      for (var i = 0; i < sel.options.length; i++) deja[sel.options[i].value] = 1;
      A.forEach(function (j) {
        if (deja[j]) return;
        var o = document.createElement("option"); o.value = j;
        o.textContent = new Date(j + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
          + (D[j] ? " (" + Number(D[j]).toLocaleString("fr-FR") + " vols, archives)" : " (archives)");
        sel.appendChild(o);
      });
    }).catch(function () { fait = false; });
  }
  var essais = 0, minut = 0;
  function guetter() {
    if (!/^#vols/.test(location.hash || "")) return;
    essais = 0; clearInterval(minut);
    minut = setInterval(function () { jours(); if (fait || ++essais > 40) clearInterval(minut); }, 1000);
  }
  window.addEventListener("hashchange", guetter);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", guetter); else guetter();
})();
