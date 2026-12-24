// Morpion : grille de 3 × 3, trois signes alignés pour gagner.
const LIGNES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

export default {
  id: 'morpion',
  joueurs: 2,
  creer: premier => ({ cases: Array(9).fill(null), tour: premier, dernier: null }),

  jouer(etat, place, { i }) {
    if (place !== etat.tour || !Number.isInteger(i) || i < 0 || i > 8 || etat.cases[i] !== null) return false;
    etat.cases[i] = place; etat.dernier = i; etat.tour = 1 - place;
    return true;
  },

  resultat({ cases }) {
    const gagnantes = LIGNES.filter(([a, b, c]) => cases[a] !== null && cases[a] === cases[b] && cases[a] === cases[c]);
    if (gagnantes.length) return { gagnant: cases[gagnantes[0][0]], ligne: [...new Set(gagnantes.flat())] };
    return cases.includes(null) ? null : { gagnant: null, ligne: [] };
  },
};
