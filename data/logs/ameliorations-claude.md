# Journal des améliorations (tâches Claude)

## 27 novembre 2026 (session avec Pablo)
- Rattrapage de l'actualité étendu à 125 mois (juin 2016), deux passages par heure, couverture complète des années 2016-2024.
- Nouveau robot « Archive du trafic mondial (heure par heure) » (archive-trafic.yml) : garde chaque heure la photographie de tous les avions en vol déjà prise par « Avions du monde en direct » (aucun crédit OpenSky en plus), dans data/trafic/ (≈ 50 000 données par heure, ≈ 1,2 million par jour, ≈ 3,7 Mo par jour, plafond 400 Mo puis retrait des jours les plus anciens). Compté dans le compteur sous « Trafic mondial heure par heure (archive) ».
- FAIT : carte « Le trafic mondial heure par heure » (design/trafic.js) dans la rubrique « La journée en accéléré » ; l'archive est découpée en un fichier par heure (data/trafic/AAAA-MM-JJ/HH.json.gz, liste dans data/trafic/index.json).
- FAIT : recherche tolérante aux fautes dans la base des accidents (design/recherche-plus.js), avec l'index data/accidents-index.json.gz reconstruit chaque jour (index-accidents.yml, non compté par le compteur).
- Constat : les vols par aéroport (opensky.yml) sont limités par les crédits OpenSky (≈ 4 000 par jour, 68 aéroports sur 300 le 25 novembre), consommés aussi par les robots en direct. Ne pas augmenter la fréquence des robots OpenSky.
- Bouton « Demander à l'IA » (design/ia.js) branché sur le relais Cloudflare de Pablo ; réglages dans ia-consignes.json (plafond 40 questions par jour, à ne pas augmenter sans son accord).

## 28 novembre 2026 (visite quotidienne)
- Santé : registres-plus.yml lit désormais les CSV à très longs champs (erreur « field larger than field limit » du registre néerlandais).
- 15 questions-réponses vérifiées (6 sur les grands accidents : Linate, Haneda, Yemenia 626, Flash 604, Habsheim, MH17).
- Enrichissement (design/site-v39.js) : tableaux pour Airbus, METAR, navigation, environnement, avions de légende. Registre : data/logs/enrichissement-claude.json.

