# Kit « METAR archivés » (Iowa Environmental Mesonet, ASOS/METAR, accès libre)

Lu toutes les heures par l'amorce de cotes-et-routes-meteo et cotes-et-routes-meteo-2 : `python3 robot.py <dépôt>`.
- Liste des aéroports : `aeroports.json` (les plus fréquentés d'abord, puis France et outre-mer). meteo = rangs 0-109 puis 220-459, meteo-2 = rangs 110-219 puis 460-699, meteo-3 à meteo-8 = 700-4300 (créés par Pablo le 08/12), depuis l'an 2000 ; plafond 1,8 Go par dépôt (demande de Pablo du 08/12 : le plus d'informations possible).
- Sortie : `metar/<OACI>/<AAAA>.txt.gz` (« AAAA-MM-JJ HH:MM;METAR brut », heure UTC), `metar/index.json`, `avancement.json`.
- Année en cours de chaque aéroport rangé : remise à jour une fois par jour. Plus de nouvel aéroport au-delà de 1 800 Mo ; 400 Mo de nouvelles données au plus par passage.
- Affichage : design/meteo-jour.js (rubrique « Archives des vols », bloc « Quel temps faisait-il à l'aéroport ce jour-là ? » et recherche « metar de CDG le 14 juillet 2024 »).
- Surveillance : battement de cœur et relance automatique dans chaque dépôt ; veille.yml, rapport-du-matin.yml et compteur.yml lisent avancement.json.
