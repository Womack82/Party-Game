// La partie tient dans l'écran sans défiler, sur plusieurs tailles d'iPhone, à deux, à quatre et à Qawale.
// Lancer d'abord « npm run local », puis : node tests/parcours-ecrans.cjs [dossier pour les captures]
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const BASE = process.env.BASE || 'http://localhost:8787', DOSSIER = process.argv[2];
const TAILLES = [[390, 844], [390, 664], [375, 553], [320, 568]]; // plein écran, Safari avec ses barres, SE dans Safari, petit SE
(async () => {
  setTimeout(() => { console.error('Trop long : arrêt'); process.exit(1); }, 90000).unref();
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pb = [];
  const t = [];
  for (let k = 0; k < 4; k++) { const p = await (await nav.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, reducedMotion: 'reduce' })).newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => pb.push(e.message)); t.push(p); }
  const nommer = async (p, nom) => { await p.fill('#nom', nom); await p.keyboard.press('Enter'); await p.locator('.invitation').waitFor(); };
  const [a] = t; await a.goto(BASE); await a.click('.affiche-ouvrir[data-id=corridor]'); await nommer(a, 'Maëlle');
  const code = new URL(a.url()).pathname; for (const [k, nom] of ['Théo', 'Inès', 'Zack'].entries()) { await t[k + 1].goto(BASE + code); await nommer(t[k + 1], nom); }

  const verifier = async (nom, bouton) => {
    for (const [width, height] of TAILLES) {
      await a.setViewportSize({ width, height }); await a.waitForFunction(H => innerHeight === H && Math.abs(document.querySelector('.partie').offsetHeight - H) < 2, height); await a.waitForTimeout(200);
      const m = await a.evaluate(b => { const q = document.querySelector(b).getBoundingClientRect(), c = document.querySelector('.plateau-3d').getBoundingClientRect(), o = document.querySelector('.outils-3d').getBoundingClientRect(); return { page: document.documentElement.scrollHeight - innerHeight, large: document.documentElement.scrollWidth - innerWidth, bas: innerHeight - q.bottom, plateau: [Math.round(c.width), Math.round(c.height)], outils: innerHeight - o.bottom }; }, bouton);
      console.log(nom, `${width}×${height}`, JSON.stringify(m));
      if (m.page > 0 || m.large > 0 || m.bas < 0) pb.push(`${nom} ${width}×${height} déborde`);
      if (DOSSIER) await a.screenshot({ path: `${DOSSIER}/ecran-${nom}-${height}.png` });
    }
  };
  for (const [nom, jeu, nb] of [['deux', 'corridor', 2], ['quatre', 'corridor', 4], ['qawale', 'qawale', 0]]) {
    await a.setViewportSize({ width: 390, height: 844 });
    await a.click(`[data-a=jeu][data-id=${jeu}]`); if (nb) await a.click(`[data-a=format][data-id="${nb}"]`);
    await a.locator('[data-a=lancer]:enabled').waitFor(); await a.waitForTimeout(300); await a.click('[data-a=lancer]'); await a.locator('.plateau-3d canvas').waitFor();
    await verifier(nom, '[data-a=abandonner]');
    if (nb) { // un coup en préparation : ses boutons doivent être visibles aussi
      const q = t[(await a.locator('.phrase').innerText()).includes('À toi') ? 0 : 1];
      if (q === a) { await a.locator('.clavier-3d button').first().evaluate(x => x.click()); await verifier(nom + '-coup', '[data-o=valider]'); await a.setViewportSize({ width: 390, height: 844 }); await a.click('[data-o=annuler]'); }
    }
    for (const p of t.slice(1)) if (await p.locator('[data-a=abandonner]').count()) { await p.click('[data-a=abandonner]'); await p.click('#q-oui'); } // Maëlle gagne et reste
    await a.locator('[data-a=accueil]').waitFor(); await verifier(nom + '-fin', '[data-a=accueil]');
    await a.setViewportSize({ width: 390, height: 844 }); await a.click('[data-a=accueil]'); await a.locator('.invitation').waitFor();
  }
  assert.deepEqual(pb, []); console.log('Parcours écrans réussi'); await nav.close();
})().catch(e => { console.error(e); process.exit(1); });
