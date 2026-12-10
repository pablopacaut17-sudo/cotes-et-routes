#!/usr/bin/env python3
"""Kit « États-Unis depuis 1987 » : vols intérieurs des grandes compagnies américaines.

Source : Bureau of Transportation Statistics (BTS), « Reporting Carrier On-Time Performance (1987-present) »,
fichiers mensuels de transtats.bts.gov. Domaine public (administration fédérale américaine).

Lancé toutes les heures par l'amorce des dépôts cotes-et-routes-usa-1 … -6 : python3 robot.py <propriétaire/dépôt>.
Écrit dans le dossier courant (jamais dans .github) :
  jours/AAAA/AAAA-MM-JJ.json.gz   tous les vols du jour (une ligne par vol, colonnes dans le fichier)
  index/AAAA/<3 premiers car.>.json   {immatriculation: {"MM": [jours]}}  (immatriculations depuis 1995 environ)
  lignes/AAAA.json                 totaux de l'année par ligne, par compagnie et par mois (retards, annulations)
  avancement.json                  mois faits, nombre de vols, erreurs
Crée /tmp/encore tant qu'il reste des mois publiés à rattraper.
Essai local sans réseau : python3 robot.py essai/cotes-et-routes-usa-5 --fichier exemple.zip --mois 2019-01
"""
import csv, datetime as dt, glob, gzip, io, json, os, re, shutil, subprocess, sys, time, urllib.request, zipfile

DEBUT = time.time()
BUDGET = 40 * 60          # secondes de travail par passage (l'amorce en autorise bien plus)
MAX_MOIS = 6              # mois au plus par passage
LIMITE = 1450 * 1024 ** 2  # 1,5 Go par dépôt, avec une marge
MIN_VOLS = 150_000        # un mois complet compte de 300 000 (avril 2020) à 650 000 vols
URL = "https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_{a}_{m}.zip"
URL2 = "https://transtats.bts.gov/PREZIP/On_Time_On_Time_Performance_{a}_{m}.zip"  # ancienne table (même source)
REPART = {"1": (1987, 1995), "2": (1996, 2003), "3": (2004, 2011), "4": (2012, 2018), "5": (2019, 2030)}
COLS = ["cie", "vol", "immat", "dep", "arr", "dep_prevu", "dep_reel", "arr_prevue", "arr_reelle",
        "retard_arr_min", "annule", "deroute"]
SOURCE = "Bureau of Transportation Statistics (BTS), ministère américain des Transports – domaine public"


def maintenant():
    return dt.datetime.now(dt.timezone.utc)


def ecrire_json(chemin, obj, gz=False):
    os.makedirs(os.path.dirname(chemin) or ".", exist_ok=True)
    tmp = chemin + ".tmp"
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()
    if gz:
        with open(tmp, "wb") as f:
            f.write(gzip.compress(data, 9, mtime=0))
    else:
        with open(tmp, "wb") as f:
            f.write(data)
    os.replace(tmp, chemin)


