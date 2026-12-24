import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../public/js/regles/corridor.js';
const i = (r, c) => r * 9 + c;
const etat = (a, b, murs = [], tour = 0) => ({ pions: [i(...a), i(...b)], murs, reste: [10, 10], tour, dernier: null });
const h = (r, c) => ({ o: 'h', r, c }), v = (r, c) => ({ o: 'v', r, c });
const tri = a => [...a].sort((x, y) => x - y);

test('départ : pions au milieu, dix murs chacun, trois cases possibles', () => {
  const e = C.creer(0);
  assert.deepEqual(e.pions, [i(8, 4), i(0, 4)]); assert.deepEqual(e.reste, [10, 10]);
  assert.deepEqual(tri(C.deplacements(e, 0)), [i(7, 4), i(8, 3), i(8, 5)]);
});
test('un mur bloque deux cases de large, dans les deux sens', () => {
  const e = etat([4, 4], [0, 0], [h(3, 4), v(4, 3)]);
  assert.deepEqual(tri(C.deplacements(e, 0)), [i(4, 5), i(5, 4)]);
  assert.ok(!C.deplacements(etat([3, 5], [0, 0], [h(3, 4)]), 0).includes(i(4, 5)));
  assert.ok(C.deplacements(etat([3, 6], [0, 0], [h(3, 4)]), 0).includes(i(4, 6)));
});
test('sauts : tout droit, en diagonale derrière un mur ou au bord', () => {
  assert.deepEqual(tri(C.deplacements(etat([4, 4], [3, 4]), 0)), tri([i(2, 4), i(5, 4), i(4, 3), i(4, 5)]));
  assert.deepEqual(tri(C.deplacements(etat([4, 4], [3, 4], [h(2, 4)]), 0)), tri([i(3, 3), i(3, 5), i(5, 4), i(4, 3), i(4, 5)]));
  assert.deepEqual(tri(C.deplacements(etat([4, 4], [3, 4], [h(2, 4), v(3, 4)]), 0)).includes(i(3, 5)), false);
  assert.deepEqual(tri(C.deplacements(etat([1, 0], [0, 0]), 0)), tri([i(0, 1), i(2, 0), i(1, 1)]));
  // un mur entre les deux pions : pas de saut
  assert.deepEqual(tri(C.deplacements(etat([4, 4], [3, 4], [h(3, 4)]), 0)), tri([i(5, 4), i(4, 3), i(4, 5)]));
});
test('murs : chevauchement et croisement interdits, bout à bout permis', () => {
  const e = etat([8, 4], [0, 4], [h(4, 4)]);
  for (const m of [h(4, 4), v(4, 4), h(4, 3), h(4, 5)]) assert.ok(C.refusMur(e, 0, m));
  for (const m of [h(4, 2), h(4, 6), v(5, 4), v(3, 4), v(4, 3)]) assert.equal(C.refusMur(e, 0, m), null);
  for (const m of [h(8, 0), h(0, 8), h(-1, 0), { o: 'x', r: 1, c: 1 }, {}, h('1', 2)]) assert.ok(C.refusMur(e, 0, m));
});
test('on ne peut pas enfermer un pion', () => {
  const e = etat([8, 0], [0, 4], [v(7, 0)]); // couloir de deux cases dans le coin
  assert.match(C.refusMur(e, 0, h(6, 0)) , /passage/);
  const large = etat([8, 4], [0, 4], [h(4, 0), h(4, 2), h(4, 4), h(4, 6)]);
  assert.equal(C.refusMur(large, 0, v(4, 7)), null);
  assert.match(C.refusMur({ ...large, murs: [...large.murs, v(3, 7)] }, 0, h(2, 7)), /passage/);
});
test('jouer : tour, réserve de murs, victoire', () => {
  const e = etat([1, 2], [7, 2]);
  assert.equal(C.jouer(e, 1, { depl: i(8, 2) }), false);
  assert.ok(C.jouer(e, 0, { mur: { ...h(4, 4), piege: 1 } })); assert.deepEqual(e.murs, [h(4, 4)]); assert.equal(e.reste[0], 9);
  assert.equal(C.jouer(e, 1, { depl: '65' }), false); assert.equal(C.jouer(e, 1, {}), false);
  assert.ok(C.jouer(e, 1, { depl: i(8, 2) })); assert.deepEqual(C.resultat(e), { gagnant: 1 });
  e.reste[0] = 0; assert.match(C.refusMur(e, 0, h(0, 0)), /plus de mur/);
});
test('500 parties au hasard : toujours un déplacement possible, jamais d’enfermement', () => {
  for (let k = 0; k < 500; k++) {
    const e = C.creer(k % 2);
    for (let n = 0; n < 200 && !C.resultat(e); n++) {
      const p = e.tour, d = C.deplacements(e, p); assert.ok(d.length);
      const m = { o: Math.random() < .5 ? 'h' : 'v', r: Math.floor(Math.random() * 8), c: Math.floor(Math.random() * 8) };
      if (!(Math.random() < .5 && C.jouer(e, p, { mur: m }))) assert.ok(C.jouer(e, p, { depl: d[Math.floor(Math.random() * d.length)] }));
    }
  }
});

