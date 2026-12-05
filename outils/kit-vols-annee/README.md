# Kit « archive des vols d'une année » (05/12/2026)

À copier dans `.github/workflows/` de chacun des dépôts `cotes-et-routes-vols-2023`, `-2024`, `-2025`
(puis `-2027` à `-2030` quand l'année sera finie dans `cotes-et-routes-vols`). Le dépôt se remplit tout seul, sans jeton.

| Fichier | Rôle |
|---|---|
| `rattrapage-vols.yml` | 4 journées en parallèle par passage (ADSB.lol, `adsblol/globe_history_AAAA`, ODbL), tous les vols (compagnies, affaires, loisir), militaires écartés ; contrôle du nombre de vols avant d'enregistrer (3 essais) ; arrêt à 1 800 Mo ; enchaîne le passage suivant tout seul, horaire de secours toutes les heures. Écrit `jours/`, `lignes/`, `index.json`, `stats.json`, `absents.json`, `avancement.json`. |
| `battement.yml` | Copie exacte de celui de `cotes-et-routes-vols` : relance un robot programmé oublié par GitHub. |
| `relance-auto.yml` | Copie exacte : relance une fois les passages en échec. |

Installation (séance qui a accès au dépôt, `add_repo` avec access « push ») :
1. copier les trois fichiers dans `.github/workflows/`, ajouter une ligne README (source ADSB.lol, licence ODbL 1.0) ;
2. pousser, puis lancer « Rattrapage des vols de l'année » (workflow_dispatch) et « Battement de cœur » une fois ;
3. vérifier au bout d'une heure `avancement.json` (jours faits / à faire) et la taille d'une journée.

Déjà branché côté Cotes & Routes : `veille.yml` (place dépassée, rattrapage arrêté depuis 6 h), `rapport-du-matin.yml`
(avancement année par année, « pas encore installé » tant que le kit manque), `compteur.yml` (vols des dépôts 2023 à 2030).
Reste ensuite : la recherche par immatriculation du site sur toutes les années (lecture par raw.githubusercontent.com).
