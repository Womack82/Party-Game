// Une partie de Qawale jusqu'à la victoire, dans un vrai navigateur : deux téléphones.
// Lancer d'abord « npm run local », puis : node tests/parcours-qawale.cjs [dossier pour les captures]
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const BASE = process.env.BASE || 'http://localhost:8787', DOSSIER = process.argv[2];
(async () => {
  setTimeout(() => { console.error('Trop long : arrêt'); process.exit(1); }, 80000).unref();
  const Q = await import('../public/js/regles/qawale.js');
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), erreurs = [];
  const iphone = { ...devices['iPhone 13'], defaultBrowserType: undefined, ...(process.env.GRAND && { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 } }) };
  const ouvrir = async opts => {
    const p = await (await nav.newContext(opts)).newPage(); p.setDefaultTimeout(9000);
    p.on('pageerror', e => erreurs.push(e.message)); p.on('console', m => m.type() === 'error' && erreurs.push(m.text())); return p;
  };
  const photo = async (p, n) => { if (DOSSIER) { await p.waitForTimeout(800); await p.screenshot({ path: `${DOSSIER}/${n}.png` }); } };
  const a = await ouvrir(iphone), b = await ouvrir(iphone);
  await a.goto(BASE); await a.click('.affiche[data-jeu=qawale]'); await a.fill('#nom', 'Maëlle'); await a.keyboard.press('Enter');
  await a.locator('.invitation').waitFor(); const code = new URL(a.url()).pathname.slice(1);
  await b.goto(`${BASE}/${code}`); await b.fill('#nom', 'Théo'); await b.keyboard.press('Enter');
  await a.locator('[data-a=lancer]:enabled').waitFor(); await photo(a, 'qaw-0-salon'); await a.click('[data-a=lancer]');
  for (const p of [a, b]) await p.locator('.plateau-3d canvas').waitFor({ timeout: 15000 });

  const tour = p => p.locator('.phrase', { hasText: 'À toi de jouer' }).waitFor();
  const valider = '[data-o=valider]', etat = Q.creer(0);
  // Au doigt : prendre la pile du coin, recommencer, puis glisser le long de la rangée
  await tour(a); await photo(a, 'qaw-1-debut');
  const q = await a.locator('.plateau-3d canvas').boundingBox(), pt = (c, r) => [q.x + q.width * (.5 + (c - 1.5) * (.19 + r * .012)), q.y + q.height * (.25 + r * .185)];
  await a.touchscreen.tap(...pt(0, 0)); await a.locator('text=Encore 3 pierres').waitFor(); await photo(a, 'qaw-2-pile');
  await a.click('[data-o=annuler]'); await a.locator('text=Touche une pile').waitFor();
  await a.mouse.move(...pt(0, 0)); await a.mouse.down(); for (const c of [1, 2, 3]) await a.mouse.move(...pt(c, 0), { steps: 6 }); await a.mouse.up();
  await a.locator(valider).waitFor(); await photo(a, 'qaw-3-valider'); await a.click(valider);
  assert.ok(Q.jouer(etat, 0, { de: 0, chemin: [1, 2, 3] }));

  // Au clavier jusqu'à la fin. Maëlle cherche à aligner, Théo joue au hasard sans aligner.
  const coups = () => etat.piles.flatMap((p, de) => {
    if (!p.length) return []; let l = [[de]];
    for (let k = 0; k <= p.length; k++) l = l.flatMap(c => Q.suivantes(c.at(-1), c.at(-2) ?? null).map(i => [...c, i]));
    return l.map(c => ({ de, chemin: c.slice(1) }));
  });
  const note = (m, place) => {
    const e = structuredClone(etat); Q.jouer(e, place, m); const r = Q.resultat(e); if (r?.gagnant === 0) return 99;
    return Math.max(...Q.LIGNES.map(l => l.filter(i => e.piles[i].at(-1) === 0).length)) + e.piles.filter(p => p.at(-1) === 0).length / 9;
  };
  let place = 1, n = 1;
  while (!Q.resultat(etat)) {
    const p = place ? b : a, tous = coups(), m = place ? tous.filter(x => note(x, 1) < 99)[(n * 37) % 40] : tous.sort((x, y) => note(y, 0) - note(x, 0))[0];
    await tour(p); await p.locator('.clavier-3d button').first().waitFor({ state: 'attached' });
    if (n === 6) await photo(p, 'qaw-4-partie');
    for (const i of [m.de, ...m.chemin]) await p.locator(`.clavier-3d [data-case="${i}"]`).evaluate(x => x.click());
    assert.equal(await p.locator('.clavier-3d button').count(), 0); await p.click(valider);
    assert.ok(Q.jouer(etat, place, m)); place = 1 - place; n++;
  }
  const g = Q.resultat(etat).gagnant; console.log('coups :', n, 'gagne :', g);
  if (g !== null) { await (g ? b : a).locator('.phrase', { hasText: 'Tu as gagné' }).waitFor(); await photo(g ? b : a, 'qaw-5-victoire'); await photo(g ? a : b, 'qaw-7-defaite'); }
  await b.setViewportSize({ width: 320, height: 568 }); await photo(b, 'qaw-6-petit');
  assert.ok(await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'débordement horizontal');
  assert.deepEqual(erreurs, []); console.log('Parcours Qawale réussi'); await nav.close();
})().catch(e => { console.error(e); process.exit(1); });
