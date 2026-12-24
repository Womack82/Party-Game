// Affichage de tous les jeux. L'ordre est celui de l'étagère.
// Chaque jeu : { id, nom, resume, invitation (« viens jouer … »),
//   exemple (état montré sur la boîte) ou image (photo de la boîte),
//   dernier(etat) → { place, texte } du dernier coup, pour les lecteurs d'écran,
//   detail(etat, place) (facultatif) : petit texte à côté du nom,
//   groupe: true (facultatif) : jeu à plusieurs ; le filtre « À deux / En groupe » apparaît alors à l'accueil,
//   tele: true (facultatif) : ce jeu se joue avec une télé. L'accueil explique alors comment l'ouvrir,
//   creer(el, jouer, { ma, tele }) → { maj(partie, actif), fermer() (facultatif) } }. jouer = null si on ne fait que regarder.
import corridor from './corridor.js';
import qawale from './qawale.js';
import puissance4 from './puissance4.js';
import morpion from './morpion.js';

export const JEUX = [corridor, qawale, puissance4, morpion];
export const jeu = id => JEUX.find(j => j.id === id);
