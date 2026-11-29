# Journal du chasseur d'erreurs

Tâche quotidienne : trouver les erreurs du site et les corriger à la source. Rotation des vérifications d'un jour à l'autre :
jeux (Playwright) · fiches d'avions · photos de « Devine l'avion » · grandes fiches Wikipédia · questions-réponses · accidents · recherche du site.
Le robot `.github/workflows/chasseur-erreurs.yml` (chaque nuit, sans IA) écrit son rapport dans `data/logs/chasseur-erreurs.json`.
Corrections d'accidents persistantes : `data/corrections-accidents.json` (appliqué par le robot des accidents).

## 2026-11-28 (premier passage)

**Vérifié** : 0 signalement de visiteur en attente ; pas d'issue « robot-testeur » ouverte ; 56 fiches d'avions (dimensions, dates de premier vol et de mise en service) ; quiz joué sur une copie locale (25 questions relues, 400 tirages contrôlés automatiquement) et défi des codes ; 15 questions-réponses ; 11 accidents récents (≥ 20 morts) ; 10 grandes fiches Wikipédia + balayage automatique des 7 500 ; 12 questions posées à la recherche du site.

**Erreurs corrigées**
- 737 MAX 7 et MAX 10 affichés « en certification » : certifiés par la FAA le 03/08/2026 et le 20/10/2026 (index.html, fiche Boeing 737).
- ATR 42-600S donné « en développement » : projet abandonné en 2025 (fiche ATR, fiche constructeur).
- Quiz : les questions « le plus… » (envergure, altitude, destinations, distance) pouvaient avoir deux bonnes réponses en cas d'égalité (ex. A320neo/A321neo 35,8 m) → choix aux valeurs toutes différentes (`uniq4`).
- Défi des codes : deux aéroports de la même ville (CDG/ORY…) pouvaient figurer parmi les choix → garde-fou dans design/site-v27.js.
- Accidents : 31 234 lignes TSB (Canada) dont le « type d'appareil » était un code numérique (11, 1, 9…) → robot corrigé et données nettoyées ; 1 775 lignes Wikidata dont la « cause » était un identifiant Q… → idem ; Jeju Air 2216 : 179 morts (et non 173) ; Azerbaijan Airlines 8243 : 38 morts (et non 35), immatriculation 4K-AZ65 (et non 4R-AZ65) ; collision de Washington datée du 29/01/2025 ; lignes militaires retirées (UH-60 de l'armée, bases aériennes, exploitants « Department of Defense », etc. : ~200 lignes).
- Grandes fiches : 93 fiches militaires encore publiées (MiG/bombardiers, AH-1 Cobra, Tigre, bases RAF/Navy…) → filtre du robot renforcé (première phrase, bases, `\bbombardier\b` qui ne marchait pas) et fiches vidées ; 23 renvois de notes « [1] » retirés.
- Recherche : ajout de 2 questions-réponses vérifiées (premier avion de ligne à réaction ; le BEA, à ne pas confondre avec British European Airways).

**Reste à faire**
- Photos de « Devine l'avion » non vérifiées (Wikipédia inaccessible depuis l'environnement du chasseur).
- Recherche : « Quel est l'aéroport le plus haut du monde ? » renvoie une réponse hors sujet (classement TriStar) ; « Qu'est-ce que le BEA ? » ouvre la fiche British European Airways.
- Annuaire : 38 aéroports affichent un code local (FAA, « MH-… ») comme code OACI (robot mise-a-jour.yml, > 19 Ko, à reprendre avec prudence).
- Robot de contrôle : étendre le contrôle des fiches d'avions aux modèles ajoutés par les scripts design/ (seules 56 fiches d'index.html sont lues).

## 2026-11-29

