#!/usr/bin/env python3
"""METAR archivés des aéroports (Iowa Environmental Mesonet, ASOS/METAR, accès libre).

Lancé toutes les heures par l'amorce des dépôts cotes-et-routes-meteo et cotes-et-routes-meteo-2 :
    python3 robot.py pablopacaut17-sudo/cotes-et-routes-meteo
Écrit dans le dossier courant (racine du dépôt) :
    metar/<OACI>/<AAAA>.txt.gz   une ligne par bulletin : "AAAA-MM-JJ HH:MM;METAR brut" (heure UTC)
    metar/index.json             {OACI: [années disponibles]}
    avancement.json              état pour la veille, le rapport du matin et le compteur
Crée /tmp/encore s'il reste du travail (l'amorce relance alors un passage tout de suite).
"""
import gzip, io, json, os, sys, time, urllib.request, urllib.parse, datetime

DEPOT = sys.argv[1] if len(sys.argv) > 1 else "cotes-et-routes-meteo"
TRANCHE = {"cotes-et-routes-meteo": [(0, 110), (220, 460)], "cotes-et-routes-meteo-2": [(110, 220), (460, 700)],
           "cotes-et-routes-meteo-3": [(700, 1300)], "cotes-et-routes-meteo-4": [(1300, 1900)],
           "cotes-et-routes-meteo-5": [(1900, 2500)], "cotes-et-routes-meteo-6": [(2500, 3100)],
           "cotes-et-routes-meteo-7": [(3100, 3700)], "cotes-et-routes-meteo-8": [(3700, 4300)]}
DEBUT_ANNEE = 2000
LIMITE_MO = 1800         # au-delà, plus de nouvel aéroport (on garde la mise à jour de l'année en cours)
PAR_PASSAGE_MO = 400     # nouvelles données par passage (pour des poussées git raisonnables)
DUREE_MAX = 300 * 60     # secondes
LISTE = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/main/outils/kit-meteo/aeroports.json"
IEM = "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?"
T0 = time.time()
AUJ = datetime.datetime.utcnow().date()


def taille_mo(dossier="."):
    t = 0
    for r, d, f in os.walk(dossier):
        if "/.git" in r or r.startswith("./.git"):
            continue
        for x in f:
            try:
                t += os.path.getsize(os.path.join(r, x))
            except OSError:
                pass
    return t / 1e6


def ids_iem(oaci):
    # IEM nomme les stations américaines sans le K (ATL), Alaska/Hawaï sans le P (ANC, HNL)
    if len(oaci) == 4 and oaci[0] == "K":
        return [oaci[1:], oaci]
    if len(oaci) == 4 and oaci[:2] in ("PA", "PH", "PG"):
        return [oaci[1:], oaci]
    return [oaci]


def telecharger(station, annee):
    fin = min(datetime.date(annee, 12, 31), AUJ)
    q = [("station", station), ("data", "metar"), ("year1", annee), ("month1", 1), ("day1", 1),
         ("year2", fin.year), ("month2", fin.month), ("day2", fin.day), ("tz", "Etc/UTC"),
         ("format", "onlycomma"), ("latlon", "no"), ("missing", "empty"), ("trace", "empty"),
         ("direct", "yes"), ("report_type", 3), ("report_type", 4)]
    url = IEM + urllib.parse.urlencode(q)
    for essai in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "cotes-et-routes (site encyclopedique, github.com/pablopacaut17-sudo)"})
            with urllib.request.urlopen(req, timeout=300) as r:
                txt = r.read().decode("utf-8", "replace")
            break
        except Exception as e:
            print("  essai", essai + 1, station, annee, e)
            time.sleep(20 * (essai + 1))
    else:
        return None
    lignes = []
    for l in txt.splitlines()[1:]:
        p = l.split(",", 2)
        if len(p) == 3 and p[2].strip():
            lignes.append(p[1] + ";" + p[2].strip())
    return lignes


