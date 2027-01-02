#!/usr/bin/env python3
"""« Le tour du monde d'un avion en un mois » (02/01/2027, idée « Regard du passionné »).

Lit l'historique des vols avion par avion (branche historique-avions du dépôt, AAAA-MM/<préfixe>.json.gz, par
raw.githubusercontent.com ; format : « hex;type;jour minute durée départ arrivée indicatif|… ») et, pour chaque mois,
classe les avions de ligne civils (règles de cargo.py : militaires écartés) qui ont touché le plus de pays différents
(aéroports de départ et d'arrivée connus, data/airports.json). Pour les 40 premiers : escales dans l'ordre, pays,
distance totale (orthodromie entre aéroports), vols, compagnie dominante.
Sorties : data/tour-monde/AAAA-MM.json (mois passés figés) + data/tour-monde/index.json (premier de chaque mois).
Source : ADSB.lol (ODbL 1.0), historique des vols Cotes & Routes."""
import argparse, concurrent.futures as cf, datetime, gzip, importlib.util, json, math, pathlib, re, time, urllib.request

ICI = pathlib.Path(__file__).resolve().parent
_s = importlib.util.spec_from_file_location("cargo", ICI / "cargo.py"); CG = importlib.util.module_from_spec(_s); _s.loader.exec_module(CG)
BR = "https://raw.githubusercontent.com/pablopacaut17-sudo/cotes-et-routes/historique-avions/"
API = "https://api.github.com/repos/pablopacaut17-sudo/cotes-et-routes/contents/"
CS = re.compile(r"^([A-Z]{3})\d")
TOP = 40


def get(url, essais=4, hdr=None):
    for i in range(essais):
        try:
            req = urllib.request.Request(url, headers=hdr or {"User-Agent": "cotes-et-routes"})
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except Exception:
            if i == essais - 1: raise
            time.sleep(3 * (i + 1))


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    x = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371 * math.asin(min(1, math.sqrt(x)))


def mois_du(mois, jeton, APT):
    h = {"User-Agent": "cotes-et-routes", "Accept": "application/vnd.github+json"}
    if jeton: h["Authorization"] = "Bearer " + jeton
    noms = [x["name"] for x in json.loads(get(API + mois + "?ref=historique-avions", hdr=h)) if x["name"].endswith(".json.gz")]
    def un(n):
        try: return json.loads(gzip.decompress(get(BR + mois + "/" + n)))
        except Exception: return {}
    res = []
    with cf.ThreadPoolExecutor(16) as ex:
        for D in ex.map(un, noms):
            for reg, v in D.items():
                p = str(v).split(";", 2)
                if len(p) < 3: continue
                ty = p[1].upper()
                if not CG.AVION_DE_LIGNE.match(ty): continue
                esc, pays, cies, vols, jour = [], [], {}, 0, 0
                for seg in p[2].split("|"):
                    t = seg.split(" ")
                    if len(t) < 6: continue
                    try: jour = int(t[0]) if t[0] else jour
                    except ValueError: pass
                    d, a, cs = t[3].strip("?"), t[4].strip("?"), t[-1]
                    m = CS.match(cs)
                    if m: cies[m.group(1)] = cies.get(m.group(1), 0) + 1
                    vols += 1
                    for x in (d, a):
                        if x in APT and (not esc or esc[-1][0] != x):
                            esc.append([x, jour])
                            if APT[x][2] not in pays: pays.append(APT[x][2])
                if len(pays) < 3: continue
                k = max(cies, key=cies.get) if cies else ""
                if CG.militaire(p[0].lower(), ty, (k or "ZZZ") + "1"): continue
                res.append((len(pays), len(esc), reg, ty, k, vols, esc, pays))
    res.sort(key=lambda r: (-r[0], -r[1], r[2]))
    L = []
    for n, ne, reg, ty, k, vols, esc, pays in res[:TOP]:
        dist = sum(km(APT[esc[i][0]], APT[esc[i + 1][0]]) for i in range(len(esc) - 1))
        L.append([reg, ty, k, n, vols, round(dist), pays, esc])
    return L, len(res)


def mois_suivant(m):
    a, b = int(m[:4]), int(m[5:])
    return f"{a + (b == 12)}-{1 if b == 12 else b + 1:02d}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sortie", default="data/tour-monde")
    ap.add_argument("--max", type=int, default=12)
    ap.add_argument("--jeton", default="")
    ap.add_argument("--aeroports", default="data/airports.json")
    a = ap.parse_args()
    S = pathlib.Path(a.sortie); S.mkdir(parents=True, exist_ok=True)
    APT = {}
    for x in json.loads(pathlib.Path(a.aeroports).read_text(encoding="utf-8"))["airports"]:
        if x[0] and x[7] is not None and x[4]: APT[x[0]] = (x[7], x[8], x[4])
    auj = datetime.date.today()
    ref = auj - datetime.timedelta(days=8)  # mois complet et rangé : le mois précédent, 8 jours après sa fin
    dernier = (ref.replace(day=1) - datetime.timedelta(days=1)).strftime("%Y-%m")
    m, fait = "2023-02", 0
    while m <= dernier and fait < a.max:
        f = S / f"{m}.json"
        if not f.exists():
            try:
                L, n = mois_du(m, a.jeton, APT)
            except Exception as e:
                print(m, "illisible :", type(e).__name__, str(e)[:120], flush=True); m = mois_suivant(m); continue
            f.write_text(json.dumps({"mois": m, "avions_3_pays_ou_plus": n, "champs": ["immatriculation", "type", "compagnie", "pays", "vols", "km", "liste_pays", "escales[iata,jour]"],
                                     "regle": "avions de ligne civils ; pays = pays des aéroports de départ et d'arrivée captés (data/airports.json) ; distance = orthodromie entre escales successives",
                                     "source": "ADSB.lol (ODbL 1.0), historique des vols Cotes & Routes", "top": L}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            print(m, ":", n, "avions, en tête", L[0][:6] if L else None, flush=True); fait += 1
        m = mois_suivant(m)
    ix = {}
    for f in sorted(S.glob("20??-??.json")):
        try:
            d = json.loads(f.read_text(encoding="utf-8")); t = d["top"][0] if d["top"] else None
            ix[d["mois"]] = {"n": d["avions_3_pays_ou_plus"], "premier": t[:6] if t else None}
        except Exception: pass
    rec = max(((k, v["premier"]) for k, v in ix.items() if v["premier"]), key=lambda t: (t[1][3], t[1][5]), default=None)
    (S / "index.json").write_text(json.dumps({"mois": ix, "record": rec, "maj": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M UTC")}, ensure_ascii=False, indent=0), encoding="utf-8")
    print("Mois prêts :", len(ix))


if __name__ == "__main__":
    main()
