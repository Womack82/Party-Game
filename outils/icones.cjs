// Exporte les PNG exigés par iOS et Android à partir des SVG de public/icons (la source).
// Lancer : node outils/icones.cjs   (demande Playwright)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const d = path.join(__dirname, '../public/icons');
  const nav = await chromium.launch(), page = await nav.newPage();
  for (const [nom, t, source = 'icon'] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180], ['icon-maskable', 512, 'icon-maskable']]) {
    const svg = fs.readFileSync(path.join(d, source + '.svg'), 'utf8');
    await page.setViewportSize({ width: t, height: t });
    await page.setContent(`<style>body{margin:0}svg{display:block;width:${t}px}</style>${svg}`);
    await page.screenshot({ path: path.join(d, nom + '.png') });
  }
  await nav.close();
})();