def lire_json(chemin, defaut):
    try:
        with open(chemin, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return defaut


def taille_depot():
    t = 0
    for racine, dossiers, fichiers in os.walk("."):
        dossiers[:] = [d for d in dossiers if d not in (".git", ".github")]
        t += sum(os.path.getsize(os.path.join(racine, f)) for f in fichiers)
    return t


LISTE = None
PREZIP_RESUME = {}  # préfixe de fichier → années présentes (diagnostic, recopié dans avancement.json)


def liste_prezip():
    """Noms des fichiers du dossier PREZIP du BTS (lu une fois) : sert à trouver les mois publiés sous un autre nom."""
    global LISTE
    if LISTE is None:
        LISTE = []
        try:
            req = urllib.request.Request("https://transtats.bts.gov/PREZIP/", headers={"User-Agent": "cotes-et-routes (archive publique)"})
            with urllib.request.urlopen(req, timeout=120) as r:
                LISTE = sorted(set(re.findall(r'([A-Za-z0-9_]*On_Time[A-Za-z0-9_]*\.zip)', r.read().decode("utf-8", "replace"))))
            print(f"Dossier PREZIP : {len(LISTE)} fichiers « On_Time » (ex. {LISTE[:3]})")
            resume = {}
            for nom in LISTE:
                mm = re.match(r"(.*?)_(\d{4})_(\d{1,2})\.zip$", nom)
                if mm:
                    resume.setdefault(mm.group(1), set()).add(int(mm.group(2)))
            for pre, ans in resume.items():
                print(f"  {pre} : {len(ans)} années, {min(ans)}-{max(ans)}, manquantes : {sorted(set(range(min(ans), max(ans) + 1)) - ans)}")
            PREZIP_RESUME.update({pre: sorted(ans) for pre, ans in resume.items()})
        except Exception as e:
            print("Dossier PREZIP illisible :", str(e)[:150])
    return LISTE


def telecharger(a, m, dest):
    """Essaie la table actuelle, l'ancienne table « On_Time_On_Time_Performance », puis tout fichier du dossier PREZIP
    dont le nom finit par _<année>_<mois>.zip (certains mois anciens sont publiés sous un autre nom)."""
    r = telecharger_url(URL.format(a=a, m=m), dest)
    if r == "absent":
        r = telecharger_url(URL2.format(a=a, m=m), dest)
        if r == "ok":
            print(f"{a}-{m:02d} : lu dans l'ancienne table du BTS")
    if r == "absent":
        for nom in liste_prezip():
            if nom.endswith(f"_{a}_{m}.zip") and nom not in (URL.format(a=a, m=m).rsplit("/", 1)[1], URL2.format(a=a, m=m).rsplit("/", 1)[1]):
                r = telecharger_url("https://transtats.bts.gov/PREZIP/" + nom, dest)
                print(f"{a}-{m:02d} : essai de {nom} → {r}")
                if r == "ok":
                    break
    if r == "absent" and 1987 <= a <= 2008:
        r = depuis_data_expo(a, m, dest)
    return r


# Années absentes du dossier PREZIP du BTS (1990-1999) : copie intégrale de la même table BTS publiée pour le
# « Data Expo 2009 » de l'American Statistical Association (1987-2008, un fichier par année), conservée sur
# Harvard Dataverse (doi:10.7910/DVN/HG7NV7, CC0). Même source, mêmes colonnes (Year, Month, DayofMonth, UniqueCarrier…).
DATAVERSE = "https://dataverse.harvard.edu"
DOI_EXPO = "doi:10.7910/DVN/HG7NV7"
EXPO = {}


def depuis_data_expo(a, m, dest):
    """Fabrique dans dest un ZIP du mois a-m (CSV) à partir du fichier annuel du Data Expo 2009. Renvoie 'ok' ou 'absent'."""
    mois_zip = f"/tmp/expo_{a}_{m}.zip"
    if a not in EXPO:
        EXPO[a] = False
        try:
            u = f"{DATAVERSE}/api/datasets/:persistentId/versions/:latest/files?persistentId={DOI_EXPO}"
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "cotes-et-routes"}), timeout=120) as r:
                fichiers = json.load(r).get("data", [])
            ids = {f["dataFile"]["filename"]: f["dataFile"]["id"] for f in fichiers if f.get("dataFile")}
            nom = next((n for n in ids if re.match(rf"^{a}\.csv(\.bz2)?$", n)), None)
            if not nom:
                print(f"Data Expo : pas de fichier pour {a} ({sorted(ids)[:30]})")
                return "absent"
            brut = f"/tmp/expo_{a}" + (".csv.bz2" if nom.endswith(".bz2") else ".csv")
            r = telecharger_brut(f"{DATAVERSE}/api/access/datafile/{ids[nom]}", brut)
            if r != "ok":
                print(f"Data Expo {a} : {r}")
                return "absent"
            decouper_annee(brut, a)
            EXPO[a] = True
            os.remove(brut)
        except Exception as e:
            print(f"Data Expo {a} illisible : {str(e)[:200]}")
            return "absent"
    if EXPO.get(a) and os.path.exists(mois_zip):
        shutil.move(mois_zip, dest)
        print(f"{a}-{m:02d} : lu dans la copie « Data Expo 2009 » de la table BTS (Harvard Dataverse)")
        return "ok"
    return "absent"