## 28 novembre 2026 (tâche « Amélioration », automatique)
- Questions des lecteurs : issue n° 6 (horaires Paris-CDG – Toronto) traitée ; question-réponse durable ajoutée (compagnies sans escale, distance, durée, décalage horaire, où trouver les horaires du moment), rubrique « lignes ».
- Réponses de l'IA : robot reponses-ia.yml lancé à la main (pas encore passé à 6 h 07) ; rien à vérifier pour l'instant (0 réponse, 0 question sans réponse, 0 signalement).
- Croissance : compteur 13 104 774 (27/11 08:09) → 15 428 353 (recompte du 28/11 matin), soit ≈ +2,3 millions en 24 h (objectif 1 million atteint).
- Réparation : le compteur rangeait chaque fichier des registres, des accidents et des flottes comme une source à part (2 485 « sources » nommées « 2 », « 2014 », « AIO »…). Regroupés (88 sources : « Registres officiels d’immatriculation » 1,74 M, « Base des accidents » 1,79 M, « Flottes des compagnies »), total inchangé.
- Fiches Wikipédia : filtre militaire renforcé (bases aériennes, Naval Air Station, Army Airfield ; hélicoptères d'attaque, bombardiers lourds, avions d'observation de l'Air Corps) ; 36 fiches seront retirées au prochain passage ; « passager » au singulier compte comme civil (Avro Lancastrian gardé).
- Recherche : tolérance aux fautes sur les noms (« boieng 777 », « Airbis A350 », « Embrear 190 », lettres inversées comprises), mots courants jamais pris pour une fiche (« avion » ouvrait la fiche de la compagnie L'Avion ; « cause » ouvrait un hélicoptère militaire), « accident du vol Rio Paris 2009 » renvoie la question-réponse vérifiée au lieu de la réponse générale sur la sécurité, villes reconnues malgré « (Roissy…) » ou « Toulouse/Blagnac ». 7 questions fixes ajoutées à tests/questions.json.
- Chantier du jour (feuille de route) : carte « les avions de la ligne » d'après les vols ADSB.lol (data/vols/lignes/), testée sur téléphone et ordinateur.
- À noter : le dépôt cotes-et-routes-vols n'est pas accessible à cette tâche (lecture GitHub refusée) ; le robot lignes-vols.yml et le testeur de questions n'avaient encore jamais tourné (premiers passages prévus à 7 h 41 et 8 h 04 UTC).

## 29 novembre 2026 (visite quotidienne)
- Santé : tous les robots au vert (aucun échec sur les 60 derniers passages), testeur 114/114. Sources en panne connues : CENIPA (Brésil, 403) et les 11 sociétés boursières hors Euronext (Nasdaq ne renvoie rien pour les certificats ADR) ; non testable depuis l’espace de travail de Claude, laissé en l’état.
- 15 questions-réponses vérifiées (6 sur les grands accidents : TWA 800, Air Algérie 5017, Air India 171 — enquête en cours, Air Transat 236, Turkish Airlines 981 à Ermenonville, Air France 358 à Toronto).
- Enrichissement (design/site-v40.js) : passagers (règlement 261/2004, objets permis), météo aéronautique (dangers, nuages), technologies (chronologie), sécurité (règles nées d’un accident), records (grandes premières). 22 rubriques sur 114 enrichies.

## 29 novembre 2026 (tâche « Amélioration », automatique)
- Questions des lecteurs : aucune issue « Question » ouverte.
- Réponses de l'IA : robot reponses-ia.yml relancé (passage de 7 h 02 aussi) : 0 réponse à vérifier, 0 question sans réponse, 0 signalement.
- Santé : 100 derniers passages de robots sans échec ; signalement « Robot testeur » n° 17 (12 accidents tirés au hasard) déjà corrigé (recherche-plus.js, « precise ») : 37/37 en local.
- Croissance : compteur 15 428 353 (28/11 matin) → 16 946 858 (29/11 01:57), soit ≈ +1,5 million en 18 h.
- Recherche : les 297 questions-réponses vérifiées (data/faq/) sont désormais trouvées par des mots-clés courts (« indemnisation retard vol », « remboursement vol annulé », « air sec cabine », « vitesse rotation turbine réacteur ») : synonymes et carte « Réponse vérifiée » en tête quand elle couvre tous les mots (recherche-plus.js). « remboursement » n'ouvre plus la Bourse (site-v25.js, \bbourse) ; les données (retards, Bourse…) passent sous une question-réponse qui répond déjà. Fiche aéroport : ville et pays sous le nom anglais (« Aguenar – Hadj Bey Akhamok Airport » → Tamanrasset, Algérie). Le robot testeur lit aussi la réponse des questions-réponses (#v30R). 6 questions fixes ajoutées.
- Réparation : sur téléphone, les réponses avec tableau (lignes Paris-Montréal, Eurostat) élargissaient la page à 920 px (défilement horizontal) ; les tableaux défilent maintenant dans leur cadre (finition.css).
- Chantiers du jour : registres supplémentaires examinés (G-INFO payant et protégé → écarté ; CASA sans licence publiée → en attente) ; question à voix haute (design/voix.js).

## 30 novembre 2026 (visite quotidienne)
- Santé : aucun robot en échec sur les 100 derniers passages, testeur 114/114. Sources en panne connues, laissées en l’état : CENIPA (Brésil, 403), 11 sociétés boursières hors Euronext, registres FR/CH/NL/AT/NZ (« aucun fichier exploitable », robot hebdomadaire), Eurocontrol ponctualité, DGCA Inde. Pannes passagères : flux AIN (404, relayé par Google Actualités), recherche Wikidata des cimetières d’avions (garde les données précédentes).
- 15 questions-réponses vérifiées (6 sur les grands accidents : United 232 à Sioux City, Eastern 401, British Airways 9, Qantas 32, Spanair 5022, Lion Air 610 et Ethiopian 302).
- Enrichissement (design/site-v41.js) : lexique (43 sigles), meetings et salons (16 grands rendez-vous), cimetières d’avions (13 sites civils, fin de vie d’un avion), culture (21 œuvres), spotting (12 spots célèbres). 27 rubriques sur 114 enrichies.

## 30 novembre 2026 (tâche « Amélioration », automatique)
- Questions des lecteurs : aucune issue « Question » ouverte. Réponses de l'IA : 0 à vérifier, 0 question sans réponse (journal du 29/11 ; le robot de 6 h 07 n'était pas encore passé).
- Santé : aucun échec de robot depuis le 25/11 ; testeur des pages 114/114 ; aucun signalement « Robot testeur » ouvert.
- Croissance : compteur 16 946 858 (29/11 01:57) → 21 120 512 (30/11 02:06), soit ≈ +4,17 millions en 24 h.
- Fiches Wikipédia (contrôle) : 19 fiches militaires passées à travers le filtre (incident de l'U-2, Chinook 2011, Il-76 ukrainien 2014, Zambian Air Force 319, Il-22, C-137, C-121, CL-41 Tutor, Camp Mackall…) ajoutées à data/fiches-exclues.json : retirées au prochain passage (13 h 11).
- Recherche : « NCE » ouvrait le Boeing 727-200 « AdvaNCEd » (codes courts = début de mot, index.html) ; « transpondeur 7700 » / « code 7700 » affichaient les urgences en direct au lieu de la définition (site-v25.js ; seuil des questions-réponses à 0,8 manqué d'un cheveu en virgule flottante, recherche-plus.js) ; « Saint Exupery aéropostale » ouvrait ASL Airlines (nouvelle fiche vérifiée « L'Aéropostale (1918-1933) », data/fiches.json) ; « aéroport saint exupéry » ouvrait Saint-Sébastien (alias vides « Aéroport de Saint » ignorés). Question-réponse ajoutée : pilotes d'un A380 (métiers). 5 questions fixes ajoutées.
- Chantier du jour : photo libre de l'avion par son immatriculation (Wikimedia Commons, avec crédit) sur la carte d'immatriculation.
- Signalement « Robot testeur » n° 20 (« accident Oiz 1985 », vol Iberia 610) : les noms de lieu de 3 lettres sont désormais cherchés dans la base des accidents quand l'année est donnée (recherche-plus.js) ; question fixe ajoutée.

## 1er décembre 2026 (visite quotidienne)
- Santé : aucun robot en échec sur les 100 derniers passages, testeur 114/114. Sources en panne connues, laissées en l’état : CENIPA (Brésil), 11 sociétés boursières hors Euronext, registres FR/CH/NL/AT/UK/AU, Eurocontrol ponctualité, DGCA Inde, CO2 Google, quotas ETS, Boeing. Pannes passagères : BITRE Australie (délai dépassé), flux Air & Cosmos (404, relayé par Google Actualités).
- 15 questions-réponses vérifiées (6 sur les grands accidents : American 191, Helios 522, Colgan 3407, Asiana 214, Air Florida 90, Alaska 261).
- Enrichissement (design/site-v42.js) : enquêtes (ce que 18 grandes enquêtes ont changé, étapes d’une enquête), dangers en vol (12 phénomènes, 4 éruptions), espace (13 jalons du vol habité et du tourisme spatial), aéroclubs (8 fédérations, 6 licences de loisir), ciel (12 repères d’observation). 32 rubriques sur 114 enrichies.
- Réparation : sur téléphone, le tableau du « Ciel en ce moment » (v21-tab) élargissait la page à près de 2 000 px ; il défile désormais dans son cadre.

## 1er décembre 2026 (tâche « Amélioration », automatique)
- Questions des lecteurs : aucune issue « Question » ouverte. Réponses de l'IA : robot reponses-ia.yml relancé à la main (pas encore passé à 6 h 07) : 0 réponse à vérifier, 0 question sans réponse, 0 signalement.
- Santé : aucun échec de robot depuis le 25/11 ; testeur des pages 114/114 ; aucun signalement « Robot testeur » ouvert.
- Croissance : compteur 21 120 512 (30/11 02:06) → 23 767 802 (01/12 02:53), soit ≈ +2,65 millions en 24 h.
- Réparation (valeurs fausses) : « piste la plus longue du monde » donnait Baidoa (6 086 m, erreur d'OurAirports) et Shire (5 340 m : périmètre d'une piste OpenStreetMap dessinée en contour fermé). Vérificateur des valeurs : longueur > 5 600 m retirée, pistes OSM en contour fermé retirées (8 valeurs) ; aeroports-complement.yml mesure désormais ces contours par leur plus grande diagonale.
- Recherche : fautes courantes corrigées avant la recherche (« crach », « acident », « aréoport », « boing »…) ; « passagers dans un Boeing 787 » n'ouvre plus l'aéroport Boeing Field ; « sièges ATR 72 » donne les places et non le siège social d'ATR ; « crash Rio Paris » → AF447 ; « 10000 mètres » = « 10 000 mètres » dans les questions-réponses. 2 questions-réponses vérifiées (qui a inventé l'avion ; compagnie la plus sûre). 6 questions fixes ajoutées.
- Fiches Wikipédia : 25 fiches militaires repérées (Kawasaki T-4, Gripen, Strikemaster, Pilatus PC-7, accidents de C-130 militaires…) ajoutées à data/fiches-exclues.json.
- Chantier du jour : lien à partager pour chaque réponse (#q=…) ; âge de l'avion examiné (déjà affiché quand un registre ouvert le donne).

## 2 décembre 2026 (tâche « Amélioration », automatique)
- Urgence : « Rattrapage de l’actualité (125 mois) » en échec au rapport du matin = dernier passage dans ce dépôt avant son déménagement vers cotes-et-routes-actualite (le robot tourne bien là-bas ; le rapport ignore déjà les robots supprimés). Rien à réparer.
- Erreur (issue n° 23, testeur) : la rubrique « actu » restait sur « Chargement… » car, la case « toute l’archive » étant cochée par défaut (v32), elle téléchargeait les 174 mois (plusieurs centaines de Mo). Le retour automatique du testeur avait remis l’adresse data/news/ (vide depuis le déménagement) : rubrique silencieusement vide. Corrigé : lecture dans cotes-et-routes-actualite rétablie, et sans mot-clé seul le mois choisi est chargé (index.html, site-v32.js). Testé : actu en 3 s, recherche « A321XLR » OK, 390 px sans défilement horizontal. Issue fermée.
- À surveiller : le retour automatique du testeur peut remettre une adresse de données périmée ; vérifier qu’une rubrique « réparée » par retour en arrière affiche bien des données.
- Enrichissement (design/site-v43.js, installé par installer-spotting.yml, robot 51) : « europe » (classement Eurostat des 404 aéroports, évolution sur un an et depuis 2019), « tourisme » (6 101 liaisons aéroport à aéroport Eurostat, noms de villes en français), « cargo » (fret aérien pays par pays, OACI/Banque mondiale). Données tenues à jour par les robots existants eurostat.yml et donnees-monde.yml (chaque semaine) : aucun travail manuel ensuite. 35 rubriques sur 114 enrichies.
- Questions-réponses : 10 nouvelles (faq-verifiees.yml), dont 3 grands accidents (American Airlines 587, British Midland 92 à Kegworth, Avianca 52) ; RAT, pneus à l’azote, catégories ILS, tonne-kilomètre, fret par pays, aéroport et liaison les plus fréquentés d’Europe. Aucune issue « Question », aucune réponse de l’IA à vérifier, aucun signalement.
- Chantier : « Questions sans réponse » vide aujourd’hui. Idée ajoutée au « Regard du passionné » : carte des liaisons européennes 2019 → aujourd’hui.
- Reste : Banque mondiale ne publie plus les arrivées de touristes après 2020 (ST.INT.ARVL) : ne pas s’en servir pour « tourisme ».


## 4 décembre 2026 (tâche « Amélioration », automatique)
- Urgences : aucune. Rapport du 03/12 et bilan du 04/12 : tous les robots en bonne santé, testeur 114/114, chasseur 0 erreur ; aucun signalement, aucune issue « Question », aucune réponse de l’IA à vérifier.
- Robot examiné : wikidata.yml – la requête des types d’avions dépasse le délai (504) chaque jour, d’où « types » vide. Service d’étiquettes retiré : toujours 504 au passage de contrôle (06:50). À reprendre : découper la requête (une par propriété) ou vérifier la propriété « code OACI » détectée. Le nombre d’exemplaires construits est désormais fourni par histoire-wikidata.yml.
- Robot créé : histoire-wikidata.yml (chaque lundi, Wikidata CC0) → data/calendrier-histoire.json : 1 064 dates au jour près (304 premiers vols d’avions de ligne, 300 créations de compagnies, 460 ouvertures d’aéroports) et 285 modèles avec leur nombre d’exemplaires construits ; militaire écarté (classe avion militaire, bases aériennes, mots-clés, fiches-exclues.json) ; garde l’ancien fichier si Wikidata répond mal. Testé sur GitHub.
- Enrichissement (design/site-v44.js, installé par installer-spotting.yml, robot 52) : « moteurs » (les 518 turboréacteurs certifiés de la base OACI des émissions, du plus puissant au plus petit : poussée, dilution, compression, carburant, NOx) ; « calendrier » (éphéméride « Ce jour-là dans l’aviation civile », à partir d’aujourd’hui, recherche par nom, année ou mois) ; « constructeurs » (exemplaires construits, modèle par modèle). Testé à 390 px et 1 280 px. 38 rubriques sur 114 enrichies.
- Questions-réponses : 10 nouvelles (faq-verifiees.yml), dont 3 grands accidents (LaMia 2933/Chapecoense, Air Moorea 1121, PSA 182) ; moteur le plus puissant, taux de compression, cycle LTO, base OACI des émissions, A320 devant le 737, premier vol du 737, unité de poussée.
- Chantier : « Questions sans réponse » vide ; « Grandes fiches » : 65 fiches militaires repérées par leur titre ajoutées à data/fiches-exclues.json. Idée ajoutée au « Regard du passionné » : encadré « Ce jour-là » sur l’accueil.
- Reste : fiches-wikipedia.yml fait 20,6 Ko (> 19 Ko) ; l’alléger puis y ajouter un filtre sur les titres (Mirage, F-16, KC-, « de l’armée de l’air »…) pour que ce tri se fasse tout seul. Dans data/calendrier-histoire.json, quelques constructeurs viennent mal de Wikidata (L-410 « Iekaterinbourg ») et le Beechcraft 18 compte ses versions militaires.
