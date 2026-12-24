// Vie du salon dans un vrai navigateur : changer de jeu, revenir, quitter, salon fermé, petit écran.
// Lancer d'abord « npm run local », puis : node tests/parcours-salon.cjs [dossier pour les captures]
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const BASE = process.env.BASE || 'http://localhost:8787', DOSSIER = process.argv[2];
(async () => {
  setTimeout(() => { console.error('Trop long : arrêt'); process.exit(1); }, 90000).unref();
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), erreurs = [];
  const ouvrir = async (nom, opts) => {
    const ctx = await nav.newContext(opts), p = await ctx.newPage();
    p.setDefaultTimeout(8000);
    p.on('pageerror', e => erreurs.push(`${nom}: ${e.message}`));
    p.on('console', m => m.type() === 'error' && erreurs.push(`${nom}: ${m.text()}`));
    return p;
  };
  const iphone = { ...devices['iPhone 13'], defaultBrowserType: undefined, ...(process.env.GRAND && { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 } }) }; // GRAND=1 : app installée, plein écran
  const photo = async (p, n) => { if (DOSSIER) { await p.waitForTimeout(700); await p.screenshot({ path: `${DOSSIER}/${n}.png` }); } };
  const nommer = async (p, nom) => { await p.fill('#nom', nom); await p.keyboard.press('Enter'); };

  const tele = await ouvrir('tele', { viewport: { width: 1280, height: 720 } }), a = await ouvrir('a', iphone), b = await ouvrir('b', iphone), c = await ouvrir('c', iphone);
  await tele.goto(BASE + '/tele'); await tele.locator('.tele-code').waitFor();
  const code = (await tele.locator('.tele-code').innerText()).trim();
  for (const [p, nom] of [[a, 'Maëlle'], [c, 'Inès'], [b, 'Théo']]) { await p.goto(`${BASE}/${code}`); await nommer(p, nom); await p.locator('.invitation').waitFor(); }

  // Changer de jeu sans quitter le salon
  await a.click('[data-a=jeu][data-id=qawale]'); await a.locator('text=Jouer à Qawale').waitFor(); await a.click('[data-a=lancer]');
  for (const p of [a, c, tele]) await p.locator('.plateau-3d canvas').waitFor({ timeout: 15000 });
  await photo(tele, 'tele-5-qawale');

  // Les règles pendant la partie, sans la quitter
  await a.click('.barre [data-a=regles]'); await a.locator('#regles h2', { hasText: 'Règles de Qawale' }).waitFor(); await photo(a, 'reg-qawale');
  assert.ok(await a.evaluate(() => { const d = document.querySelector('.regles-texte'); return d.scrollWidth <= d.clientWidth; }), 'règles trop larges');
  await a.click('text=Compris'); await a.locator('#regles').waitFor({ state: 'hidden' }); await a.locator('.plateau-3d canvas').waitFor();

  // Retour arrière, reprise, puis départ
  // Garder sa place : l'autre attend, puis on rejoint la partie depuis l'accueil
  await a.click('[data-a=sortir]'); await photo(a, 'quitter'); await a.click('#q-garder'); await a.locator('.affiche[data-jeu=qawale] >> text=Rejoindre (').waitFor(); assert.equal(await a.locator('[data-a=revenir]').count(), 1); await photo(a, 'accueil-reprise');
  await c.locator('.phrase', { hasText: 'On attend le retour de Maëlle' }).waitFor(); await c.locator('text=Ne plus attendre Maëlle').waitFor(); await photo(c, 'attente');
  await a.click(`text=Rejoindre (${code})`); await a.locator('.plateau-3d canvas').waitFor({ timeout: 15000 });
  await a.click('[data-a=sortir]'); await a.click('#q-oui'); await a.locator('.mur').waitFor();
  await c.locator('.phrase', { hasText: 'Maëlle abandonne, tu gagnes' }).waitFor(); await c.click('[data-a=accueil]'); await c.locator('.invitation').waitFor(); assert.equal(await c.locator('.personnes li').count(), 2);
  const debord = await c.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(debord <= 0, 'débordement horizontal');

  // Salon inexistant
  await a.goto(BASE + '/1000'); await a.locator('.erreur', { hasText: 'fermé' }).waitFor();
  // Ouvrir un salon depuis une boîte
  // À l'accueil, « Règles » n'ouvre pas le jeu
  await a.goto(BASE); await a.click('.affiche[data-jeu=corridor] [data-a=regles]');
  await a.locator('#regles h2', { hasText: 'Règles de Corridor' }).waitFor(); await photo(a, 'reg-corridor');
  await a.keyboard.press('Escape'); await a.locator('#regles').waitFor({ state: 'hidden' }); assert.equal(await a.locator('.mur').count(), 1);
  await a.click('.affiche[data-jeu=qawale]'); await a.locator('[data-id=qawale][aria-pressed=true]').waitFor();
  // iPhone SE : la partie tient sans défiler
  await b.setViewportSize({ width: 320, height: 568 });
  await b.click('[data-id=corridor]'); await b.locator('text=Jouer à Corridor').waitFor(); await b.click('[data-a=lancer]'); await b.locator('.corridor canvas').waitFor({ timeout: 15000 }); await photo(b, 'tel-8-petit');
  console.log('hauteur petit écran :', await b.evaluate(() => [document.documentElement.scrollHeight, innerHeight]));
  assert.deepEqual(erreurs, []);
  console.log('Parcours salon réussi'); await nav.close();
})().catch(e => { console.error(e); process.exit(1); });
