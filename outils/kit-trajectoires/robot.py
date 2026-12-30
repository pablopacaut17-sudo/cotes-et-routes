#!/usr/bin/env python3
"""Kit « Trajectoires » : la trace de chaque vol des 120 derniers jours, un point toutes les 10 minutes.

Source : historiques quotidiens publiés par ADSB.lol (dépôts publics adsblol/globe_history_AAAA, licence ODbL 1.0).
Lancé toutes les heures par l'amorce de cotes-et-routes-trajectoires, -2, -3, -4 : python3 robot.py <propriétaire/dépôt>.

Répartition (07/12/2026) : chaque jour va TOUJOURS dans le même dépôt, d'après son numéro de jour
(jours écoulés depuis le 01/01/1970, modulo 4) : 0 → cotes-et-routes-trajectoires, 1 → -2, 2 → -3, 3 → -4.
Ainsi rien ne déménage d'un dépôt à l'autre, et chaque dépôt garde 30 jours sur les 120.
Écrit :
  jours/AAAA-MM-JJ/<2 premiers caractères de l'adresse OACI 24 bits>.json.gz
      {icao24: {"r": immatriculation, "t": type, "v": [[indicatif, [[minute UTC, lat, lon, altitude ft, vitesse kt], …]], …]}}
  avancement.json   jours faits (avions, vols, points), jours sans publication, erreurs
Efface les jours de plus de 120 jours ; crée /tmp/orphelin une fois par semaine (historique git remis à zéro, fichiers gardés)
et /tmp/encore tant qu'il reste des jours publiés à faire. Militaires écartés (drapeau ADSB.lol), drones non suivis.
Essai local : python3 robot.py essai/cotes-et-routes-trajectoires --dossier <dossier de trace_full_*.json> --jour AAAA-MM-JJ
"""
import datetime as dt, glob, gzip, json, os, re, shutil, subprocess, sys, time, urllib.request

DEBUT = time.time()
BUDGET = 150 * 60     # secondes de travail par passage (l'amorce autorise 340 min)
GARDE = 120           # jours gardés en tout (30 par dépôt)
PAS = 600             # un point toutes les 10 minutes (archives par trimestre)
# 15/12/2026 (demande de Pablo : cap, altitude, vitesse de chaque vol) : dans les 4 dépôts TOURNANTS (120 derniers jours),
# tracé plus fin : un point toutes les 2 minutes sous 10 000 ft (décollage, montée initiale, approche), un point à chaque
# virage de plus de 20° (au plus un par minute) et le cap réel (6e valeur). Les archives par trimestre gardent 10 minutes
# (traj-2026-3 dépasse déjà 1,5 Go). Garde-fou : au-delà de PLAFOND_MO, le dépôt repasse à 10 minutes.
PAS_BAS, ALT_BAS, VIRAGE, PAS_VIRAGE = 120, 10000, 20, 60
PLAFOND_MO = 1200
RANG = ["prod-0", "prod-1", "staging-0", "test-0", "test-1"]
SUFFIXE = {"": 0, "2": 1, "3": 2, "4": 3}
SOURCE = "ADSB.lol (licence ODbL 1.0), historiques quotidiens globe_history"
TRAVAIL = "/tmp/traj"


def maintenant():
    return dt.datetime.now(dt.timezone.utc)


