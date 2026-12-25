# Party Game — v1.20

Des jeux à deux ou à plusieurs, chacun sur son téléphone, côte à côte ou à distance.
Adresse : https://party-game.alexandre-yvergniaux.workers.dev (Cloudflare, offre gratuite)

## Jouer

1. Ouvre l'app et choisis un jeu : ça crée un **salon** avec un code à 4 chiffres.
2. Sur place, l'autre personne scanne le QR code. À distance, touche **Envoyer le lien** (texto, Messenger…).
3. Touche **Jouer**. On peut ensuite changer de jeu sans refaire de salon, et les victoires s'additionnent.

- **Télé** : seulement pour les jeux qu'Alex désignera. Aucun pour l'instant, donc l'app n'en parle pas. L'écran `/tele` existe déjà ; il sera proposé à l'accueil dès qu'un jeu aura `tele: true` dans `public/js/jeux/`.
- **À plus de deux** : les autres regardent. Qui gagne reste, l'autre passe au bout de la file.
- **Coupure ou page fermée** : on retrouve sa place en rouvrant l'app. Depuis un autre téléphone, il suffit d'entrer le même prénom.
- Un salon est effacé après 48 h sans visite.

## Jeux

| Jeu | Joueurs |
| --- | --- |
| Corridor (Quoridor), plateau en 3D | 2 |
| Qawale, plateau en 3D | 2 |

## Mettre en ligne

Chaque envoi sur `main` lance les tests, puis met l'app en ligne. Il faut une seule fois ajouter le secret `CLOUDFLARE_API_TOKEN` dans ce dépôt (Settings → Secrets and variables → Actions), comme pour Blind Test.

## Essayer sur l'ordinateur

```bash
npm install
npm run local
```

`npm test` vérifie les règles et les salons. `node tests/parcours.cjs` joue des parties complètes dans un vrai navigateur (deux téléphones, une personne qui regarde, une télé). `node tests/parcours-quatre.cjs` joue à Corridor à quatre. `node tests/parcours-ecrans.cjs` vérifie que tout tient sans défiler sur plusieurs tailles d'iPhone. `node tests/parcours-salon.cjs` vérifie la vie du salon (changer de jeu, revenir, quitter). `node tests/parcours-qawale.cjs` joue une partie de Qawale jusqu'à la victoire.

## Organisation

```
src/worker.js        Cloudflare : crée les salons, relaie les connexions, sauvegarde
src/salon.js         un salon : personnes, file, partie, victoires
src/jeux/            règles des jeux (le serveur vérifie chaque coup)
public/js/app.js     écrans du téléphone et de la télé
public/js/regles/    règles partagées entre le serveur et le téléphone (Corridor, Qawale)
public/js/jeux/      plateaux des jeux
public/js/lib/       three.js, réduit à ce qui sert (voir outils/three-entree.js)
public/style.css     toutes les couleurs sont des variables en haut du fichier
outils/              fabrique les textures de bois et les icônes PNG
```

## Ajouter un jeu

1. `src/jeux/mon-jeu.js` : les règles (`creer`, `jouer`, `resultat`). Si le jeu a des secrets, ajouter `vue(etat, place)` : elle ne renvoie que ce que cette personne a le droit de voir.
2. `public/js/jeux/mon-jeu.js` : le nom, le texte de la boîte et le plateau.
3. L'ajouter dans les deux fichiers `index.js`.
4. Donner son ambiance au jeu dans `style.css` : `[data-jeu=mon-jeu]` pour les couleurs de l'affiche et du tapis.
5. Écrire ses règles dans `public/js/jeux/aide.js` : elles s'affichent avec le bouton « Règles ».
5. Tester ses règles dans `tests/salon.test.js`.

Le modèle actuel convient aux jeux chacun son tour, à deux ou à plus : `formats: [2, 4]` dans `src/jeux/` fait apparaître le choix dans le salon. Les jeux de groupe (quiz, dessin…) demanderont d'ajouter des chronos et des réponses en même temps dans `src/salon.js`.
