# Réglages du village (mécanique de jeu)

Ce portfolio est une création originale : il n'y a pas de jeu d'origine à imiter.
Toutes les valeurs ci-dessous sont donc des **choix de conception** (marqués « estimé »),
réglés à l'œil pour que la balade soit douce et lisible. Elles vivent dans l'objet `T`
en haut de `world.js` et sont recopiées dans `mechanics.json`.

## Déplacement du vélo
| Réglage | Valeur | Source |
|---|---|---|
| Vitesse maximale | 6,5 m/s | estimé (choix de conception) |
| Multiplicateur « Maj » (pédaler plus vite) | × 1,6 → 10,4 m/s | estimé |
| Accélération | 9 m/s² (0 → vitesse max en ~0,7 s) | estimé |
| Freinage sans commande (roue libre) | 6 m/s² | estimé |
| Vitesse de virage | 3,4 rad/s (× 1,35 à l'arrêt, × 0,9 à pleine vitesse) | estimé |
| Demi-tour (écart > 109°) | la vitesse visée tombe à 35 % | estimé |
| Inclinaison dans les virages | jusqu'à ~0,32 rad, lissée | estimé |
| Rayon de collision du vélo | 0,65 m | estimé |
| Taille du vélo | × 1,35 | estimé |
| Limite de l'île | rivage irrégulier (rayon 20,5 m ± 10 %) moins 1 m | estimé |
| Commande | relative à l'écran : « haut » = s'éloigner de la caméra | estimé |

## Maisons et fiches
| Réglage | Valeur | Source |
|---|---|---|
| Nombre de maisons | 5 (une par section de `content.js`) | demande |
| Distance des maisons au centre | 11,5 m | estimé |
| Cercle jaune d'arrivée | à 4 m devant la porte | estimé |
| Ouverture de la fiche | à moins de 2,2 m du centre du cercle | estimé |
| Message « Entrée pour ouvrir » | à moins de 4,2 m | estimé |
| Fermeture automatique | au-delà de 5,5 m (si le focus n'est pas dans la fiche) | estimé |
| Rebond de la maison à l'ouverture | 0,6 s, +7 % en hauteur | estimé |
| Trajet automatique (touches 1-5, boutons, clic sur une maison) | vise le cercle, Maj automatique au-delà de 8 m, contournement 0,7 s si bloqué 0,35 s | estimé |

## Caméra
| Réglage | Valeur | Source |
|---|---|---|
| Champ de vision | 32° | estimé |
| Distance | 44 m (× 1 à 1,9 selon l'écran portrait) | estimé |
| Inclinaison | 0,9 rad (~52°, vue « isométrique douce ») | estimé |
| Rotation | 0,35 rad (~20°) | estimé |
| Suivi | lissage 3,5 /s, vise 82 % de la position du vélo + 1,6 m vers le haut de l'écran | estimé |
| Zoom (molette, + / -) | 0,6 à 1,5 | estimé |
| Intro (vue qui descend) | 2,6 s, désactivée si « réduire les animations » | estimé |

## Ambiance
| Élément | Valeur | Source |
|---|---|---|
| Arbres | 44, balancement ±0,045 rad à ~0,2 Hz | estimé |
| Nuages | 8, dérive 0,5 à 1,1 m/s, transparents au centre de l'écran | estimé |
| Oiseaux | 7 (2 vols de 3 + 1), battement d'ailes ~1,4 Hz | estimé |
| Vagues | amplitude ~0,2 m | estimé |
| Poussière | une bouffée toutes les 0,06 s au-dessus de 4 m/s | estimé |
| Sonnette (Espace) | 2 notes, 1568 Hz puis 2093 Hz, 0,7 s | estimé |

## Commandes
| Action | Touches |
|---|---|
| Rouler | Flèches, ZQSD (AZERTY) ou WASD (QWERTY) — touches physiques, joystick tactile |
| Pédaler plus vite | Maj (maintenir) |
| Sonnette | Espace |
| Aller à une maison | 1 à 5, boutons du bas, clic sur une maison |
| Ouvrir la fiche proche | Entrée |
| Fermer la fiche / l'aide | Échap |
| Zoom | + / -, molette |
| Aide | H ou ? |

## Tests automatiques
- `index.html?screenshot` : pas d'intro ni de délai ; la page signale `data-frames-ready="1"` après 120 images.
- `index.html?selftest` : roule 1,5 s vers le haut, appuie sur « 2 » (trajet jusqu'à « Projets Power BI »),
  vérifie que la fiche s'ouvre, sonne, vérifie l'interface, puis s'éloigne et vérifie que la fiche se ferme.
  Le résultat JSON est écrit dans `#self-test-output`, dans `window.__SELF_TEST__` et dans la console.
- `index.html#projets` (ou tout autre identifiant de section) : place le vélo devant la maison et ouvre sa fiche.
