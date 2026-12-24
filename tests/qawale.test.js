import test from 'node:test';
import assert from 'node:assert/strict';
import * as Q from '../public/js/regles/qawale.js';
const vide = (cases, dernier = { place: 0 }) => ({ piles: Array.from({ length: 16 }, (_, i) => cases[i] ?? []), reste: [5, 5], tour: 0, dernier });

test('départ : deux pierres neutres dans chaque coin, huit pierres chacun', () => {
  const e = Q.creer(1);
  assert.equal(e.piles.flat().length, 8); assert.deepEqual(e.piles[15], [2, 2]); assert.deepEqual(e.reste, [8, 8]); assert.equal(e.tour, 1);
});
test('la pierre du dessous tombe en premier, la case de départ se vide', () => {
  const e = Q.creer(0);
  assert.ok(Q.jouer(e, 0, { de: 0, chemin: [1, 2, 6] }));
  assert.deepEqual([e.piles[0], e.piles[1], e.piles[2], e.piles[6]], [[], [2], [2], [0]]);
  assert.equal(e.reste[0], 7); assert.equal(e.tour, 1);
});
test('coups refusés : demi-tour, diagonale, bord, longueur, case vide, tour', () => {
  const e = Q.creer(0);
  for (const m of [{ de: 0, chemin: [1, 0, 1] }, { de: 0, chemin: [1, 2, 1] }, { de: 0, chemin: [5, 6, 7] }, { de: 3, chemin: [4, 5, 6] }, { de: 0, chemin: [1, 2] }, { de: 0, chemin: [1, 2, 3, 7] },
    { de: 5, chemin: [6] }, { de: 0 }, { de: '0', chemin: [1, 2, 6] }, { de: 0, chemin: '126' }, { de: 0, chemin: [1, 2, null] }, { de: 99, chemin: [] }]) assert.equal(Q.jouer(e, 0, m), false, JSON.stringify(m));
  assert.equal(Q.jouer(e, 1, { de: 0, chemin: [1, 2, 6] }), false);
  assert.deepEqual(e, Q.creer(0));
});
test('on peut faire une boucle et repasser sur une case', () => {
  const e = vide({ 5: [2, 2, 2, 1] });
  assert.ok(Q.jouer(e, 0, { de: 5, chemin: [6, 10, 9, 5, 6] }));
  assert.deepEqual([e.piles[5], e.piles[6], e.piles[9], e.piles[10]], [[1], [2, 0], [2], [2]]);
});
test('victoire : vue du dessus, dans les trois sens ; double alignement ; égalité', () => {
  assert.equal(Q.resultat(vide({ 0: [1, 0], 1: [0], 2: [2, 0], 3: [0] })).gagnant, 0);
  assert.equal(Q.resultat(vide({ 0: [0, 1], 1: [0], 2: [0], 3: [0] })), null);
  assert.deepEqual(Q.resultat(vide({ 3: [1], 6: [1], 9: [1], 12: [1] })), { gagnant: 1, ligne: [3, 6, 9, 12] });
  assert.equal(Q.resultat(vide({ 1: [0], 5: [0], 9: [0], 13: [0] })).gagnant, 0);
  const deux = { 0: [0], 1: [0], 2: [0], 3: [0], 4: [1], 5: [1], 6: [1], 7: [1] };
  assert.equal(Q.resultat(vide(deux, { place: 1 })).gagnant, 1); assert.equal(Q.resultat(vide(deux, { place: 0 })).gagnant, 0);
  assert.equal(Q.resultat(vide({ 0: [0, 0, 0, 0] })), null, 'une pile ne compte pas');
  assert.deepEqual(Q.resultat({ ...vide({}), reste: [0, 0] }), { gagnant: null, ligne: [] });
});
test('300 parties au hasard : toujours finies en 16 coups, aucune pierre perdue', () => {
  for (let k = 0; k < 300; k++) {
    const e = Q.creer(k % 2); let n = 0;
    while (!Q.resultat(e)) {
      const possibles = e.piles.flatMap((p, i) => (p.length ? [i] : [])), de = possibles[Math.floor(Math.random() * possibles.length)], chemin = [];
      for (let ici = de, avant = null; chemin.length <= e.piles[de].length;) { const s = Q.suivantes(ici, avant), x = s[Math.floor(Math.random() * s.length)]; chemin.push(x); avant = ici; ici = x; }
      assert.ok(Q.jouer(e, e.tour, { de, chemin })); assert.equal(e.piles.flat().length, 8 + ++n); assert.ok(n <= 16);
    }
  }
});
