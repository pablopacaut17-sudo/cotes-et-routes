/* Radar spotting (Cotes & Routes). 30/12/2026 « Radar rapide » : fichier remis en clair (était compacté), voir k() / AFF() / liste(). */
! function() {
  "use strict";
  var t = function(t) {
      return document.getElementById(t)
    },
    e = function(t, e) {
      try {
        var n = localStorage.getItem("cr_spot_" + t);
        return n ? JSON.parse(n) : e
      } catch (t) {
        return e
      }
    },
    n = function(t, e) {
      try {
        localStorage.setItem("cr_spot_" + t, JSON.stringify(e))
      } catch (t) {}
    },
    o = Object.assign({
      rayon: 80,
      seuil: 10,
      horizon: 20,
      toutProche: !1,
      periode: 5,
      robot: "",
      robotCle: "",
      ntfy: ""
    }, e("cfg", {}), {
      robot: e("cfg", {}).robot || "https://radar-spotting.pablopacaut17.workers.dev"
    }),
    _mig = function() {
      if (!o.v69) {
        if (!(+o.periode) || +o.periode >= 10 && +o.periode <= 15) o.periode = 5;
        o.v69 = 1;
        n("cfg", o)
      }
    }(),
    i = e("liste", []),
    r = e("livrees", {}),
    a = e("carnet", []),
    c = e("compteur", {}),
    s = e("deja", {}),
    l = {},
    u = [],
    f = {},
    p = {},
    d = null,
    h = null,
    m = 0,
    v = null,
    g = null,
    b = null,
    y = !1,
    C = 0,
    S = [];

  function x(t) {
    return fetch(t, {
      cache: "no-cache"
    }).then(function(t) {
      return t.ok ? t.json() : {}
    }).catch(function() {
      return {}
    })
  }

  function R() {
    var t = Object.assign({}, f, r),
      e = Object.assign({}, Spot.raresAppris(c), p);
    return {
      rares: l,
      essais: u,
      livrees: t,
      maListe: i,
      raresAppris: e,
      flotte: window.CR && CR.flotte || {},
      seuilKm: +o.seuil,
      horizonMin: +o.horizon,
      toutProche: !!o.toutProche
    }
  }
  document.querySelectorAll("nav.onglets button").forEach(function(t) {
    t.onclick = function() {
      document.querySelectorAll("nav.onglets button").forEach(function(e) {
        e.classList.toggle("actif", e === t)
      }), document.querySelectorAll("section").forEach(function(e) {
        e.classList.toggle("actif", e.id === t.dataset.o)
      }), "carnet" === t.dataset.o && A(), "radar" === t.dataset.o && v && setTimeout(function() {
        v.invalidateSize()
      }, 50)
    }
  }), Promise.all([window.CR_RARES || {}, window.CR_LIVREES || {}]).then(function(t) { /* 30/12 : listes intégrées (donnees.js), plus de rares.json / livrees.json absents (erreurs 404) */
    l = t[0].types || {}, u = t[0].immatriculations_essais || [], f = t[1].livrees || {}
  });
  var j = null;

  function w(t, e) {
    if (navigator.vibrate && navigator.vibrate([200, 100, 200]), "Notification" in window && "granted" === Notification.permission) {
      var n = {
        body: e,
        tag: t,
        renotify: !0
      };
      if (j && j.showNotification) j.showNotification(t, n);
      else try {
        new Notification(t, n)
      } catch (t) {}
    }
  }

  /* 30/12/2026 « Radar rapide » : chargement et affichage séparés. La photographie mondiale s'affiche tout de suite
     (provisoire) pendant que la course au direct continue ; peu d'antennes → photographie ajoutée (completer).
     Les cartes de la liste sont gardées d'une mise à jour à l'autre (seul le texte qui change est réécrit) ;
     le compteur du mois est enregistré au plus toutes les 30 s ; la base Cotes & Routes (≈ 2 Mo) n'est chargée
     qu'après le premier affichage. */
  var zCompteur = 0, cartes = {}, dernierE = null, baseDemandee = false;

  function k() {
    if (!d || !y) return;
    S.length || (t("etat").textContent = "mise à jour…");
    return CRFlux.charger({
      lat: d.lat,
      lon: d.lon,
      nm: Spot.rayonNm(+o.rayon),
      relais: o.robot,
      delai: 6000,
      completer: true,
      provisoire: function(r) { if (!S.length) recu(r); }
    }).then(recu).catch(function(e) {
      t("etat").textContent = "pas de données (" + (e && e.message || e) + ")"
    })
  }

  function recu(r) {
    window.SPOT_DIAG = r.raisons;
    window.SPOT_RES = r;
    t("credit").innerHTML = r.credit;
    window.SPOT_COUV && SPOT_COUV(r);
    AFF({ ac: r.avions });
  }

  function chargerBase() {
    if (baseDemandee || !window.CR) return;
    baseDemandee = true;
    CR.charger().then(function() {
      CR.compteur && CR.compteur.total && (t("base").textContent = "Relié à la base Cotes & Routes : " + CR.compteur.total.toLocaleString("fr-FR") + " données · " + Object.keys(CR.type).length.toLocaleString("fr-FR") + " appareils · " + Object.keys(CR.types).length.toLocaleString("fr-FR") + " types");
      dernierE && AFF(dernierE)
    })
  }

  function AFF(e) {
    dernierE = e;
    var o = Spot.avions(e).filter(function(a) {
        return !CRFlux.militaire(a)
      }),
      i = R(),
      r = Date.now();
    c = Spot.compter(c, o);
    if (r - zCompteur > 3e4) { zCompteur = r; n("compteur", c); }
    window.CR && CR.pret && o.forEach(function(a) {
      CRFlux.enrichirUneFois(a, CR.enrichir)
    });
    S = o.map(function(t) {
      var e = Spot.passage(d.lat, d.lon, t);
      return { a: t, p: e, i: Spot.interet(t, e, i) }
    }).sort(function(t, e) {
      return e.i.score - t.i.score || t.p.distanceKm - e.p.distanceKm
    });
    var change = false;
    S.forEach(function(t) {
      if (t.i.interessant && !t.a._monde) {
        var e = t.a.hex, nn = s[e] || 0;
        r - nn > 18e5 && (s[e] = r, change = true,
          w("✈️ " + Spot.libelle(t.a), [M(t.a), N(t.a)].filter(Boolean).join(" · ") + "\n" + t.i.raisons.join(" · ") + " — à " + t.p.distanceKm.toFixed(0) + " km"))
      }
    });
    for (var l in s) r - s[l] > 216e5 && (delete s[l], change = true);
    change && n("deja", s);
    liste();
    t("carnet").classList.contains("actif") && A();
    t("etat").textContent = o.length + " avions · " + (new Date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + (o.length ? "" : " (" + (window.SPOT_DIAG || []).join(", ") + ")");
    document.dispatchEvent(new Event("spotmaj"));
    if (o.length && !baseDemandee) setTimeout(chargerBase, 1500);
  }

  function liste() {
    window.SPOT = { liste: S, pos: d };
    var e = t("avions"), vus = {}, prec = null, CG = window.SPOT_CARGO, seulCg = !!(CG && CG.seul && CG.seul()), VUS = {};
    a.forEach(function(x) { VUS[x.hex] = 1 });
    if (!S.length) {
      cartes = {};
      e.innerHTML = '<p class="vide">Aucun avion dans le rayon pour le moment.</p>';
    } else {
      var vide = e.querySelector(".vide");
      vide && vide.remove();
    }
    S.slice(0, 60).forEach(function(x) {
      var i = x.a, h = i.hex, cg = !!(CG && CG.est(i)), cr = cartes[h];
      var alt = "number" == typeof i.alt_baro ? Math.round(.3048 * i.alt_baro).toLocaleString("fr-FR") + " m" : "ground" === i.alt_baro ? "au sol" : "";
      var html = "<b>" + T(i.r || i.hex) + "</b> " + T(M(i)) + "<small>" + T([(i.flight || "").trim(), N(i), alt, x.p.distanceKm.toFixed(0) + " km", i._monde ? "position estimée (photographie d’il y a " + i._age + " min)" : ""].filter(Boolean).join(" · ")) + "</small>" + x.i.raisons.map(function(t) {
        return '<span class="tag r">' + T(t) + "</span>"
      }).join("") + (cg ? '<span class="cg-b">📦 Cargo</span>' : "");
      if (!cr) {
        cr = cartes[h] = document.createElement("div");
        cr.dataset.hex = h;
        var tt = document.createElement("div");
        tt.className = "t";
        tt.onclick = function() { fiche(cr._o) };
        cr.appendChild(tt);
        var bt = document.createElement("button");
        bt.onclick = function() {
          vu(cr._o.a);
          bt.className = "vu fait";
          bt.textContent = "✓ Vu"
        };
        cr.appendChild(bt);
      }
      cr._o = x;
      vus[h] = 1;
      var cls = "av" + (x.i.interessant ? " int" : "") + (seulCg && !cg ? " cg-cache" : "");
      cr.className !== cls && (cr.className = cls);
      if (cr._h !== html) { cr._h = html; cr.firstChild.innerHTML = html; }
      var b2 = cr.lastChild, f = !!VUS[h];
      if (b2._f !== f) { b2._f = f; b2.className = "vu" + (f ? " fait" : ""); b2.textContent = f ? "✓ Vu" : "Vu !"; }
      var suiv = prec ? prec.nextSibling : e.firstChild;
      suiv !== cr && e.insertBefore(cr, suiv);
      prec = cr
    });
    for (var h in cartes) vus[h] || (cartes[h].remove(), delete cartes[h]);
    if (!v) return;
    b ? b.setLatLng([d.lat, d.lon]) : b = L.circleMarker([d.lat, d.lon], {
      radius: 7,
      color: "#3ddc97",
      fillOpacity: 1
    }).addTo(v);
    window.SPOT_DESSINER && SPOT_DESSINER(v, g, S)
  }

  function vu(t) {
    if (O(t.hex)) return;
    a.unshift({
      hex: t.hex,
      reg: t.r || "",
      type: t.t || "",
      desc: t.desc || "",
      cie: Spot.compagnie(t),
      vol: (t.flight || "").trim(),
      date: (new Date).toISOString(),
      lat: d ? +d.lat.toFixed(3) : null,
      lon: d ? +d.lon.toFixed(3) : null
    }), n("carnet", a)
  }

  function fiche(e) {
    var n = e.a,
      o = n._cr || {},
      i = t("fiche"),
      r = [
        ["Immatriculation", n.r],
        ["Code ICAO 24 bits", n.hex],
        ["Type", [o.type || n.t, M(n)].filter(Boolean).join(" – ")],
        ["Moteurs", o.moteurs],
        ["Catégorie de sillage", o.sillage],
        ["Compagnie", [N(n), o.opIcao, o.opPays].filter(Boolean).join(" · ")],
        ["Vol", (n.flight || "").trim()],
        ["Altitude", "number" == typeof n.alt_baro ? Math.round(.3048 * n.alt_baro).toLocaleString("fr-FR") + " m (" + n.alt_baro.toLocaleString("fr-FR") + " ft)" : n.alt_baro],
        ["Vitesse sol", "number" == typeof n.gs ? Math.round(1.852 * n.gs) + " km/h (" + Math.round(n.gs) + " kt)" : ""],
        ["Position", n._monde ? "estimée d’après la photographie mondiale d’il y a " + n._age + " min" : ""],
        ["Distance", e.p.distanceKm.toFixed(1) + " km" + (e.p.sapproche ? " · passe au plus près à " + e.p.minKm.toFixed(1) + " km dans " + Math.round(e.p.dansMin) + " min" : "")],
        ["Même type dans la base", o.flotteMonde ? o.flotteMonde.toLocaleString("fr-FR") + " appareil(s)" : ""],
        ["Même type chez cette compagnie", o.flotteCie ? o.flotteCie + " appareil(s)" : ""]
      ].filter(function(t) {
        return t[1]
      });
    if (i.innerHTML = '<div class="fbox"><button class="btn" id="ffermer" style="float:right">✕</button><h3>' + T(n.r || n.hex) + "</h3>" + (e.i.raisons.length ? e.i.raisons.map(function(t) {
        return '<span class="tag r">' + T(t) + "</span>"
      }).join("") : "") + "<table>" + r.map(function(t) {
        return "<tr><td>" + T(t[0]) + "</td><td>" + T(t[1]) + "</td></tr>"
      }).join("") + '</table><h4>Dans l’archive des vols de Cotes & Routes</h4><div id="fhisto" class="note">Recherche dans l’archive…</div><p><a class="lien" href="../#catalogue">› Ce type dans le catalogue</a> · <a class="lien" href="../#compagnies">› Les compagnies</a></p></div>', i.style.display = "block",
      t("ffermer").onclick = function() {
        i.style.display = "none"
      }, !window.CR) return void(t("fhisto").textContent = "Base indisponible.");
    CR.historique(n.hex).then(function(e) {
      t("fhisto").innerHTML = e.length ? e.slice(0, 30).map(function(t) {
        return "<div>" + T(t.t1 ? new Date(1e3 * t.t1).toLocaleString("fr-FR", {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit"
        }) : t.jour) + " · <b>" + T(t.vol || "?") + "</b> · " + T(t.depNom) + " → " + T(t.arrNom) + "</div>"
      }).join("") + "<p>" + e.length + " vol(s) de cet appareil dans l’archive en ligne.</p>" : "Cet appareil n’apparaît pas dans les jours d’archive en ligne."
    }).catch(function() {
      t("fhisto").textContent = "Archive indisponible pour le moment."
    })
  }

  function O(t) {
    return a.some(function(e) {
      return e.hex === t
    })
  }

  function M(t) {
    return window.CR && t._cr ? CR.nomType(t) : t.desc || t.t || ""
  }

  function N(t) {
    return t._cr && t._cr.opNom || Spot.compagnie(t)
  }

  function T(t) {
    return String(null == t ? "" : t).replace(/[&<>"]/g, function(t) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;"
      } [t]
    })
  }
  "serviceWorker" in navigator && navigator.serviceWorker.register("sw.js").then(function(t) {
    j = t
  }).catch(function() {}), t("demarrer").onclick = function() {
    if (y) return y = !1, CRFlux.arreter(h),
      t("demarrer").textContent = "▶ Démarrer le radar autour de moi", void(t("etat").textContent = "arrêté");
    "Notification" in window && "default" === Notification.permission && Notification.requestPermission(), navigator.geolocation ? (y = !0, t("demarrer").textContent = "■ Arrêter le radar",
      t("etat").textContent = "recherche GPS…", v || "undefined" == typeof L || (v = L.map("carte", {
        zoomControl: !1,
        attributionControl: !0
      }).setView([46.78, 4.85], 8), L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 13,
        attribution: "© OpenStreetMap"
      }).addTo(v), g = L.layerGroup().addTo(v)),
      setTimeout(chargerBase, 8000), /* 30/12 : base chargée après le premier affichage (ou au plus tard 8 s après le départ) */
      function() {
        var p = e("pos", null);
        !d && p && Date.now() - p.t < 864e5 && (d = {
          lat: p.lat,
          lon: p.lon
        }, v && v.setView([d.lat, d.lon], 9))
      }(), d && k(), navigator.geolocation.watchPosition(function(t) {
        var e = !d || Math.abs(d.lat - t.coords.latitude) + Math.abs(d.lon - t.coords.longitude) > .03;
        d = {
          lat: t.coords.latitude,
          lon: t.coords.longitude
        }, n("pos", {
          lat: +d.lat.toFixed(3),
          lon: +d.lon.toFixed(3),
          t: Date.now()
        }), e && (v && v.setView([d.lat, d.lon], 9), k()), _()
      }, function(e) {
        t("etat").textContent = "GPS refusé : " + e.message
      }, {
        enableHighAccuracy: !1,
        maximumAge: 6e4
      }),
      h = CRFlux.boucle(k, function() {
        return o.periode
      })) : t("etat").textContent = "GPS indisponible"
  };
  var E = [
    ["Premier avion", function(t) {
      return t.vus >= 1
    }],
    ["10 avions", function(t) {
      return t.vus >= 10
    }],
    ["100 avions", function(t) {
      return t.vus >= 100
    }],
    ["1 000 avions", function(t) {
      return t.vus >= 1e3
    }],
    ["25 types", function(t) {
      return t.types >= 25
    }],
    ["100 types", function(t) {
      return t.types >= 100
    }],
    ["50 compagnies", function(t) {
      return t.cies >= 50
    }],
    ["A380 vu", function(t) {
      return t.t.A388
    }],
    ["Beluga vu", function(t) {
      return t.t.A3ST || t.t.A337
    }],
    ["Reine du ciel (747)", function(t) {
      return t.t.B744 || t.t.B748 || t.t.B742 || t.t.BLCF
    }],
    ["Géant russe-ukrainien", function(t) {
      return t.t.A124 || t.t.IL76 || t.t.AN22
    }]
  ];

  function A() {
    var e = {},
      n = {};
    a.forEach(function(t) {
      t.type && (e[t.type] = 1), t.cie && (n[t.cie] = 1)
    });
    var o = {
      vus: a.length,
      types: Object.keys(e).length,
      cies: Object.keys(n).length,
      t: e
    };
    t("sVus").textContent = o.vus;
    var i = c && c.cur || {},
      r = 0;
    for (var s in i) r += i[s];
    t("sCompte").textContent = "Radar : " + r + " avion(s) différents comptés ce mois-ci (" + Object.keys(i).length + " types). " + ((c && c.total || 0) + function(t) {
      var e = 0,
        n = t && t.prev || {};
      for (var o in n) e += n[o];
      return e
    }(c) >= 300 ? "La rareté de ta zone est calculée." : "La rareté de ta zone se calcule à partir de 300 avions comptés."), t("sTypes").textContent = o.types, t("sCies").textContent = o.cies, t("badges").innerHTML = E.map(function(t) {
      return '<span class="' + (t[1](o) ? "ok" : "") + '">' + (t[1](o) ? "🏅 " : "🔒 ") + t[0] + "</span>"
    }).join(""), t("vus").innerHTML = a.length ? a.slice(0, 100).map(function(t) {
      return '<div class="av"><div class="t"><b>' + T(t.reg || t.hex) + "</b> " + T(t.desc || t.type) + "<small>" + T([t.cie, t.vol, new Date(t.date).toLocaleString("fr-FR")].filter(Boolean).join(" · ")) + "</small></div></div>"
    }).join("") : '<p class="vide">Ton carnet est vide : appuie sur « Vu ! » dans le radar.</p>'
  }

  function F() {
    t("maListe").value = i.join("\n"), t("mesLivrees").value = Object.keys(r).map(function(t) {
      return t + " = " + r[t]
    }).join("\n")
  }
  t("export").onclick = function() {
    var t = new Blob([JSON.stringify({
        carnet: a,
        liste: i,
        livrees: r
      }, null, 1)], {
        type: "application/json"
      }),
      e = document.createElement("a");
    e.href = URL.createObjectURL(t), e.download = "carnet-spotting-" + (new Date).toISOString().slice(0, 10) + ".json", e.click()
  }, t("import").onchange = function(t) {
    var e = t.target.files[0];
    e && e.text().then(function(t) {
      var e = JSON.parse(t),
        o = 0;
      (e.carnet || []).forEach(function(t) {
        O(t.hex) || (a.push(t), o++)
      }), e.liste && (i = Array.from(new Set(i.concat(e.liste)))), e.livrees && Object.assign(r, e.livrees), n("carnet", a), n("liste", i), n("livrees", r), alert(o + " avion(s) importé(s)."), A(), F()
    }).catch(function() {
      alert("Fichier illisible.")
    })
  }, t("sauverListe").onclick = function() {
    i = t("maListe").value.split(/\n/).map(function(t) {
      return t.trim().toUpperCase()
    }).filter(Boolean), r = {}, t("mesLivrees").value.split(/\n/).forEach(function(t) {
      var e = t.split("=");
      e[0].trim() && (r[e[0].trim().toUpperCase()] = (e.slice(1).join("=") || "Livrée spéciale").trim())
    }), n("liste", i), n("livrees", r), C = 0, _(), alert("Liste enregistrée.")
  };
  var P = ["rayon", "seuil", "horizon", "periode", "robot", "robotCle", "ntfy"];

  function _() {
    if (o.robot && d && !(Date.now() - C < 6e5)) {
      C = Date.now();
      R();
      fetch(o.robot.replace(/\/$/, "") + "/position", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Cle": o.robotCle
        },
        body: JSON.stringify({
          lat: +d.lat.toFixed(3),
          lon: +d.lon.toFixed(3),
          rayonKm: +o.rayon,
          seuilKm: +o.seuil,
          horizonMin: +o.horizon,
          toutProche: !!o.toutProche,
          ntfy: o.ntfy,
          maListe: i,
          livrees: r
        })
      }).then(function(t) {
        return t.ok ? t.json() : {}
      }).then(function(t) {
        p = t.raresAppris || p
      }).catch(function() {})
    }
  }
  t("sauverReglages").onclick = function() {
    P.forEach(function(e) {
      o[e] = t(e).value.trim()
    }), o.toutProche = t("toutProche").checked, n("cfg", o), C = 0, _(), y && (CRFlux.arreter(h),
      h = CRFlux.boucle(k, function() {
        return o.periode
      })), alert("Réglages enregistrés.")
  }, t("testNotif").onclick = function() {
    "Notification" in window && "granted" !== Notification.permission ? Notification.requestPermission().then(function() {
      w("✈️ Test", "Les notifications fonctionnent.")
    }) : w("✈️ Test", "Les notifications fonctionnent."), o.robot && fetch(o.robot.replace(/\/$/, "") + "/test", {
      method: "POST",
      headers: {
        "X-Cle": o.robotCle
      }
    }).catch(function() {})
  }, F(), P.forEach(function(e) {
    t(e).value = o[e]
  }), t("toutProche").checked = !!o.toutProche, A()
}();