def telecharger_brut(url, dest):
    for essai in range(3):
        try:
            p = subprocess.run(["curl", "-fsSL", "--retry", "2", "-m", "1500", "-A", "cotes-et-routes", "-o", dest, url],
                               capture_output=True, text=True, timeout=1600)
            if p.returncode == 0 and os.path.getsize(dest) > 1_000_000:
                return "ok"
            err = f"curl {p.returncode} {p.stderr.strip()[:150]}"
        except Exception as e:
            err = str(e)[:200]
        time.sleep(20 * (essai + 1))
    return err


def decouper_annee(chemin, a):
    """Range les lignes du fichier annuel en 12 ZIP mensuels /tmp/expo_<a>_<m>.zip (en-tête répété)."""
    import bz2
    ouvrir = bz2.open if chemin.endswith(".bz2") else open
    sorties, entete = {}, None
    with ouvrir(chemin, "rt", encoding="latin-1", newline="") as f:
        entete = f.readline()
        iM = entete.strip().split(",").index("Month")
        for ligne in f:
            try:
                m = int(ligne.split(",", iM + 1)[iM])
            except Exception:
                continue
            if m not in sorties:
                sorties[m] = open(f"/tmp/expo_{a}_{m}.csv", "w", encoding="latin-1", newline="")
                sorties[m].write(entete)
            sorties[m].write(ligne)
    for m, f in sorties.items():
        f.close()
        with zipfile.ZipFile(f"/tmp/expo_{a}_{m}.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=1) as z:
            z.write(f"/tmp/expo_{a}_{m}.csv", f"{a}_{m}.csv")
        os.remove(f"/tmp/expo_{a}_{m}.csv")
    print(f"Data Expo {a} : {len(sorties)} mois découpés")


def telecharger_url(url, dest):
    """Télécharge un ZIP. Renvoie 'ok', 'absent' (pas encore publié) ou un message d'erreur."""
    err = ""
    for essai in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "cotes-et-routes (archive publique)"})
            with urllib.request.urlopen(req, timeout=300) as r, open(dest, "wb") as f:
                shutil.copyfileobj(r, f, 1 << 20)
            if zipfile.is_zipfile(dest):
                return "ok"
            err = "fichier reçu non lisible"
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return "absent"
            err = f"HTTP {e.code}"
        except Exception as e:  # certificat, délai…
            err = str(e)[:200]
        # Deuxième voie : curl (autre magasin de certificats)
        try:
            p = subprocess.run(["curl", "-fsSL", "--retry", "2", "-m", "600", "-A", "cotes-et-routes", "-o", dest,
                                "-w", "%{http_code}", url], capture_output=True, text=True, timeout=700)
            if p.returncode == 0 and zipfile.is_zipfile(dest):
                return "ok"
            if p.stdout.strip() == "404":
                return "absent"
            err += f" | curl {p.returncode} {p.stderr.strip()[:150]}"
        except Exception as e:
            err += f" | curl {e}"
        time.sleep(20 * (essai + 1))
    return err or "échec"


def heure(v):
    v = (v or "").strip().split(".")[0]
    if not v or not v.isdigit():
        return ""
    v = v.zfill(4)
    return v[:2] + ":" + v[2:] if v != "2400" else "24:00"


def entier(v):
    try:
        x = float(v)
        return int(x) if x == x else None
    except Exception:
        return None


