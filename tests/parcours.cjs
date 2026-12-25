// Corridor jusqu'à la victoire dans un vrai navigateur : deux téléphones, une personne qui regarde et une télé.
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
  const phrase = (p, t) => p.locator('.phrase', { hasText: t }).waitFor({ timeout: 15000 });
  const nommer = async (p, nom) => { await p.fill('#nom', nom); await p.keyboard.press('Enter'); };

  const tele = await ouvrir('tele', { viewport: { width: 1280, height: 720 } });
  await tele.goto(BASE + '/tele'); await tele.locator('.tele-code').waitFor(); await photo(tele, 'tele-1-attente');
  const code = (await tele.locator('.tele-code').innerText()).trim();

  const a = await ouvrir('a', iphone), b = await ouvrir('b', iphone);
  await a.goto(BASE); await photo(a, 'tel-1-accueil');
  assert.equal(await a.locator('text=/télé(?!phone)/i').count(), 0, 'aucun jeu ne demande la télé');
  await a.fill('#code', '12'); await a.click('.rejoindre button'); await a.locator('.erreur').waitFor();
  await a.fill('#code', code); await a.click('.rejoindre button');
  await photo(a, 'tel-2-nom'); await nommer(a, 'Maëlle');
  await a.locator('.invitation').waitFor();
  assert.ok(await a.locator('[data-a=lancer]').isDisabled());
  await b.goto(`${BASE}/${code}`); await nommer(b, 'Théo');
  await a.locator('[data-a=lancer]:enabled').waitFor(); await photo(a, 'tel-3-salon'); await photo(tele, 'tele-2-salon');

  // Corridor : toucher une case, poser un mur, refus d'un mur, clavier
  await a.click('[data-a=lancer]'); await phrase(a, 'À toi de jouer');
  for (const p of [a, b, tele]) await p.locator('.corridor canvas').waitFor({ timeout: 15000 });
  await photo(a, 'cor-1-debut');
  const clavier = async (p, nom) => { await phrase(p, 'À toi de jouer'); await p.locator('.clavier-3d button', { hasText: nom }).evaluate(x => x.click()); await p.click('[data-o=valider]'); };
  const toucher = async (p, dx, dy) => { const q = await p.locator('.corridor canvas').boundingBox(); await p.touchscreen.tap(q.x + q.width * dx, q.y + q.height * dy); };
  // Avancer d'une case : à l'essai, annulé, puis validé
  await toucher(a, .5, .564); await a.locator('[data-o=valider]').waitFor(); await photo(a, 'cor-1b-valider');
  await a.waitForTimeout(400); assert.ok((await b.locator('.phrase').innerText()).includes('Au tour de'), 'rien ne part avant de valider');
  await a.click('[data-o=annuler]'); await a.locator('text=Touche un point').waitFor();
  await toucher(a, .5, .564); await a.click('[data-o=valider]'); await phrase(b, 'À toi de jouer');
  // Glisser un mur de la réserve juste devant le pion, le déplacer, puis le lâcher hors du plateau
  const doigt = await b.context().newCDPSession(b), geste = async (type, x, y) => doigt.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const glisser = async (x1, y1, x2, y2, pendant) => { await geste('touchStart', x1, y1); for (let k = 1; k <= 8; k++) await geste('touchMove', x1 + (x2 - x1) * k / 8, y1 + (y2 - y1) * k / 8); if (pendant) await pendant(); await geste('touchEnd'); };
  const reste = async () => Number(await b.locator('.corridor').getAttribute('data-reserve'));
  assert.equal(await reste(), 10); await photo(b, 'cor-1c-reserve');
  const pl = await b.locator('.corridor canvas').boundingBox(), depuis = [pl.x + pl.width / 2, pl.y + pl.height * .9];
  await glisser(...depuis, pl.x + pl.width * .5, pl.y + pl.height * .606 + 56, async () => { assert.equal(await reste(), 9); await photo(b, 'cor-1d-glisse'); });
  await b.locator('[data-o=poser]:enabled').waitFor(); await photo(b, 'cor-1e-lache');
  await glisser(pl.x + pl.width * .3, pl.y + pl.height * .5, pl.x + pl.width * .3, pl.y + pl.height * .3); assert.ok(await b.locator('[data-o=poser]').isEnabled());
  await b.click('[data-o=annuler]'); await b.locator('text=glisse un mur').waitFor();
  await glisser(...depuis, depuis[0], depuis[1] + 120); assert.equal(await b.locator('[data-o=poser]').count(), 0); assert.equal(await reste(), 10);
  await toucher(b, .5, .367); await b.locator('[data-o=poser]').waitFor();
  await b.click('[data-o=tourner]'); await photo(b, 'cor-2-mur'); await b.click('[data-o=annuler]');
  await b.locator('.corridor').focus(); await b.keyboard.press('ArrowUp'); await b.keyboard.press('Enter');              // mur au centre
  await phrase(a, 'À toi de jouer'); await a.locator('.plaque', { hasText: '9 murs' }).waitFor();
  await a.locator('.corridor').focus(); await a.keyboard.press('ArrowUp'); await a.locator('text=Un autre mur est déjà là').waitFor(); assert.ok(await a.locator('[data-o=poser]').isDisabled()); await photo(a, 'cor-3-refus');
  await a.click('[data-o=annuler]');
  await a.locator('.corridor').focus(); await a.keyboard.press('ArrowUp'); await a.keyboard.press('ArrowLeft'); await a.keyboard.press('ArrowUp'); await a.keyboard.press('Enter');
  await clavier(b, 'Vers la gauche'); await clavier(a, 'Vers la gauche'); await clavier(b, 'Vers le haut'); await a.evaluate(() => document.activeElement.blur()); await photo(tele, 'cor-4-tele'); await photo(a, 'cor-5-partie');
  // On arrête et on relance (l'autre commence) : une course sans mur jusqu'à la victoire de Maëlle
  await a.click('[data-a=abandonner]'); await a.click('#q-oui'); await phrase(a, 'Tu abandonnes. Théo gagne.'); await phrase(b, 'Maëlle abandonne, tu gagnes !'); await photo(b, 'abandon'); await a.click('[data-a=lancer]'); await a.locator('[data-a=abandonner]').waitFor();
  await a.locator('.corridor canvas').waitFor({ timeout: 15000 }); await b.locator('.corridor canvas').waitFor({ timeout: 15000 });
  let cote = 0, faits = 0; // Théo quitte la colonne du milieu, puis va et vient à côté
  const ecarter = p => clavier(p, cote++ && cote % 2 ? 'Vers la droite' : 'Vers la gauche');
  const aMoi = async p => (await p.locator('.phrase').innerText()) === 'À toi de jouer';
  if (await aMoi(b)) await ecarter(b);
  while (faits < 4) { await clavier(a, 'Vers le haut'); faits++; await ecarter(b); }
  await phrase(a, 'À toi de jouer'); assert.equal(await a.locator('text=Touche un point').count(), 0, 'l’aide disparaît après trois coups'); await photo(a, 'cor-5b-sans-aide');
  // Coupure : Maëlle recharge sa page et retrouve sa place ; une troisième personne regarde
  await a.reload(); await a.locator('.corridor canvas').waitFor({ timeout: 15000 });
  const c = await ouvrir('c', iphone);
  await c.goto(`${BASE}/${code}`); await nommer(c, 'Inès'); await c.locator('text=Tu regardes').waitFor();
  assert.equal(await c.locator('.clavier-3d').count(), 0);
  while (faits < 8) { await clavier(a, 'Vers le haut'); if (++faits < 8) await ecarter(b); }
  await phrase(a, 'Tu as gagné'); await phrase(b, 'Maëlle gagne'); await phrase(tele, 'Maëlle gagne');
  await photo(a, 'cor-6-victoire'); await photo(b, 'cor-7-defaite'); await photo(tele, 'tele-4-victoire');

  // Qui gagne reste : Inès remplace Théo et commence
  await b.click('[data-a=lancer]'); await phrase(c, 'À toi de jouer'); await b.locator('text=Tu regardes').waitFor();
  await c.click('[data-a=abandonner]'); await photo(c, 'tel-6-question'); await c.click('#q-oui');

  assert.deepEqual(erreurs, []);
  console.log('Parcours Corridor réussi'); await nav.close();
})().catch(e => { console.error(e); process.exit(1); });