**Vérifié** : 0 signalement de visiteur ; pas d'issue « robot-testeur » ouverte ; rapport du robot de contrôle (15 alertes) ; 30 questions posées à la recherche du site (copie locale, Playwright) + les 23 questions du testeur (0 échec) ; 40 fiches d'avions ajoutées par blocs JSON (dimensions, masses, dates) ; 17 questions-réponses récentes (#280 à #296) ; 20 grands accidents (bilans, dates, immatriculations) + recherche automatique des doublons ; 10 grandes fiches tirées au hasard + balayage des 5 516 ; 9 rubriques ouvertes sans erreur de script.

**Erreurs corrigées**
- Recherche : « aéroport le plus haut du monde » répondait par un classement du Lockheed L-1011 TriStar (le « l » de « l'aéroport » pris pour le modèle) et « le plus au nord » par le Nord 262 → détection des modèles corrigée (index.html, detectAv) ; « quel avion vole le plus haut / le plus vite » et « … la plus grande autonomie » (qui renvoyait à l'aéroport de La Grande, Canada) répondent maintenant par les bons classements ; « Dash 8 Q400 » reconnu.
- Recherche : « Qu'est-ce que le BEA ? » ouvrait la fiche British European Airways → fiche vérifiée du BEA ajoutée (data/fiches.json) ; pour une question précise (envergure, code, accident…), la longue fiche Wikipédia passe désormais après la réponse chiffrée (design/recherche-plus.js).
- Annuaire : 38 aéroports affichaient un code local (« 4A2 », « MH-AUL »…) comme code OACI → affiché « pas de code OACI (code local …) » ; « plus longue piste de France » listait Bâle-Mulhouse deux fois (BSL et MLH) → doublons d'anciens codes exclus des classements ; MLH et TJX n'étaient pas d'« anciens codes » et XNB (gare routière de Dubaï) n'est pas un ancien code de DXB → robot aeroports-complement.yml et data/airports-plus.json corrigés.
- Accidents : 129 accidents comptés deux fois (ligne Wikidata + ligne NTSB à un jour d'écart : Swissair 111, TWA 800, Helios 522, Air Canada 797…) → nouveau script .github/fusion-accidents.py lancé après le robot des accidents ; 5 598 lignes TSB dont l'exploitant était un chiffre (« 2 », « 5 ») → effacé ; Ténérife 1977 compté trois fois (583 + 248 + 335) → une seule ligne, « KLM et Pan Am » ; MH17 : appareil « BUK M1 » (le missile !) → Boeing 777-200ER, Malaysia Airlines.
- Avions : Challenger 3500, masse maximale 17,6 t → 18,4 t (40 600 lb) ; fiche A350 : l'A350F a fait son premier vol le 29/09/2026.
- Grandes fiches : 66 fiches militaires encore publiées (V-22 Osprey, A-10, F-8 Crusader, CH-53E, E-8 JSTARS, B-17, Super Tucano, vol USAF IFO-21, téléphérique de Cavalese…) → vidées, retirées de l'index de recherche, filtre du robot renforcé (MIL3, vols de l'US Air Force) + liste data/fiches-exclues.json ; 2 776 fiches nettoyées des lignes parasites (« Voir la requête brute et les sources sur Wikidata », « Portail de… », « Édité le … Actualisé le … ») et des intertitres sans texte (robot corrigé aussi).
- Robot de contrôle : contrôle désormais les 240 avions (et plus 56), les doublons d'accidents, les exploitants chiffrés, les fiches militaires avec la règle du robot des fiches, les lignes parasites et l'index de recherche pointant vers des fiches vides ; aéro-clubs des bases américaines non signalés comme militaires.

**Reste à faire**
- Photos de « Devine l'avion » toujours non vérifiées (Wikimedia inaccessible depuis l'environnement du chasseur).
- 36 grandes fiches d'aéroports sont devenues très courtes après nettoyage (une phrase) ; le robot des fiches les écartera à la prochaine relecture (< 300 caractères).
- Recherche : « Qu'est-ce qu'un transpondeur 7700 ? » affiche d'abord la liste des urgences en cours (dont des codes 7500 probablement erronés) avant la définition.
- fiches-wikipedia.yml et accidents.yml dépassent 19 Ko (20,4 et 19,4 Ko).
