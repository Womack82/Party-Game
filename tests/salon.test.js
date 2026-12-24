import test from 'node:test';
import assert from 'node:assert/strict';
import { Salon, nettoyerNom } from '../src/salon.js';

const nouveau = (d = {}) => new Salon({ jeu: 'corridor', ...d });
function lien(salon) {
  const l = { id: null, tele: false, recu: [], envoyer(o) { this.recu.push(structuredClone(o)); }, fermer() { this.ferme = true; } };
  salon.ajouterLien(l);
  l.dire = m => salon.message(l, JSON.stringify(m));
  l.vue = () => l.recu.filter(m => m.t === 'salon').at(-1);
  return l;
}
function entrer(salon, nom) { const l = lien(salon); l.dire({ t: 'bonjour', nom }); return l; }
const coup = (l, c) => l.dire({ t: 'coup', n: l.vue().partie.n, ...c });
// Pas simple à Corridor : la place 0 avance vers la rangée 0, la place 1 va de gauche à droite sur sa rangée
const pas = l => { const { etat, ma } = l.vue().partie, p = etat.pions[ma]; return coup(l, { depl: ma === 0 ? p - 9 : p === 3 ? 2 : 3 }); };
function gagner(a, b, aCommence) {
  if (!aCommence) assert.ok(pas(b));
  for (let i = 0; i < 8; i++) { assert.ok(pas(a)); if (i < 7) assert.ok(pas(b)); }
}

test('on joue chacun son tour, seul celui dont c’est le tour peut jouer', () => {
  const s = nouveau({ code: '1234' }); const a = entrer(s, 'Alix'), b = entrer(s, 'Bo'), tele = lien(s);
  tele.dire({ t: 'bonjour', tele: true });
  assert.ok(a.dire({ t: 'lancer' }));
  assert.equal(tele.vue().partie.ma, null);
  assert.equal(pas(b), false);
  assert.ok(pas(a));
  assert.equal(b.dire({ t: 'coup', n: 0, depl: 3 }), false, 'coup périmé');
  assert.equal(tele.dire({ t: 'coup', n: 1, depl: 3 }), false);
  assert.equal(b.dire({ t: 'jeu', jeu: 'qawale' }), false, 'pas de changement en pleine partie');
  assert.ok(pas(b));
});

test('revanche à deux : chacun garde sa couleur et on alterne qui commence', () => {
  const s = nouveau(); const a = entrer(s, 'A'), b = entrer(s, 'B');
  a.dire({ t: 'lancer' }); gagner(a, b, true);
  assert.equal(a.vue().partie.resultat.gagnant, 0);
  assert.equal(a.vue().personnes[0].victoires, 1);
  assert.equal(pas(b), false, 'partie finie');
  b.dire({ t: 'lancer' });
  assert.equal(a.vue().partie.ma, 0);
  assert.equal(a.vue().partie.etat.tour, 1);
});

test('à trois : qui gagne reste, la personne suivante prend la place et commence', () => {
  const s = nouveau(); const a = entrer(s, 'A'), b = entrer(s, 'B'), c = entrer(s, 'C');
  a.dire({ t: 'lancer' });
  assert.equal(c.vue().partie.ma, null);
  assert.equal(coup(c, { depl: 67 }), false);
  gagner(a, b, true);
  a.dire({ t: 'lancer' });
  assert.deepEqual(a.vue().partie.places, [a.id, c.id]);
  assert.equal(c.vue().partie.etat.tour, 1);
  assert.equal(b.vue().partie.ma, null);
});

