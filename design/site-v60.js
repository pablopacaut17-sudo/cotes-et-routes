/* Cotes & Routes : trois rubriques enrichies de données tenues à jour par un robot (v60, 14/12/2026, séance du soir).
   Robot : .github/workflows/rubriques-vivantes.yml → data/rubriques/*.json (deux passages par jour).
   - pionniers : « Les grandes figures » sans les personnalités étrangères à l'aviation (politiques, acteurs, militaires)
     – remplace l'ancienne liste brute de Wikidata (site-v23), qui mêlait aviateurs et célébrités titulaires d'une licence.
   - compagnies-disparues : toutes les compagnies aériennes dissoutes connues de Wikidata (recherche, décennie, pays)
   - ballons : constructeurs de ballons et dirigeables dans les registres ouverts (FAA, Canada, Brésil, Irlande) */
(function () {
  "use strict";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function nb(x) { return x == null ? "–" : Number(x).toLocaleString("fr-FR"); }
  function lire(f) { return fetch("data/rubriques/" + f, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function majTxt(d) { var p = String(d.maj || "").split("-"); return p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : ""; }
  function sansAccent(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function wp(t) { return t ? ' <a href="https://fr.wikipedia.org/wiki/' + encodeURIComponent(t.replace(/ /g, "_")) + '" target="_blank" rel="noopener">article</a>' : ""; }

  function cadre(v, id, titre, note, avant) {
    var sec = document.querySelector('section[data-view="' + v + '"]');
    if (!sec || document.getElementById(id)) return null;
    var d = document.createElement("div");
    d.id = id; d.className = "group v60"; d.style.marginTop = "24px";
    d.innerHTML = "<h2>" + esc(titre) + "</h2>" + (note ? '<p class="note">' + esc(note) + "</p>" : "") + '<div class="v60c"><p class="note">Chargement des données…</p></div>';
    var fam = avant || Array.prototype.filter.call(sec.querySelectorAll("h2,h3,.group"), function (e) { return /Dans la même famille/.test(e.textContent) && e.parentNode === sec; })[0];
    if (fam && fam.parentNode) fam.parentNode.insertBefore(d, fam); else sec.appendChild(d);
    return d.querySelector(".v60c");
  }
  function erreur(c) { c.innerHTML = '<p class="note">Données momentanément indisponibles : elles reviennent au prochain passage du robot.</p>'; }
  function table(cols, lignes) {
    if (window.innerWidth < 600) {
      return '<div>' + lignes.map(function (l) {
        return '<div style="padding:10px 0;border-bottom:1px solid var(--line,#e3e3e3)"><div>' + l[0] + '</div><div style="display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:4px">'
          + l.slice(1).map(function (x, j) { return x === "–" || x === "" || x === "0" ? "" : '<span><span class="note">' + esc(cols[j + 1][0]) + " :</span> " + x + "</span>"; }).join("") + "</div></div>";
      }).join("") + "</div>";
    }
    return '<div style="overflow-x:auto;-webkit-overflow-scrolling:touch"><table style="width:100%;border-collapse:collapse;font-size:.92em"><thead><tr>'
      + cols.map(function (h) { return '<th style="text-align:' + (h[1] ? "right" : "left") + ';padding:6px 8px;border-bottom:2px solid var(--line,#ccc);white-space:nowrap">' + esc(h[0]) + "</th>"; }).join("")
      + "</tr></thead><tbody>" + lignes.map(function (l) {
        return "<tr>" + l.map(function (x, j) { return '<td style="padding:6px 8px;border-bottom:1px solid var(--line,#e3e3e3);text-align:' + (cols[j][1] ? "right;white-space:nowrap" : "left") + '">' + x + "</td>"; }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
  }
  function boutons(cls, liste, actif) {
    return '<div style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0">' + liste.map(function (k) {
      return '<button type="button" class="btn ' + cls + '" data-c="' + esc(k[0]) + '" aria-pressed="' + (k[0] === actif) + '"' + (k[0] === actif ? ' style="font-weight:700"' : "") + ">" + esc(k[1]) + "</button>";
    }).join("") + "</div>";
  }

  /* 1. Pionniers : grandes figures filtrées */
  function pionniers(essai) {
    var sec = document.querySelector('section[data-view="pionniers"]');
    if (!sec || document.getElementById("v60-fig")) return;
    var ancien = document.getElementById("v23Pers");
    if (!ancien && (essai || 0) < 20) { setTimeout(function () { pionniers((essai || 0) + 1); }, 500); return; }
    var c = cadre("pionniers", "v60-fig", "⭐ Les grandes figures de l’aviation et de l’espace",
      "Aviateurs, pilotes et astronautes classés par notoriété (nombre de versions de leur article dans les Wikipédia du monde). Les personnalités surtout connues pour autre chose (politique, cinéma, armée) sont écartées.", ancien);
    if (!c) return;
    if (ancien) ancien.style.display = "none";
    lire("pionniers.json").then(function (d) {
      var cat = "aviateurs", q = "", n = 40;
      var cats = [["aviateurs", "🛩️ Aviateurs et pilotes"], ["astronautes", "🧑‍🚀 Astronautes"], ["ingenieurs", "🛠️ Ingénieurs"]].filter(function (k) { return (d[k[0]] || []).length; });
      function rendu() {
        var L = (d[cat] || []).filter(function (p) { return !q || sansAccent(p[0] + " " + p[1]).indexOf(q) >= 0; });
        var h = boutons("v60p", cats, cat) + '<input type="search" class="v60q" placeholder="Chercher un nom (ex. Blériot)" value="' + esc(q) + '" style="width:100%;max-width:360px;min-height:44px;font-size:16px;padding:6px 10px;box-sizing:border-box">';
        h += table([["Nom", 0], ["Qui", 0], ["Né(e) en", 1]], L.slice(0, n).map(function (p) { return ["<b>" + esc(p[0]) + "</b>" + wp(p[2]), esc(p[1]), p[3] || "–"]; }));
        if (L.length > n) h += '<p><button type="button" class="btn v60plus">Afficher plus (' + nb(L.length - n) + ")</button></p>";
        if (!L.length) h += '<p class="note">Aucun nom ne correspond.</p>';
        h += '<p class="note">' + nb(L.length) + (L.length > 1 ? " personnes" : " personne") + ". Source : " + esc(d.source) + ". Mis à jour le " + majTxt(d) + ".</p>";
        c.innerHTML = h;
        Array.prototype.forEach.call(c.querySelectorAll(".v60p"), function (b) { b.onclick = function () { cat = b.getAttribute("data-c"); n = 40; rendu(); }; });
        var p = c.querySelector(".v60plus"); if (p) p.onclick = function () { n += 60; rendu(); };
        var i = c.querySelector(".v60q"); i.oninput = function () { q = sansAccent(i.value.trim()); n = 40; var pos = i.selectionStart; rendu(); var j = c.querySelector(".v60q"); j.focus(); try { j.setSelectionRange(pos, pos); } catch (e) {} };
      }
      rendu();
    }).catch(function () { erreur(c); if (ancien) ancien.style.display = ""; });
  }

  /* 2. Compagnies disparues : la liste complète de Wikidata */
  function compagnies() {
    var c = cadre("compagnies-disparues", "v60-comp", "Toutes les compagnies disparues",
      "Les compagnies aériennes dont Wikidata connaît la date de fin d’activité (faillite, fusion ou rachat), avec leur pays, leurs années et leurs anciens codes. Cherchez un nom, un pays ou un code.");
    if (!c) return;
    lire("compagnies-disparues.json").then(function (d) {
      var dec = "", q = "", n = 50;
      var decs = {}; d.compagnies.forEach(function (x) { decs[Math.floor(x[3] / 10) * 10] = (decs[Math.floor(x[3] / 10) * 10] || 0) + 1; });
      var liste = [["", "Toutes"]].concat(Object.keys(decs).sort().filter(function (k) { return k >= 1920; }).map(function (k) { return [k, "Années " + k + " (" + decs[k] + ")"]; }));
      function rendu() {
        var L = d.compagnies.filter(function (x) {
          return (!dec || Math.floor(x[3] / 10) * 10 === +dec) && (!q || sansAccent(x[0] + " " + x[1] + " " + x[4] + " " + x[5]).indexOf(q) >= 0);
        });
        var h = '<label class="note" for="v60dec">Disparues pendant les : </label><select id="v60dec" style="min-height:44px;font-size:16px">' + liste.map(function (k) { return '<option value="' + k[0] + '"' + (k[0] === dec ? " selected" : "") + ">" + esc(k[1]) + "</option>"; }).join("") + "</select> "
          + '<input type="search" class="v60q" placeholder="Nom, pays ou code (ex. Air Liberté, Italie, BA)" value="' + esc(q) + '" style="width:100%;max-width:380px;min-height:44px;font-size:16px;padding:6px 10px;box-sizing:border-box;margin-top:6px">';
        h += table([["Compagnie", 0], ["Pays", 0], ["Création", 1], ["Fin", 1], ["Codes IATA / OACI", 0]], L.slice(0, n).map(function (x) {
          return ["<b>" + esc(x[0]) + "</b>" + wp(x[7]), esc(x[1]) || "–", x[2] || "–", x[3], esc([x[4], x[5]].filter(Boolean).join(" / ")) || "–"];
        }));
        if (L.length > n) h += '<p><button type="button" class="btn v60plus">Afficher plus (' + nb(L.length - n) + ")</button></p>";
        if (!L.length) h += '<p class="note">Aucune compagnie ne correspond.</p>';
        h += '<p class="note">' + nb(L.length) + (L.length > 1 ? " compagnies" : " compagnie") + " sur " + nb(d.compagnies.length) + ", des plus connues aux plus confidentielles. Un même code IATA a souvent servi à plusieurs compagnies successives. Source : " + esc(d.source) + ". Mis à jour le " + majTxt(d) + ".</p>";
        c.innerHTML = h;
        c.querySelector("#v60dec").onchange = function () { dec = this.value; n = 50; rendu(); };
        var p = c.querySelector(".v60plus"); if (p) p.onclick = function () { n += 100; rendu(); };
        var i = c.querySelector(".v60q"); i.oninput = function () { q = sansAccent(i.value.trim()); n = 50; var pos = i.selectionStart; rendu(); var j = c.querySelector(".v60q"); j.focus(); try { j.setSelectionRange(pos, pos); } catch (e) {} };
      }
      rendu();
    }).catch(function () { erreur(c); });
  }

  /* 3. Ballons : constructeurs dans les registres ouverts */
  function ballons() {
    var c = cadre("ballons", "v60-bal", "Les ballons et dirigeables immatriculés aujourd’hui",
      "Combien de montgolfières et de dirigeables de chaque constructeur volent encore sous immatriculation aux États-Unis, au Canada, au Brésil et en Irlande, et leurs modèles les plus courants.");
    if (!c) return;
    lire("ballons.json").then(function (d) {
      var h = '<p><b>' + nb(d.total) + "</b> ballons et dirigeables trouvés dans ces registres.</p>";
      h += table([["Constructeur", 0], ["Immatriculés", 1], ["États-Unis", 1], ["Canada", 1], ["Brésil", 1], ["Irlande", 1], ["Construit en (médiane)", 1], ["Modèles les plus courants", 0]], d.constructeurs.map(function (x) {
        return ["<b>" + esc(x.f) + "</b>", "<b>" + nb(x.t) + "</b>", nb(x.pays.us || 0), nb(x.pays.ca || 0), nb(x.pays.br || 0), nb(x.pays.ie || 0), x.med || "–",
          esc(x.modeles.map(function (m) { return m[0] + " (" + m[1] + ")"; }).join(", "))];
      }));
      h += '<p class="note">Le nombre qui suit le modèle (90, 105…) est souvent le volume de l’enveloppe en milliers de pieds cubes : un « Z-90 » fait environ 2 550 m³. Les ballons d’autres constructeurs ou mal nommés dans les registres ne sont pas classés. Le registre français n’est pas publié sous forme de fichier ouvert. Sources : ' + esc(d.source) + ". Mis à jour le " + majTxt(d) + ".</p>";
      c.innerHTML = h;
    }).catch(function () { erreur(c); });
  }

  function lancer() {
    var h = (location.hash || "").replace("#", "").split(/[/?&=]/)[0];
    if (h === "pionniers") pionniers(0);
    if (h === "compagnies-disparues") compagnies();
    if (h === "ballons") ballons();
  }
  window.addEventListener("hashchange", function () { setTimeout(lancer, 300); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(lancer, 300); });
  else setTimeout(lancer, 300);
})();
