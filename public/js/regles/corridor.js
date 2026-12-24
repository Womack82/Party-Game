// Règles de Corridor (Quoridor), à deux ou à quatre. Fichier partagé : le serveur s'en sert pour valider chaque coup,
// le téléphone pour montrer les cases possibles et prévenir qu'un mur est interdit.
//
// Case = rangée * 9 + colonne. Côtés du plateau, dans le sens des aiguilles d'une montre :
//   0 en bas (rangée 8), 1 à gauche (colonne 0), 2 en haut (rangée 0), 3 à droite (colonne 8).
// Chacun part du milieu de son côté et vise celui d'en face. À deux, on occupe les côtés 0 et 2.
// Mur { o, r, c } avec r et c de 0 à 7 : posé au croisement situé en bas à droite de la case (r, c).
//   o 'h' : entre les rangées r et r+1, le long des colonnes c et c+1.
//   o 'v' : entre les colonnes c et c+1, le long des rangées r et r+1.
export const N = 9, MURS = { 2: 10, 4: 5 };
export const coteDe = (nb, place) => (nb === 2 ? place * 2 : place);
const DEPART = [8 * N + 4, 4 * N, 4, 4 * N + 8];
const arrive = (cote, i) => [i < N, i % N === N - 1, i >= N * (N - 1), i % N === 0][cote];
const PAS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const dans = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

export function creer(premier, nb = 2) {
  const places = [...Array(nb).keys()];
  return { pions: places.map(p => DEPART[coteDe(nb, p)]), murs: [], reste: places.map(() => MURS[nb]), tour: premier, dernier: null };
}

const cle = (o, r, c) => o + r + c;
const index = murs => new Set(murs.map(m => cle(m.o, m.r, m.c)));
function ferme(set, r, c, dr, dc) { // y a-t-il un mur entre (r, c) et sa voisine ?
  if (dr) { const h = dr > 0 ? r : r - 1; return set.has(cle('h', h, c)) || set.has(cle('h', h, c - 1)); }
  const v = dc > 0 ? c : c - 1; return set.has(cle('v', r, v)) || set.has(cle('v', r - 1, v));
}

// Cases où ce pion peut aller, sauts compris
export function deplacements(etat, place) {
  const set = index(etat.murs), moi = etat.pions[place], cases = [], pris = (r, c) => etat.pions.includes(r * N + c);
  const r = Math.floor(moi / N), c = moi % N;
  for (const [dr, dc] of PAS) {
    const r1 = r + dr, c1 = c + dc;
    if (!dans(r1, c1) || ferme(set, r, c, dr, dc)) continue;
    if (!pris(r1, c1)) { cases.push(r1 * N + c1); continue; }
    // Un autre pion est juste devant : on saute par-dessus…
    const r2 = r1 + dr, c2 = c1 + dc;
    if (dans(r2, c2) && !ferme(set, r1, c1, dr, dc) && !pris(r2, c2)) { cases.push(r2 * N + c2); continue; }
    // … ou, si un mur, le bord ou un deuxième pion gêne, on passe en diagonale
    for (const [er, ec] of dr ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]]) {
      if (dans(r1 + er, c1 + ec) && !ferme(set, r1, c1, er, ec) && !pris(r1 + er, c1 + ec)) cases.push((r1 + er) * N + c1 + ec);
    }
  }
  return [...new Set(cases)]; // deux sauts peuvent mener à la même case
}

function atteint(set, depart, cote) {
  const vu = new Uint8Array(N * N), file = [depart]; vu[depart] = 1;
  for (let k = 0; k < file.length; k++) {
    if (arrive(cote, file[k])) return true;
    const r = Math.floor(file[k] / N), c = file[k] % N;
    for (const [dr, dc] of PAS) {
      const i = (r + dr) * N + c + dc;
      if (dans(r + dr, c + dc) && !vu[i] && !ferme(set, r, c, dr, dc)) { vu[i] = 1; file.push(i); }
    }
  }
  return false;
}

// null si le mur est permis, sinon la raison du refus
export function refusMur(etat, place, { o, r, c }) {
  const ok = x => Number.isInteger(x) && x >= 0 && x < N - 1;
  if ((o !== 'h' && o !== 'v') || !ok(r) || !ok(c)) return 'Le mur sort du plateau.';
  if (!etat.reste[place]) return 'Tu n’as plus de mur.';
  const set = index(etat.murs), [a, b] = o === 'h' ? [[r, c - 1], [r, c + 1]] : [[r - 1, c], [r + 1, c]];
  if (set.has(cle('h', r, c)) || set.has(cle('v', r, c)) || set.has(cle(o, ...a)) || set.has(cle(o, ...b))) return 'Un autre mur est déjà là.';
  set.add(cle(o, r, c));
  if (!etat.pions.every((i, p) => i < 0 || atteint(set, i, coteDe(etat.pions.length, p)))) return 'Interdit : ce mur fermerait tout passage.';
  return null;
}

// Au tour de la prochaine personne encore en jeu qui peut faire quelque chose
function suivant(etat, place) {
  const nb = etat.pions.length, ordre = Array.from({ length: nb }, (_, k) => (place + k + 1) % nb).filter(p => etat.pions[p] >= 0);
  etat.tour = ordre.find(p => peutJouer(etat, p)) ?? ordre[0];
}
// À quatre : le pion quitte le plateau (case -1), ses murs posés restent, les autres continuent
export function abandonner(etat, place) {
  etat.pions[place] = -1; etat.reste[place] = 0;
  if (etat.tour === place) suivant(etat, place);
}
function peutJouer(etat, place) {
  if (deplacements(etat, place).length) return true;
  if (!etat.reste[place]) return false;
  for (let k = 0; k < 2 * (N - 1) ** 2; k++) if (!refusMur(etat, place, { o: k % 2 ? 'v' : 'h', r: (k >> 1) >> 3, c: (k >> 1) & 7 })) return true;
  return false;
}

export function jouer(etat, place, { depl, mur }) {
  if (place !== etat.tour) return false;
  if (mur && typeof mur === 'object') {
    if (refusMur(etat, place, mur)) return false;
    const { o, r, c } = mur;
    etat.murs.push({ o, r, c }); etat.reste[place]--; etat.dernier = { place, mur: { o, r, c } };
  } else {
    if (!deplacements(etat, place).includes(depl)) return false;
    etat.dernier = { place, de: etat.pions[place], a: depl }; etat.pions[place] = depl;
  }
  // À quatre, un pion entouré qui n'a plus de mur passe son tour
  suivant(etat, place);
  return true;
}
export function resultat({ pions }) {
  const g = pions.findIndex((i, p) => i >= 0 && arrive(coteDe(pions.length, p), i));
  return g < 0 ? null : { gagnant: g };
}
