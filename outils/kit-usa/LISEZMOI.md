# Kit « États-Unis depuis 1987 » (BTS, domaine public)
Lu par l'amorce de cotes-et-routes-usa-1 à -6 (toutes les heures). À écrire : `robot.py` (python3 robot.py <dépôt>).
- Source : Bureau of Transportation Statistics, « Reporting Carrier On-Time Performance » (transtats.bts.gov, fichiers mensuels), domaine public.
- Répartition : usa-1 = 1987-1995, usa-2 = 1996-2003, usa-3 = 2004-2011, usa-4 = 2012-2018, usa-5 = 2019-2026, usa-6 = réserve (le robot lit le nom du dépôt).
- Sortie : mois/AAAA-MM.json.gz (date, compagnie, n° de vol, immatriculation, départ, arrivée, heures prévues/réelles, retard, annulation, déroutement), index/<immat 2 car.>.json, lignes/AAAA.json, avancement.json. Contrôle : nombre de vols du mois cohérent avant d'enregistrer. Un ou deux mois par passage, /tmp/encore tant qu'il en reste. Limite 1,5 Go par dépôt.
