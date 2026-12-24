// Règles de Qawale, à deux, sur 4 × 4 cases. Fichier partagé entre le serveur et le téléphone.
// piles[case] = pierres de bas en haut : 0 et 1 pour les joueurs, 2 pour les pierres neutres.
// À son tour : ajouter une pierre sur une pile, puis déplacer toute la pile en laissant une pierre par case,
// en commençant par celle du dessous. Pas de diagonale, pas de demi-tour immédiat (mais on peut repasser plus tard).
export const N = 4, PIERRES = 8, NEUTRE = 2;
export const LIGNES = [0, 1, 2, 3].flatMap(i => [[0, 1, 2, 3].map(j => i * 4 + j), [0, 1, 2, 3].map(j => j * 4 + i)]).concat([[0, 5, 10, 15], [3, 6, 9, 12]]);

export const creer = premier => ({
  piles: Array.from({ length: N * N }, (_, i) => ([0, 3, 12, 15].includes(i) ? [NEUTRE, NEUTRE] : [])),
  reste: [PIERRES, PIERRES], tour: premier, dernier: null,
});

// Cases voisines où poser la prochaine pierre, sans revenir d'où l'on vient
export function suivantes(ici, avant) {
  const r = Math.floor(ici / N), c = ici % N;
  return [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([a, b]) => r + a >= 0 && r + a < N && c + b >= 0 && c + b < N)
    .map(([a, b]) => (r + a) * N + c + b).filter(i => i !== avant);
}

export function jouer(etat, place, { de, chemin }) {
  if (place !== etat.tour || !etat.reste[place] || !Number.isInteger(de) || !etat.piles[de]?.length) return false;
  const pile = [...etat.piles[de], place];
  if (!Array.isArray(chemin) || chemin.length !== pile.length) return false;
  for (let k = 0, ici = de, avant = null; k < chemin.length; avant = ici, ici = chemin[k++]) if (!suivantes(ici, avant).includes(chemin[k])) return false;
  etat.piles[de] = [];
  chemin.forEach((i, k) => etat.piles[i].push(pile[k]));
  etat.reste[place]--; etat.tour = 1 - place; etat.dernier = { place, de, chemin: [...chemin] };
  return true;
}

// Seule la pierre du dessus compte. Si un coup aligne les deux couleurs, la personne qui vient de jouer gagne.
export function resultat({ piles, reste, dernier }) {
  if (!dernier) return null;
  const dessus = i => piles[i].at(-1);
  for (const p of [dernier.place, 1 - dernier.place]) {
    const l = LIGNES.filter(x => x.every(i => dessus(i) === p));
    if (l.length) return { gagnant: p, ligne: [...new Set(l.flat())] };
  }
  return reste[0] || reste[1] ? null : { gagnant: null, ligne: [] };
}
