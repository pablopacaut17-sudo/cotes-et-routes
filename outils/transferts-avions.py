#!/usr/bin/env python3
"""Les avions qui changent de compagnie (02/01/2027, idée « Regard du passionné »).

Lit l'historique des vols avion par avion (branche historique-avions du dépôt, AAAA-MM/<préfixe>.json.gz,
par raw.githubusercontent.com) et compare, pour chaque immatriculation, la compagnie dominante (3 lettres de
l'indicatif radio) d'un mois à l'autre. Un transfert = au moins MIN vols chacun des deux mois, compagnie dominante
à ≥ PART des vols, et compagnie différente. Les retours (« était chez X il y a 2 à 6 mois ») sont marqués « retour »
(locations saisonnières, avions prêtés).
Sorties : data/transferts/AAAA-MM.json (mois passés figés) + data/transferts/index.json. Vols militaires : absents
de l'historique (écartés en amont). Source : ADSB.lol (ODbL 1.0)."""
import argparse, concurrent.futures as cf, datetime, gzip, importlib.util, json, pathlib, re, time, urllib.request

ICI = pathlib.Path(__file__).resolve().parent
_s = importlib.util.spec_from_file_location("cargo", ICI / "cargo.py"); CG = importlib.util.module_from_spec(_s); _s.loader.exec_module(CG)

BR = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/historique-avions/"
API = "https://api.github.com/repos/pablopacaut17-sudo/cotes-et-routes/contents/"
MIN, PART = 5, 0.6
CONSTRUCTEURS = {"BOE", "AIB", "EMB", "BBD", "CBD"}  # vols de réception et d'essai : 2 = livraison
CS = re.compile(r"^([A-Z]{3})\d")


def get(url, essais=4, hdr=None):
    for i in range(essais):
        try:
            req = urllib.request.Request(url, headers=hdr or {"User-Agent": "cotes-et-routes"})
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except Exception:
            if i == essais - 1: raise
            time.sleep(3 * (i + 1))


def fichiers(mois, jeton):
    h = {"User-Agent": "cotes-et-routes", "Accept": "application/vnd.github+json"}
    if jeton: h["Authorization"] = "Bearer " + jeton
    return [x["name"] for x in json.loads(get(API + mois + "?ref=historique-avions", hdr=h)) if x["name"].endswith(".json.gz")]


def dominants(mois, jeton):
    """{immat: (compagnie, vols de cette compagnie, vols en tout, type)}"""
    noms = fichiers(mois, jeton)
    res = {}
    def un(n):
        try: return json.loads(gzip.decompress(get(BR + mois + "/" + n)))
        except Exception: return {}
    with cf.ThreadPoolExecutor(16) as ex:
        for D in ex.map(un, noms):
            for reg, v in D.items():
                p = str(v).split(";", 2)
                if len(p) < 3: continue
                c = {}
                for seg in p[2].split("|"):
                    t = seg.split()
                    if not t: continue
                    m = CS.match(t[-1])
                    if m: c[m.group(1)] = c.get(m.group(1), 0) + 1
                if not c: continue
                k = max(c, key=c.get); tot = sum(c.values())
                ty = p[1].upper()
                if not CG.AVION_DE_LIGNE.match(ty) or CG.militaire(p[0].lower(), ty, k + "1"): continue  # avions de ligne civils seulement
                res[reg] = (k, c[k], tot, ty)
    return res


