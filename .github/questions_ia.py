#!/usr/bin/env python3
"""Robot Questions-réponses (clé API de Pablo, accord écrit du 02/12/2026, jusqu'au 11/01/2027).

Chaque nuit :
 1. traite d'abord les questions de visiteurs restées sans réponse (data/logs/ia-a-verifier.json) ;
 2. puis fait proposer par Claude Haiku des questions grand public nouvelles, rubrique par rubrique ;
 3. pour chaque question, va chercher 3 articles de Wikipédia en français (gratuit) et demande à Claude
    de répondre UNIQUEMENT à partir de ces textes, ou de dire qu'il ne peut pas.
Les réponses sont ajoutées à la banque data/faq/ avec la source, marquées « pas encore vérifiée » sur le site.
Garde-fous : pas de militaire ni de drones, pas de doublon, plafond de dépense cumulée, arrêt le 11/01/2027.

Sans le secret ANTHROPIC_API_KEY, le robot ne fait rien.
"""
import json, os, re, sys, time, glob, datetime, unicodedata, urllib.request, urllib.parse

API = "https://api.anthropic.com/v1/messages"
MODELE = os.environ.get("QR_MODELE") or "claude-haiku-5-5"
MAX_REP = int(os.environ.get("MAX_QR") or 50)          # réponses par nuit
PLAFOND = float(os.environ.get("QR_PLAFOND") or 6.0)   # dépense cumulée maximale de ce robot, en dollars
PAR_NUIT = float(os.environ.get("QR_NUIT") or 0.20)    # dépense maximale par nuit, en dollars
FIN = os.environ.get("QR_FIN") or "2027-01-11"
PRIX_IN, PRIX_OUT = 1.0, 5.0                            # $ par million de jetons (estimation prudente Haiku)
D = "data/faq"
JOURNAL = os.environ.get("QR_JOURNAL") or "data/logs/questions-ia.json"
UA = {"User-Agent": "robot-cotes-et-routes (https://pablopacaut17-sudo.github.io/cotes-et-routes/)"}
INTERDIT = re.compile(r"militaire|drone|missile|avion de chasse|avions de chasse|avion de combat|avions de combat|"
                      r"bombardement|armée de l.air|air force|guerre|frappe aérienne|chasseur-bombardier", re.I)
RUBRIQUES = {
    "comprendre": "comment vole un avion (aérodynamique expliquée simplement)",
    "technologies": "les technologies des avions de ligne", "moteurs": "les moteurs d'avion",
    "securite": "la sécurité aérienne", "enquetes": "les enquêtes sur les accidents d'avion",
    "accidents-marquants": "les accidents d'avions de ligne qui ont fait évoluer la sécurité",
    "controle-aerien": "le contrôle aérien", "meteo-aero": "la météo et l'aviation",
    "passagers": "les questions pratiques des passagers en avion", "vieavion": "la vie à bord d'un avion de ligne",
    "environnement": "l'aviation et l'environnement", "metiers": "les métiers de l'aviation civile",
    "helicopteres": "les hélicoptères civils", "organismes": "les organismes de l'aviation civile (OACI, AESA, DGAC…)",
    "aeroports": "le fonctionnement des aéroports", "aeroports-remarquables": "les aéroports remarquables du monde",
    "cargo": "le fret aérien", "ailes": "les ailes et les gouvernes", "records": "les records de l'aviation civile",
    "airbus": "Airbus et ses avions", "constructeurs": "les constructeurs d'avions civils",
    "compagnies": "les compagnies aériennes", "lexique": "le vocabulaire de l'aviation",
    "metar": "les messages météo METAR et TAF", "navigation": "la navigation aérienne",
    "pionniers": "les pionniers de l'aviation", "avions-legende": "les avions de ligne de légende",
    "aviation-loisir": "l'aviation de loisir (aéroclubs, ULM, planeur)", "ballons": "les ballons et dirigeables",
    "histoire": "l'histoire de l'aviation civile", "musees": "les musées de l'aviation",
    "economie": "l'économie du transport aérien", "ciel": "observer les avions dans le ciel",
    "immat": "les immatriculations des avions", "spots": "le spotting (photographier les avions)",
    "trafic": "le trafic aérien mondial", "industrie": "l'industrie aéronautique civile",
    "lignes": "les lignes aériennes", "tourisme": "le tourisme aérien", "meetings": "les meetings aériens civils",
    "cimetieres": "les cimetières d'avions", "pilotes": "devenir pilote de ligne",
    "bagages": "les bagages en avion", "droits-passagers": "les droits des passagers aériens",
    "sante-vol": "voyager en avion et la santé (décalage horaire, pression, oreilles)",
}
INTERDIT_REP = re.compile(r"\bdrones?\b|missiles?|avions? de (?:chasse|combat)|bombardement|armée de l.air", re.I)
CONSIGNE_Q = ("Tu prépares la rubrique questions-réponses d'un site grand public sur l'aviation CIVILE (jamais militaire, jamais de drones). "
              "Propose des questions que se posent vraiment les passionnés et les passagers, précises, variées, en français, "
              "auxquelles un article de Wikipédia en français peut répondre. Pour chacune, donne le titre exact de l'article de Wikipédia en français "
              "le plus utile. Réponds UNIQUEMENT avec un tableau JSON, sans texte autour : "
              '[{"q": "question ?", "article": "Titre exact"}, …]')
