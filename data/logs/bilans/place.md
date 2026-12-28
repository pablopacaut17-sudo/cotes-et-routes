# Point sur la place

## 28 décembre 2026

| Espace | Taille | Limite | Croissance | 90 % atteint vers |
|---|---|---|---|---|
| Dix Mille Escales – site principal | 146 Mo | 1 Go (alerte 950 Mo) | 146 → 146 Mo depuis le 22 déc. (stable) | > 2029 |
| Dix Mille Escales – espace 2 | 442 Mo | 1 Go | 440 → 442 Mo en 6 jours (~10 Mo/mois) | > 2029 |
| Dix Mille Escales – espace 3 (dix-mille-escales-donnees-2) | 446 Mo | 1 Go | 445 → 446 Mo en 6 jours (~5 Mo/mois) | > 2029 |
| Cotes & Routes – site | 280 Mo (rapport robot du 27 déc.) | 1 Go | 258 → 280 Mo en 6 jours (~110 Mo/mois) | ~mi-juin 2027 (~5,5 mois) |
| Archive des vols (cotes-et-routes-vols) | non mesurée (API inaccessible depuis cette session) | 750 Mo | — | à revoir |
| Archive de l'actualité (cotes-et-routes-actualite) | non mesurée (API inaccessible) | — | — | — |

- Fichiers des villes sortis du site principal : oui (data/espaces-ok.txt présent).
- Dépôts annuels des vols (rapport robot) : 2023 676 Mo, 2024 1 053 Mo, 2025 1 203 Mo, 2026 1 307 Mo (2026 encore en croissance jusqu'au 31 déc.).
- Les espaces 2 et 3 de Dix Mille Escales grossissent bien moins vite que l'estimation du 22 déc. (~5 Mo/jour) : plus d'alerte en vue.
- Aucun espace n'atteint 90 % avant 2 mois : rien à faire.

## 22 décembre 2026

| Espace | Taille | Limite | Croissance | 90 % atteint vers |
|---|---|---|---|---|
| Dix Mille Escales – site principal | 146 Mo | 1 Go (alerte 950 Mo) | 132 → 146 Mo depuis le 2 déc. (~0,7 Mo/jour) | > 2029 |
| Dix Mille Escales – espace 2 | 440 Mo | 1 Go | ~5 Mo/jour (estimation : fichiers des villes 820 Mo le 1er déc. → ~1 030 Mo, répartis sur 2 espaces) | ~mi-avril 2027 |
| Dix Mille Escales – espace 3 (dix-mille-escales-donnees-2) | 445 Mo | 1 Go | ~5 Mo/jour (même estimation) | ~fin mars–avril 2027 |
| Cotes & Routes – site | 258 Mo | 1 Go | 175 → 258 Mo depuis le 2 déc. (~4,4 Mo/jour) | ~mi-mai 2027 |
| Archive des vols (cotes-et-routes-vols) | 178 Mo (API GitHub) | 750 Mo | première mesure, pas de point de comparaison | à revoir au prochain point |
| Archive de l'actualité (cotes-et-routes-actualite) | non mesurée (API inaccessible) | — | — | — |

- Fichiers des villes sortis du site principal : oui (data/espaces-ok.txt présent depuis le 2 déc.).
- Aucun espace n'atteint 90 % avant 2 mois : rien à faire. Espace 3 à surveiller (~3 mois de marge).
