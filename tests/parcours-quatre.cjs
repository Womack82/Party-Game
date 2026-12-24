// Corridor à quatre, jusqu'à la victoire, dans un vrai navigateur : quatre téléphones.
// Lancer d'abord « npm run local », puis : node tests/parcours-quatre.cjs [dossier pour les captures]
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const BASE = process.env.BASE || 'http://localhost:8787', DOSSIER = process.argv[2];
(async () => {
  setTimeout(() => { console.error('Trop long : arrêt'); process.exit(1); }, 90000).unref();
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), erreurs = [];
  const iphone = { ...devices['iPhone 13'], defaultBrowserType: undefined, reducedMotion: 'reduce', ...(process.env.GRAND && { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 } }) };
  const ouvrir = async nom => {
    const p = await (await nav.newContext(iphone)).newPage(); p.setDefaultTimeout(15000);
    p.on('pageerror', e => erreurs.push(`${nom}: ${e.message}`)); p.on('console', m => m.type() === 'error' && erreurs.push(`${nom}: ${m.text()}`));
    return p;
  };
  const photo = async (p, n) => { if (DOSSIER) { await p.waitForTimeout(500); await p.screenshot({ path: `${DOSSIER}/${n}.png` }); } };
  const nommer = async (p, nom) => { await p.fill('#nom', nom); await p.keyboard.press('Enter'); await p.locator('.invitation').waitFor(); };
  const phrase = (p, t) => p.locator('.phrase', { hasText: t }).waitFor();

  const noms = ['Maëlle', 'Théo', 'Inès', 'Zack'], t = [];
  for (const nom of noms) t.push(await ouvrir(nom));
  const [a, b, c, d] = t;
  await a.goto(BASE); await a.click('.affiche-ouvrir[data-id=corridor]'); await nommer(a, noms[0]);
  const code = new URL(a.url()).pathname;
  await b.goto(BASE + code); await nommer(b, noms[1]);
  await b.click('[data-a=format][data-id="4"]'); await a.locator('text=En attente de deux autres personnes').waitFor();
  await photo(a, 'quatre-0-attente');
  for (const k of [2, 3]) { await t[k].goto(BASE + code); await nommer(t[k], noms[k]); }
  await a.locator('[data-a=lancer]:enabled').waitFor(); await photo(a, 'quatre-1-salon');
  await a.click('[data-a=lancer]'); for (const p of t) await p.locator('.corridor canvas').waitFor();
  assert.equal(await a.locator('.plaque', { hasText: '5 murs' }).count(), 4);

  // Un mur chacun au clavier : « flèche du haut » pousse le mur vers le haut de son propre écran
  const mur = async (p, ...touches) => { await phrase(p, 'À toi de jouer'); await p.locator('.corridor').focus(); for (const x of touches) await p.keyboard.press(x); assert.ok(await p.locator('[data-o=poser]').isEnabled(), await p.locator('.outils-3d').innerText()); await p.keyboard.press('Enter'); await p.locator('.plaque', { hasText: '4 murs' }).first().waitFor(); };
  await mur(a, 'ArrowUp', 'ArrowRight', 'ArrowRight'); await mur(b, 'ArrowUp', 'ArrowDown', 'ArrowDown'); await mur(c, 'ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowRight'); await mur(d, 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowDown');

  // Maëlle traverse ; les autres vont et viennent sur leur bord, vu de leur côté
  const clavier = async (p, motif) => { await phrase(p, 'À toi de jouer'); await p.locator('.clavier-3d button', { hasText: motif }).first().evaluate(x => x.click()); await p.click('[data-o=valider]'); await p.locator('.phrase', { hasNotText: 'À toi de jouer' }).waitFor(); };
  let coups = 0;
  while (true) {
    const vers = a.locator('.clavier-3d button', { hasText: 'Vers le haut' }); await phrase(a, 'À toi de jouer');
    await clavier(a, await vers.count() ? 'Vers le haut' : /diagonale|gauche/); coups++;
    if (coups === 3) for (const [k, p] of t.entries()) await p.evaluate(() => document.activeElement.blur()), await photo(p, `quatre-2-${k}`);
    if ((await a.locator('.phrase').innerText()).includes('gagné')) break;
    for (const p of [b, c, d]) await clavier(p, coups % 2 ? 'Vers la gauche' : 'Vers la droite');
  }
  for (const p of [b, c, d]) await phrase(p, 'Maëlle gagne');
  await a.locator('[data-a=accueil]').waitFor(); await photo(a, 'quatre-3-victoire');
  const bas = await a.evaluate(() => [Math.round(document.querySelector('[data-a=accueil]').getBoundingClientRect().bottom + scrollY), innerHeight]);
  console.log('bas du dernier bouton :', bas); if (process.env.GRAND) assert.ok(bas[0] <= bas[1], 'la fin de partie déborde');
  await a.setViewportSize({ width: 320, height: 568 }); await a.click('[data-a=lancer]'); await phrase(a, /À toi|Au tour/); await photo(a, 'quatre-4-petit');
  console.log('hauteur petit écran :', await a.evaluate(() => [document.documentElement.scrollHeight, innerHeight, document.querySelector('.outils-3d').getBoundingClientRect().bottom]));
  assert.equal(await a.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  assert.deepEqual(erreurs, []);
  console.log(`Parcours à quatre réussi (${coups} coups)`); await nav.close();
})().catch(e => { console.error(e); process.exit(1); });