CONSIGNE_T = ("Tu prépares la rubrique questions-réponses d'un site grand public sur l'aviation CIVILE (jamais militaire, jamais de drones). "
              "Propose des titres EXACTS d'articles de Wikipédia en français, riches et intéressants pour des passionnés ou des passagers. "
              "Réponds UNIQUEMENT avec un tableau JSON de chaînes (les titres), sans texte autour.")
CONSIGNE_A = ("Tu rédiges des questions-réponses pour un site francophone grand public sur l'aviation civile. Règle absolue : tu utilises "
              "UNIQUEMENT le texte de Wikipédia fourni ; aucun chiffre, date, nom ou fait qui n'y figure pas. Écris 3 questions que se "
              "poseraient vraiment des passionnés ou des passagers, précises et variées, dont la réponse se trouve dans le texte. "
              "Chaque réponse : claire, accessible, 60 à 160 mots, phrases complètes, listes « - » permises, gras **…** pour 1 ou 2 notions clés, "
              "sans « Selon Wikipédia ». Rien de militaire ni sur les drones. Si le texte ne s'y prête pas, renvoie []. "
              'Réponds UNIQUEMENT avec un tableau JSON : [{"q": "question ?", "reponse": "…"}, …]')
CONSIGNE_R = ("Tu rédiges une réponse pour un site francophone sur l'aviation civile. Règle absolue : tu utilises UNIQUEMENT les textes "
              "de Wikipédia fournis ; tu n'ajoutes aucun chiffre, date, nom ou fait qui n'y figure pas. Si ces textes ne permettent pas "
              "de répondre correctement à la question, tu le dis ; s'ils permettent d'y répondre en grande partie, tu réponds avec ce qu'ils disent. Style : clair, précis, accessible, 60 à 180 mots, phrases complètes, "
              "listes à puces « - » permises, gras **…** pour 1 ou 2 notions clés. Pas d'introduction du type « Selon Wikipédia ». "
              'Réponds UNIQUEMENT avec un objet JSON : {"possible": true|false, "reponse": "…", "articles_utilises": ["titre exact", …]}')


def norm(s):
    s = unicodedata.normalize("NFD", str(s).lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


VIDES = set("le la les l un une des de du d et ou a au aux en dans sur pour par avec est sont ce que qui quoi quel quelle quels "
            "quelles comment pourquoi combien quand il elle on se sa son ses leur plus il y t qu c est-ce est ce".split())


def mots(q):
    return {m for m in norm(q).split() if m not in VIDES and len(m) > 1}


def doublon(q, connus):
    m = mots(q)
    if not m:
        return True
    for k in connus:
        if k and len(m & k) / max(len(m | k), 1) >= 0.7:
            return True
    return False


def lire(p, defaut):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return defaut


def ecrire(p, d, compact=True):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, **({"separators": (",", ":")} if compact else {"indent": 1}))


def get_json(url, timeout=30):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return json.load(r)


