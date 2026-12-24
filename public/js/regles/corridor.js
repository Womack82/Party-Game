// Règles de Corridor (Quoridor), à deux. Fichier partagé : le serveur s'en sert pour valider chaque coup,
// le téléphone pour montrer les cases possibles et prévenir qu'un mur est interdit.
//
// Case = rangée * 9 + colonne. La place 0 part de la rangée 8 et vise la rangée 0 ; la place 1, l'inverse.
// Mur { o, r, c } avec r et c de 0 à 7 : posé au croisement situé en bas à droite de la case (r, c).
//   o 'h' : entre les rangées r et r+1, le long des colonnes c et c+1.
//   o 'v' : entre les colonnes c et c+1, le long des rangées r et r+1.
export const N = 9, MURS = 10;
export const but = place => (place === 0 ? 0 : N - 1);
const PAS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const dans = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

export const creer = premier => ({ pions: [8 * N + 4, 4], murs: [], reste: [MURS, MURS], tour: premier, dernier: null });

const cle = (o, r, c) => o + r + c;
const index = murs => new Set(murs.map(m => cle(m.o, m.r, m.c)));
function ferme(set, r, c, dr, dc) { // y a-t-il un mur entre (r, c) et sa voisine ?
  if (dr) { const h = dr > 0 ? r : r - 1; return set.has(cle('h', h, c)) || set.has(cle('h', h, c - 1)); }
  const v = dc > 0 ? c : c - 1; return set.has(cle('v', r, v)) || set.has(cle('v', r - 1, v));
}

// Cases où ce pion peut aller, sauts compris
export function deplacements(etat, place) {
  const set = index(etat.murs), moi = etat.pions[place], autre = etat.pions[1 - place], cases = [];
  const r = Math.floor(moi / N), c = moi % N;
  for (const [dr, dc] of PAS) {
    const r1 = r + dr, c1 = c + dc;
    if (!dans(r1, c1) || ferme(set, r, c, dr, dc)) continue;
    if (r1 * N + c1 !== autre) { cases.push(r1 * N + c1); continue; }
    // L'autre pion est juste devant : on saute par-dessus…
    const r2 = r1 + dr, c2 = c1 + dc;
    if (dans(r2, c2) && !ferme(set, r1, c1, dr, dc)) { cases.push(r2 * N + c2); continue; }
    // … ou, si un mur ou le bord gêne, on passe en diagonale
    for (const [er, ec] of dr ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]]) {
      if (dans(r1 + er, c1 + ec) && !ferme(set, r1, c1, er, ec)) cases.push((r1 + er) * N + c1 + ec);
    }
  }
  return cases;
}

function atteint(set, depart, rangee) {
  const vu = new Uint8Array(N * N), file = [depart]; vu[depart] = 1;
  for (let k = 0; k < file.length; k++) {
    const r = Math.floor(file[k] / N), c = file[k] % N;
    if (r === rangee) return true;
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
  if (![0, 1].every(p => atteint(set, etat.pions[p], but(p)))) return 'Interdit : ce mur fermerait tout passage.';
  return null;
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
  etat.tour = 1 - place;
  return true;
}
export function resultat({ pions }) {
  const g = [0, 1].find(p => Math.floor(pions[p] / N) === but(p));
  return g === undefined ? null : { gagnant: g };
}
