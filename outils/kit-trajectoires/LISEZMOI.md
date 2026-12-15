# Kit « Trajectoires » (ADSB.lol, ODbL)
Lu par l'amorce de cotes-et-routes-trajectoires à -4. À écrire : `robot.py` (python3 robot.py <dépôt>).
- Demande de Pablo : tous les vols des 120 derniers jours, un point toutes les 10 minutes (latitude, longitude, altitude, vitesse).
- Source : historiques quotidiens ADSB.lol (même téléchargement que outils/kit-vols-annee/rattrapage-vols.yml).
- Répartition : 30 jours par dépôt (trajectoires = jours les plus récents, -2, -3, -4 = plus anciens), roulement : effacer les jours de plus de 120 jours ; créer /tmp/orphelin une fois par semaine pour que l'historique git ne grossisse pas.
- Sortie : jours/AAAA-MM-JJ/<préfixe immat>.json.gz ({immatriculation: [[heure, lat, lon, alt, vitesse], …] par vol}), avancement.json.

## robot.py écrit le 07/12/2026 (marathon) – répartition modifiée
- Chaque jour va toujours dans le même dépôt : (jours écoulés depuis le 01/01/1970) modulo 4 → 0 = trajectoires, 1 = -2, 2 = -3, 3 = -4 (rien ne déménage ; 30 jours par dépôt sur 120).
- `jours/AAAA-MM-JJ/<2 premiers car. de l'adresse OACI 24 bits>.json.gz` : {icao24: {r: immatriculation, t: type, v: [[indicatif, [[minute UTC depuis minuit du jour, lat, lon, altitude ft, vitesse kt], …]], …]}} ; un point toutes les 10 minutes, premier et dernier point de chaque vol gardés ; militaires écartés (drapeau ADSB.lol) ; vols de moins de 1 000 ft écartés.
- Du jour le plus récent au plus ancien ; journée de moins de 20 000 vols mise de côté ; jours de plus de 120 jours effacés ; /tmp/orphelin une fois par semaine.
- Les amorces des 4 dépôts passent GH_TOKEN au programme (lecture de la liste des publications ADSB.lol par l'API GitHub).
- Essai local : `python3 robot.py essai/cotes-et-routes-trajectoires --dossier <trace_full_*.json> --jour AAAA-MM-JJ`.

## Archive permanente depuis 2023 (08/12/2026, demande de Pablo : le plus d'informations possible)
- Dépôts cotes-et-routes-traj-AAAA-T (T = trimestre 1 à 4), de traj-2023-1 à traj-2026-4, puis un par trimestre : même robot, même format, tous les jours du trimestre, rien n'est effacé, pas de remise à zéro de l'historique git (≈ 17 Mo par jour, ≈ 1,6 Go par trimestre).
- Rejeu (design/rejeu.js) : jours de moins de 118 jours → dépôts tournants ; plus anciens → archive du trimestre ; dates possibles depuis le 01/01/2023.

## Un dépôt par MOIS à partir du 01/01/2027 (décision du 15/12/2026 avec Pablo)
- Les trimestres dépassent 1,5 Go (traj-2026-3 : 1 627 Mo). Règle de nommage : **jusqu'au 31/12/2026 → cotes-et-routes-traj-AAAA-T** (inchangé) ; **à partir du 01/01/2027 → cotes-et-routes-traj-AAAA-MM** (mois sur 2 chiffres : traj-2027-01 … traj-2028-12).
- robot.py reconnaît les deux formes (`traj-(\d{4})-([1-4])$` = trimestre, `traj-(\d{4})-(\d{2})$` = mois) ; même format, rien n'est effacé.
- design/rejeu.js, depot(j) : jour ≥ 2027-01-01 → traj-AAAA-MM. Si le dépôt du mois n'existe pas encore, le trajet affiche « Les trajectoires de <mois> ne sont pas encore en ligne… » et propose les jours voisins (jamais d'erreur).
- veille.yml, rapport-du-matin.yml et compteur.yml lisent les dépôts mensuels jusqu'au mois en cours.
- Les dépôts sont créés par Pablo (24 dépôts pour 2027-2028 ; prochaine création fin 2028 pour 2029). Dès qu'un dépôt existe : y installer l'amorce (même amorce que traj-2026-4).

## Tracé fin et index des indicatifs (15/12/2026, demande de Pablo : trajet détaillé de chaque vol)
- Dépôts TOURNANTS seulement (120 derniers jours) : un point toutes les 2 min sous 10 000 ft (décollage, montée initiale, approche), un point à chaque virage de plus de 20° (au plus un par minute), sinon 10 min ; 6e valeur = cap réel (°). Rétrocompatible (les 5 premières valeurs ne changent pas).
- Garde-fou : si avancement.json indique taille_mo ≥ 1 200, le dépôt repasse à 10 minutes (limite 1,5 Go). Taille avant le changement : ≈ 507 Mo par dépôt tournant ; estimation après : ≈ 0,8 à 1 Go (à vérifier dans avancement.json au fil de la semaine).
- Archives par trimestre : toujours 10 minutes (traj-2026-3 fait déjà 1 627 Mo, au-dessus de 1,5 Go ; traj-2026-4 à 1 211 Mo pour 74 jours → ≈ 1,5 Go fin décembre : scindé par mois à partir de 2027, voir plus haut).
- jours/AAAA-MM-JJ/indicatifs.json.gz = {indicatif: [icao24, …]} écrit pour chaque nouveau jour, et rattrapé pour les jours déjà écrits (dépôts < 1 400 Mo). Sert à « trajet AF1234 » sans lire les 256 morceaux.
- Affichage : design/rejeu.js, rubrique #trajet-vol.
