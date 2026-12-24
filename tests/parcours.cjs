// Parcours complet dans un vrai navigateur : deux téléphones, une personne qui regarde et une télé.
// Lancer d'abord « npm run local », puis : node tests/parcours.cjs [dossier pour les captures]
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
  const phrase = (p, t) => p.locator('.phrase', { hasText: t }).waitFor({ timeout: 5000 });
  const nommer = async (p, nom) => { await p.fill('#nom', nom); await p.keyboard.press('Enter'); };

  const tele = await ouvrir('tele', { viewport: { width: 1920, height: 1080 } });
  await tele.goto(BASE + '/tele'); await tele.locator('.tele-code').waitFor(); await photo(tele, 'tele-1-attente');
  const code = (await tele.locator('.tele-code').innerText()).trim();

  const a = await ouvrir('a', iphone), b = await ouvrir('b', iphone);
  await a.goto(BASE); await photo(a, 'tel-1-accueil');
  assert.equal(await a.locator('text=/télé(?!phone)/i').count(), 0, 'aucun jeu ne demande la télé');
  await a.fill('#code', '12'); await a.click('text=Rejoindre'); await a.locator('.erreur').waitFor();
  await a.fill('#code', code); await a.click('text=Rejoindre');
  await photo(a, 'tel-2-nom'); await nommer(a, 'Maëlle');
  await a.locator('.invitation').waitFor();
  assert.ok(await a.locator('[data-a=lancer]').isDisabled());
  await b.goto(`${BASE}/${code}`); await nommer(b, 'Théo');
  await a.locator('[data-a=lancer]:enabled').waitFor(); await photo(a, 'tel-3-salon'); await photo(tele, 'tele-2-salon');

  // Corridor : toucher une case, poser un mur, refus d'un mur, clavier
  await a.click('[data-a=lancer]'); await phrase(a, 'À toi de jouer');
  for (const p of [a, b, tele]) await p.locator('.corridor canvas').waitFor({ timeout: 15000 });
  await photo(a, 'cor-1-debut');
  const clavier = async (p, nom) => { await phrase(p, 'À toi de jouer'); await p.locator('.clavier-3d button', { hasText: nom }).evaluate(x => x.click()); };
  const toucher = async (p, dx, dy) => { const q = await p.locator('.corridor canvas').boundingBox(); await p.touchscreen.tap(q.x + q.width * dx, q.y + q.height * dy); };
  await toucher(a, .5, .72); await phrase(b, 'À toi de jouer');                      // avance d'une case
  await toucher(b, .5, .45); await b.locator('[data-o=poser]').waitFor();
  await b.click('[data-o=tourner]'); await photo(b, 'cor-2-mur'); await b.click('[data-o=annuler]');
  await b.locator('.corridor').focus(); await b.keyboard.press('ArrowUp'); await b.keyboard.press('Enter');              // mur au centre
  await phrase(a, 'À toi de jouer'); await a.locator('.plaque', { hasText: '9 murs' }).waitFor();
  await a.locator('.corridor').focus(); await a.keyboard.press('ArrowUp'); await a.locator('text=Un autre mur est déjà là').waitFor(); assert.ok(await a.locator('[data-o=poser]').isDisabled()); await photo(a, 'cor-3-refus');
  await a.click('[data-o=annuler]');
  await a.locator('.corridor').focus(); await a.keyboard.press('ArrowUp'); await a.keyboard.press('ArrowLeft'); await a.keyboard.press('ArrowUp'); await a.keyboard.press('Enter');
  await clavier(b, 'Vers la gauche'); await clavier(a, 'Vers la gauche'); await clavier(b, 'Vers le haut'); await a.evaluate(() => document.activeElement.blur()); await photo(tele, 'cor-4-tele'); await photo(a, 'cor-5-partie');
  await a.click('[data-a=arreter]'); await a.click('#q-oui'); await a.click('[data-a=jeu][data-id=puissance4]');
  await a.locator('text=Jouer au Puissance 4').waitFor();
  await a.click('[data-a=lancer]'); await a.locator('.p4-face').waitFor(); await b.locator('.p4-face').waitFor();
  if ((await a.locator('.phrase').innerText()) !== 'À toi de jouer') { await a.click('[data-a=arreter]'); await a.click('#q-oui'); await a.click('[data-a=lancer]'); await a.locator('.p4-face').waitFor(); }
  await phrase(a, 'À toi de jouer'); await phrase(b, 'Au tour de Maëlle');
  const col = async (p, c) => { await phrase(p, 'À toi de jouer'); await p.click(`[data-col="${c}"]`); };
  for (const [p, c] of [[a, 3], [b, 3], [a, 2], [b, 4], [a, 4], [b, 2], [a, 3]]) await col(p, c);
  await phrase(b, 'À toi de jouer'); await photo(b, 'tel-4-partie'); await photo(tele, 'tele-3-partie');

  // Coupure : b recharge sa page et retrouve sa place
  await b.reload(); await col(b, 5);
  // Une troisième personne regarde
  const c = await ouvrir('c', iphone);
  await c.goto(`${BASE}/${code}`); await nommer(c, 'Inès'); await c.locator('text=Tu regardes').waitFor();
  assert.equal(await c.locator('[data-col]').count(), 0);
  for (const [p, x] of [[a, 1], [b, 0], [a, 1], [b, 0], [a, 1], [b, 0], [a, 1]]) await col(p, x);
  await phrase(a, 'Tu as gagné'); await phrase(b, 'Maëlle gagne'); await phrase(tele, 'Maëlle gagne');
  await photo(a, 'tel-5-victoire'); await photo(tele, 'tele-4-victoire');

  // Qui gagne reste : Inès remplace Théo et commence
  await b.click('[data-a=lancer]'); await phrase(c, 'À toi de jouer'); await b.locator('text=Tu regardes').waitFor();
  await c.click('[data-a=arreter]'); await photo(c, 'tel-6-question'); await c.click('#q-oui');

  // Morpion
  await a.click('[data-a=jeu][data-id=morpion]'); await a.locator('text=Jouer au Morpion').waitFor(); await a.click('[data-a=lancer]');
  await a.locator('.creux').first().waitFor();
  const suite = [4, 0, 8, 2, 1]; let k = 0;
  while (k < 5) for (const p of [a, c]) if (k < 5 && await p.locator('.creux').count() && (await p.locator('.phrase').innerText()) === 'À toi de jouer') { await p.click(`[data-i="${suite[k++]}"]`); await p.locator('.phrase', { hasText: 'Au tour' }).waitFor(); }
  await photo(a, 'tel-7-morpion'); await photo(tele, 'tele-5-morpion');

  // Retour arrière, reprise, puis départ
  await a.goto(BASE); await a.click(`text=Revenir dans le salon ${code}`); await a.locator('.creux').first().waitFor();
  await a.click('[data-a=sortir]'); await a.click('#q-oui'); await a.locator('.mur').waitFor();
  await c.locator('.invitation').waitFor(); assert.equal(await c.locator('.personnes li').count(), 2);
  const debord = await c.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(debord <= 0, 'débordement horizontal');

  // Salon inexistant
  await a.goto(BASE + '/1000'); await a.locator('.erreur', { hasText: 'fermé' }).waitFor();
  // Ouvrir un salon depuis une boîte
  await a.click('.affiche[data-jeu=morpion]'); await a.locator('[data-id=morpion][aria-pressed=true]').waitFor();
  // iPhone SE : la partie tient sans défiler
  await b.setViewportSize({ width: 320, height: 568 });
  await b.click('[data-id=puissance4]'); await b.locator('text=Jouer au Puissance 4').waitFor(); await b.click('[data-a=lancer]'); await b.locator('.p4-face').waitFor(); await photo(b, 'tel-8-petit');
  console.log('hauteur petit écran :', await b.evaluate(() => [document.documentElement.scrollHeight, innerHeight]));
  assert.deepEqual(erreurs, []);
  console.log('Parcours complet réussi'); await nav.close();
})().catch(e => { console.error(e); process.exit(1); });