def wikipedia(q, article=None, un=False):
    """Jusqu'à 3 articles de Wikipédia en français : l'article proposé, puis une recherche par mots-clés."""
    base = "https://fr.wikipedia.org/w/api.php?format=json&action=query"
    titres = [article] if article else []
    try:
        for cherche in () if un else (" ".join(sorted(mots(q), key=len, reverse=True)[:4]), " ".join(sorted(mots(q), key=len, reverse=True)[:2])):
            if len(titres) >= 3 or not cherche:
                break
            s = get_json(base + "&list=search&srlimit=3&srsearch=" + urllib.parse.quote(cherche))
            titres += [x["title"] for x in s.get("query", {}).get("search", []) if x["title"] not in titres]
        titres = titres[:3]
        if not titres:
            return []
        arts = []
        for t in titres:  # un article à la fois : Wikipédia ne renvoie le texte complet que d'une page par demande
            e = get_json(base + "&prop=extracts&explaintext=1&exchars=9000&redirects=1&titles=" + urllib.parse.quote(t))
            for p in e.get("query", {}).get("pages", {}).values():
                if p.get("extract") and p["title"] not in [a["titre"] for a in arts]:
                    arts.append({"titre": p["title"], "url": "https://fr.wikipedia.org/wiki/" + urllib.parse.quote(p["title"].replace(" ", "_")),
                                 "texte": p["extract"][:(9000 if article and p["title"] == article else 5000)]})
        return arts
    except Exception as ex:
        print("Wikipédia :", ex)
        STATS["wiki_erreur"] += 1
        return []


STATS = {"questions_proposees": 0, "trop_courtes": 0, "militaire": 0, "doublons": 0, "sans_article": 0, "impossibles": 0, "illisibles": 0, "wiki_erreur": 0}


class Claude:
    def __init__(self, cle):
        self.cle, self.jin, self.jout, self.echecs = cle, 0, 0, 0

    def cout(self):
        return (self.jin * PRIX_IN + self.jout * PRIX_OUT) / 1e6

    def __call__(self, systeme, texte, max_tokens=1500):
        corps = json.dumps({"model": MODELE, "max_tokens": max_tokens, "system": systeme,
                            "messages": [{"role": "user", "content": texte}]}).encode()
        for essai in range(4):
            try:
                req = urllib.request.Request(API, data=corps, headers={"x-api-key": self.cle, "anthropic-version": "2023-06-01",
                                                                       "content-type": "application/json"})
                with urllib.request.urlopen(req, timeout=120) as r:
                    rep = json.load(r)
                u = rep.get("usage", {})
                self.jin += u.get("input_tokens", 0)
                self.jout += u.get("output_tokens", 0)
                t = "".join(b.get("text", "") for b in rep.get("content", []) if b.get("type") == "text").strip()
                t = re.sub(r"^```(?:json)?|```$", "", t).strip()
                try:
                    return json.loads(t)
                except ValueError:
                    m = re.search(r"(\[.*\]|\{.*\})", t, re.S)
                    try:
                        return json.loads(m.group(1)) if m else None
                    except ValueError:
                        # liste coupée en cours de route : on garde les questions complètes
                        bouts = re.findall(r'\{\s*"q"\s*:\s*"((?:[^"\\]|\\.)*)"\s*,\s*"article"\s*:\s*"((?:[^"\\]|\\.)*)"\s*\}', t)
                        if bouts:
                            return [{"q": json.loads('"' + a + '"'), "article": json.loads('"' + b + '"')} for a, b in bouts]
                        self.echecs += 1
                        print("Réponse illisible (", rep.get("stop_reason"), ") :", t[:300].replace("\n", " "), "…", t[-150:].replace("\n", " "))
                        return None
            except urllib.error.HTTPError as ex:
                if ex.code in (400, 401, 403, 404):
                    try:  # message de l'API (ex. crédits épuisés, modèle inconnu) pour savoir quoi faire
                        msg = ex.read().decode("utf-8", "replace")[:400]
                        print("Erreur API", ex.code, ":", msg)
                    except Exception:
                        msg = ""
                    if "credit balance" in msg:  # crédits API épuisés : arrêt propre, rien n'est cassé, on attend une recharge
                        print("Crédits API épuisés : pas de nouvelles questions-réponses tant qu'ils ne sont pas rechargés.")
                        sys.exit(0)
                    raise
                time.sleep(20 * (essai + 1))
            except (json.JSONDecodeError, ValueError):
                return None
            except Exception:
                time.sleep(20 * (essai + 1))
        return None


