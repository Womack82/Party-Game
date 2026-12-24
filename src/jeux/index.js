// Règles de tous les jeux, côté serveur. Pour ajouter un jeu : voir « Ajouter un jeu » dans le README.
// Chaque jeu fournit : id, joueurs, creer(premier), jouer(etat, place, coup), resultat(etat),
// et, s'il a des informations secrètes, vue(etat, place) : ce que cette place a le droit de voir
// (place = null pour la télé et les personnes qui regardent).
import corridor from './corridor.js';
import qawale from './qawale.js';
import puissance4 from './puissance4.js';
import morpion from './morpion.js';

export const JEUX = Object.fromEntries([corridor, qawale, puissance4, morpion].map(j => [j.id, j]));
