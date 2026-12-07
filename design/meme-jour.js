/* Cotes & Routes : « Le même jour, les années précédentes » sur la carte d'une immatriculation (design/meme-jour.js, 07/12/2026,
   marathon séance 2 ; idée du « Regard du passionné » du 05/12). Lit l'index des jours de vol de chaque avion
   (branche index-vols, robot index-vols-annees.yml ; vols ADSB.lol, ODbL 1.0) : pour chaque année archivée, l'avion a-t-il volé
   à la même date, et combien de jours de vol ce mois-là. */
(function () {
  "use strict";
  var IX = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/index-vols/";
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var cache = {};
  function json(u) { if (!cache[u]) cache[u] = fetch(u).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); return cache[u]; }
  function pref(k) { return k.charAt(0) === "#" ? "h_" + (k.slice(1, 3) + "00").slice(0, 2) : (k.slice(0, 3).replace(/[^A-Z0-9]/g, "_") + "___").slice(0, 3); }
  function cles(q) {
    var s = String(q || "").trim().toUpperCase().replace(/\s+/g, "");
    if (/^[0-9A-F]{6}$/.test(s) && !/-/.test(s)) return ["#" + s.toLowerCase(), s];
    var L = [s]; if (s.indexOf("-") < 0 && !/^N\d/.test(s)) { L.push(s.slice(0, 1) + "-" + s.slice(1)); L.push(s.slice(0, 2) + "-" + s.slice(2)); }
    return L;
  }
  function jours(b64, an) {
    var b = atob(b64), r = {}, t0 = Date.UTC(an, 0, 1);
    for (var i = 0; i < b.length * 8; i++) if (b.charCodeAt(i >> 3) >> (i & 7) & 1) r[new Date(t0 + i * 864e5).toISOString().slice(5, 10)] = 1;
    return r;
  }
  function rendre(box, im) {
    var C = cles(im), auj = new Date(), md = auj.toISOString().slice(5, 10), an0 = auj.getUTCFullYear();
    box.innerHTML = '<p class="note">Le même jour, les années précédentes : recherche…</p>';
    json(IX + "index.json").then(function (ix) {
      var ans = Object.keys(ix.annees || {}).filter(function (a) { return +a < an0; }).sort().reverse();
      return Promise.all(ans.map(function (an) {
        return Promise.all(C.map(function (k) { return json(IX + an + "/a/" + pref(k) + ".json").then(function (d) { return d[k] || null; }, function () { return null; }); }))
          .then(function (R) { var x = R.filter(Boolean)[0]; return x ? [an, jours(x, +an)] : [an, null]; });
      }));
    }).then(function (R) {
      R = R.filter(function (x) { return x[1]; });
      if (!R.length) { box.innerHTML = ""; return; }
      var mm = md.slice(0, 2), lignes = R.map(function (x) {
        var J = x[1], ce = !!J[md], mois = Object.keys(J).filter(function (k) { return k.slice(0, 2) === mm; }).length;
        var proche = ce ? "" : [1, 2, 3].map(function (d) { return [-d, d]; }).reduce(function (a, b) { return a.concat(b); }, []).map(function (d) {
          var t = new Date(Date.UTC(+x[0], +mm - 1, +md.slice(3)) + d * 864e5).toISOString(); return t.slice(0, 4) === x[0] && J[t.slice(5, 10)] ? t.slice(8, 10) + "/" + t.slice(5, 7) : "";
        }).filter(Boolean)[0] || "";
        return "<li><b>" + (+md.slice(3)) + " " + MOIS[+mm - 1] + " " + x[0] + "</b> : " + (ce ? "✈️ en vol ce jour-là" : "pas de vol enregistré" + (proche ? " (a volé le " + proche + ")" : "")) +
          " · " + mois + " jour" + (mois > 1 ? "s" : "") + " de vol en " + MOIS[+mm - 1] + ' · <a href="#q=' + encodeURIComponent("vols de " + im + " en " + x[0]) + '">ses vols de ' + x[0] + "</a></li>";
      });
      box.innerHTML = '<h3 style="margin:12px 0 4px">📅 Le même jour, les années précédentes</h3><ul style="margin:0;padding-left:18px">' + lignes.join("") + '</ul><p class="note">Source : archive des vols ADSB.lol (ODbL 1.0), index tenu à jour par un robot.</p>';
    }).catch(function () { box.innerHTML = ""; });
  }
  function passer() {
    /* sous chaque historique « depuis 2023 » (site-v46 : carte d'immatriculation de la recherche, rubrique « vieavion ») */
    document.querySelectorAll(".v46-box").forEach(function (c) {
      var h = c.querySelector(".v46-h"); if (!h) return;
      var im = (h.textContent.trim().split(/\s+/)[0] || "").replace(/[^A-Za-z0-9-]/g, "");
      var n = c.nextElementSibling;
      if (n && n.classList.contains("mj-box")) { if (n.getAttribute("data-im") === im) return; n.parentNode.removeChild(n); }
      if (!/^[A-Za-z0-9-]{3,10}$/.test(im)) return;
      var b = document.createElement("div"); b.className = "mj-box"; b.setAttribute("data-im", im); c.insertAdjacentElement("afterend", b); rendre(b, im);
    });
  }
  function lancer() { var t = null; new MutationObserver(function () { clearTimeout(t); t = setTimeout(passer, 600); }).observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lancer); else lancer();
})();
