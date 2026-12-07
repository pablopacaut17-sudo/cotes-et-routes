/* Cotes & Routes : vols des États-Unis depuis 1987 (v50, 07/12/2026, marathon).
   Données : dépôts publics cotes-et-routes-usa-1 … -5, remplis toutes les heures par outils/kit-usa/robot.py
   (Bureau of Transportation Statistics, « Reporting Carrier On-Time Performance », domaine public).
   Rubrique « archives » : vols d'un jour (aéroport, ligne), historique d'une immatriculation américaine,
   ponctualité des compagnies et lignes année par année, avancement du rattrapage. */
(function () {
  "use strict";
  var U = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes-usa-";
  var SRC = "Source : Bureau of Transportation Statistics (BTS), ministère américain des Transports – domaine public. Rattrapage en cours : un dépôt par période, quelques mois de plus chaque heure.";
  var CIE = { AA: "American Airlines", AS: "Alaska Airlines", B6: "JetBlue", DL: "Delta Air Lines", F9: "Frontier", G4: "Allegiant Air", HA: "Hawaiian Airlines", MQ: "Envoy Air / American Eagle", NK: "Spirit Airlines", OH: "PSA Airlines", OO: "SkyWest", UA: "United Airlines", WN: "Southwest", YX: "Republic Airways", "9E": "Endeavor Air", YV: "Mesa Airlines", QX: "Horizon Air", EV: "ExpressJet", CO: "Continental", NW: "Northwest", US: "US Airways", TW: "TWA", PA: "Pan Am", EA: "Eastern", HP: "America West", AQ: "Aloha", FL: "AirTran", DH: "Independence Air", TZ: "ATA", XE: "ExpressJet", VX: "Virgin America", PI: "Piedmont", PS: "PSA (1988)" };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x, d) { return x == null ? "–" : Number(x).toLocaleString("fr-FR", { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); }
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
  function cie(c) { return CIE[c] ? CIE[c] + " (" + c + ")" : c; }
  var TD = 'style="padding:5px;border-bottom:1px solid rgba(128,128,128,.3);white-space:nowrap"';
  function table(cols, lignes) {
    return '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:.88em"><thead><tr>' +
      cols.map(function (h) { return '<th style="text-align:left;padding:5px;border-bottom:2px solid currentColor">' + esc(h) + "</th>"; }).join("") +
      "</tr></thead><tbody>" + lignes.map(function (r) { return "<tr>" + r.map(function (x) { return "<td " + TD + ">" + x + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function volsTable(L) {
    return table(["Compagnie", "Vol", "Immat.", "Départ", "Arrivée", "Prévu", "Réel", "Arrivée prévue", "Réelle", "Retard", "État"], L.map(function (v) {
      var etat = v[10] ? "annulé" + ({ A: " (compagnie)", B: " (météo)", C: " (contrôle aérien)", D: " (sûreté)" }[v[10]] || "") : v[11] ? "dérouté" : "";
      return [esc(cie(v[0])), esc(v[1]), v[2] ? '<a href="#" class="v50-im" data-im="' + esc(v[2]) + '">' + esc(v[2]) + "</a>" : "–", esc(v[3]), esc(v[4]), esc(v[5]), esc(v[6] || "–"), esc(v[7]), esc(v[8] || "–"), v[9] == null ? "–" : (v[9] > 0 ? "+" : "") + v[9] + " min", etat];
    }));
  }
  function construire() {
    var sec = document.querySelector('section[data-view="archives"]');
    if (!sec || document.getElementById("v50-usa")) return;
    var d = document.createElement("div");
    d.id = "v50-usa"; d.className = "group"; d.style.marginTop = "24px";
    d.innerHTML = '<h2>🇺🇸 Vols des États-Unis depuis 1987</h2>' +
      '<p class="note">Chaque vol intérieur des grandes compagnies américaines, tel que déclaré au ministère des Transports : horaires prévus et réels (heures locales), retard à l’arrivée, annulation et déroutement ; immatriculation de l’avion depuis 1995 environ. <span id="v50-av">Chargement de l’avancement…</span></p>' +
      '<h3>Vols d’un jour</h3><div class="controls" style="display:flex;flex-wrap:wrap;gap:8px">' +
      '<input type="date" id="v50-date" min="1987-10-01" aria-label="Date">' +
      '<input id="v50-ap" placeholder="Aéroport (ex. ORD)" maxlength="4" size="12" aria-label="Aéroport">' +
      '<input id="v50-ar" placeholder="Vers (ex. LGA), facultatif" maxlength="4" size="18" aria-label="Destination">' +
      '<button type="button" id="v50-ok">Voir les vols</button></div><div id="v50-res" class="note"></div>' +
      '<h3>Historique d’un avion américain</h3><div class="controls" style="display:flex;flex-wrap:wrap;gap:8px">' +
      '<input id="v50-imm" placeholder="Immatriculation (ex. N123AA)" maxlength="7" size="22" aria-label="Immatriculation">' +
      '<button type="button" id="v50-imok">Chercher</button></div><div id="v50-imres" class="note"></div>' +
      '<h3>Ponctualité année par année</h3><div class="controls" style="display:flex;flex-wrap:wrap;gap:8px"><select id="v50-an" aria-label="Année"></select>' +
      '<input type="search" id="v50-lq" placeholder="Ligne ou aéroport (ex. ORD-LGA)" aria-label="Chercher une ligne"></div><div id="v50-anres"></div>' +
      '<p class="note">' + esc(SRC) + "</p>";
    var fam = Array.prototype.filter.call(sec.querySelectorAll("h2,h3"), function (e) { return /Dans la même famille/.test(e.textContent) && e.parentNode === sec; })[0];
    if (fam) sec.insertBefore(d, fam); else sec.appendChild(d);
    var dispo = {};
    Promise.all([1, 2, 3, 4, 5].map(function (n) { return lire(U + n + "/main/avancement.json").catch(function () { return null; }); })).then(function (A) {
      var mois = [], vols = 0;
      A.forEach(function (a) { if (a && a.mois) { Object.keys(a.mois).forEach(function (m) { mois.push(m); dispo[m] = 1; }); vols += a.vols_total || 0; } });
      mois.sort();
      document.getElementById("v50-av").textContent = mois.length ? nb(vols) + " vols déjà archivés, " + mois.length + " mois disponibles (" + mois[0].split("-").reverse().join("/") + " → " + mois[mois.length - 1].split("-").reverse().join("/") + ")." : "Rattrapage en cours : premières données dans l’heure.";
      var sel = document.getElementById("v50-an"), ans = {};
      mois.forEach(function (m) { ans[m.slice(0, 4)] = 1; });
      sel.innerHTML = Object.keys(ans).sort().reverse().map(function (a) { return "<option>" + a + "</option>"; }).join("");
      if (mois.length) { document.getElementById("v50-date").value = mois[mois.length - 1] + "-15"; annee(); }
    });
    function chercher() {
      var dt = document.getElementById("v50-date").value, ap = document.getElementById("v50-ap").value.trim().toUpperCase(), ar = document.getElementById("v50-ar").value.trim().toUpperCase(), res = document.getElementById("v50-res");
      if (!dt) { res.textContent = "Choisissez une date."; return; }
      if (!dispo[dt.slice(0, 7)]) { res.textContent = "Ce mois n’est pas encore archivé (le rattrapage avance de quelques mois chaque heure)."; return; }
      res.textContent = "Chargement des vols du " + dt.split("-").reverse().join("/") + "…";
      jour(dt).then(function (J) {
        var L = J.vols.filter(function (v) { return (!ap || v[3] === ap || (!ar && v[4] === ap)) && (!ar || v[4] === ar); });
        var ret = L.filter(function (v) { return v[9] != null; }), ann = L.filter(function (v) { return v[10]; }).length;
        res.innerHTML = '<p class="note">' + nb(J.vols.length) + " vols ce jour-là aux États-Unis" + (ap || ar ? " ; " + nb(L.length) + " pour votre choix" : "") +
          (L.length ? " ; " + nb(100 * ret.filter(function (v) { return v[9] <= 15; }).length / Math.max(1, ret.length), 1) + " % à l’heure, " + nb(ann) + " annulé" + (ann > 1 ? "s" : "") : "") + "." +
          (L.length > 300 ? " 300 premiers vols affichés : précisez l’aéroport ou la destination." : "") + "</p>" + (L.length ? volsTable(L.slice(0, 300)) : "");
      }).catch(function () { res.textContent = "Journée introuvable dans l’archive."; });
    }
    function historique(im) {
      im = (im || document.getElementById("v50-imm").value).replace(/[\s-]/g, "").toUpperCase();
      var res = document.getElementById("v50-imres");
      if (!/^N[0-9A-Z]{1,5}$/.test(im)) { res.textContent = "Tapez une immatriculation américaine (elle commence par N)."; return; }
      document.getElementById("v50-imm").value = im;
      var ans = {}; Object.keys(dispo).forEach(function (m) { if (+m.slice(0, 4) >= 1990) ans[m.slice(0, 4)] = 1; });
      ans = Object.keys(ans).sort().reverse();
      res.textContent = "Recherche de " + im + " dans " + ans.length + " années…";
      var pref = im.slice(0, 3).replace(/[^A-Z0-9]/g, "_");
      Promise.all(ans.map(function (a) { return lire(U + depot(a) + "/main/index/" + a + "/" + pref + ".json").then(function (x) { return [a, x[im]]; }).catch(function () { return [a, null]; }); })).then(function (R) {
        R = R.filter(function (x) { return x[1]; });
        if (!R.length) { res.textContent = im + " n’apparaît pas dans les mois déjà archivés."; return; }
        var tot = 0, h = R.map(function (x) {
          var m = x[1], n = 0;
          var det = Object.keys(m).sort().map(function (mm) { n += m[mm].length; return "<p style=\"margin:4px 0\"><b>" + mm + "/" + x[0] + "</b> : " + m[mm].map(function (j) { var d = x[0] + "-" + mm + "-" + String(j).padStart(2, "0"); return '<a href="#" class="v50-j" data-d="' + d + '">' + j + "</a>"; }).join(" ") + "</p>"; }).join("");
          tot += n;
          return "<details><summary>" + x[0] + " : " + nb(n) + " jour" + (n > 1 ? "s" : "") + " de vol</summary>" + det + "</details>";
        }).join("");
        res.innerHTML = '<p class="note">' + esc(im) + " : " + nb(tot) + " jours de vol trouvés. Touchez un jour pour voir ses vols.</p>" + h + '<div id="v50-imj"></div>';
      });
      res.onclick = function (e) {
        var a = e.target.closest && e.target.closest(".v50-j"); if (!a) return; e.preventDefault();
        var out = document.getElementById("v50-imj"); out.textContent = "Chargement…";
        jour(a.dataset.d).then(function (J) { out.innerHTML = "<h4>" + a.dataset.d.split("-").reverse().join("/") + "</h4>" + volsTable(J.vols.filter(function (v) { return v[2] === im; })); });
      };
    }
    function annee() {
      var a = document.getElementById("v50-an").value, out = document.getElementById("v50-anres"); if (!a) return;
      out.textContent = "Chargement…";
      lire(U + depot(a) + "/main/lignes/" + a + ".json").then(function (L) {
        function lig(x) { var v = x[1]; return [v[0], v[2] ? 100 * v[5] / v[2] : null, v[2] ? v[1] / v[2] : null, 100 * v[3] / v[0]]; }
        var C = Object.keys(L.compagnies).map(function (c) { return [c, L.compagnies[c]]; }).sort(function (x, y) { return y[1][0] - x[1][0]; });
        var q = (document.getElementById("v50-lq").value || "").trim().toUpperCase();
        var Li = Object.keys(L.lignes).filter(function (k) { return !q || k.indexOf(q) >= 0; }).slice(0, 40).map(function (k) { return [k, L.lignes[k]]; });
        out.innerHTML = '<p class="note">' + a + " : " + (L.mois_faits || []).length + " mois archivés. Ponctualité = arrivée à moins de 15 minutes de l’horaire.</p>" +
          table(["Compagnie", "Vols", "À l’heure", "Retard moyen", "Annulés"], C.map(function (x) { var r = lig(x); return [esc(cie(x[0])), nb(r[0]), r[1] == null ? "–" : nb(r[1], 1) + " %", r[2] == null ? "–" : nb(r[2], 1) + " min", nb(r[3], 2) + " %"]; })) +
          "<h4>" + (q ? "Lignes contenant « " + esc(q) + " »" : "Les 40 lignes les plus fréquentées") + "</h4>" +
          table(["Ligne", "Vols", "À l’heure", "Retard moyen", "Annulés"], Li.map(function (x) { var r = lig(x); return [esc(x[0].replace("-", " → ")), nb(r[0]), r[1] == null ? "–" : nb(r[1], 1) + " %", r[2] == null ? "–" : nb(r[2], 1) + " min", nb(r[3], 2) + " %"]; }));
      }).catch(function () { out.textContent = "Année pas encore archivée."; });
    }
    document.getElementById("v50-ok").onclick = chercher;
    document.getElementById("v50-imok").onclick = function () { historique(); };
    document.getElementById("v50-imm").onkeydown = function (e) { if (e.key === "Enter") historique(); };
    document.getElementById("v50-an").onchange = annee;
    document.getElementById("v50-lq").oninput = function () { clearTimeout(this._t); this._t = setTimeout(annee, 300); };
    document.getElementById("v50-res").onclick = function (e) { var a = e.target.closest && e.target.closest(".v50-im"); if (a) { e.preventDefault(); historique(a.dataset.im); document.getElementById("v50-imm").scrollIntoView({ block: "center" }); } };
  }
  function vue() {
    var v = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (v !== "archives") return;
    [300, 1500, 4000].forEach(function (t) { setTimeout(function () { try { construire(); } catch (e) { } }, t); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", vue); else vue();
  window.addEventListener("hashchange", vue);
})();
