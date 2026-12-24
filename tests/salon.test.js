import test from 'node:test';
import assert from 'node:assert/strict';
import { Salon, nettoyerNom } from '../src/salon.js';
import { JEUX } from '../src/jeux/index.js';

const nouveau = (d = {}) => new Salon({ jeu: 'puissance4', ...d });
function lien(salon) {
  const l = { id: null, tele: false, recu: [], envoyer(o) { this.recu.push(structuredClone(o)); }, fermer() { this.ferme = true; } };
  salon.ajouterLien(l);
  l.dire = m => salon.message(l, JSON.stringify(m));
  l.vue = () => l.recu.filter(m => m.t === 'salon').at(-1);
  return l;
}
function entrer(salon, nom) { const l = lien(salon); l.dire({ t: 'bonjour', nom }); return l; }
const coup = (l, c) => l.dire({ t: 'coup', n: l.vue().partie.n, ...c });
// a gagne au Puissance 4 si c'est à elle de commencer
function gagner(a, b, aCommence) {
  if (!aCommence) coup(b, { col: 6 });
  for (let i = 0; i < 4; i++) { coup(a, { col: 0 }); if (i < 3) coup(b, { col: 1 }); }
}

test('puissance 4 : les quatre directions, colonne pleine, match nul', () => {
  const j = JEUX.puissance4;
  const partie = cols => { const e = j.creer(0); for (const col of cols) assert.ok(j.jouer(e, e.tour, { col })); return j.resultat(e); };
  assert.deepEqual(partie([0, 0, 1, 1, 2, 2, 3]).ligne.sort(), [35, 36, 37, 38]);
  assert.equal(partie([0, 1, 0, 1, 0, 1, 0]).gagnant, 0);
  assert.equal(partie([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]).gagnant, 0);
  assert.equal(partie([6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3]).gagnant, 0);
  assert.equal(partie([0, 0, 1, 1, 2, 2]), null);
  // pas d'alignement qui passe d'un bord à l'autre
  assert.equal(partie([5, 5, 6, 6, 0, 0, 1]), null);
  const e = j.creer(0); for (let i = 0; i < 6; i++) j.jouer(e, e.tour, { col: 2 });
  assert.equal(j.jouer(e, e.tour, { col: 2 }), false);
  for (const col of [-1, 7, 1.5, '1', null, undefined]) assert.equal(j.jouer(e, e.tour, { col }), false);
  const plein = [...'0011001', ...'1100110', ...'0011001', ...'1100110', ...'0011001', ...'1100110'].map(Number);
  assert.deepEqual(j.resultat({ cases: plein, dernier: 3 }), { gagnant: null, ligne: [] });
});

test('morpion : victoire, match nul, case prise', () => {
  const j = JEUX.morpion;
  const partie = is => { const e = j.creer(0); for (const i of is) j.jouer(e, e.tour, { i }); return j.resultat(e); };
  assert.deepEqual(partie([0, 3, 1, 4, 2]), { gagnant: 0, ligne: [0, 1, 2] });
  assert.deepEqual(partie([0, 1, 2, 4, 3, 5, 7, 6, 8]), { gagnant: null, ligne: [] });
  const e = j.creer(0); j.jouer(e, 0, { i: 4 });
  assert.equal(j.jouer(e, 1, { i: 4 }), false);
});

test('on joue chacun son tour, seul celui dont c’est le tour peut jouer', () => {
  const s = nouveau({ code: '1234' }); const a = entrer(s, 'Alix'), b = entrer(s, 'Bo'), tele = lien(s);
  tele.dire({ t: 'bonjour', tele: true });
  assert.ok(a.dire({ t: 'lancer' }));
  assert.equal(tele.vue().partie.ma, null);
  assert.equal(coup(b, { col: 0 }), false);
  assert.ok(coup(a, { col: 0 }));
  assert.equal(b.dire({ t: 'coup', n: 0, col: 0 }), false, 'coup périmé');
  assert.equal(tele.dire({ t: 'coup', n: 1, col: 0 }), false);
  assert.equal(b.dire({ t: 'jeu', jeu: 'morpion' }), false, 'pas de changement en pleine partie');
  assert.ok(coup(b, { col: 0 }));
});

