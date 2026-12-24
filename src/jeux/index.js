// Règles de tous les jeux, côté serveur. Pour ajouter un jeu : voir « Ajouter un jeu » dans le README.
// Chaque jeu fournit : id, joueurs (et formats, par exemple [2, 4], si on a le choix du nombre), creer(premier, nombre), jouer(etat, place, coup), resultat(etat),
// abandonner(etat, place) si on peut continuer à plus de deux après un départ,
// et, s'il a des informations secrètes, vue(etat, place) : ce que cette place a le droit de voir
// (place = null pour la télé et les personnes qui regardent).
import corridor from './corridor.js';
import qawale from './qawale.js';

export const JEUX = Object.fromEntries([corridor, qawale].map(j => [j.id, j]));
