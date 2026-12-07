# Kit « États-Unis depuis 1987 » (BTS, domaine public)
Lu par l'amorce de cotes-et-routes-usa-1 à -6 (toutes les heures). À écrire : `robot.py` (python3 robot.py <dépôt>).
- Source : Bureau of Transportation Statistics, « Reporting Carrier On-Time Performance » (transtats.bts.gov, fichiers mensuels), domaine public.
- Répartition : usa-1 = 1987-1995, usa-2 = 1996-2003, usa-3 = 2004-2011, usa-4 = 2012-2018, usa-5 = 2019-2026, usa-6 = réserve (le robot lit le nom du dépôt).
- Sortie (ancien plan : mois/AAAA-MM.json.gz, remplacé le 07/12 par des fichiers par jour, plus légers à lire sur téléphone) : (date, compagnie, n° de vol, immatriculation, départ, arrivée, heures prévues/réelles, retard, annulation, déroutement), index/<immat 2 car.>.json, lignes/AAAA.json, avancement.json. Contrôle : nombre de vols du mois cohérent avant d'enregistrer. Un ou deux mois par passage, /tmp/encore tant qu'il en reste. Limite 1,5 Go par dépôt.

## robot.py écrit le 07/12/2026 (marathon)
- `jours/AAAA/AAAA-MM-JJ.json.gz` : {date, source, colonnes, vols} ; colonnes = cie, vol, immat, dep, arr, dep_prevu, dep_reel, arr_prevue, arr_reelle (heures locales hh:mm), retard_arr_min, annule (code BTS A/B/C/D), deroute.
- `index/AAAA/<3 premiers car.>.json` : {immatriculation: {"MM": [jours]}} (immatriculations publiées depuis 1995 environ).
- `lignes/AAAA.json` : totaux [vols, somme des retards, vols mesurés, annulés, déroutés, à l'heure ≤ 15 min] par ligne, compagnie, aéroport de départ et mois.
- `avancement.json` : mois faits (vols, jours), erreurs, taille. Du mois le plus récent au plus ancien, 6 mois ou 40 min par passage ; mois de moins de 150 000 vols mis de côté ; arrêt à 1,45 Go.
- Essai local : `python3 robot.py essai/cotes-et-routes-usa-5 --fichier exemple.zip --mois 2019-01`.
