# Règles du projet « Party Game »

## Le projet

- App qui regroupe de nombreux jeux à deux ou à plusieurs. Chacun joue sur son téléphone, et on peut jouer à distance.
- **Pas de télé par défaut** : Alex précise lui-même quels jeux en ont besoin (24/12/2026). Ne jamais en ajouter ni en parler dans l'app sans sa demande. Pour un jeu désigné : `tele: true` dans son fichier de `public/js/jeux/`.
- Surtout sur **iPhone**. Interface en **français**, tutoiement. PWA sans framework ni compilation.
- Cloudflare Workers + Durable Objects (comme `blind-test`), pas GitHub Pages : les parties en direct demandent un serveur.
- Blind Test et Loups-garous restent des apps séparées (choix d'Alex, 24/12/2026).
- Organisation du code et ajout d'un jeu : voir `README.md`. À faire : `TODO.md`.

## Façon de travailler

- Alex débute en programmation : expliquer brièvement, avec des mots simples.
- Signaler les points qui posent problème avant de coder.
- **Ne pas proposer d'autres jeux** (demande d'Alex, 24/12/2026) : ni suggestion, ni question « quel jeu ensuite ? ». Alex dira lui-même quand en ajouter un.
- Un commit par étape, directement sur `main`, puis `git push`.
- Aucune clé secrète ni donnée personnelle dans Git.

## Règles techniques

- Règles nécessaires aussi sur le téléphone (cases possibles, coups interdits) : un seul fichier dans `public/js/regles/`, importé par le serveur. Le serveur revérifie toujours.
- Nombre de personnes au choix : `formats: [2, 4]` dans `src/jeux/` ; le salon affiche deux boutons, avec 2 ou 4 pions dessinés et leur texte (demande d'Alex). À quatre à Corridor, les places tournent dans le sens des aiguilles d'une montre et chacun voit le plateau depuis son côté (`coteDe`).
- Plateaux 3D (Corridor, Qawale) : base commune dans `public/js/jeux/scene-3d.js`, qui ne redessine que si quelque chose bouge. Après un changement d'aspect, refaire les affiches : `node outils/affiches-3d.cjs`.
- Quitter (demande d'Alex, 24/12/2026) : garder sa place et rejoindre depuis l'accueil, ou abandonner. À deux l'autre gagne ; à plus, les autres continuent (`abandonner(etat, place)` du jeu).
- **Chaque coup se valide** (demande d'Alex, 24/12/2026) : le coup est montré à l'essai, puis « Valider » ou « Annuler ». Rien n'est envoyé au premier toucher. À faire dans tous les jeux.
- Notifications (demande d'Alex) : `src/push.js`, `public/sw.js`, `prevenir()` dans `src/salon.js`. Actives d'office, **sans bouton ni lien** : l'autorisation du téléphone est demandée au premier toucher dans un salon. Envoyées seulement à qui n'a pas l'app sous les yeux. Les clés du serveur sont créées et gardées par Cloudflare, jamais dans Git. Sur iPhone, il faut l'app sur l'écran d'accueil. Un nouveau jeu doit avoir `nom` dans `src/jeux/` et `etat.tour`.
- Le serveur décide de tout : il vérifie chaque coup. Une information secrète (cartes, bateaux…) ne part jamais vers un autre téléphone : utiliser `vue()`.
- L'état d'un salon doit rester du JSON simple : il est relu quand Cloudflare réveille le salon. Pas de `setTimeout` pour un chrono de jeu (il se perd en veille) : utiliser une alarme du Durable Object.
- Version : v1.0, puis v1.1, v1.2… à chaque changement, dans `public/version.json`, `VERSION` de `public/js/app.js` et `package.json` (1.1.0). L'app se recharge seule quand ce numéro change : ne pas retirer ce mécanisme.
- Avant de pousser : `npm test`, puis `npm run local` et `node tests/parcours.cjs`.

## Design

- L'accueil est un **mur d'affiches** (choix d'Alex, 24/12/2026) : page neutre en noir sur blanc (Archivo large), une bande par jeu avec ses couleurs, son écriture et son vrai plateau. La dernière partie jouée passe en premier, sans texte pour le dire (demande d'Alex). Le salon qu'on vient de quitter se rejoint par un bouton sous « Règles », sur l'affiche de son jeu. **Chaque jeu a sa propre ambiance**, déclarée par `data-jeu` (`--affiche`, `--affiche-encre`, `--feutre…`) ; le salon et la partie prennent l'ambiance du jeu.
- Canvas des propositions : https://claude.ai/artifact/AqkcnVCn77iCDtPZh6WuGN
- Corridor doit ressembler au vrai jeu (photo fournie par Alex) : plateau acajou laqué aux cases en relief, murs d'érable clair debout dans les rainures, pions tournés.
- Corridor : les murs restants (vrais murs 3D, même taille que sur le plateau) sont posés devant la personne et se glissent sur le plateau (demande d'Alex). Pendant le geste, le mur se tient au-dessus du doigt pour rester visible.
- Qawale doit ressembler au vrai jeu (photo fournie par Alex) : plateau noir laqué aux emplacements cernés d'un filet clair, galets bordeaux et bois clair, galets neutres moutarde. Fond vert-gris de sentier, titres en Titan One. Règles : la pierre du dessous tombe en premier, pas de diagonale, pas de demi-tour immédiat, 2 pierres neutres par coin.
- Puissance 4 et Morpion ont été retirés à la demande d'Alex (24/12/2026) : ne pas les remettre ni les proposer.
- Icône choisie par Alex (24/12/2026) : « Face à face », deux pions tête-bêche noir et sable. Source : `public/icons/icon.svg` ; après une retouche, `node outils/icones.cjs` et augmenter `?v=` dans `index.html` et le manifeste.
- **Boutons : couleur unie, jamais de texture bois** (demande d'Alex, 24/12/2026). Variables `--bouton` et `--bouton-encre` de chaque jeu. Le bois est réservé aux plateaux et aux pièces.
- Pendant une partie, tout tient dans l'écran sans défiler, bouton du bas compris, et on ne peut pas zoomer (demandes d'Alex). Le plateau rétrécit s'il le faut. Vérifier avec `node tests/parcours-ecrans.cjs`.
- Jeux en bois : titres en Caprasimo, texte en Gabarito. Couleurs : seulement les variables en haut de `style.css`.
- Les deux camps se distinguent aussi par la forme, jamais par la couleur seule. Exception voulue par Alex : à quatre à Corridor, les pions sont identiques, aux couleurs de la boîte (aubergine, bois pâle, violine, hêtre).
- Interdits : fond crème, titre à empattements avec un mot en italique, petites étiquettes en majuscules, dégradés violets, cartes identiques avec icône, emojis, textes de remplissage.
- Zones à toucher d'au moins 44 px, texte d'au moins 16 px, contraste 4.5:1, `prefers-reduced-motion` respecté.