def main():
    os.makedirs("metar", exist_ok=True)
    with urllib.request.urlopen(LISTE, timeout=60) as r:
        tous = json.loads(r.read())["aeroports"]
    mes = []
    for a, b in TRANCHE.get(DEPOT.split("/")[-1], [(0, 110)]):
        mes += tous[a:b]
    try:
        av = json.load(open("avancement.json"))
    except Exception:
        av = {}
    vides = set(av.get("sans_donnees", []))
    index = {}
    for o in sorted(os.listdir("metar")):
        if os.path.isdir(os.path.join("metar", o)):
            index[o] = sorted(int(f[:4]) for f in os.listdir(os.path.join("metar", o)) if f.endswith(".txt.gz"))
    taille0 = taille_mo()
    ajout = 0.0
    bulletins = av.get("bulletins", 0)
    encore = False
    erreurs = []
    plein = taille0 > LIMITE_MO
    # 1) année en cours (et année passée en janvier) de chaque aéroport déjà rangé : mise à jour une fois par jour
    maj = av.get("maj_annee_en_cours", "")
    if maj != AUJ.isoformat():
        for o in list(index):
            if time.time() - T0 > DUREE_MAX / 2:
                encore = True
                break
            for an in {AUJ.year, (AUJ - datetime.timedelta(days=10)).year}:
                for sid in ids_iem(o):
                    L = telecharger(sid, an)
                    if L:
                        break
                if L:
                    open_gz(o, an, L)
                    if an not in index[o]:
                        index[o].append(an)
                time.sleep(1)
        else:
            av["maj_annee_en_cours"] = AUJ.isoformat()
    # 2) rattrapage : aéroport par aéroport, de l'année en cours vers 2000
    for o in mes:
        if plein or o in vides:
            continue
        faites = set(index.get(o, []))
        manquantes = [y for y in range(AUJ.year, DEBUT_ANNEE - 1, -1) if y not in faites and y not in set(av.get("annees_vides", {}).get(o, []))]
        if not manquantes:
            continue
        sid_ok = None
        for y in manquantes:
            if time.time() - T0 > DUREE_MAX or ajout > PAR_PASSAGE_MO:
                encore = True
                break
            L = None
            for sid in ([sid_ok] if sid_ok else ids_iem(o)):
                L = telecharger(sid, y)
                if L:
                    sid_ok = sid
                    break
            if L is None:
                erreurs.append(f"{o} {y} : IEM injoignable")
                encore = True
                break
            if not L:
                av.setdefault("annees_vides", {}).setdefault(o, []).append(y)
                if y == AUJ.year and not faites:
                    vides.add(o)   # aucune donnée cette année : l'aéroport n'est pas suivi par IEM
                    break
                continue
            ajout += open_gz(o, y, L) / 1e6
            bulletins += len(L)
            index.setdefault(o, [])
            if y not in index[o]:
                index[o].append(y)
            time.sleep(1)
        if encore:
            break
        if taille0 + ajout > LIMITE_MO:
            plein = True
    for o in index:
        index[o] = sorted(set(index[o]))
    json.dump(index, open("metar/index.json", "w"), separators=(",", ":"))
    reste = [o for o in mes if o not in vides and len(index.get(o, [])) + len(av.get("annees_vides", {}).get(o, [])) < AUJ.year - DEBUT_ANNEE + 1]
    av.update({
        "source": "Iowa Environmental Mesonet (Iowa State University), archive ASOS/METAR, accès libre",
        "aeroports_prevus": len(mes), "aeroports_ranges": len(index), "aeroports_restants": 0 if plein else len(reste), "restants": 0 if plein else len(reste),
        "fichiers": sum(len(v) for v in index.values()), "bulletins": bulletins,
        "taille_mo": round(taille0 + ajout, 1), "plein": plein, "sans_donnees": sorted(vides),
        "maj": datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC"),
        "etat": "complet" if (not reste or plein) else "rattrapage en cours",
    })
    if erreurs:
        av["derniere_erreur"] = datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M ") + erreurs[-1]
    json.dump(av, open("avancement.json", "w"), ensure_ascii=False, indent=1)
    print(json.dumps({k: av[k] for k in ("aeroports_ranges", "aeroports_restants", "fichiers", "bulletins", "taille_mo", "etat")}, ensure_ascii=False))
    if encore or (reste and not plein):
        open("/tmp/encore", "w").write("1")


def open_gz(o, y, L):
    os.makedirs(os.path.join("metar", o), exist_ok=True)
    p = os.path.join("metar", o, f"{y}.txt.gz")
    with gzip.open(p, "wt", encoding="utf-8", compresslevel=9) as f:
        f.write("\n".join(L) + "\n")
    return os.path.getsize(p)


if __name__ == "__main__":
    main()