def lire_json(chemin, defaut):
    try:
        with open(chemin, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return defaut


def ecrire_json(chemin, obj, gz=False):
    os.makedirs(os.path.dirname(chemin) or ".", exist_ok=True)
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()
    with open(chemin + ".tmp", "wb") as f:
        f.write(gzip.compress(data, 9, mtime=0) if gz else data)
    os.replace(chemin + ".tmp", chemin)


def api(url):
    req = urllib.request.Request(url, headers={"User-Agent": "cotes-et-routes", "Accept": "application/vnd.github+json"})
    tok = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if tok:
        req.add_header("Authorization", "Bearer " + tok)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def publications(annees):
    """{jour: liste des adresses de téléchargement des morceaux .tar} pour la meilleure publication du jour."""
    tags = {}
    for an in annees:
        depot = f"adsblol/globe_history_{an}"
        for page in range(1, 20):
            try:
                L = api(f"https://api.github.com/repos/{depot}/releases?per_page=100&page={page}")
            except Exception as e:
                print("Publications illisibles", depot, page, e)
                break
            for rel in L:
                m = re.match(r"v(\d{4})\.(\d\d)\.(\d\d)-planes-readsb-(.+)$", rel.get("tag_name", ""))
                if not m or m.group(4) not in RANG:
                    continue
                j = f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
                urls = sorted(a["browser_download_url"] for a in rel.get("assets", []) if ".tar" in a.get("name", ""))
                if urls and (j not in tags or RANG.index(m.group(4)) < tags[j][0]):
                    tags[j] = (RANG.index(m.group(4)), urls)
            if len(L) < 100:
                break
    return {j: v[1] for j, v in tags.items()}


def telecharger(urls):
    shutil.rmtree(TRAVAIL, ignore_errors=True)
    os.makedirs(TRAVAIL + "/x")
    for i, u in enumerate(urls):
        p = subprocess.run(["curl", "-fsSL", "--retry", "3", "-m", "3600", "-o", f"{TRAVAIL}/p{i:03d}.tar", u],
                           capture_output=True, text=True)
        if p.returncode != 0:
            return f"téléchargement impossible ({p.stderr.strip()[:120]})"
    os.system(f"cd {TRAVAIL} && cat $(ls p*.tar | sort) | tar -xf - -C x 2>/dev/null; rm -f {TRAVAIL}/p*.tar")
    return "ok"


def lire(p):
    with open(p, "rb") as f:
        b = f.read()
    try:
        b = gzip.decompress(b)
    except OSError:
        pass
    return json.loads(b)


def alt(pt):
    a = pt[3] if len(pt) > 3 else None
    return 0 if a == "ground" else (a if isinstance(a, (int, float)) else None)


def ecart_cap(a, b):
    d = abs((a - b) % 360)
    return min(d, 360 - d)


def resumer(dossier, jour, fin=False):
    """Lit les trace_full_*.json et renvoie {préfixe: {icao: {...}}} et des totaux.
    fin=True : tracé fin (dépôts tournants), sinon un point toutes les 10 minutes."""
    t_jour = dt.datetime.fromisoformat(jour).replace(tzinfo=dt.timezone.utc).timestamp()
    out, avions, vols, points, mil = {}, 0, 0, 0, 0
    for p in glob.iglob(os.path.join(dossier, "**", "trace_full_*.json"), recursive=True):
        try:
            d = lire(p)
        except Exception:
            continue
        if (d.get("dbFlags") or 0) & 1:
            mil += 1
            continue
        tr = d.get("trace") or []
        if len(tr) < 5:
            continue
        t0 = d.get("timestamp", 0)
        legs, cur = [], []
        for pt in tr:
            if cur and len(pt) > 6 and isinstance(pt[6], int) and pt[6] & 2:
                legs.append(cur); cur = []
            cur.append(pt)
        if cur:
            legs.append(cur)
        garde = []
        for leg in legs:
            alts = [a for a in (alt(q) for q in leg) if a is not None]
            if len(leg) < 5 or not alts or max(alts) < 1000:
                continue
            cs = ""
            for q in leg:
                if len(q) > 8 and isinstance(q[8], dict) and q[8].get("flight"):
                    cs = q[8]["flight"].strip(); break
            pts, dernier, cap0 = [], None, None
            for i, q in enumerate(leg):
                t = t0 + q[0]
                a = alt(q)
                cap = q[5] if len(q) > 5 and isinstance(q[5], (int, float)) else None
                garder = dernier is None or t - dernier >= PAS or i == len(leg) - 1
                if fin and not garder and dernier is not None:
                    garder = ((a is not None and a < ALT_BAS and t - dernier >= PAS_BAS) or
                              (cap is not None and cap0 is not None and t - dernier >= PAS_VIRAGE and ecart_cap(cap, cap0) >= VIRAGE))
                if garder:
                    v = q[4] if len(q) > 4 and isinstance(q[4], (int, float)) else None
                    pt = [int((t - t_jour) // 60), round(q[1], 3), round(q[2], 3),
                          None if a is None else int(round(a, -1)), None if v is None else int(v)]
                    if fin:
                        pt.append(None if cap is None else int(round(cap)) % 360)
                    pts.append(pt)
                    dernier, cap0 = t, cap
            garde.append([cs, pts])
            vols += 1
            points += len(pts)
        if garde:
            icao = (d.get("icao") or os.path.basename(p)[11:17]).lower().lstrip("~")
            out.setdefault(icao[:2], {})[icao] = {"r": d.get("r") or "", "t": d.get("t") or "", "v": garde}
            avions += 1
    return out, {"avions": avions, "vols": vols, "points": points, "militaires_ecartes": mil, "trace": "fin" if fin else "10 min"}


def ecrire_index(j, out=None):
    """jours/J/indicatifs.json.gz = {indicatif: [icao24, …]} : retrouver un vol par son numéro (« trajet AF1234 »)
    sans lire les 256 morceaux de la journée. Sans « out », relit les morceaux déjà écrits (rattrapage)."""
    if out is None:
        out = {}
        for p in glob.glob(f"jours/{j}/??.json.gz"):
            try:
                out[os.path.basename(p)[:2]] = lire(p)
            except Exception:
                continue
    idx = {}
    for contenu in out.values():
        for icao, a in contenu.items():
            for v in a.get("v", []):
                if v and v[0]:
                    L = idx.setdefault(v[0], [])
                    if icao not in L:
                        L.append(icao)
    if idx:
        ecrire_json(f"jours/{j}/indicatifs.json.gz", idx, gz=True)
    return len(idx)


def main():
    args = sys.argv[1:]
    depot = args[0] if args else os.environ.get("GITHUB_REPOSITORY", "")
    m = re.search(r"trajectoires(?:-(\d))?$", depot)
    k = SUFFIXE.get((m.group(1) or "") if m else "x")
    # Archive permanente par trimestre (demande de Pablo du 08/12 : trajectoires depuis 2023) : cotes-et-routes-traj-AAAA-T
    mt = re.search(r"traj-(\d{4})-([1-4])$", depot)
    archive = None
    if mt:
        an, t = int(mt.group(1)), int(mt.group(2))
        d0 = dt.date(an, 3 * t - 2, 1)
        d1 = dt.date(an + (t == 4), (3 * t) % 12 + 1, 1)
        archive = [d0 + dt.timedelta(days=i) for i in range((d1 - d0).days)]
        k = "archive"
    # À partir du 01/01/2027 : un dépôt par MOIS, cotes-et-routes-traj-AAAA-MM (décision du 15/12/2026 avec Pablo :
    # les trimestres dépassent 1,5 Go). Les jours jusqu'au 31/12/2026 restent dans les dépôts par trimestre.
    mm = re.search(r"traj-(\d{4})-(\d{2})$", depot)
    if mm and 1 <= int(mm.group(2)) <= 12:
        an, mo = int(mm.group(1)), int(mm.group(2))
        d0 = dt.date(an, mo, 1)
        d1 = dt.date(an + (mo == 12), mo % 12 + 1, 1)
        archive = [d0 + dt.timedelta(days=i) for i in range((d1 - d0).days)]
        k = "archive"
    av = lire_json("avancement.json", {})
    av.update({"depot": depot, "source": SOURCE, "licence": "ODbL 1.0 – © contributeurs ADSB.lol",
               "regle": (("archive permanente du mois" if mm else "archive permanente du trimestre") + " (rien n'est effacé)" if archive else "jour rangé ici si (jours depuis le 01/01/1970) modulo 4 = " + str(k)),
               "format": "jours/AAAA-MM-JJ/<2 car. icao24>.json.gz : {icao24: {r, t, v: [[indicatif, [[minute UTC, lat, lon, alt ft, vitesse kt]]]]}}"})
    av.setdefault("jours", {})
    av.setdefault("erreurs", [])
    if k is None:
        av["etat"] = "dépôt inconnu : rien à faire"; ecrire_json("avancement.json", av); print(av["etat"]); return
    auj = dt.date.today()
    fenetre = [auj - dt.timedelta(days=i) for i in range(1, GARDE + 1)]
    if archive:
        miens = sorted((d.isoformat() for d in archive if d < auj), reverse=True)
    else:
        miens = [d.isoformat() for d in fenetre if (d - dt.date(1970, 1, 1)).days % 4 == k]
    # Ménage : jours sortis de la fenêtre des 120 jours
    for dossier in sorted(glob.glob("jours/????-??-??")):
        j = os.path.basename(dossier)
        if j not in miens:
            shutil.rmtree(dossier, ignore_errors=True)
            av["jours"].pop(j, None)
            print("Effacé (plus de 120 jours ou autre dépôt) :", j)
    for j in list(av["jours"]):
        if j not in miens:
            av["jours"].pop(j)
    # Essai local
    if "--dossier" in args:
        j = args[args.index("--jour") + 1]
        out, tot = resumer(args[args.index("--dossier") + 1], j, fin=not archive)
        for pref, contenu in out.items():
            ecrire_json(f"jours/{j}/{pref}.json.gz", contenu, gz=True)
        tot["indicatifs"] = ecrire_index(j, out)
        av["jours"][j] = dict(tot, fait=f"{maintenant():%Y-%m-%d %H:%M}")
        ecrire_json("avancement.json", av); print(j, tot); return
    # Tracé fin seulement dans les dépôts tournants, et tant que le dépôt reste sous PLAFOND_MO
    fin = (not archive) and float(av.get("taille_mo") or 0) < PLAFOND_MO
    av["trace"] = ("fin : 1 point / 2 min sous 10 000 ft, à chaque virage > 20°, sinon 10 min ; cap réel en 6e valeur" if fin
                   else "un point toutes les 10 minutes")
    # Rattrapage de l'index des indicatifs pour les jours déjà écrits (petit fichier, lu sur place)
    if float(av.get("taille_mo") or 0) < 1400:
        for j in [x for x in miens if x in av["jours"] and "indicatifs" not in av["jours"][x]]:
            if time.time() - DEBUT > BUDGET * 0.2:
                break
            av["jours"][j]["indicatifs"] = ecrire_index(j)
            print("Index des indicatifs rattrapé :", j, av["jours"][j]["indicatifs"])
    # 31/12/2026 : journées impossibles retirées du « à faire » (traj-2023-1 bloqué à 47 jours) :
    # - abandonnées : téléchargées 5 fois avec moins de 2 000 vols (publication vide ou cassée chez ADSB.lol) ;
    # - trous de la source : aucune publication ADSB.lol plus de 30 jours après la date (avant le 16/02/2023,
    #   ADSB.lol n'archivait rien ; certaines semaines manquent chez eux, ex. 28/05 → 10/06/2025).
    ab = av.setdefault("abandonnes", {})
    a_faire = [j for j in miens if j not in av["jours"] and j not in ab]
    print(f"{depot} : {len(miens)} jours à garder, {len(a_faire)} à faire, {len(ab)} abandonnés")
    pubs = publications(sorted({int(j[:4]) for j in a_faire} | {int(j[:4]) + 1 for j in a_faire})) if a_faire else {}
    sans = [j for j in a_faire if j not in pubs]
    av["sans_publication"] = sans
    av["trous_source"] = [j for j in sans if (auj - dt.date.fromisoformat(j)).days > 30]
    faits = 0
    for j in [x for x in a_faire if x in pubs]:   # du plus récent au plus ancien
        if faits and time.time() - DEBUT > BUDGET * 0.45:
            break
        r = telecharger(pubs[j])
        if r != "ok":
            av["erreurs"] = (av["erreurs"] + [f"{maintenant():%Y-%m-%d %H:%M} {j} : {r}"])[-20:]
            print(j, r); break
        out, tot = resumer(TRAVAIL + "/x", j, fin=fin)
        shutil.rmtree(TRAVAIL, ignore_errors=True)
        # 21/12/2026 : début 2023, ADSB.lol avait moins de récepteurs (≈ 10 000 à 20 000 vols par jour) et certaines journées
        # publiées sont incomplètes : au lieu de les retélécharger à chaque passage sans fin, on les garde au 2e essai,
        # marquées « partielle » (mieux qu'un trou), si elles ont au moins 2 000 vols.
        seuil = 8000 if j < "2024-01-01" else 20000
        if tot["vols"] < seuil:
            ess = av.setdefault("essais_faibles", {}); ess[j] = ess.get(j, 0) + 1
            if tot["vols"] < 2000 and ess[j] >= 5:
                ab[j] = f"{tot['vols']} vols après {ess[j]} essais ({maintenant():%Y-%m-%d})"
                print(j, "journée abandonnée :", ab[j]); continue
            if ess[j] < 2 or tot["vols"] < 2000:
                av["erreurs"] = (av["erreurs"] + [f"{maintenant():%Y-%m-%d %H:%M} {j} : seulement {tot['vols']} vols, journée mise de côté (essai {ess[j]})"])[-20:]
                print(j, "journée incomplète :", tot); continue
            tot["partielle"] = True
            print(j, "journée incomplète gardée (2e essai) :", tot)
        shutil.rmtree(f"jours/{j}", ignore_errors=True)
        for pref, contenu in out.items():
            ecrire_json(f"jours/{j}/{pref}.json.gz", contenu, gz=True)
        tot["indicatifs"] = ecrire_index(j, out)
        av["jours"][j] = dict(tot, fait=f"{maintenant():%Y-%m-%d %H:%M}")
        faits += 1
        print(j, tot)
    av["jours"] = dict(sorted(av["jours"].items(), reverse=True))
    taille = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk("jours") for f in fs) if os.path.isdir("jours") else 0
    av["taille_mo"] = round(taille / 1024 ** 2, 1)
    av["restants"] = len([j for j in miens if j not in av["jours"] and j not in ab and j not in av.get("trous_source", [])])
    av["maj"] = f"{maintenant():%Y-%m-%d %H:%M} UTC"
    dern = av.get("historique_remis_a_zero", "2000-01-01")
    if faits and not archive and (auj - dt.date.fromisoformat(dern[:10])).days >= 7:
        av["historique_remis_a_zero"] = auj.isoformat()
        open("/tmp/orphelin", "w").close()
        print("Historique git remis à zéro cette fois-ci (une fois par semaine)")
    ecrire_json("avancement.json", av)
    if faits and any(j in pubs and j not in av["jours"] and j not in ab for j in miens):
        open("/tmp/encore", "w").close()
        print("Encore du travail : passage suivant demandé")


if __name__ == "__main__":
    main()