def appliquer(fichier):
    """Ajoute les nouvelles questions-réponses à la banque telle qu'elle est maintenant sur le disque."""
    N = lire(fichier, {})
    nouvelles, aujourd = N.get("nouvelles", []), N.get("date")
    E = lire("data/logs/ia-a-verifier.json", {})
    if E:  # fusion : on retire les questions de visiteurs traitées, on garde celles arrivées depuis
        cle = lambda x: (x.get("slug", ""), x.get("q"), x.get("d"))
        traites = E.setdefault("sans_reponse_traites", [])
        deja = {tuple(t) for t in traites}
        for t in N.get("traites", []):
            if tuple(t) not in deja:
                traites.append(t); deja.add(tuple(t))
        essais = {cle(x): x.get("essais_robot", 0) for x in N.get("sans_reponse", [])}
        E["sans_reponse"] = [dict(x, essais_robot=max(x.get("essais_robot", 0), essais.get(cle(x), 0))) if essais.get(cle(x)) else x
                             for x in E.get("sans_reponse", []) if cle(x) not in deja]
        ecrire("data/logs/ia-a-verifier.json", E, compact=False)
    if not nouvelles:
        return
    I = lire(D + "/index.json", None)
    taille = I.get("taille", 500)
    connus = [mots(q) for _, q in I["questions"]]
    prochain = max(n for n, _ in I["questions"]) + 1
    parts = {}
    for q, rep, rub in nouvelles:
        if doublon(q, connus):
            continue
        connus.append(mots(q))
        n = prochain; prochain += 1
        I["questions"].append([n, q])
        p = f"{D}/{n // taille:04d}.json"
        if p not in parts:
            parts[p] = lire(p, {"reponses": {}})
        parts[p]["reponses"][str(n)] = [rep, aujourd]
    for p, d in parts.items():
        ecrire(p, d)
    I["maj"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d %H:%M")
    ecrire(D + "/index.json", I)


def main():
    if len(sys.argv) > 2 and sys.argv[1] == "--appliquer":
        appliquer(sys.argv[2]); return
    cle = (os.environ.get("ANTHROPIC_API_KEY") or "").strip().strip('"').strip("'")
    J = lire(JOURNAL, {"depense_cumulee": 0.0, "nuits": [], "rubrique_suivante": 0})
    aujourd = datetime.date.today().isoformat()
    if not cle:
        print("Secret ANTHROPIC_API_KEY absent : robot inactif."); return
    if aujourd >= FIN and not os.environ.get("QR_PROLONGE"):
        print("Période autorisée terminée (", FIN, ") : robot à l'arrêt."); return
    reste = PLAFOND - J.get("depense_cumulee", 0)
    deja_jour = sum(x.get("cout_estime", 0) for x in J.get("nuits", []) if x.get("date") == aujourd)
    if deja_jour >= PAR_NUIT - 0.01:
        print("Budget du jour déjà utilisé :", round(deja_jour, 4), "$"); return
    reste = min(reste, PAR_NUIT - deja_jour)
    if reste <= 0.05:
        print("Plafond de dépense atteint :", J["depense_cumulee"], "$"); return

    I = lire(D + "/index.json", None)
    if not I or "questions" not in I:
        print("Banque de questions illisible : arrêt."); sys.exit(1)
    taille = I.get("taille", 500)
    connus = [mots(q) for _, q in I["questions"]]
    ia = Claude(cle)
    nouvelles = []  # [question, réponse, rubrique ou None]

    def repondre(q, rub, article=None):
        if INTERDIT.search(q) or doublon(q, connus):
            STATS["doublons"] += 1
            return False
        arts = wikipedia(q, article)
        if not arts:
            STATS["sans_article"] += 1
            return False
        r = ia(CONSIGNE_R, "Question : " + q + "\n\nTextes de Wikipédia :\n" +
               "\n\n".join(f"### {a['titre']}\n{a['texte']}" for a in arts), 2000)
        if not r:
            STATS["illisibles"] += 1
            return False
        if not r.get("possible"):
            STATS["impossibles"] += 1
            return False
        if len(r.get("reponse", "")) < 120:
            STATS["trop_courtes"] += 1
            return False
        if INTERDIT_REP.search(r.get("reponse", "")):
            STATS["militaire"] += 1
            return False
        util = [a for a in arts if a["titre"] in (r.get("articles_utilises") or [])] or arts[:1]
        src = "Source : Wikipédia, " + " ; ".join(f"« {a['titre']} » ({a['url']})" for a in util)
        nouvelles.append([q.strip(), r["reponse"].strip() + "\n\n" + src + " — réponse rédigée par IA à partir de ces articles.", rub])
        connus.append(mots(q))
        return True

    # 1. Questions de visiteurs restées sans réponse
    E = lire("data/logs/ia-a-verifier.json", {})
    for x in list(E.get("sans_reponse", []))[:20]:
        if ia.cout() > min(reste, PAR_NUIT) or len(nouvelles) >= MAX_REP:
            break
        if x.get("essais_robot", 0) >= 2:
            continue
        if repondre(x.get("q", ""), None):
            E["sans_reponse"].remove(x)
            E.setdefault("sans_reponse_traites", []).append([x.get("slug", ""), x["q"], x.get("d")])
        else:
            x["essais_robot"] = x.get("essais_robot", 0) + 1
    nb_visiteurs = len(nouvelles)

    # 2. Nouvelles questions-réponses tirées d'articles de Wikipédia, rubrique par rubrique (rotation d'une nuit sur l'autre)
    cles = list(RUBRIQUES)
    i = J.get("rubrique_suivante", 0) % len(cles)
    faits = set(J.get("articles_faits", []))
    tours = 0

    def budget_ok():
        return len(nouvelles) < MAX_REP and ia.cout() < min(reste, PAR_NUIT) and ia.echecs < 3

    while budget_ok() and tours < len(cles):
        rub = cles[i]; i = (i + 1) % len(cles); tours += 1
        deja = [t for t in J.get("articles_faits", []) if t][-80:]
        titres = ia(CONSIGNE_T, f"Rubrique : {RUBRIQUES[rub]}.\nPropose 10 titres d'articles, autres que : " + (" ; ".join(deja) or "(aucun)"), 1500) or []
        for t in titres if isinstance(titres, list) else []:
            if not budget_ok():
                break
            if not isinstance(t, str) or t in faits or INTERDIT.search(t):
                continue
            arts = wikipedia(t, t, un=True) or wikipedia(t)[:1]
            faits.add(t)
            if not arts or arts[0]["titre"] in faits - {t}:
                STATS["sans_article"] += 1
                continue
            a = arts[0]; faits.add(a["titre"])
            J.setdefault("articles_faits", []).append(a["titre"])
            lot = ia(CONSIGNE_A, f"Article « {a['titre']} » :\n{a['texte']}", 3000) or []
            for x in lot if isinstance(lot, list) else []:
                q, rep = (x.get("q", ""), x.get("reponse", "")) if isinstance(x, dict) else ("", "")
                STATS["questions_proposees"] += 1
                if not (12 < len(q) < 200) or INTERDIT.search(q) or doublon(q, connus):
                    STATS["doublons"] += 1; continue
                if len(rep) < 120:
                    STATS["trop_courtes"] += 1; continue
                if INTERDIT_REP.search(rep):
                    STATS["militaire"] += 1; continue
                nouvelles.append([q.strip(), rep.strip() + f"\n\nSource : Wikipédia, « {a['titre']} » ({a['url']}) — réponse rédigée par IA à partir de cet article.", rub])
                connus.append(mots(q))
    J["articles_faits"] = J.get("articles_faits", [])[-3000:]
    J["rubrique_suivante"] = i

    # 3. Enregistrement dans la banque (aussi gardé à part pour le réappliquer si l'envoi entre en conflit)
    ecrire("/tmp/qr-nouvelles.json", {"nouvelles": nouvelles, "date": aujourd,
                                      "sans_reponse": E.get("sans_reponse", []), "traites": E.get("sans_reponse_traites", [])})
    appliquer("/tmp/qr-nouvelles.json")
    c = round(ia.cout(), 4)
    J["depense_cumulee"] = round(J.get("depense_cumulee", 0) + c, 4)
    J["nuits"] = (J.get("nuits", []) + [{"date": aujourd, "reponses": len(nouvelles), "dont_visiteurs": nb_visiteurs,
                                          "jetons_entree": ia.jin, "jetons_sortie": ia.jout, "cout_estime": c, "detail": STATS}])[-60:]
    J.update({"modele": MODELE, "plafond": PLAFOND, "fin": FIN, "maj": aujourd,
              "total_reponses": sum(x["reponses"] for x in J["nuits"])})
    ecrire(JOURNAL, J, compact=False)
    print(STATS)
    print(f"{len(nouvelles)} réponses ajoutées ({nb_visiteurs} de visiteurs) ; coût estimé {c} $ ; cumulé {J['depense_cumulee']} $ / {PLAFOND} $")


if __name__ == "__main__":
    main()
