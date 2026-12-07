/* Cotes & Routes : la grande recherche ouvre l'archive des États-Unis depuis 1987 (design/recherche-usa.js, 07/12/2026, marathon séance 2 ; nom hors série vNN pour ne pas croiser une autre séance).
   « historique de N905AN », « vols de N905AN en 1999 », « vols ORD-LGA le 4 juillet 1999 »,
   « vols Chicago New York le 04/07/2001 », « départs d'Atlanta le 2010-12-24 ».
   Données : dépôts publics cotes-et-routes-usa-1 … -5 (outils/kit-usa/robot.py ; Bureau of Transportation Statistics, domaine public). */
(function () {
  "use strict";
  var U = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes-usa-";
  var SRC = "Source : Bureau of Transportation Statistics (BTS), ministère américain des Transports – domaine public. Heures locales.";
  var CIE = { AA: "American Airlines", AS: "Alaska Airlines", B6: "JetBlue", DL: "Delta Air Lines", F9: "Frontier", G4: "Allegiant Air", HA: "Hawaiian Airlines", MQ: "Envoy Air / American Eagle", NK: "Spirit Airlines", OH: "PSA Airlines", OO: "SkyWest", UA: "United Airlines", WN: "Southwest", YX: "Republic Airways", "9E": "Endeavor Air", YV: "Mesa Airlines", QX: "Horizon Air", EV: "ExpressJet", CO: "Continental", NW: "Northwest", US: "US Airways", TW: "TWA", PA: "Pan Am", EA: "Eastern", HP: "America West", AQ: "Aloha", FL: "AirTran", DH: "Independence Air", TZ: "ATA", XE: "ExpressJet", VX: "Virgin America", PI: "Piedmont", PS: "PSA (1988)" };
  var VILLES = { "chicago": ["ORD", "MDW"], "new york": ["JFK", "LGA", "EWR"], "newark": ["EWR"], "los angeles": ["LAX"], "san francisco": ["SFO"], "atlanta": ["ATL"], "dallas": ["DFW", "DAL"], "denver": ["DEN"], "miami": ["MIA"], "boston": ["BOS"], "seattle": ["SEA"], "las vegas": ["LAS"], "washington": ["DCA", "IAD"], "houston": ["IAH", "HOU"], "phoenix": ["PHX"], "orlando": ["MCO"], "detroit": ["DTW"], "minneapolis": ["MSP"], "philadelphie": ["PHL"], "philadelphia": ["PHL"], "charlotte": ["CLT"], "san diego": ["SAN"], "honolulu": ["HNL"], "salt lake city": ["SLC"], "nouvelle orleans": ["MSY"], "new orleans": ["MSY"], "saint louis": ["STL"], "st louis": ["STL"], "pittsburgh": ["PIT"], "baltimore": ["BWI"], "tampa": ["TPA"], "portland": ["PDX"], "nashville": ["BNA"], "austin": ["AUS"], "anchorage": ["ANC"] };
  var MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x, d) { return x == null ? "–" : Number(x).toLocaleString("fr-FR", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
  function sa(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }
  function depot(an) { an = +an; return an <= 1995 ? 1 : an <= 2003 ? 2 : an <= 2011 ? 3 : an <= 2018 ? 4 : 5; }
  var cache = {};
  function lire(u, gz) {
    if (!cache[u]) cache[u] = fetch(u).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      if (!gz || typeof DecompressionStream === "undefined") return r.json();
      return new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).json();
    });
    return cache[u];
  }
  function jour(d) { return lire(U + depot(d.slice(0, 4)) + "/main/jours/" + d.slice(0, 4) + "/" + d + ".json.gz", true); }
  var dispoP = null;
  function dispo() {
    if (!dispoP) dispoP = Promise.all([1, 2, 3, 4, 5].map(function (n) { return lire(U + n + "/main/avancement.json").catch(function () { return null; }); })).then(function (A) {
      var m = {}; A.forEach(function (a) { if (a && a.mois) Object.keys(a.mois).forEach(function (k) { m[k] = 1; }); }); return m;
    });
    return dispoP;
  }
  function cie(c) { return CIE[c] ? CIE[c] + " (" + c + ")" : c; }
  var TD = 'style="padding:5px;border-bottom:1px solid rgba(128,128,128,.3);white-space:nowrap"';
  function table(cols, L) {
    return '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.88em"><thead><tr>' +
      cols.map(function (h) { return '<th style="text-align:left;padding:5px;border-bottom:2px solid currentColor">' + esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + L.map(function (r) { return "<tr>" + r.map(function (x) { return "<td " + TD + ">" + x + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function volsTable(L) {
    return table(["Compagnie", "Vol", "Immat.", "Départ", "Arrivée", "Prévu", "Réel", "Arrivée prévue", "Réelle", "Retard", "État"], L.map(function (v) {
      var etat = v[10] ? "annulé" : v[11] ? "dérouté" : "";
      return [esc(cie(v[0])), esc(v[1]), esc(v[2] || "–"), esc(v[3]), esc(v[4]), esc(v[5]), esc(v[6] || "–"), esc(v[7]), esc(v[8] || "–"), v[9] == null ? "–" : (v[9] > 0 ? "+" : "") + v[9] + " min", etat];
    }));
  }
  /* Lecture de la question */
  function dateDe(q) {
    var m = String(q).match(/\b(19[89]\d|20[0-3]\d)-(\d{2})-(\d{2})\b/), j = null;
    if (m) j = [m[1], m[2], m[3]];
    if (!j && (m = String(q).match(/\b(\d{1,2})[\/.](\d{1,2})[\/.](19[89]\d|20[0-3]\d)\b/))) j = [m[3], ("0" + m[2]).slice(-2), ("0" + m[1]).slice(-2)];
    if (!j) { var r = (" " + sa(q) + " ").match(/ (1er|\d{1,2}) (janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre) (19[89]\d|20[0-3]\d) /); if (r) j = [r[3], ("0" + (MOIS.indexOf(r[2]) + 1)).slice(-2), ("0" + (r[1] === "1er" ? 1 : +r[1])).slice(-2)]; }
    if (!j) return null;
    var s = j.join("-"); return isNaN(Date.parse(s)) || s < "1987-10-01" ? null : s;
  }
  function anneeSeule(q) { var m = String(q).match(/\ben (19[89]\d|20[0-3]\d)\b/); return m ? m[1] : ""; }
  function aeroports(q) {
    var vus = [], n = " " + sa(q) + " ", pos = [];
    (String(q).match(/\b[A-Z]{3}\b/g) || []).forEach(function (c) { if (!/^(LES|DES|AUX|UNE|VOL|AND|THE)$/.test(c)) pos.push([String(q).indexOf(c), [c]]); });
    Object.keys(VILLES).forEach(function (k) { var i = n.indexOf(" " + k + " "); if (i >= 0) pos.push([i, VILLES[k]]); });
    pos.sort(function (a, b) { return a[0] - b[0]; }).forEach(function (p) { if (!vus.some(function (v) { return v.join() === p[1].join(); })) vus.push(p[1]); });
    return vus;
  }
  function sens(q) { var n = " " + sa(q) + " "; if (/ (arrivee|arrivees|arrive|a destination)/.test(n)) return "arr"; if (/ (depart|departs|au depart|partant)/.test(n)) return "dep"; return ""; }
  function immat(q) { var m = String(q).toUpperCase().match(/\bN-?([1-9][0-9]{0,4}[A-Z]{0,2})\b/); return m && m[1].length >= 2 ? "N" + m[1] : ""; }
  function question() { var q = ""; ["gq", "gq2", "gq3"].forEach(function (id) { var x = document.getElementById(id); if (x && x.value.trim().length > q.length) q = x.value.trim(); }); return q; }
  function carte(ans, titre) {
    var c = document.createElement("div"); c.className = "sheet v57"; c.setAttribute("data-q", derniere); c.style.cssText = "grid-template-columns:minmax(0,1fr);margin-top:10px";
    c.innerHTML = '<div><p class="note">' + esc(titre) + '</p><div class="v57-r">Recherche dans l’archive des États-Unis…</div><p class="note">' + esc(SRC) + "</p></div>";
    ans.insertAdjacentElement("afterbegin", c); return c.querySelector(".v57-r");
  }
  function volsDuJour(out, d, A, s) {
    dispo().then(function (M) {
      if (!M[d.slice(0, 7)]) { out.textContent = "Le mois de " + d.slice(5, 7) + "/" + d.slice(0, 4) + " n’est pas encore archivé : le rattrapage avance de quelques mois chaque heure, réessayez plus tard."; return; }
      return jour(d).then(function (J) {
        var a = A[0] || [], b = A[1] || [];
        var L = J.vols.filter(function (v) {
          if (b.length) return a.indexOf(v[3]) >= 0 && b.indexOf(v[4]) >= 0;
          if (s === "dep") return a.indexOf(v[3]) >= 0; if (s === "arr") return a.indexOf(v[4]) >= 0;
          return a.indexOf(v[3]) >= 0 || a.indexOf(v[4]) >= 0;
        }).sort(function (x, y) { return String(x[5]).localeCompare(String(y[5])); });
        var r = L.filter(function (v) { return v[9] != null; }), an = L.filter(function (v) { return v[10]; }).length;
        out.innerHTML = '<p><strong>' + nb(L.length) + "</strong> vol" + (L.length > 1 ? "s" : "") + " le " + d.split("-").reverse().join("/") + " (" + esc(a.join("/")) + (b.length ? " → " + esc(b.join("/")) : "") + ")" +
          (L.length ? " ; " + nb(100 * r.filter(function (v) { return v[9] <= 15; }).length / Math.max(1, r.length), 1) + " % à l’heure, " + nb(an) + " annulé" + (an > 1 ? "s" : "") : "") + " ; " + nb(J.vols.length) + " vols ce jour-là aux États-Unis.</p>" +
          (L.length > 200 ? '<p class="note">200 premiers vols affichés : précisez la destination.</p>' : "") + (L.length ? volsTable(L.slice(0, 200)) : "");
      });
    }).catch(function () { out.textContent = "Journée introuvable dans l’archive des États-Unis."; });
  }
  function histoire(out, im, an) {
    dispo().then(function (M) {
      var ans = {}; Object.keys(M).forEach(function (m) { if (+m.slice(0, 4) >= 1990 && (!an || m.slice(0, 4) === an)) ans[m.slice(0, 4)] = 1; });
      ans = Object.keys(ans).sort().reverse();
      if (!ans.length) { out.textContent = an ? "L’année " + an + " n’est pas encore archivée." : "Archive en cours de remplissage."; return; }
      var pref = im.slice(0, 3);
      return Promise.all(ans.map(function (a) { return lire(U + depot(a) + "/main/index/" + a + "/" + pref + ".json").then(function (x) { return [a, x[im]]; }).catch(function () { return [a, null]; }); })).then(function (R) {
        R = R.filter(function (x) { return x[1]; });
        if (!R.length) { out.textContent = im + " n’apparaît pas dans les vols américains déjà archivés" + (an ? " en " + an : "") + "."; return; }
        var tot = 0, h = R.map(function (x, i) {
          var m = x[1], n = 0, det = Object.keys(m).sort().map(function (mm) { n += m[mm].length; return '<p style="margin:4px 0"><b>' + mm + "/" + x[0] + "</b> : " + m[mm].map(function (j) { return '<a href="#" class="v57-j" data-d="' + x[0] + "-" + mm + "-" + String(j).padStart(2, "0") + '">' + j + "</a>"; }).join(" ") + "</p>"; }).join("");
          tot += n; return "<details" + (i === 0 && R.length === 1 ? " open" : "") + "><summary>" + x[0] + " : " + nb(n) + " jour" + (n > 1 ? "s" : "") + " de vol</summary>" + det + "</details>";
        }).join("");
        out.innerHTML = "<p><strong>" + esc(im) + "</strong> : " + nb(tot) + " jours de vol aux États-Unis" + (an ? " en " + an : "") + ", de " + R[R.length - 1][0] + " à " + R[0][0] + ". Touchez un jour pour voir ses vols.</p>" + h + '<div class="v57-jr"></div>';
        out.onclick = function (e) {
          var a = e.target.closest && e.target.closest(".v57-j"); if (!a) return; e.preventDefault();
          var o = out.querySelector(".v57-jr"); o.textContent = "Chargement…";
          jour(a.dataset.d).then(function (J) { o.innerHTML = "<h4>" + a.dataset.d.split("-").reverse().join("/") + "</h4>" + volsTable(J.vols.filter(function (v) { return v[2] === im; })); }).catch(function () { o.textContent = "Journée introuvable."; });
        };
      });
    }).catch(function () { out.textContent = "Archive des États-Unis momentanément indisponible."; });
  }
  var derniere = "";
  function verifier() {
    var ans = document.getElementById("gAns"), q = question();
    if (!ans || !q) return;
    var vieux = ans.querySelector(".v57");
    if (vieux) { if (vieux.getAttribute("data-q") === q) return; vieux.parentNode.removeChild(vieux); }
    var d = dateDe(q), im = immat(q);
    if (d) {
      var A = aeroports(q.replace(/\b\d{4}-\d{2}-\d{2}\b/, " "));
      if (!A.length || !A[0].every(function (c) { return /^[A-Z]{3}$/.test(c); })) return;
      if (d >= "2023-01-01" && !A.some(function (x) { return x.some(function (c) { return /^(ORD|MDW|JFK|LGA|EWR|LAX|SFO|ATL|DFW|DAL|DEN|MIA|BOS|SEA|LAS|DCA|IAD|IAH|HOU|PHX|MCO|DTW|MSP|PHL|CLT|SAN|HNL|SLC|MSY|STL|PIT|BWI|TPA|PDX|BNA|AUS|ANC)$/.test(c); }); })) return;
      derniere = q;
      volsDuJour(carte(ans, "Archive des vols des États-Unis · BTS"), d, A, sens(q));
    } else if (im) {
      derniere = q;
      histoire(carte(ans, "Archive des vols des États-Unis depuis 1990 · BTS"), im, anneeSeule(q));
    }
  }
  function lancer() {
    var t = null;
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(verifier, 600); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", lancer); else lancer();
})();
