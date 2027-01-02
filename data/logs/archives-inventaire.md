# Inventaire des archives (robots et fichiers de données)

Établi le 16/12/2026 (séance « Archives de tout », demande de Pablo du 15/12/2026 : « des archives sur absolument tout »).
Mesures : changements réels de chaque fichier dans main du 09/12 au 16/12/2026 (618 commits) ; taille compressée gzip.

**Méthode commune depuis le 16/12/2026 :** robot `archiveur.yml` (chaque heure, minute 56) → branche `archives` du dépôt, `<thème>/<nom>/AAAA/MM/AAAA-MM-JJ[-HH].json.gz`, seulement les versions qui ont changé. Consultation : rubrique **Archives** (#archives), bouton « 🗓️ Voir à une date passée » des rubriques, recherche (« bourse Air France le 3 décembre », « météo CDG archives »), lien `#archive=data/officiel/bourse.json@2026-12-16`.

Rythmes de l'archiveur : **heure** = une version par heure (vols en vol, urgences, statut FAA, météo spatiale) ; **3h/6h** = METAR, TAF (3 h), SIGMET, PIREP (6 h) ; **jour** = une version par jour au plus (< 30 Ko compressés) ; **semaine** = complet chaque semaine + résumé des changements chaque jour (30-100 Ko) ; **mois** = complet toutes les 4 semaines + résumé quotidien (> 100 Ko, fiches Wikipédia, historique mensuel).

## Bilan

- Fichiers de données (hors journaux des robots) : **3279**
- Avant le 16/12/2026 : **3045 écrasés à chaque passage** (dont ≈ 2 680 petites fiches de flottes et d'immatriculations qui changent rarement) (aucun historique lisible), 185 archivés en partie (série interne, Hugging Face dernière version, actualité), 49 déjà datés.
- Depuis le 16/12/2026 : **3237 suivis par l'archiveur** (dont 3041 des 3045 écrasés) ; les autres sont déjà datés et gardés (vols jour par jour → dépôts cotes-et-routes-vols*) ou des index recalculables (recherche, index des fiches et des accidents).
- Croissance estimée de la branche archives : **≈ 4.0 Mo par jour, ≈ 1.4 Go par an** sur la semaine très active du 9 au 16/12 (nombreuses retouches par les séances Claude) ; probablement 0,8 à 1 Go par an en rythme normal. Premier passage : ≈ 38 Mo.
- Contrôle de place : dépôt ≈ 1,65 Go aujourd'hui, plafond fixé 3,5 Go → marge ≈ 1,85 Go, soit environ 1,5 à 2 ans. Alerte à 1,5 Go dans la branche (tout passe au rythme hebdomadaire), arrêt des instantanés complets à 1,8 Go (résumés seulement). **Il faudra un dépôt dédié `cotes-et-routes-archives` avant mi-2028** (Pablo le crée ; noté dans la feuille de route).
- Données > 2 Mo par jour compressées : le trafic mondial heure par heure (data/trafic, ≈ 3 Mo/jour) → résumé quotidien (avions vus par heure) + une heure complète par semaine ; dépôt dédié nécessaire pour tout garder.

## Robots et fichiers qu’ils écrivent (repérés dans le code de chaque robot)

| Robot | Fréquence | Fichiers écrits (exemples) | Archivé avant ? | Archiveur | Ko/jour estimés |
|---|---|---|---|---|---|
| accidents.yml | chaque jour (1 h 37) | accidents/1902.json, accidents/1912.json, accidents/1913.json, accidents/1914.json … (+110) | non (114) | jour (69), mois (37), semaine (8) | 390 |
| ~~actualite-sync.yml~~ (supprimé le 21/12) | — | news/index.json (figé : totaux 2000-2026) | partiel (1) | mois (1) | 0 |
| actualite-flux.yml (21/12) | toutes les 2 h | actualite/AAAA/MM.json, actualite/index.json, actualite/etat.json | oui (mois datés, jamais effacés) | jour (thème Actualité) | 15 |
| aeroports-complement.yml | chaque semaine (1) | airports-plus.json | non (1) | semaine (1) | 6 |
| annuel.yml | le 3 du mois | annual/2019.json, annual/2020.json, annual/2021.json, annual/2022.json … (+4) | partiel (8) | jour (8) | 3 |
| archive-trafic.yml | chaque heure | trafic/2026-11-27/12.json.gz, trafic/2026-11-27/13.json.gz, trafic/2026-11-27/14.json.gz, trafic/2026-11-27/15.json.gz … (+161) | partiel (164), non (1) | résumé quotidien + 1 h complète le mercredi (164), jour (1) | 0 |
| archive.yml | chaque jour (9 h 30) | archive-config.json | non (1) | non (déjà daté ailleurs ou index recalculable) (1) | 0 |
| archiveur.yml | chaque heure | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| battement.yml | toutes les 30 min | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| bilan.yml | chaque jour (6 h 13) | counter.json, officiel/en-vol.json | partiel (2) | jour (1), heure (1) | 214 |
| bourse.yml | chaque jour (23 h 47), chaque jour (5 h 47) | officiel/bourse-complement.json, officiel/bourse.json | partiel (2) | jour (2) | 19 |
| bts.yml | le 12 du mois | bts.json | non (1) | jour (1) | 3 |
| caracteristiques-faa.yml | le 12 du mois | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| cartes-plus.yml | chaque semaine (5) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| chasseur-erreurs.yml | chaque heure | airports.json, faq/index.json, faq/verifiees.json, fiches-index.json.gz … (+2) | partiel (2), non (4) | mois (2), semaine (1), jour (2), non (déjà daté ailleurs ou index recalculable) (1) | 43 |
| co2.yml | le 1 du mois | co2cert.json | non (1) | jour (1) | 0 |
| compteur.yml | chaque heure | counter.json | partiel (1) | jour (1) | 2 |
| configurations.yml | chaque semaine (3) | configurations.json | non (1) | jour (1) | 1 |
| consignes-faa.yml | chaque semaine (2,5) | officiel/consignes-faa.json, officiel/consignes-faa/a220.json, officiel/consignes-faa/a300.json, officiel/consignes-faa/a310.json … (+29) | non (33) | jour (33) | 140 |
| controle-coherence.yml | chaque jour (3,9,15,21 h 52) | accidents-index.json.gz, airports-plus.json, airports.json, fleet.json … (+403) | non (404), partiel (3) | non (déjà daté ailleurs ou index recalculable) (1), semaine (3), mois (2), jour (401) | 366 |
| controle-explorateur.yml | chaque jour (1-23/4 h 41), toutes les 2 h | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| controle-fiches-avions.yml | chaque jour (9 h 37) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| controle-questions.yml | chaque jour (1-22/3 h 26) | accidents-index.json.gz, airports.json, routes.json | non (1), partiel (2) | non (déjà daté ailleurs ou index recalculable) (1), mois (2) | 34 |
| controle-vitesse.yml | chaque jour (6,18 h 34) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| difficultes-faa.yml | le 9 du mois | officiel/difficultes-faa.json, officiel/difficultes-faa/a220.json, officiel/difficultes-faa/a300.json, officiel/difficultes-faa/a310.json … (+29) | non (33) | jour (33) | 9 |
| direct-plus.yml | toutes les 30 min | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| donnees-monde.yml | chaque semaine (1) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| economie-plus.yml | chaque jour (22 h 7) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| enplanements-faa.yml | le 3 du mois | officiel/enplanements-faa.json | non (1) | mois (1) | 8 |
| eurocontrol-performance.yml | chaque semaine (2) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| eurostat.yml | chaque semaine (2) | airports.json, eurostat.json | partiel (1), non (1) | mois (2) | 24 |
| exclusions-auto.yml | à la demande | fiches-exclues.json | non (1) | jour (1) | 0 |
| faa.yml | chaque semaine (4) | fleetage.json, icao24-op.json, icao24-type.json | non (3) | jour (1), mois (2) | 13 |
| faq-verifiees.yml | à la demande | faq/0000.json, faq/0001.json, faq/0002.json, faq/index.json … (+1) | non (5) | mois (1), semaine (3), jour (1) | 40 |
| faune-faa.yml | le 16 du mois | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| fiches-appareils.yml | chaque semaine (2,5) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| fiches-wikipedia.yml | toutes les 3 h | fiches-exclues.json, fiches-index.json.gz, fiches-wp/f00.json, fiches-wp/f01.json … (+63) | non (67) | jour (1), non (déjà daté ailleurs ou index recalculable) (1), mois (65) | 214 |
| gardien.yml | chaque semaine (0) | archive-config.json | non (1) | non (déjà daté ailleurs ou index recalculable) (1) | 0 |
| histoire-wikidata.yml | chaque semaine (1) | calendrier-histoire.json, fiches-exclues.json | non (2) | jour (2) | 7 |
| historique-avions.yml | chaque jour (2,8,14,20 h 41) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| horaires-vols.yml | chaque jour (6 h 41) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| horaires.yml | chaque jour (13 h 17) | airports.json | partiel (1) | mois (1) | 13 |
| immat-vus.yml | chaque jour (8 h 17) | fleet.json, immat/00.json, immat/01.json, immat/02.json … (+399) | partiel (1), non (402) | semaine (2), jour (401) | 325 |
| index-accidents.yml | chaque jour (4,10,16,22 h 29) | accidents-index.json.gz | non (1) | non (déjà daté ailleurs ou index recalculable) (1) | 0 |
| index-recherche.yml | chaque jour (7 h 17) | recherche/mots.json.gz | non (1) | non (déjà daté ailleurs ou index recalculable) (1) | 0 |
| index-vols-annees.yml | toutes les 3 h | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| infrastructures.yml | chaque semaine (2,5) | infrastructures.json | non (1) | jour (1) | 7 |
| installer-spotting.yml | à la demande | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| liens.yml | chaque jour (9 h 41) | airports-plus.json, airports.json, fiches.json, officiel/accidents-monde.json … (+115) | non (114), partiel (5) | semaine (6), mois (11), jour (96), heure (4), 6h (2) | 1112 |
| lignes-vols.yml | chaque jour (7 h 41) | vols/lignes/2026-11.json, vols/lignes/2026-12.json, vols/nouvelles-lignes.json | non (3) | mois (2), jour (1) | 30 |
| mecanicien.yml | chaque jour (5 h 23) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| medecin.yml | chaque heure | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| menage.yml | chaque semaine (3) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| meteo-plus.yml | chaque heure | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| meteo.yml | toutes les 3 h | airports.json, routes.json, weather.json | partiel (2), non (1) | mois (2), 3h (1) | 280 |
| miroir.yml | chaque jour (5 h 19) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| mise-a-jour.yml | chaque semaine (1) | airports.json, navaids.json, types-all.json | partiel (2), non (1) | mois (2), semaine (1) | 32 |
| monde-direct.yml | chaque heure | airports.json | partiel (1) | mois (1) | 13 |
| ntsb.yml | chaque semaine (0) | ntsb.json | non (1) | mois (1) | 17 |
| opendata.yml | chaque semaine (5) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| opensky.yml | chaque jour (10 h 40) | airports.json, flights/2026-11-06.json.gz, flights/2026-11-07.json.gz, flights/2026-11-08.json.gz … (+40) | partiel (3), oui (38), non (3) | mois (4), non (déjà daté ailleurs ou index recalculable) (38), jour (2) | 111 |
| osm.yml | chaque jour (3 h 30) | airports.json, osm-airports.json, routes.json | partiel (2), non (1) | mois (2), semaine (1) | 45 |
| ponctualite-bresil.yml | chaque semaine (3) | officiel/ponctualite-bresil.json | non (1) | jour (1) | 3 |
| popularite-historique.yml | le 3 du mois | officiel/popularite.json, wikidata.json | non (2) | jour (1), mois (1) | 24 |
| qualite.yml | chaque jour (12 h 33) | airports.json, counter.json, eurocontrol.json, fleet.json … (+9) | partiel (5), non (8) | mois (5), jour (2), semaine (4), 3h (2) | 478 |
| questions-ia.yml | chaque jour (13 h 50), chaque jour (19 h 50), chaque jour (3 h 20), chaque jour (6 h 20) | faq/0000.json, faq/0001.json, faq/0002.json, faq/index.json … (+1) | non (5) | mois (1), semaine (3), jour (1) | 40 |
| rapport-du-matin.yml | chaque jour (7 h 50) | news/index.json | partiel (1) | mois (1) | 9 |
| rattrapage-vols.yml | chaque jour (13 h 10), chaque jour (19 h 10) | flights/2026-11-06.json.gz, flights/2026-11-07.json.gz, flights/2026-11-08.json.gz, flights/2026-11-09.json.gz … (+38) | oui (38), non (3), partiel (1) | non (déjà daté ailleurs ou index recalculable) (38), jour (2), mois (2) | 77 |
| registre-semaine.yml | chaque jour (7 h 40) | immat/00.json, immat/01.json, immat/02.json, immat/03.json … (+406) | non (405), oui (5) | jour (408), semaine (2) | 328 |
| registres-plus.yml | chaque semaine (6) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| registres.yml | chaque semaine (4) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| relance-auto.yml | chaque heure | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| reponses-ia.yml | chaque jour (6 h 7) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| rubriques-vivantes-2.yml | chaque jour (6 h 37) | airports.json, officiel/wikidata-plus.json, rubriques/accidents-marquants.json, rubriques/aeroports-remarquables.json … (+7) | partiel (1), non (10) | mois (1), semaine (3), jour (7) | 51 |
| rubriques-vivantes.yml | chaque jour (5,17 h 13) | accidents-index.json.gz, officiel/personnalites.json, osm-airports.json, rubriques/accidents-marquants.json … (+8) | non (12) | non (déjà daté ailleurs ou index recalculable) (1), jour (8), semaine (3) | 52 |
| sauvegarde.yml | chaque semaine (0) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| savoirs.yml | chaque jour (3,15 h 29) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| securite-plus.yml | chaque jour (7 h 51) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| syntheses.yml | chaque jour (7 h 23) | syntheses.json | non (1) | jour (1) | 9 |
| taf.yml | toutes les 3 h | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| testeur-questions.yml | chaque jour (8 h 4) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| testeur.yml | toutes les 3 h | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| trafic-gb-annuel.yml | le 20 du mois | officiel/aeroports-gb-annuel.json | non (1) | jour (1) | 0 |
| trafic-mouvements.yml | le 12 du mois | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| trafic-officiel.yml | le 5 du mois | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| trafic-plus.yml | chaque semaine (0) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| veille.yml | chaque jour (1-23/2 h 19), toutes les 2 h | news/index.json | partiel (1) | mois (1) | 9 |
| verificateur-valeurs.yml | toutes les 4 h | airports-plus.json, airports.json, wikidata.json | non (2), partiel (1) | semaine (1), mois (2) | 39 |
| wikidata-plus.yml | chaque jour (2 h 47) | (journaux, contrôle, dépôts annexes ou fichiers non repérés dans le code : voir le tableau des fichiers) | — | — | — |
| wikidata.yml | chaque jour (4 h 0) | wikidata.json | non (1) | mois (1) | 21 |

## Tous les fichiers (hors journaux), du plus coûteux au moins coûteux

| Fichier | Archivé avant ? | Rythme archiveur | Taille compressée (Ko) | Jours changés sur 7 | Ko/jour estimés |
|---|---|---|---|---|---|
| data/officiel/urgences.json | non : écrasé à chaque passage | heure | 11 | 7 | 252.8 |
| data/weather.json | non : écrasé à chaque passage | 3h | 31 | 7 | 245.2 |
| data/officiel/en-vol.json | partiel : série dans le fichier | heure | 9 | 7 | 211.6 |
| data/taf.json | non : écrasé à chaque passage | 3h | 17 | 7 | 132.7 |
| data/officiel/sigmet.json | non : écrasé à chaque passage | 6h | 26 | 8 | 103.2 |
| data/history/2026-12/world.json.gz | oui : fichier daté | mois | 2744 | 1 | 98.2 |
| data/history/2026-11/world.json.gz | oui : fichier daté | mois | 2732 | 1 | 97.8 |
| data/officiel/pirep.json | non : écrasé à chaque passage | 6h | 17 | 8 | 66.2 |
| data/opensky.json | partiel : Hugging Face (dernière version) | mois | 1403 | 7 | 51.6 |
| data/world-NA.json | non : écrasé à chaque passage | mois | 1129 | 2 | 40.7 |
| data/officiel/meteo-spatiale.json | non : écrasé à chaque passage | heure | 1 | 8 | 35.1 |
| data/officiel/carburant.json | partiel : série dans le fichier | jour | 28 | 7 | 28.0 |
| data/registres/us/* (9 fichiers) | non : écrasé à chaque passage | mois | 5775 | 2 | 210.0 |
| data/flights/stats.json | non : écrasé à chaque passage | mois | 651 | 7 | 24.7 |
| data/routes.json | partiel : Hugging Face (dernière version) | mois | 597 | 2 | 21.7 |
| data/history/2026-11/routes.json.gz | oui : fichier daté | mois | 597 | 1 | 21.5 |
| data/history/2026-12/routes.json.gz | oui : fichier daté | mois | 597 | 1 | 21.5 |
| data/wikidata.json | non : écrasé à chaque passage | mois | 529 | 8 | 20.6 |
| data/officiel/faa-statut.json | non : écrasé à chaque passage | heure | 1 | 7 | 20.2 |
| data/immat/* (402 fichiers) | non : écrasé à chaque passage | jour | 599 | 6 | 317.4 |
| data/vols/lignes/2026-12.json | non : écrasé à chaque passage | mois | 479 | 5 | 18.2 |
| data/officiel/trafic-pays-europe.json | non : écrasé à chaque passage | mois | 472 | 2 | 17.3 |
| data/ntsb.json | non : écrasé à chaque passage | mois | 460 | 2 | 16.8 |
| data/officiel/bourse.json | partiel : série dans le fichier | jour | 15 | 7 | 15.1 |
| data/accidents/* (113 fichiers) | non : écrasé à chaque passage | semaine | 5663 | 7 | 390.1 |
| data/faq/0001.json | non : écrasé à chaque passage | semaine | 99 | 2 | 14.6 |
| data/world-SA.json | non : écrasé à chaque passage | mois | 392 | 2 | 14.4 |
| data/faq/0002.json | non : écrasé à chaque passage | semaine | 89 | 7 | 14.2 |
| data/world-EU.json | non : écrasé à chaque passage | mois | 382 | 2 | 14.1 |
| data/world-AS.json | non : écrasé à chaque passage | mois | 347 | 2 | 12.8 |
| data/officiel/retards-europe.json | non : écrasé à chaque passage | semaine | 86 | 2 | 12.7 |
| data/officiel/personnalites.json | non : écrasé à chaque passage | jour | 13 | 7 | 12.7 |
| data/officiel/meetings.json | non : écrasé à chaque passage | jour | 13 | 7 | 12.6 |
| data/airports.json | partiel : Hugging Face (dernière version) | mois | 334 | 3 | 12.6 |
| data/history/2026-12/airports.json.gz | oui : fichier daté | mois | 336 | 1 | 12.2 |
| data/registres/br.json | non : écrasé à chaque passage | mois | 327 | 2 | 12.1 |
| data/history/2026-11/airports.json.gz | oui : fichier daté | mois | 333 | 1 | 12.1 |
| data/vols/lignes/2026-11.json | non : écrasé à chaque passage | mois | 332 | 1 | 12.1 |
| data/officiel/aeroports-fr.json | non : écrasé à chaque passage | mois | 322 | 2 | 11.9 |
| data/eurostat.json | non : écrasé à chaque passage | mois | 317 | 2 | 11.7 |
| data/osm-airports.json | non : écrasé à chaque passage | semaine | 66 | 7 | 10.9 |
| data/officiel/consignes-faa/* (32 fichiers) | non : écrasé à chaque passage | jour | 324 | 3 | 138.7 |
| data/trajet/pays.json | non : écrasé à chaque passage | mois | 277 | 1 | 10.1 |
| data/types-all.json | partiel : Hugging Face (dernière version) | semaine | 65 | 2 | 9.7 |
| data/officiel/wikidata-plus.json | non : écrasé à chaque passage | semaine | 58 | 7 | 9.7 |
| data/navaids.json | non : écrasé à chaque passage | mois | 256 | 2 | 9.6 |
| data/syntheses.json | non : écrasé à chaque passage | jour | 11 | 6 | 9.5 |
| data/registres/ca.json | non : écrasé à chaque passage | mois | 249 | 2 | 9.3 |
| data/news/index.json | partiel : articles gardés dans cotes-et-routes-actualite | mois | 192 | 8 | 8.5 |
| data/rubriques/accidents-marquants.json | non : écrasé à chaque passage | jour | 19 | 3 | 8.3 |
| data/officiel/roulage-europe.json | non : écrasé à chaque passage | jour | 29 | 2 | 8.2 |
| data/officiel/enplanements-faa.json | non : écrasé à chaque passage | mois | 214 | 1 | 7.9 |
| data/rubriques/compagnies-disparues.json | non : écrasé à chaque passage | semaine | 51 | 3 | 7.9 |
| data/fleet.json | partiel : Hugging Face (dernière version) | semaine | 49 | 3 | 7.6 |
| data/fiches-wp/* (65 fichiers) | non : écrasé à chaque passage | mois | 5486 | 2 | 213.1 |
| data/climate.json | non : écrasé à chaque passage | semaine | 50 | 2 | 7.6 |
| data/officiel/enquetes.json | non : écrasé à chaque passage | semaine | 50 | 2 | 7.6 |
| data/engine-emissions.json | non : écrasé à chaque passage | jour | 25 | 2 | 7.1 |
| data/infrastructures.json | non : écrasé à chaque passage | jour | 16 | 3 | 7.0 |
| data/faq/index.json | non : écrasé à chaque passage | semaine | 34 | 8 | 6.5 |
| data/eurocontrol.json | non : écrasé à chaque passage | semaine | 42 | 2 | 6.4 |
| data/airports-plus.json | non : écrasé à chaque passage | semaine | 39 | 3 | 6.2 |
| data/calendrier-histoire.json | non : écrasé à chaque passage | jour | 21 | 2 | 6.1 |
| data/icao24-type.json | non : écrasé à chaque passage | mois | 164 | 1 | 6.1 |
| data/icao24-op.json | non : écrasé à chaque passage | mois | 163 | 1 | 6.0 |
| data/officiel/pays-banque-mondiale.json | non : écrasé à chaque passage | mois | 151 | 2 | 5.8 |
| data/officiel/compagnies-fr.json | non : écrasé à chaque passage | mois | 150 | 2 | 5.8 |
| data/rubriques/musees.json | non : écrasé à chaque passage | semaine | 37 | 2 | 5.7 |
| data/registre/operateurs.json | non : écrasé à chaque passage | semaine | 38 | 1 | 5.6 |
| data/officiel/fret-europe.json | non : écrasé à chaque passage | semaine | 35 | 2 | 5.5 |
| data/world-OC.json | non : écrasé à chaque passage | mois | 138 | 2 | 5.3 |
| data/officiel/cartes-us.json | non : écrasé à chaque passage | mois | 136 | 2 | 5.3 |
| data/cities.json | non : écrasé à chaque passage | mois | 131 | 2 | 5.1 |
| data/officiel/airbus.json | non : écrasé à chaque passage | semaine | 32 | 2 | 5.0 |
| data/world-AF.json | non : écrasé à chaque passage | mois | 128 | 2 | 5.0 |
| data/officiel/clubs-france.json | non : écrasé à chaque passage | mois | 116 | 3 | 4.8 |
| data/officiel/pays-vers-pays.json | non : écrasé à chaque passage | mois | 117 | 2 | 4.6 |
| data/officiel/billets-us.json | non : écrasé à chaque passage | jour | 16 | 2 | 4.5 |
| data/officiel/prix-billets.json | non : écrasé à chaque passage | jour | 4 | 7 | 4.4 |
| data/flottes/* (2276 fichiers) | non : écrasé à chaque passage | jour | 894 | 2 | 255.4 |
| data/faq/0000.json | non : écrasé à chaque passage | mois | 110 | 1 | 4.1 |
| data/noise.json | non : écrasé à chaque passage | jour | 14 | 2 | 4.0 |
| data/officiel/aeroports-br.json | non : écrasé à chaque passage | mois | 104 | 1 | 3.9 |
| data/officiel/bourse-complement.json | partiel : série dans le fichier | jour | 3 | 8 | 3.9 |
| data/trajet/villes.json | non : écrasé à chaque passage | jour | 27 | 1 | 3.9 |
| data/officiel/popularite.json | non : écrasé à chaque passage | jour | 4 | 7 | 3.9 |
| data/officiel/ponctualite-bresil.json | non : écrasé à chaque passage | jour | 24 | 1 | 3.5 |
| data/officiel/culture.json | non : écrasé à chaque passage | jour | 4 | 5 | 3.1 |
| data/bts.json | non : écrasé à chaque passage | jour | 11 | 2 | 3.1 |
| data/registres/ie.json | non : écrasé à chaque passage | jour | 11 | 2 | 3.1 |
| data/officiel/retards-en-route.json | non : écrasé à chaque passage | jour | 10 | 2 | 3.0 |
| data/officiel/enquetes-plus.json | non : écrasé à chaque passage | jour | 3 | 6 | 2.8 |
| data/officiel/aeroports-us.json | non : écrasé à chaque passage | jour | 9 | 2 | 2.6 |
| data/officiel/tsa.json | non : écrasé à chaque passage | jour | 9 | 2 | 2.6 |
| data/officiel/lancements.json | non : écrasé à chaque passage | jour | 3 | 7 | 2.6 |
| data/rubriques/pionniers.json | non : écrasé à chaque passage | jour | 6 | 3 | 2.6 |
| data/semaine/2026-S48.json | oui : fichier daté | jour | 18 | 1 | 2.5 |
| data/counter.json | partiel : série dans le fichier | jour | 2 | 8 | 2.3 |
| data/officiel/aeroports-gb.json | non : écrasé à chaque passage | jour | 8 | 2 | 2.2 |
| data/officiel/liens-reparations.json | non : écrasé à chaque passage | jour | 15 | 1 | 2.1 |
| data/officiel/aeroports-ca.json | non : écrasé à chaque passage | jour | 7 | 2 | 2.1 |
| data/officiel/co2-europe.json | non : écrasé à chaque passage | jour | 7 | 2 | 1.9 |
| data/rubriques/metiers.json | non : écrasé à chaque passage | jour | 6 | 2 | 1.7 |
| data/fx.json | non : écrasé à chaque passage | jour | 5 | 2 | 1.4 |
| data/officiel/* | non : écrasé à chaque passage | jour | 3 | 3 | 1.4 |
| data/configurations.json | non : écrasé à chaque passage | jour | 9 | 1 | 1.3 |
| data/fleetage.json | non : écrasé à chaque passage | jour | 5 | 2 | 1.3 |
| data/officiel/difficultes-faa.json | non : écrasé à chaque passage | jour | 9 | 1 | 1.3 |
| data/annual/2025.json | partiel : Hugging Face (dernière version) | jour | 4 | 2 | 1.2 |
| data/fleetage-world.json | non : écrasé à chaque passage | jour | 4 | 2 | 1.1 |
| data/officiel/vacances.json | non : écrasé à chaque passage | jour | 1 | 7 | 1.0 |
| data/officiel/spotting.json | non : écrasé à chaque passage | jour | 3 | 2 | 1.0 |
| data/semaine/2026-S47.json | oui : fichier daté | jour | 7 | 1 | 1.0 |
| data/faq/verifiees.json | non : écrasé à chaque passage | jour | 2 | 3 | 0.9 |
| data/rubriques/aeroports-remarquables.json | non : écrasé à chaque passage | jour | 2 | 3 | 0.9 |
| data/fiches.json | non : écrasé à chaque passage | jour | 6 | 1 | 0.9 |
| data/rubriques/helicopteres.json | non : écrasé à chaque passage | jour | 3 | 2 | 0.8 |
| data/officiel/emploi.json | non : écrasé à chaque passage | jour | 1 | 7 | 0.7 |
| data/fuel.json | non : écrasé à chaque passage | jour | 2 | 2 | 0.6 |
| data/flights/index.json | non : écrasé à chaque passage | jour | 1 | 7 | 0.6 |
| data/officiel/difficultes-faa/a220.json | non : écrasé à chaque passage | jour | 4 | 1 | 0.6 |
| data/officiel/liste-noire-ue.json | non : écrasé à chaque passage | jour | 2 | 2 | 0.5 |
| data/registre/evolution.json | non : écrasé à chaque passage | jour | 4 | 1 | 0.5 |
| data/world-AN.json | non : écrasé à chaque passage | jour | 2 | 2 | 0.5 |
| data/officiel/difficultes-faa/a320neo.json | non : écrasé à chaque passage | jour | 4 | 1 | 0.5 |
| data/officiel/difficultes-faa/b717.json | non : écrasé à chaque passage | jour | 4 | 1 | 0.5 |
| data/officiel/difficultes-faa/a320.json | non : écrasé à chaque passage | jour | 4 | 1 | 0.5 |
| data/officiel/difficultes-faa/a350.json | non : écrasé à chaque passage | jour | 4 | 1 | 0.5 |
| data/officiel/difficultes-faa/b757.json | non : écrasé à chaque passage | jour | 3 | 1 | 0.5 |
| data/officiel/difficultes-faa/b737c.json | non : écrasé à chaque passage | jour | 3 | 1 | 0.5 |
| data/rubriques/aviation-loisir.json | non : écrasé à chaque passage | jour | 1 | 3 | 0.5 |
| data/officiel/aeroports-gb-annuel.json | non : écrasé à chaque passage | jour | 3 | 1 | 0.5 |
| data/fiches-exclues.json | non : écrasé à chaque passage | jour | 3 | 1 | 0.5 |
| data/officiel/difficultes-faa/b767.json | non : écrasé à chaque passage | jour | 3 | 1 | 0.5 |
| data/officiel/difficultes-faa/b787.json | non : écrasé à chaque passage | jour | 3 | 1 | 0.4 |
| data/officiel/difficultes-faa/b737ng.json | non : écrasé à chaque passage | jour | 3 | 1 | 0.4 |
| data/rubriques/ballons.json | non : écrasé à chaque passage | jour | 1 | 3 | 0.4 |
| data/officiel/difficultes-faa/a300.json | non : écrasé à chaque passage | jour | 3 | 1 | 0.4 |
| data/history/changes.json | partiel : Hugging Face (dernière version) | mois | 0 | 2 | 0.4 |
| data/officiel/difficultes-faa/b737max.json | non : écrasé à chaque passage | jour | 3 | 1 | 0.4 |
| data/officiel/difficultes-faa/a330.json | non : écrasé à chaque passage | jour | 3 | 1 | 0.4 |
| data/officiel/difficultes-faa/b777.json | non : écrasé à chaque passage | jour | 2 | 1 | 0.3 |
| data/semaine/2026-S46.json | oui : fichier daté | jour | 2 | 1 | 0.3 |
| data/officiel/difficultes-faa/atr.json | non : écrasé à chaque passage | jour | 2 | 1 | 0.3 |
| data/annual/2024.json | partiel : Hugging Face (dernière version) | jour | 2 | 1 | 0.3 |
| data/annual/2023.json | partiel : Hugging Face (dernière version) | jour | 2 | 1 | 0.3 |
| data/trafic/index.json | non : écrasé à chaque passage | jour | 0 | 8 | 0.3 |
| data/officiel/difficultes-faa/saab340.json | non : écrasé à chaque passage | jour | 2 | 1 | 0.3 |
| data/annual/2019.json | partiel : Hugging Face (dernière version) | jour | 2 | 1 | 0.3 |
| data/annual/2020.json | partiel : Hugging Face (dernière version) | jour | 2 | 1 | 0.3 |
| data/officiel/difficultes-faa/a330neo.json | non : écrasé à chaque passage | jour | 2 | 1 | 0.3 |
| data/co2cert.json | non : écrasé à chaque passage | jour | 1 | 2 | 0.3 |
| data/annual/2021.json | partiel : Hugging Face (dernière version) | jour | 2 | 1 | 0.3 |
| data/annual/2022.json | partiel : Hugging Face (dernière version) | jour | 2 | 1 | 0.2 |
| data/semaine/2026-S50.json | oui : fichier daté | jour | 2 | 1 | 0.2 |
| data/history/index.json | partiel : Hugging Face (dernière version) | mois | 0 | 1 | 0.2 |
| data/flights/rattrapage.json | non : écrasé à chaque passage | jour | 0 | 4 | 0.2 |
| data/officiel/accidents-monde.json | non : écrasé à chaque passage | jour | 1 | 2 | 0.2 |
| data/semaine/2026-S49.json | oui : fichier daté | jour | 1 | 1 | 0.2 |
| data/corrections-accidents.json | non : écrasé à chaque passage | jour | 1 | 1 | 0.2 |
| data/officiel/cimetieres.json | non : écrasé à chaque passage | jour | 0 | 5 | 0.2 |
| data/officiel/difficultes-faa/b747.json | non : écrasé à chaque passage | jour | 1 | 1 | 0.1 |
| data/vols/nouvelles-lignes.json | non : écrasé à chaque passage | jour | 0 | 5 | 0.1 |
| data/officiel/vac.json | non : écrasé à chaque passage | jour | 0 | 2 | 0.1 |
| data/world-index.json | non : écrasé à chaque passage | jour | 0 | 2 | 0.0 |
| data/officiel/bruit-couches.json | non : écrasé à chaque passage | jour | 0 | 2 | 0.0 |
| data/annual/index.json | partiel : Hugging Face (dernière version) | jour | 0 | 2 | 0.0 |
| data/semaine/index.json | non : écrasé à chaque passage | jour | 0 | 2 | 0.0 |
| data/officiel/difficultes-faa/dc10.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/md11.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/erj145.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/bae146.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/e170.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/md80.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/f100.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/crj.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/a310.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/a340.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/a380.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/e2.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/d328.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/officiel/difficultes-faa/dash8.json | non : écrasé à chaque passage | jour | 0 | 1 | 0.0 |
| data/* | non : écrasé à chaque passage | non (déjà daté ailleurs ou index recalculable) | 445 | 7 | 0.0 |
| data/archive-config.json | non : écrasé à chaque passage | non (déjà daté ailleurs ou index recalculable) | 0 | 7 | 0.0 |
| data/fiches-index.json.gz | non : écrasé à chaque passage | non (déjà daté ailleurs ou index recalculable) | 152 | 7 | 0.0 |
| data/flights/2026-11-06.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 635 | 1 | 0.0 |
| data/flights/2026-11-07.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2003 | 1 | 0.0 |
| data/flights/2026-11-08.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 592 | 1 | 0.0 |
| data/flights/2026-11-09.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 530 | 1 | 0.0 |
| data/flights/2026-11-10.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 97 | 1 | 0.0 |
| data/flights/2026-11-11.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 97 | 1 | 0.0 |
| data/flights/2026-11-12.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 109 | 1 | 0.0 |
| data/flights/2026-11-13.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 110 | 1 | 0.0 |
| data/flights/2026-11-14.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 518 | 1 | 0.0 |
| data/flights/2026-11-15.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 863 | 1 | 0.0 |
| data/flights/2026-11-16.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 907 | 1 | 0.0 |
| data/flights/2026-11-17.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 853 | 1 | 0.0 |
| data/flights/2026-11-18.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 868 | 1 | 0.0 |
| data/flights/2026-11-19.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 915 | 1 | 0.0 |
| data/flights/2026-11-20.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 948 | 1 | 0.0 |
| data/flights/2026-11-21.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 867 | 1 | 0.0 |
| data/flights/2026-11-22.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 894 | 1 | 0.0 |
| data/flights/2026-11-23.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 912 | 1 | 0.0 |
| data/flights/2026-11-24.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 878 | 1 | 0.0 |
| data/flights/2026-11-25.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 883 | 1 | 0.0 |
| data/flights/2026-11-26.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 1791 | 2 | 0.0 |
| data/flights/2026-11-27.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 1907 | 2 | 0.0 |
| data/flights/2026-11-28.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2006 | 2 | 0.0 |
| data/flights/2026-11-29.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2158 | 1 | 0.0 |
| data/flights/2026-11-30.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2182 | 1 | 0.0 |
| data/flights/2026-12-01.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2106 | 1 | 0.0 |
| data/flights/2026-12-02.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2116 | 1 | 0.0 |
| data/flights/2026-12-03.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2179 | 1 | 0.0 |
| data/flights/2026-12-04.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2225 | 1 | 0.0 |
| data/flights/2026-12-05.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 1920 | 1 | 0.0 |
| data/flights/2026-12-06.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 1972 | 1 | 0.0 |
| data/flights/2026-12-07.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2117 | 1 | 0.0 |
| data/flights/2026-12-08.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2110 | 1 | 0.0 |
| data/flights/2026-12-09.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2115 | 1 | 0.0 |
| data/flights/2026-12-10.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2223 | 1 | 0.0 |
| data/flights/2026-12-11.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2310 | 1 | 0.0 |
| data/flights/2026-12-12.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2007 | 1 | 0.0 |
| data/flights/2026-12-13.json.gz | oui : fichier daté + dépôts cotes-et-routes-vols* | non (déjà daté ailleurs ou index recalculable) | 2025 | 1 | 0.0 |
| data/recherche/mots.json.gz | non : écrasé à chaque passage | non (déjà daté ailleurs ou index recalculable) | 1092 | 1 | 0.0 |
| data/trafic/AAAA-MM-JJ/HH.json.gz (164 fichiers) | partiel : fichier daté, effacé de main après ~4 mois | résumé quotidien + 1 h complète le mercredi | 26118 | 1 | 0.0 |

## 02/01/2027 — vols par aéroport (data/flights/AAAA-MM-JJ.json.gz)
- Robot vols-jours-archives.yml (chaque jour 04:23 UTC) : chaque journée de plus de 90 jours est reliée dans la branche `archives` sous `vols-jours/AAAA/MM/AAAA-MM-JJ.json.gz` (même empreinte git : aucun octet renvoyé, place du dépôt inchangée), vérifiée, puis retirée de main (place du site). Liste : data/flights/archives.json. Le site relit ces journées par raw.githubusercontent.com (design/site-v98.js). Premier essai le 02/01 : 2026-11-06 rangée.

## 02/01/2027 (soir) — trafic mondial heure par heure (data/trafic/AAAA-MM-JJ/HH.json.gz)
- Robot trafic-heures-archives.yml (chaque jour 04:41 UTC) : chaque heure de plus de 14 jours est reliée dans la branche `archives` sous `trafic-heures/AAAA-MM-JJ/HH.json.gz` (même empreinte git : aucun octet renvoyé), vérifiée, puis retirée de main. Liste : data/trafic/archives.json. Le site relit ces heures par raw.githubusercontent.com (design/site-v98.js ?v=4) et les garde dans le choix du jour de la rubrique « anim ». Avant : effacées de main au-delà de 400 Mo (résumé + une heure par semaine seulement). Maintenant : TOUTES les heures gardées, sans limite de place sur le site.
