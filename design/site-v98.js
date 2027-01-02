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
  window.fetch = function (u, o) {
    var s = typeof u === "string" ? u : (u && u.url) || "";
    var m = RE.exec(s);
    if (!m) return f0(u, o);
    return f0(u, o).then(function (r) {
      if (r.ok || r.status !== 404) return r;
      return f0(ARC + m[2] + "/" + m[3] + "/" + m[1] + ".json.gz").then(function (r2) { return r2.ok ? r2 : r; }, function () { return r; });
    });
  };
})();
