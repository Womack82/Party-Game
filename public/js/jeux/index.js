// Affichage de tous les jeux. L'ordre est celui de l'étagère.
// Chaque jeu : { id, nom, resume, exemple (plateau montré sur la boîte), coup(i) (phrase pour les lecteurs d'écran),
//               creer(el, jouer) → { maj(partie, actif) } }
import puissance4 from './puissance4.js';
import morpion from './morpion.js';

export const JEUX = [puissance4, morpion];
export const jeu = id => JEUX.find(j => j.id === id);
