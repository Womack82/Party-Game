// Puissance 4 : 7 colonnes, 6 rangées, 4 pions alignés pour gagner.
// cases[rangée * 7 + colonne], rangée 0 = tout en haut. Valeur : null, ou la place (0 ou 1).
const COLS = 7, RANGS = 6;
const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [1, -1]];

export default {
  id: 'puissance4',
  joueurs: 2,
  creer: premier => ({ cases: Array(COLS * RANGS).fill(null), tour: premier, dernier: null }),

  // Renvoie true si le coup est accepté
  jouer(etat, place, { col }) {
    if (place !== etat.tour || !Number.isInteger(col) || col < 0 || col >= COLS) return false;
    for (let r = RANGS - 1; r >= 0; r--) {
      const i = r * COLS + col;
      if (etat.cases[i] !== null) continue;
      etat.cases[i] = place; etat.dernier = i; etat.tour = 1 - place;
      return true;
    }
    return false; // colonne pleine
  },

  resultat({ cases, dernier }) {
    if (dernier === null) return null;
    const p = cases[dernier], r0 = Math.floor(dernier / COLS), c0 = dernier % COLS;
    const ligne = new Set();
    for (const [dr, dc] of DIRECTIONS) {
      const suite = [dernier];
      for (const s of [1, -1]) {
        for (let r = r0 + s * dr, c = c0 + s * dc; r >= 0 && r < RANGS && c >= 0 && c < COLS && cases[r * COLS + c] === p; r += s * dr, c += s * dc) suite.push(r * COLS + c);
      }
      if (suite.length >= 4) suite.forEach(i => ligne.add(i));
    }
    if (ligne.size) return { gagnant: p, ligne: [...ligne] };
    return cases.includes(null) ? null : { gagnant: null, ligne: [] };
  },
};