def traiter(zip_chemin, a, m):
    """Lit le ZIP du mois. Renvoie {jour: [vols]}."""
    jours = {}
    with zipfile.ZipFile(zip_chemin) as z:
        nom = next(n for n in z.namelist() if n.lower().endswith(".csv"))
        with z.open(nom) as brut:
            lecteur = csv.DictReader(io.TextIOWrapper(brut, encoding="latin-1", newline=""))
            for r in lecteur:
                d = (r.get("FlightDate") or "")[:10]
                if not re.match(r"\d{4}-\d{2}-\d{2}$", d):
                    try:
                        d = "%04d-%02d-%02d" % (int(r["Year"]), int(r["Month"]), int(r["DayofMonth"]))
                    except Exception:
                        continue
                if d[:7] != f"{a:04d}-{m:02d}":
                    continue
                immat = (r.get("Tail_Number") or r.get("TailNum") or "").strip().upper()
                if immat in ("", "NA", "NAN", "UNKNOW", "UNKNOWN", "000000", "0", "-", "N/A"):
                    immat = ""
                elif not immat.startswith("N") and re.match(r"^\d{1,5}[A-Z]{0,2}$", immat):
                    immat = "N" + immat  # années 1990 : « 123AA » sans le N
                annule = ""
                if (r.get("Cancelled") or "0").strip() not in ("0", "0.00", ""):
                    annule = (r.get("CancellationCode") or "").strip().replace("NA", "") or "1"
                deroute = 1 if (r.get("Diverted") or "0").strip() not in ("0", "0.00", "") else 0
                vol = [
                    (r.get("Reporting_Airline") or r.get("IATA_CODE_Reporting_Airline") or r.get("UniqueCarrier") or r.get("Carrier") or "").strip(),
                    (r.get("Flight_Number_Reporting_Airline") or r.get("FlightNum") or "").strip(),
                    immat,
                    (r.get("Origin") or "").strip(),
                    (r.get("Dest") or "").strip(),
                    heure(r.get("CRSDepTime")), heure(r.get("DepTime")),
                    heure(r.get("CRSArrTime")), heure(r.get("ArrTime")),
                    entier(r.get("ArrDelay")), annule, deroute,
                ]
                jours.setdefault(d, []).append(vol)
    return jours


def enregistrer_mois(a, m, jours):
    an = f"{a:04d}"
    mm = f"{m:02d}"
    total = 0
    for d, vols in sorted(jours.items()):
        vols.sort(key=lambda v: (v[5], v[0], v[1]))
        ecrire_json(f"jours/{an}/{d}.json.gz",
                    {"date": d, "source": SOURCE, "colonnes": COLS, "vols": vols}, gz=True)
        total += len(vols)
    # Index par immatriculation (fichier de l'année, complété mois après mois)
    par = {}
    for d, vols in jours.items():
        j = int(d[8:10])
        for v in vols:
            if v[2]:
                par.setdefault(v[2], set()).add(j)
    groupes = {}
    for im, js in par.items():
        groupes.setdefault(re.sub(r"[^A-Z0-9]", "_", im[:3]), {})[im] = sorted(js)
    for pref, contenu in groupes.items():
        ch = f"index/{an}/{pref}.json"
        ancien = lire_json(ch, {})
        for im, js in contenu.items():
            ancien.setdefault(im, {})[mm] = js
        ecrire_json(ch, {k: dict(sorted(v.items())) for k, v in sorted(ancien.items())})
    # Totaux de l'année : [vols, somme des retards, vols mesurés, annulés, déroutés, à l'heure (≤ 15 min)]
    ch = f"lignes/{an}.json"
    L = lire_json(ch, {})
    L["source"] = SOURCE
    L["colonnes"] = ["vols", "somme_retards_min", "vols_mesures", "annules", "deroutes", "a_l_heure"]
    for cle in ("lignes", "compagnies", "aeroports", "mois"):
        L.setdefault(cle, {})
    L["mois"].pop(mm, None)
    retire = set()  # si le mois est refait, on ne compte pas deux fois : on reconstruit depuis zéro plus bas
    if mm in L.get("mois_faits", []):
        retire.add(mm)
    def ajoute(t, cle, v):
        x = t.setdefault(cle, [0, 0, 0, 0, 0, 0])
        x[0] += 1
        if v[9] is not None and not v[10] and not v[11]:
            x[1] += v[9]; x[2] += 1
            if v[9] <= 15:
                x[5] += 1
        if v[10]:
            x[3] += 1
        if v[11]:
            x[4] += 1
    if retire:  # cas rare : recalcul complet de l'année à partir des fichiers de jours
        L["lignes"], L["compagnies"], L["aeroports"], L["mois"] = {}, {}, {}, {}
        autres = {}
        for f in sorted(glob.glob(f"jours/{an}/{an}-*.json.gz")):
            if f[-13:-11] == mm:
                continue
            with gzip.open(f) as g:
                autres.setdefault(f[-13:-11], []).extend(json.load(g)["vols"])
        for mo, vols in autres.items():
            for v in vols:
                ajoute(L["lignes"], v[3] + "-" + v[4], v); ajoute(L["compagnies"], v[0], v)
                ajoute(L["aeroports"], v[3], v); ajoute(L["mois"], mo, v)
    for vols in jours.values():
        for v in vols:
            ajoute(L["lignes"], v[3] + "-" + v[4], v); ajoute(L["compagnies"], v[0], v)
            ajoute(L["aeroports"], v[3], v); ajoute(L["mois"], mm, v)
    L["mois_faits"] = sorted(set(L.get("mois_faits", [])) | {mm})
    L["lignes"] = dict(sorted(L["lignes"].items(), key=lambda kv: -kv[1][0]))
    ecrire_json(ch, L)
    return total


