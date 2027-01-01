#!/usr/bin/env python3
"""Cotes & Routes : index plein texte léger de la recherche universelle (15/12/2026, demande de Pablo du 14/12).
Lit les grandes fiches encyclopédiques (data/fiches-wp/fNN.json), les questions-réponses (data/faq/) et les titres
de l'actualité des deux derniers mois (data/actualite/, flux RSS officiels) ; écrit data/recherche/mots.json.gz :
  docs : [[genre, titre, clé]]  (genre : aeroport, compagnie, avion, accident, constructeur, faq)
  mots : {mot normalisé: « écarts en base 36 »}  (mots de 4 lettres et plus, sans accents)
  freq : mots trop courants pour trier (boeing, aeroport…), ignorés
  voc  : {mot: nombre}  vocabulaire des titres de l'actualité (pour corriger les fautes de frappe)
Le site (design/site-v65.js) le charge à la première recherche, tolère les fautes de frappe et les accents.
Relancé chaque jour par .github/workflows/index-recherche.yml."""
import collections, datetime, glob, gzip, json, os, re, sys, unicodedata, urllib.request

VIDES = set("""avec dans pour plus sont mais elle elles leur leurs cette ces cet comme aussi entre apres avant depuis lors
dont tres tout tous toute toutes fait faire etre avoir sous vers chez quand quel quelle quels quelles comment pourquoi
combien autre autres ainsi alors encore deja selon sans sera seront etait etaient avait avaient avoir peut peuvent doit
deux trois quatre cinq premier premiere ans annee annees nombre partie notamment environ plusieurs celui celle ceux
from with that this were have their which also about""".split())
MAX_DF = 900   # un mot présent dans plus de documents n'aide pas à trier


def norm(t):
    t = unicodedata.normalize("NFD", str(t).lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", " ", t)


def mots(t):
    # mots de 4 lettres et plus ; années ; codes avec chiffres dès 3 caractères (777, A380, 737)
    return {w for w in norm(t).split() if (len(w) >= 4 or len(w) == 3 and any(c.isdigit() for c in w)) and w not in VIDES
            and not (w.isdigit() and len(w) > 4)}


def extrait(t, n=180):
    """01/01/2027 : début du texte (≈ 180 caractères, coupé à un mot) montré sous chaque résultat de la recherche plein texte."""
    t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>|\[\d+\]|\*\*|__|^#+ ", " ", str(t or ""))).strip()
    if len(t) <= n:
        return t
    c = t[:n].rsplit(" ", 1)[0].rstrip(",;:( ")
    return c + " …"


def ecrire_extraits(racine, extr):
    """data/recherche/extraits.json.gz : [[titre, extrait]] dans l'ordre des documents de mots.json.gz ; le site (site-v86)
    ne montre un extrait que si le titre correspond (aucun décalage possible si un seul des deux fichiers est à jour)."""
    cible = os.path.join(racine, "data/recherche/extraits.json.gz")
    try:
        if json.loads(gzip.decompress(open(cible, "rb").read())).get("x") == extr:
            print("Extraits inchangés"); return
    except Exception:
        pass
    b = json.dumps({"maj": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M"), "x": extr,
                    "source": "Début des fiches encyclopédiques (Wikipédia, CC BY-SA) et des questions-réponses du site"},
                   ensure_ascii=False, separators=(",", ":")).encode()
    open(cible, "wb").write(gzip.compress(b, 9, mtime=0))
    print(f"Extraits : {len(extr)} ; {len(b)//1024} Ko → {len(gzip.compress(b, 9))//1024} Ko compressé")


def main(racine="."):
    docs, post, extr = [], collections.defaultdict(list), []
    def ajout(genre, titre, cle, texte, poids_titre=True, debut=""):
        i = len(docs); docs.append([genre, titre, cle]); extr.append([titre, extrait(debut or texte)])
        for w in mots(texte) | mots(titre):
            post[w].append(i)
    for f in sorted(glob.glob(os.path.join(racine, "data/fiches-wp/f*.json"))):
        for k, v in json.load(open(f, encoding="utf-8")).items():
            if not v.get("x"):
                continue  # fiche sans texte (avions militaires écartés)
            ajout(v.get("c") or "fiche", v["t"], v["t"], v["x"][:3000], debut=v["x"])
    I = json.load(open(os.path.join(racine, "data/faq/index.json"), encoding="utf-8"))
    V = json.load(open(os.path.join(racine, "data/faq/verifiees.json"), encoding="utf-8"))
    rep = {}
    for f in glob.glob(os.path.join(racine, "data/faq/0*.json")):
        rep.update(json.load(open(f, encoding="utf-8")).get("reponses", {}))
    for n, q in I["questions"]:
        if str(n) in V.get("rejetees", {}):
            continue
        r = V.get("corrigees", {}).get(str(n)) or (rep.get(str(n)) or [""])[0]
        ajout("faq", q, n, q + " " + r, debut=r)
    voc = collections.Counter()
    m = datetime.date.today().replace(day=1)
    for mois in (m, (m - datetime.timedelta(days=1)).replace(day=1)):
        try:
            # actualité des flux RSS officiels, rangée dans ce dépôt (data/actualite/AAAA/MM.json, robot actualite-flux.yml)
            f = os.path.join(racine, f"data/actualite/{mois:%Y}/{mois:%m}.json")
            if not os.path.exists(f):
                continue
            with open(f, encoding="utf-8") as x:
                for it in json.load(x).get("items", []):
                    for w in mots(it.get("t", "")):
                        if not w.isdigit():
                            voc[w] += 1
        except Exception as e:
            print("actualité", mois, "illisible :", e)
    def b36(n):
        c = "0123456789abcdefghijklmnopqrstuvwxyz"; o = ""
        while True:
            o = c[n % 36] + o; n //= 36
            if not n: return o
    # numéros de documents croissants, écrits en écarts successifs en base 36 : « 3,a,1 » = 3, 13, 14
    mots_ok = {w: ",".join(b36(b - a) for a, b in zip([0] + L[:-1], L)) for w, L in post.items() if len(L) <= MAX_DF}
    voc = {w: c for w, c in voc.items() if c >= 2 and w not in post}
    freq = sorted(w for w, L in post.items() if len(L) > MAX_DF)  # trop courants : ignorés par le site (ni cherchés, ni « corrigés »)
    out = {"maj": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M"), "docs": docs, "mots": mots_ok, "freq": freq, "voc": voc,
           "source": "Fiches encyclopédiques (Wikipédia, CC BY-SA), questions-réponses du site, titres de l'actualité"}
    os.makedirs(os.path.join(racine, "data/recherche"), exist_ok=True)
    ecrire_extraits(racine, extr)
    cible = os.path.join(racine, "data/recherche/mots.json.gz")
    try:  # rien de changé (hors date) : on ne réécrit pas (pas de Mo inutile dans l'historique du dépôt)
        old = json.loads(gzip.decompress(open(cible, "rb").read()))
        if all(old.get(k) == out[k] for k in ("docs", "mots", "freq")) and abs(len(old.get("voc", {})) - len(voc)) < 200:
            print("Index inchangé"); return
    except Exception:
        pass
    b = json.dumps(out, ensure_ascii=False, separators=(",", ":")).encode()
    open(os.path.join(racine, "data/recherche/mots.json.gz"), "wb").write(gzip.compress(b, 9, mtime=0))
    print(f"{len(docs)} documents, {len(mots_ok)} mots, {len(voc)} mots de l'actualité ; {len(b)//1024} Ko → {len(gzip.compress(b, 9))//1024} Ko compressé")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else ".")
