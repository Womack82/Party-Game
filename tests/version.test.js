import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const lire = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('le numéro de version est le même partout', () => {
  const v = JSON.parse(lire('public/version.json')).version;
  assert.equal(lire('public/js/app.js').match(/VERSION = '(.+?)'/)[1], v);
  assert.equal('v' + JSON.parse(lire('package.json')).version, v + '.0');
});
test('chaque jeu a ses règles et son affichage', async () => {
  const { JEUX } = await import('../src/jeux/index.js');
  const affiches = [...lire('public/js/jeux/index.js').matchAll(/from '\.\/(.+?)\.js'/g)].map(m => m[1]);
  assert.deepEqual(affiches.sort(), Object.keys(JEUX).sort());
});

test('chaque jeu a ses règles et son affiche', async () => {
  const { AIDE } = await import('../public/js/jeux/aide.js'); const { JEUX } = await import('../src/jeux/index.js');
  for (const id of Object.keys(JEUX)) {
    assert.ok(AIDE[id]?.length >= 3, `règles de ${id}`);
    assert.ok(fs.existsSync(new URL(`../public/img/${id}.webp`, import.meta.url)), `affiche de ${id}`);
  }
});
