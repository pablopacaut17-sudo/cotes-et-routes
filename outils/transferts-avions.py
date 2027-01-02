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


if __name__ == "__main__":
    main()