test('revanche à deux : chacun garde sa couleur et on alterne qui commence', () => {
  const s = nouveau(); const a = entrer(s, 'A'), b = entrer(s, 'B');
  a.dire({ t: 'lancer' }); gagner(a, b, true);
  assert.equal(a.vue().partie.resultat.gagnant, 0);
  assert.equal(a.vue().personnes[0].victoires, 1);
  assert.equal(coup(b, { col: 3 }), false, 'partie finie');
  b.dire({ t: 'lancer' });
  assert.equal(a.vue().partie.ma, 0);
  assert.equal(a.vue().partie.etat.tour, 1);
});

test('à trois : qui gagne reste, la personne suivante prend la place et commence', () => {
  const s = nouveau(); const a = entrer(s, 'A'), b = entrer(s, 'B'), c = entrer(s, 'C');
  a.dire({ t: 'lancer' });
  assert.equal(c.vue().partie.ma, null);
  assert.equal(coup(c, { col: 0 }), false);
  gagner(a, b, true);
  a.dire({ t: 'lancer' });
  assert.deepEqual(a.vue().partie.places, [a.id, c.id]);
  assert.equal(c.vue().partie.etat.tour, 1);
  assert.equal(b.vue().partie.ma, null);
});

test('reconnexion : par jeton, puis par prénom ; prénom déjà pris', () => {
  const s = nouveau(); const a = entrer(s, 'Alix'), b = entrer(s, 'Bo');
  a.dire({ t: 'lancer' }); coup(a, { col: 3 });
  const { jeton } = a.recu.find(m => m.t === 'bienvenue');
  s.retirerLien(a);
  assert.equal(b.vue().personnes[0].la, false);
  const a2 = lien(s); a2.dire({ t: 'bonjour', jeton });
  assert.equal(a2.id, a.id); assert.equal(a2.vue().partie.ma, 0);
  s.retirerLien(a2);
  const a3 = entrer(s, 'alix'); assert.equal(a3.id, a.id);
  const autre = entrer(s, 'ALIX'); assert.notEqual(autre.id, a.id);
  assert.equal(s.personne(autre.id).nom, 'ALIX 2');
  const sans = lien(s); sans.dire({ t: 'bonjour' }); assert.deepEqual(sans.recu, [{ t: 'nom' }]);
});

test('les jetons ne sont jamais envoyés aux autres', () => {
  const s = nouveau(); const a = entrer(s, 'A'), b = entrer(s, 'B'); a.dire({ t: 'lancer' });
  const { jeton } = a.recu.find(m => m.t === 'bienvenue');
  assert.ok(!JSON.stringify(b.recu).includes(jeton));
});

test('départs : quitter arrête la partie, on ne peut retirer que les absents', () => {
  const s = nouveau(); const a = entrer(s, 'A'), b = entrer(s, 'B'), c = entrer(s, 'C');
  a.dire({ t: 'lancer' });
  assert.equal(c.dire({ t: 'arreter' }), false, 'on n’arrête pas la partie des autres');
  assert.equal(a.dire({ t: 'retirer', id: b.id }), false);
  b.dire({ t: 'quitter' });
  assert.ok(b.ferme); assert.equal(a.vue().partie, null); assert.equal(a.vue().personnes.length, 2);
  s.retirerLien(c);
  assert.equal(a.dire({ t: 'lancer' }), false, 'il faut deux personnes connectées');
  assert.ok(a.dire({ t: 'retirer', id: c.id }));
});

test('messages invalides ignorés, état sauvegardable', () => {
  const s = nouveau({ code: '1' }); const a = entrer(s, 'A'), b = entrer(s, 'B');
  for (const m of ['', 'null', '[]', '3', '{"t":"jeu","jeu":"__proto__"}', '{"t":"jeu","jeu":"constructor"}', '{"t":"coup"}']) assert.equal(s.message(a, m), false);
  a.dire({ t: 'lancer' }); coup(a, { col: 1 });
  const s2 = new Salon(JSON.parse(JSON.stringify(s.d))); const b2 = lien(s2);
  b2.dire({ t: 'bonjour', jeton: s.personne(b.id).jeton });
  assert.equal(b2.vue().partie.ma, 1); assert.ok(coup(b2, { col: 1 }));
  assert.equal(nettoyerNom('  Jean\u202e   Paul  '), 'Jean Paul');
});
