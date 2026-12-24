// Affichage de tous les jeux. L'ordre est celui du mur d'affiches.
// Chaque jeu : { id, nom, resume, invitation (« viens jouer … »),
//   image (photo du plateau, faite par outils/affiches-3d.cjs),
//   dernier(etat) → { place, texte } du dernier coup, pour les lecteurs d'écran,
//   detail(etat, place) (facultatif) : petit texte à côté du nom,
//   groupe: true (facultatif) : jeu à plusieurs ; le filtre « À deux / En groupe » apparaît alors à l'accueil,
//   tele: true (facultatif) : ce jeu se joue avec une télé. L'accueil explique alors comment l'ouvrir,
//   creer(el, jouer, { ma, tele, nb }) → { maj(partie, actif), fermer() (facultatif) } }. jouer = null si on ne fait que regarder.
import corridor from './corridor.js';
import qawale from './qawale.js';

export const JEUX = [corridor, qawale];
export const jeu = id => JEUX.find(j => j.id === id);