const a4 = (pions, plus = {}) => ({ pions: pions.map(p => i(...p)), murs: [], reste: [5, 5, 5, 5], tour: 0, dernier: null, ...plus });
test('à quatre : un pion par côté, cinq murs, chacun vise le côté d’en face', () => {
  const e = C.creer(2, 4);
  assert.deepEqual(e.pions, [i(8, 4), i(4, 0), i(0, 4), i(4, 8)]); assert.deepEqual(e.reste, [5, 5, 5, 5]); assert.equal(e.tour, 2);
  assert.equal(C.resultat(e), null);
  for (const [p, but] of [[i(0, 7), 0], [i(6, 8), 1], [i(8, 1), 2], [i(2, 0), 3]]) { const f = C.creer(0, 4); f.pions[but] = p; assert.deepEqual(C.resultat(f), { gagnant: but }); }
  // le tour suit les aiguilles d'une montre
  const f = C.creer(3, 4); for (const p of [3, 0, 1, 2, 3]) { assert.equal(f.tour, p); assert.ok(C.jouer(f, p, { depl: C.deplacements(f, p)[0] })); }
});
test('à quatre : on ne saute qu’un pion, jamais sur une case prise', () => {
  const d = C.deplacements(a4([[4, 4], [3, 4], [2, 4], [3, 5]]), 0);
  assert.deepEqual(tri(d), tri([i(3, 3), i(4, 3), i(4, 5), i(5, 4)]));
  // deux chemins vers la même diagonale : une seule fois
  const e = C.deplacements(a4([[4, 4], [3, 4], [4, 5], [8, 8]], { murs: [h(2, 4), v(4, 5)] }), 0);
  assert.equal(new Set(e).size, e.length); assert.ok(e.includes(i(3, 5)));
});
test('à quatre : un mur ne peut enfermer personne', () => {
  // le coin en haut à droite est presque fermé ; la place 3 est dedans
  const e = a4([[8, 4], [4, 0], [0, 4], [4, 8]], { murs: [v(0, 4), v(2, 4), v(4, 4)] });
  assert.equal(C.refusMur(e, 0, h(5, 7)), null);
  assert.match(C.refusMur({ ...e, murs: [...e.murs, h(5, 5)] }, 0, h(5, 7)) ?? '', /passage/);
});
test('à quatre : un pion entouré sans mur passe son tour', () => {
  const e = a4([[2, 0], [0, 0], [1, 0], [5, 5]], { reste: [5, 0, 5, 5], murs: [v(0, 0)] });
  assert.deepEqual(C.deplacements(e, 1), []);
  assert.ok(C.jouer(e, 0, { mur: h(6, 6) })); assert.equal(e.tour, 2);
});
test('300 parties à quatre au hasard : la partie avance toujours', () => {
  for (let k = 0; k < 300; k++) {
    const e = C.creer(k % 4, 4);
    for (let n = 0; n < 300 && !C.resultat(e); n++) {
      const p = e.tour, d = C.deplacements(e, p), m = { o: Math.random() < .5 ? 'h' : 'v', r: Math.floor(Math.random() * 8), c: Math.floor(Math.random() * 8) };
      if (!(Math.random() < .4 && C.jouer(e, p, { mur: m })) && d.length) assert.ok(C.jouer(e, p, { depl: d[Math.floor(Math.random() * d.length)] }));
      assert.equal(new Set(e.pions).size, 4);
    }
  }
});
