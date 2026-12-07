# Kit « Trajectoires » (ADSB.lol, ODbL)
Lu par l'amorce de cotes-et-routes-trajectoires à -4. À écrire : `robot.py` (python3 robot.py <dépôt>).
- Demande de Pablo : tous les vols des 120 derniers jours, un point toutes les 10 minutes (latitude, longitude, altitude, vitesse).
- Source : historiques quotidiens ADSB.lol (même téléchargement que outils/kit-vols-annee/rattrapage-vols.yml).
- Répartition : 30 jours par dépôt (trajectoires = jours les plus récents, -2, -3, -4 = plus anciens), roulement : effacer les jours de plus de 120 jours ; créer /tmp/orphelin une fois par semaine pour que l'historique git ne grossisse pas.
- Sortie : jours/AAAA-MM-JJ/<préfixe immat>.json.gz ({immatriculation: [[heure, lat, lon, alt, vitesse], …] par vol}), avancement.json.
