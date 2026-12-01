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

## 2026-11-30

**Vérifié** : 0 signalement de visiteur ; issue « Robot testeur » n° 20 (1 échec : « accident Oiz 1985 ») ; rapport du robot de contrôle (2 alertes) ; 30 questions posées à la recherche du site (copie locale, Playwright) + testeur complet en local (23 questions fixes + 25 tirées au hasard : 48/48) ; « Devine l'avion » : générateur de questions rejoué sur les 229 avions du jeu (doublons de libellés, dates, catégories) ; 24 fiches d'avions ; 15 questions-réponses récentes (#297 à #311) ; 25 grands accidents (≥ 100 morts) ; 12 grandes fiches tirées au hasard ; 6 rubriques ouvertes sans nouvelle erreur de script.

**Erreurs corrigées**
- Recherche : « accident Oiz 1985 » (vol Iberia 610) renvoyait la réponse générale « L'avion est-il sûr ? » : les noms de lieu de 3 lettres étaient ignorés → même correction faite en parallèle par la tâche d'amélioration (design/recherche-plus.js), vérifiée par le chasseur (« vol Rio Paris 2009 » toujours juste).
- Recherche : « autonomie du Global 7500 » affichait la liste des avions en urgence (7500 pris pour le code transpondeur) et « Qu'est-ce qu'un transpondeur 7700 ? » ne donnait pas la définition → corrigé en parallèle par la tâche d'amélioration ; le chasseur a ajouté l'exception « Global 7500 / HTF7500 » (design/site-v25.js).
- Devine l'avion : la question « Dans quelle catégorie est cet avion ? » pouvait avoir deux bonnes réponses (un ATR 72 est aussi « Régional », un E190 aussi « Monocouloir », le Dreamlifter aussi « Gros porteur », le Concorde aussi « Monocouloir ») → catégories qui se recouvrent exclues des choix (design/site-v15.js).
- Accidents (data/corrections-accidents.json, fichiers de l'année et index) : Linate 2001 affichait l'immatriculation du Cessna (D-IEVX) pour le MD-87 de SAS (SE-DMA) et la ligne NTSB en double (114 morts) est retirée ; Air China 129 (2002) compté deux fois (129 et 138 morts) → 129 ; China Airlines 611 (2002) compté deux fois (225 et 206 morts : le NTSB ne comptait que les passagers) → 225, B-18255 ; Turkish Airlines 981 situé « aéroport de Paris-Orly » → forêt d'Ermenonville, DC-10-10 TC-JAV ; collision de Zagreb 1976 attribuée à British Airways seule → British Airways et Inex-Adria, Trident 3B et DC-9-32 ; Guangzhou 1990 → Xiamen Airlines et China Southern Airlines ; Iran Air Tours 962 sans exploitant → Iran Air Tours, Tu-154M.
- Avions : Global 8000, premier vol « 2024 » → 2025 (premier exemplaire de série).
- Grande fiche Saha Airlines : phrase fantaisiste (« Une rumeur dit qu'elle appartient au milliardaire Will Oast Saha ») et liste de flotte vide retirées ; accident de 2019 précisé.
- Robot de contrôle : « Air Force Academy, CO » (nom d'une ville du Colorado, avions civils enquêtés par le NTSB) n'est plus signalé comme militaire.

**Reste à faire**
- Photos de « Devine l'avion » toujours non vérifiées (Wikipédia et Wikimedia inaccessibles depuis l'environnement du chasseur).
- Lignes NTSB d'accidents à l'étranger : le nombre de morts ne compte parfois que les passagers (CI611 : 206 au lieu de 225), ce qui empêche la fusion avec la ligne Wikidata → à détecter dans le robot de contrôle.
- La fiche Saha Airlines sera relue sur Wikipédia par le robot des fiches dans 90 jours au plus : la phrase retirée peut revenir si l'article n'est pas corrigé.
- fiches-wikipedia.yml et accidents.yml dépassent toujours 19 Ko.

## 2026-12-01

**Vérifié** : 0 signalement de visiteur ; pas de nouvelle issue « Robot testeur » (n° 20 fermée) ; rapport du robot de contrôle (0 alerte) ; « Devine l'avion » joué sur une copie locale (36 questions sur les 3 niveaux) + familles des 229 avions du jeu ; 72 fiches d'avions d'affaires et d'hélicoptères (dimensions, autonomies, dates) ; 18 questions-réponses récentes (#312 à #329) ; 14 accidents de 40 à 99 morts + recherche automatique des doublons Wikidata/NTSB ; 10 grandes fiches tirées au hasard ; 12 questions posées à la recherche + testeur complet en local (50/50).

**Erreurs corrigées**
- Devine l'avion : la photo vient de l'article Wikipédia de la famille (737-700 et 737-800 partagent celle du « 737 Next Generation ») ; la question « Quel est cet avion ? » pouvait donc avoir deux bonnes réponses (737-700 / 737-800, A330-200 / A330-300…) et la photo montrer une autre version → question posée au niveau de la famille (« Boeing 737 », « Airbus A320 », « Bombardier CRJ »…), questions chiffrées posées seulement si toute la famille a la même réponse ; constructeurs qui se recouvrent (« Bombardier (Learjet) » / « Learjet », « Beechcraft » / « Beechcraft (Textron Aviation) ») jamais ensemble parmi les choix (design/site-v15.js).
- Accidents : 29 grands accidents encore comptés deux fois parce que le NTSB donnait un autre bilan (Cerritos 1986 compté trois fois : 82 + 67 + 67 ; LAPA 3142 : 63 et 80 ; Air France 422, SilkAir 185, Pan Am 759, Delta 191, AA587, Colgan 3407…) → 2e passe dans .github/fusion-accidents.py (bilans proches, exploitant compatible) ; Lockerbie 270 morts (et non 243) ; EgyptAir 990 : 217 (et non 216) ; Vietnam Airlines 815 : 65 (et non 64) ; LAPA 3142 : 65 morts (63 + 2 au sol), exploitant LAPA, LV-WRZ ; Air France 422 : 727-230Adv HC-BSU (et non HCBRI).
- Avions : Gulfstream G700, autonomie 13 890 → 14 353 km (7 750 nm depuis 2023) ; TBM 960 : 3 304 → 3 204 km (1 730 nm, Daher).
- Recherche : « Quand a eu lieu le premier vol du Concorde ? » affichait en tête la réponse sur les frères Wright → une question-réponse n'est plus mise en tête si un mot précis de la question (Concorde) n'y figure pas ; « Qu'est-ce que l'ATIS ? » affichait une liste d'aéroports → la question-réponse sur l'ATIS est trouvée (design/recherche-plus.js). Deux questions ajoutées à tests/questions.json.
- Grandes fiches : Ukraine International Airlines « dessert » l'Europe… alors que ses vols sont suspendus depuis février 2022, et phrase fausse « Seuls les vols militaires ont été maintenus » retirée ; « ont tous été tuées » (vol Widerøe 710).
- Robot de contrôle : son contrôle des doublons d'accidents utilise la nouvelle fusion (bilans différents).

**Reste à faire**
- Photos de « Devine l'avion » toujours non regardées une à une (Wikipédia et Wikimedia inaccessibles depuis l'environnement du chasseur) ; le risque « mauvaise version » est désormais neutralisé par les questions par famille.
- Ellen Church : nombre de passagers du premier vol (14) non confirmé ; recherche « Qui était Ellen Church ? » sans réponse (la question-réponse n° 327 n'est trouvée que par « première hôtesse »).
- Citation CJ4 Gen2 : autonomie affichée 3 714 km, le constructeur donne 2 165 nm (4 010 km) pour la Gen3 ; à confirmer pour la Gen2.
- Lignes TSB sans appareil ni exploitant (ex. 1976-01-01, 62 morts) : non fusionnables, à examiner.
- La grande fiche Ukraine International Airlines peut être réécrite par le robot des fiches à la prochaine relecture de Wikipédia.