def mois_suivant(m):
    y, mo = int(m[:4]), int(m[5:7]); mo += 1
    if mo == 13: y, mo = y + 1, 1
    return f"{y:04d}-{mo:02d}"


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--sortie", default="data/transferts"); ap.add_argument("--max", type=int, default=12)
    ap.add_argument("--jeton", default=""); a = ap.parse_args()
    S = pathlib.Path(a.sortie); S.mkdir(parents=True, exist_ok=True)
    auj = datetime.date.today(); courant = f"{auj.year:04d}-{auj.month:02d}"
    # un mois n'est calculé (puis figé) que 7 jours après sa fin, et seulement s'il est dans la branche historique-avions
    h = {"User-Agent": "cotes-et-routes", "Accept": "application/vnd.github+json"}
    if a.jeton: h["Authorization"] = "Bearer " + a.jeton
    presents = {x["path"] for x in json.loads(get("https://api.github.com/repos/pablopacaut17-sudo/cotes-et-routes/git/trees/historique-avions", hdr=h)).get("tree", []) if x.get("type") == "tree"}
    tous = []; m = "2023-02"
    while m < courant and m in presents and datetime.date.fromisoformat(mois_suivant(m) + "-01") + datetime.timedelta(days=7) <= auj:
        tous.append(m); m = mois_suivant(m)
    a_faire = [m for m in tous[1:] if not (S / f"{m}.json").exists()][: a.max]
    print("À calculer :", a_faire, flush=True)
    cache = {}
    def dom(m):
        if m not in cache:
            t0 = time.time(); cache[m] = dominants(m, a.jeton); print(f"{m} : {len(cache[m])} avions lus en {time.time() - t0:.0f} s", flush=True)
        return cache[m]
    for m in a_faire:
        i = tous.index(m); prec = tous[i - 1]
        A, B = dom(prec), dom(m)
        anciens = [dom(tous[j]) for j in range(max(0, i - 6), i - 1)]
        T = []
        for reg, (kb, nb, tb, ty) in B.items():
            x = A.get(reg)
            if not x: continue
            ka, na, ta, _ = x
            if ka == kb or na < MIN or nb < MIN or na / ta < PART or nb / tb < PART: continue
            retour = any((D.get(reg) or ("",))[0] == kb for D in anciens)
            T.append([reg, ty, ka, kb, na, nb, 2 if ka in CONSTRUCTEURS else (1 if retour else 0)])
        T.sort(key=lambda r: (r[3], r[0]))
        out = {"mois": m, "avant": prec, "n": len(T), "regle": f"compagnie dominante (≥ {int(PART * 100)} % des vols, au moins {MIN} vols) différente du mois précédent ; retour : 1 = chez cette compagnie 2 à 6 mois plus tôt (location saisonnière, prêt), 2 = livraison (vols du constructeur le mois précédent)",
               "champs": ["immatriculation", "type", "compagnie_avant", "compagnie_apres", "vols_avant", "vols_apres", "retour"],
               "source": "ADSB.lol (ODbL 1.0), historique des vols Cotes & Routes", "transferts": T}
        (S / f"{m}.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"{m} : {len(T)} transferts", flush=True)
        for k in list(cache):
            if k < tous[max(0, i - 6)]: del cache[k]
    ix = {}
    for f in sorted(S.glob("20??-??.json")):
        try: d = json.loads(f.read_text(encoding="utf-8")); ix[d["mois"]] = {"n": d["n"], "retours": sum(1 for r in d["transferts"] if r[6])}
        except Exception: pass
    (S / "index.json").write_text(json.dumps({"mois": ix, "maj": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")}, ensure_ascii=False, indent=0), encoding="utf-8")
    print("Mois prêts :", len(ix))
    # 02/01/2027 (Regard du passionné) : « L'avion qui a le plus changé de mains » : parcours de chaque avion
    # (tous les mois calculés) et classement des avions passés par le plus de compagnies (livraisons : constructeur non compté).
    av = {}
    for f in sorted(S.glob("20??-??.json")):
        try: d = json.loads(f.read_text(encoding="utf-8"))
        except Exception: continue
        for r in d.get("transferts", []):
            x = av.setdefault(r[0], [r[1], []]); x[1].append([d["mois"], r[2], r[3], r[6]])
    def ncies(p):
        c = set()
        for _, ka, kb, rt in p:
            if rt != 2: c.add(ka)
            c.add(kb)
        return len(c)
    top = sorted(av, key=lambda k: (-ncies(av[k][1]), -len(av[k][1]), k))[:100]
    (S / "mains.json").write_text(json.dumps({"regle": "compagnies distinctes (indicatif radio dominant) d'un avion depuis 2023, d'après les changements mensuels ; le constructeur d'une livraison n'est pas compté",
        "champs_parcours": ["mois", "compagnie_avant", "compagnie_apres", "retour"], "source": "ADSB.lol (ODbL 1.0), historique des vols Cotes & Routes",
        "top": [[k, av[k][0], ncies(av[k][1]), len(av[k][1])] for k in top], "avions": av,
        "maj": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("Parcours des avions :", len(av), "avions ; en tête :", top[:3])
    locations(S, av)


def saison(m):
    """Saison IATA : été = avril à octobre ; hiver = novembre à mars (ex. « hiver 2025-2026 »)."""
    a, mo = int(m[:4]), int(m[5:7])
    if 4 <= mo <= 10: return f"été {a}"
    return f"hiver {a}-{a + 1}" if mo >= 11 else f"hiver {a - 1}-{a}"


# Filiales d'un même groupe : un avion qui passe de l'une à l'autre n'est pas « loué » (compté à part, « groupe »).
GROUPES = [{"WZZ", "WMT", "WUK", "WAZ", "WVL"}, {"LAN", "TAM", "LPE", "LCO", "LNE", "DSM", "ARE"}, {"NOZ", "NSZ", "NAX", "IBK", "NRS"},
           {"RYR", "RUK", "MAY", "LDM", "RYS"}, {"EZY", "EJU", "EZS"}, {"IBE", "IBS", "VLG", "BAW", "EIN", "SHT", "CFE", "LEV"},
           {"DLH", "CLH", "DLA", "EWG", "SWR", "AUA", "BEL", "OCN", "EDW"}, {"TVS", "TVQ", "TVP", "TVR", "TVL"}, {"AFR", "HOP", "KLM", "TRA", "TVF", "KLC"},
           {"THY", "TKJ"}, {"SAS", "SZS", "CIX", "SCX"}, {"QFA", "JST", "QLK", "NWK"}, {"ANZ", "RLK"}, {"AAL", "ENY", "PDT", "JIA", "RPA", "ASH", "SKW"},
           {"UAL", "RPA", "SKW", "ASH", "GJS", "AWI"}, {"DAL", "EDV", "SKW", "RPA"}, {"CPA", "HKE", "CRK"}, {"SIA", "TGW"}, {"AIC", "AXB", "IAD", "VTI"},
           {"CES", "CSH", "CYN"}, {"CSN", "CSZ", "CXA"}, {"CCA", "CSC", "SHZ", "DKH"}, {"AMX", "SLI"}, {"ACA", "ROU", "JZA"}, {"UAE", "FDB"}, {"ETD"},
           {"JAL", "JTA", "TZP", "JAC"}, {"ANA", "AJX", "APJ"}, {"KAL", "JNA", "AAR", "ABL", "ASV"}, {"VOZ", "VAU"}, {"AVA", "TAI", "LRC"}, {"GLO"},
           {"TOM", "TUI", "JAF", "TFL", "BLX"}, {"EVA", "UIA"}, {"CAL", "MDA"}, {"JAT", "JES", "JAP"}, {"BCS", "DHK", "DAE", "BDA", "DHX"}, {"FPO", "ABR", "TAY"}, {"AZU"}, {"PGT"}, {"FIN"}, {"TAP"}, {"ITY"}, {"AEE", "OAL"}, {"VOE"}, {"CAI"}]


# Indicatifs militaires ou d'État (vols affrétés par une armée : pas d'aviation militaire sur le site)
ETAT_MIL = {"CMB", "RCH", "RRR", "CNV", "PAT", "SAM", "GAF", "FAF", "CTM", "IAM", "BAF", "NAF", "ASY", "CFC", "RFR", "SHF", "HAF", "PLF", "SVF", "MMF", "KAF", "QAF", "UAF", "RSF", "TUAF"}


def meme_groupe(a, b):
    return any(a in g and b in g for g in GROUPES)


def locations(S, av, MAXM=7):
    """02/01/2027 (Regard du passionné) : « Les compagnies qui louent le plus ». Un séjour court = un avion arrivé chez
    une compagnie B depuis une compagnie A (pas une livraison) et reparti au plus MAXM mois plus tard : location avec
    équipage, prêt, renfort de saison. Pour chaque compagnie : avions reçus (preneur) et prêtés (prêteur), saison par saison."""
    def n(m): return int(m[:4]) * 12 + int(m[5:7]) - 1
    C = {}
    def c(k): return C.setdefault(k, {"recus": 0, "pretes": 0, "saisons": {}, "preteurs": {}, "preneurs": {}})
    for reg, (ty, p) in av.items():
        p = sorted(p)
        for i in range(len(p) - 1):
            m1, ka, kb, rt = p[i]
            m2, kb2, kc, _ = p[i + 1]
            if rt == 2 or kb2 != kb or ka == kb or ka in ETAT_MIL or kb in ETAT_MIL: continue
            d = n(m2) - n(m1)
            if d < 1 or d > MAXM: continue
            retour = 1 if kc == ka else 0
            B, A = c(kb), c(ka)
            if meme_groupe(ka, kb):
                B["groupe"] = B.get("groupe", 0) + 1; A["groupe"] = A.get("groupe", 0) + 1
                continue
            B["recus"] += 1; A["pretes"] += 1
            B["preteurs"][ka] = B["preteurs"].get(ka, 0) + 1; A["preneurs"][kb] = A["preneurs"].get(kb, 0) + 1
            B["saisons"].setdefault(saison(m1), []).append([reg, ty, ka, m1, d, retour])
    for k, x in C.items():
        x["preteurs"] = sorted(x["preteurs"].items(), key=lambda t: -t[1])[:8]
        x["preneurs"] = sorted(x["preneurs"].items(), key=lambda t: -t[1])[:8]
        x["saisons"] = {s: sorted(v, key=lambda r: r[3]) for s, v in sorted(x["saisons"].items(), key=lambda t: (t[0][-4:], t[0]))}
    preneurs = sorted((k for k in C if C[k]["recus"]), key=lambda k: -C[k]["recus"])[:60]
    preteurs = sorted((k for k in C if C[k]["pretes"]), key=lambda k: -C[k]["pretes"])[:60]
    (S / "locations.json").write_text(json.dumps({
        "regle": f"séjour court : avion arrivé chez une compagnie depuis une autre d'un autre groupe (livraisons et passages entre filiales exclus, comptés à part) et reparti au plus {MAXM} mois plus tard ; compagnie = indicatif radio dominant du mois (locations avec équipage, prêts, renforts de saison) ; saison IATA : été = avril à octobre",
        "champs_sejour": ["immatriculation", "type", "venu_de", "mois_arrivee", "duree_mois", "revenu_chez_le_preteur"],
        "source": "ADSB.lol (ODbL 1.0), historique des vols Cotes & Routes",
        "preneurs": [[k, C[k]["recus"]] for k in preneurs], "preteurs": [[k, C[k]["pretes"]] for k in preteurs],
        "compagnies": {k: v for k, v in C.items() if v["recus"] or v["pretes"] or v.get("groupe")},
        "maj": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("Locations :", sum(C[k]["recus"] for k in C), "séjours courts ; preneurs en tête :", [(k, C[k]["recus"]) for k in preneurs[:5]])


if __name__ == "__main__":
    main()