test('reconnexion : par jeton, puis par prénom ; prénom déjà pris', () => {
  const s = nouveau(); const a = entrer(s, 'Alix'), b = entrer(s, 'Bo');
  a.dire({ t: 'lancer' }); pas(a);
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

test('départs : quitter en pleine partie fait gagner l’autre, on ne peut retirer que les absents', () => {
  const s = nouveau(); const a = entrer(s, 'A'), b = entrer(s, 'B'), c = entrer(s, 'C');
  a.dire({ t: 'lancer' });
  assert.equal(c.dire({ t: 'abandonner' }), false, 'on n’arrête pas la partie des autres');
  assert.equal(a.dire({ t: 'retirer', id: b.id }), false);
  b.dire({ t: 'quitter' });
  assert.ok(b.ferme); assert.deepEqual(a.vue().partie.resultat, { gagnant: 0, abandon: 'B' }); assert.equal(a.vue().personnes.length, 2);
  s.retirerLien(c);
  assert.equal(a.dire({ t: 'lancer' }), false, 'il faut deux personnes connectées');
  assert.ok(a.dire({ t: 'retirer', id: c.id }));
});

test('messages invalides ignorés, état sauvegardable', () => {
  const s = nouveau({ code: '1' }); const a = entrer(s, 'A'), b = entrer(s, 'B');
  for (const m of ['', 'null', '[]', '3', '{"t":"jeu","jeu":"__proto__"}', '{"t":"jeu","jeu":"constructor"}', '{"t":"coup"}']) assert.equal(s.message(a, m), false);
  a.dire({ t: 'lancer' }); pas(a);
  const s2 = new Salon(JSON.parse(JSON.stringify(s.d))); const b2 = lien(s2);
  b2.dire({ t: 'bonjour', jeton: s.personne(b.id).jeton });
  assert.equal(b2.vue().partie.ma, 1); assert.ok(pas(b2));
  assert.equal(nettoyerNom('  Jean\u202e   Paul  '), 'Jean Paul');
});

test('un salon sauvegardé avec un jeu retiré revient au premier jeu', () => {
  for (const jeu of ['puissance4', 'constructor']) {
    const s = new Salon({ jeu, partie: { etat: {} }, places: ['x', 'y'] }), a = entrer(s, 'A'), b = entrer(s, 'B');
    assert.equal(a.vue().jeu, 'corridor'); assert.equal(a.vue().partie, null); assert.ok(b.dire({ t: 'lancer' }));
  }
});

test('Corridor à quatre : choix du nombre, quatre places, qui gagne reste', () => {
  const s = nouveau(), l = ['A', 'B', 'C'].map(n => entrer(s, n)), [a] = l;
  assert.equal(a.dire({ t: 'format', nb: 3 }), false); assert.ok(a.dire({ t: 'format', nb: 4 }));
  assert.equal(a.vue().requis, 4); assert.equal(a.dire({ t: 'lancer' }), false, 'il manque quelqu’un');
  l.push(entrer(s, 'D'), entrer(s, 'E')); assert.ok(a.dire({ t: 'lancer' }));
  assert.equal(a.dire({ t: 'format', nb: 2 }), false, 'pas en pleine partie');
  assert.deepEqual(l.map(x => x.vue().partie.ma), [0, 1, 2, 3, null]);
  // B, C et D vont et viennent sur leur bord, A traverse
  const bord = [null, [27, 36], [3, 4], [35, 44]];
  for (let t = 0; t < 40 && !a.vue().partie.resultat; t++) {
    const { etat } = a.vue().partie, p = etat.tour, ou = etat.pions[p];
    assert.ok(coup(l[p], { depl: p ? bord[p].find(x => x !== ou) : ou - 9 === etat.pions[2] ? ou - 8 : ou - 9 }));
  }
  assert.equal(a.vue().partie.resultat.gagnant, 0);
  assert.ok(a.dire({ t: 'lancer' }));
  const { places, etat } = a.vue().partie;
  assert.equal(places[0], a.id); assert.ok(places.includes(l[4].id)); assert.ok(!places.includes(l[3].id));
  assert.equal(places[etat.tour], l[4].id, 'la nouvelle personne commence');
  // Qawale reste à deux, et le choix est retrouvé au retour
  for (const x of l) x.dire({ t: 'abandonner' }); a.dire({ t: 'jeu', jeu: 'qawale' }); assert.equal(a.vue().requis, 2);
  assert.equal(a.dire({ t: 'format', nb: 4 }), false);
  a.dire({ t: 'jeu', jeu: 'corridor' }); assert.equal(a.vue().requis, 4);
});

test('abandonner : à deux l’autre gagne, à quatre les autres continuent', () => {
  const s = nouveau(), a = entrer(s, 'A'), b = entrer(s, 'B'); a.dire({ t: 'lancer' }); pas(a);
  assert.ok(a.dire({ t: 'abandonner' })); assert.equal(a.dire({ t: 'abandonner' }), false);
  assert.deepEqual(b.vue().partie.resultat, { gagnant: 1, abandon: 'A' }); assert.equal(s.personne(b.id).victoires, 1);
  assert.ok(b.dire({ t: 'lancer' })); assert.deepEqual(b.vue().partie.sortis, []);

  const q = nouveau({ format: 4 }), l = ['A', 'B', 'C', 'D'].map(n => entrer(q, n)); l[0].dire({ t: 'lancer' });
  assert.ok(l[0].dire({ t: 'abandonner' })); let p = l[1].vue().partie;
  assert.equal(p.resultat, null); assert.equal(p.etat.pions[0], -1); assert.equal(p.etat.tour, 1); assert.deepEqual(p.sortis, [0]);
  assert.equal(coup(l[0], { depl: 67 }), false, 'plus dans la partie');
  assert.ok(coup(l[1], { depl: 37 })); assert.ok(coup(l[2], { depl: 13 })); assert.ok(coup(l[3], { depl: 43 }));
  assert.equal(l[1].vue().partie.etat.tour, 1, 'on saute la personne partie');
  l[2].dire({ t: 'quitter' }); assert.equal(l[1].vue().partie.resultat, null); assert.equal(l[1].vue().partie.places[2], null);
  l[3].dire({ t: 'abandonner' }); assert.equal(l[1].vue().partie.resultat.gagnant, 1);
});
test('garder sa place : on attend, on reprend, ou on n’attend plus', () => {
  const s = nouveau(), a = entrer(s, 'A'), b = entrer(s, 'B'), c = entrer(s, 'C'); a.dire({ t: 'lancer' }); pas(a);
  assert.equal(b.dire({ t: 'sans', id: a.id }), false, 'A est encore là');
  s.retirerLien(a); const a2 = entrer(s, 'A'); assert.equal(a2.vue().partie.ma, 0); assert.equal(a2.vue().partie.n, 1);
  s.retirerLien(a2); assert.equal(c.dire({ t: 'sans', id: a.id }), false, 'C regarde');
  assert.ok(b.dire({ t: 'sans', id: a.id })); assert.equal(b.vue().partie, null); assert.equal(s.personne(b.id).victoires, 0);
});