def main():
    args = sys.argv[1:]
    depot = args[0] if args else os.environ.get("GITHUB_REPOSITORY", "")
    fichier = args[args.index("--fichier") + 1] if "--fichier" in args else None
    mois_force = args[args.index("--mois") + 1] if "--mois" in args else None
    n = re.search(r"usa-(\d+)$", depot)
    av = lire_json("avancement.json", {})
    av.update({"depot": depot, "source": SOURCE, "licence": "domaine public",
               "colonnes_jours": COLS})
    av.setdefault("mois", {})
    av.setdefault("erreurs", [])
    if not n or n.group(1) not in REPART:
        av["etat"] = "réserve : rien à faire (dépôt de secours si un autre dépasse 1,5 Go)"
        ecrire_json("avancement.json", av)
        print(av["etat"]); return
    a0, a1 = REPART[n.group(1)]
    av["annees"] = [a0, min(a1, dt.date.today().year)]
    debut = (1987, 10) if a0 == 1987 else (a0, 1)
    auj = dt.date.today()
    a_faire = []
    a, m = auj.year, auj.month
    while (a, m) >= debut:   # du plus récent au plus ancien
        if a <= a1 and f"{a:04d}-{m:02d}" not in av["mois"]:
            a_faire.append((a, m))
        m -= 1
        if m == 0:
            a, m = a - 1, 12
    if mois_force:
        a_faire = [(int(mois_force[:4]), int(mois_force[5:7]))]
    print(f"{depot} : {len(a_faire)} mois restants")
    faits = 0
    absents = 0
    recents_absents = set()
    for a, m in a_faire:
        if faits >= (12 if EXPO.get(a) else MAX_MOIS) or time.time() - DEBUT > BUDGET:  # année Data Expo déjà découpée : on la finit
            break
        if taille_depot() > LIMITE:
            av["etat"] = "PLEIN : plus de 1,45 Go, rattrapage arrêté (utiliser le dépôt de réserve usa-6)"
            break
        cle = f"{a:04d}-{m:02d}"
        age = (auj.year - a) * 12 + auj.month - m
        if age <= 1 and not fichier:
            recents_absents.add(cle)  # 10/12/2026 : mois en cours ou tout juste fini, jamais encore publié par le BTS : pas d'essai
            continue
        tmp = "/tmp/bts.zip"
        if fichier:
            shutil.copy(fichier, tmp); r = "ok"
        else:
            r = telecharger(a, m, tmp)
        if r == "absent":
            absents += 1
            if (auj.year - a) * 12 + auj.month - m <= 4:
                recents_absents.add(cle)  # 09/12/2026 : le BTS publie avec 2 à 3 mois de retard, ce n'est pas un blocage
            print(f"{cle} : pas (encore) publié par le BTS")
            if (auj.year - a) * 12 + auj.month - m > 8 and absents > 3:
                av["erreurs"] = (av["erreurs"] + [f"{maintenant():%Y-%m-%d %H:%M} {cle} introuvable"])[-20:]
            continue
        if r != "ok" and age <= 4:
            recents_absents.add(cle)  # 10/12/2026 : mois récent (publication BTS avec 2 à 3 mois de retard) : on réessaiera plus tard
            print(f"{cle} : pas encore disponible ({r})")
            continue
        if r != "ok":
            print(f"{cle} : téléchargement impossible : {r}")
            av["erreurs"] = (av["erreurs"] + [f"{maintenant():%Y-%m-%d %H:%M} {cle} : {r}"])[-20:]
            break
        jours = traiter(tmp, a, m)
        nb = sum(len(v) for v in jours.values())
        if nb < MIN_VOLS and not fichier:
            print(f"{cle} : seulement {nb} vols, mois mis de côté (incomplet ?)")
            av["erreurs"] = (av["erreurs"] + [f"{maintenant():%Y-%m-%d %H:%M} {cle} : {nb} vols seulement"])[-20:]
            continue
        total = enregistrer_mois(a, m, jours)
        av["mois"][cle] = {"vols": total, "jours": len(jours),
                           "avec_immat": sum(1 for v in jours.values() for x in v if x[2]),
                           "fait": f"{maintenant():%Y-%m-%d %H:%M}"}
        faits += 1
        print(f"{cle} : {total} vols enregistrés ({len(jours)} jours)")
        os.remove(tmp)
    av["mois"] = dict(sorted(av["mois"].items()))
    av["vols_total"] = sum(x["vols"] for x in av["mois"].values())
    av["taille_mo"] = round(taille_depot() / 1024 ** 2, 1)
    av["maj"] = f"{maintenant():%Y-%m-%d %H:%M} UTC"
    restants = [k for k in a_faire if f"{k[0]:04d}-{k[1]:02d}" not in av["mois"]]
    av["mois_restants"] = len(restants)
    if any(EXPO.values()) or av.get("source_complement"):
        av["source_complement"] = ("Années 1990-1999 absentes du dossier PREZIP du BTS : même table BTS lue dans sa copie "
                                   "« Data Expo 2009 » (American Statistical Association), Harvard Dataverse, doi:10.7910/DVN/HG7NV7, CC0")
    if PREZIP_RESUME:
        av["prezip_bts"] = {pre: (f"{min(x)}-{max(x)}, manquantes : {sorted(set(range(min(x), max(x) + 1)) - set(x))}")
                            for pre, x in PREZIP_RESUME.items()}
    av.setdefault("etat", "")
    if not av["etat"].startswith("PLEIN"):
        en_attente = [k for k in restants if f"{k[0]:04d}-{k[1]:02d}" in recents_absents]
        if not restants:
            av["etat"] = "complet"
        elif len(en_attente) == len(restants):
            av["etat"] = f"à jour ({len(av['mois'])} mois faits ; {len(en_attente)} mois récents pas encore publiés par le BTS)"
        else:
            av["etat"] = f"rattrapage en cours ({len(av['mois'])} mois faits)"
    ecrire_json("avancement.json", av)
    if faits and restants and not fichier and not av["etat"].startswith("PLEIN"):
        open("/tmp/encore", "w").close()
        print("Encore du travail : passage suivant demandé")


if __name__ == "__main__":
    main()
