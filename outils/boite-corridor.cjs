// Photographie le plateau 3D pour la boîte de Corridor (public/img/corridor.webp).
// Lancer d'abord « npm run local », puis : node outils/boite-corridor.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await nav.newPage({ viewport: { width: 640, height: 520 }, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.error(e));
  await p.goto('http://localhost:8787/version.json');
  const url = await p.evaluate(async () => {
    document.body.innerHTML = '<div id="x" style="position:fixed;inset:0"></div>';
    const s = await (await import('/js/jeux/corridor-3d.js')).creerScene(document.querySelector('#x'), { vue: 'photo', place: null });
    const h = (r, c) => ({ o: 'h', r, c }), v = (r, c) => ({ o: 'v', r, c });
    s.placer({ pions: [6 * 9 + 5, 1 * 9 + 4], murs: [h(1, 0), v(1, 2), h(2, 3), v(1, 5), h(0, 6), h(4, 1), v(5, 2), h(4, 5), v(3, 6), h(6, 4), v(6, 6), h(5, 0), v(2, 7)] }, false, { neuf: true, toc() {} });
    await new Promise(r => setTimeout(r, 400));
    const im = new Image(); im.src = s.image(); await im.decode();
    const c = document.createElement('canvas'); c.width = 960; c.height = 780; c.getContext('2d').drawImage(im, 0, 0, 960, 780);
    return c.toDataURL('image/webp', .84);
  });
  fs.writeFileSync(path.join(__dirname, '../public/img/corridor.webp'), Buffer.from(url.split(',')[1], 'base64'));
  await nav.close();
})();
