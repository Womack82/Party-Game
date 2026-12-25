// Notifications : autorisation demandée d'office, abonnement, message reçu app en arrière-plan, puis retour au salon en le touchant.
// L'abonnement est simulé (aucun vrai service de notification ici) ; la réception passe par le vrai service worker.
const { chromium, devices } = require('playwright');
const assert = require('node:assert/strict');
const BASE = process.env.BASE || 'http://localhost:8787', DOSSIER = process.argv[2];
(async () => {
  setTimeout(() => { console.error('Trop long : arrêt'); process.exit(1); }, 80000).unref();
  // Chromium complet : la version allégée refuse toujours les notifications
  const nav = await chromium.launch({ channel: 'chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ouvrir = async sans => {
    const ctx = await nav.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', permissions: ['notifications'] });
    const p = await ctx.newPage(); p.setDefaultTimeout(15000);
    // L'autorisation n'a pas encore été donnée, puis la personne accepte
    await p.addInitScript(() => { let e = 'default'; Object.defineProperty(Notification, 'permission', { get: () => e }); Notification.requestPermission = async () => (e = 'granted'); });
    await p.addInitScript(sans => {
      if (sans) { delete window.PushManager; return; }
      const faux = { toJSON: () => ({ endpoint: 'https://web.push.apple.com/essai', keys: { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' } }) };
      PushManager.prototype.subscribe = async o => { window.cle = o.applicationServerKey.length; return faux; };
    }, sans);
    return p;
  };
  const photo = (p, n) => DOSSIER && p.screenshot({ path: `${DOSSIER}/${n}.png` });
  const a = await ouvrir(), b = await ouvrir(true);
  const nommer = async (p, n) => { await p.fill('#nom', n); await p.keyboard.press('Enter'); await p.locator('.invitation').waitFor(); };
  await a.goto(BASE); await a.click('.affiche-ouvrir[data-id=corridor]'); await nommer(a, 'Maëlle');
  const chemin = new URL(a.url()).pathname; await b.goto(BASE + chemin); await nommer(b, 'Théo');
  await photo(a, 'notif-salon');
  await a.locator('[data-a=lancer]:enabled').click(); await a.locator('.plateau-3d canvas').waitFor(); await photo(a, 'notif-partie');
  assert.equal(await a.locator('[data-a=abandonner]').count(), 1);
  await a.waitForFunction(() => window.cle === 65); // abonnement fait sans aucun bouton, avec la clé du serveur
  // iPhone dans Safari : en sortant, on explique une seule fois comment ajouter l'app à l'écran d'accueil
  await b.click('[data-a=sortir]'); await b.click('#q-garder'); await b.locator('#info li', { hasText: `code ${chemin.slice(1)}` }).waitFor(); await photo(b, 'notif-aide'); await b.click('#info button');
  await b.click('[data-a=revenir]'); await b.locator('.plateau-3d canvas').waitFor(); await b.click('[data-a=sortir]'); await b.click('#q-garder'); await b.locator('[data-a=revenir]').waitFor(); assert.equal(await b.locator('#info[open]').count(), 0);
  // Le message arrive : la notification s'affiche
  const cdp = await a.context().newCDPSession(a); const pret = new Promise(r => cdp.on('ServiceWorker.workerRegistrationUpdated', e => e.registrations[0] && r(e.registrations[0].registrationId)));
  await cdp.send('ServiceWorker.enable');
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: BASE, registrationId: await pret, data: JSON.stringify({ titre: 'À toi de jouer', texte: 'Théo a joué à Corridor.', chemin, sujet: 'salon' }) });
  const lire = () => a.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => [n.title, n.body, n.data.chemin]));
  for (let i = 0; i < 20 && !(await lire()).length; i++) await a.waitForTimeout(150);
  assert.deepEqual(await lire(), [['À toi de jouer', 'Théo a joué à Corridor.', chemin]]);
  // Toucher la notification depuis l'accueil ramène dans la partie
  await a.click('[data-a=sortir]'); await a.click('#q-garder'); await a.locator('.mur').waitFor();
  await a.evaluate(c => navigator.serviceWorker.dispatchEvent(new MessageEvent('message', { data: { chemin: c } })), chemin); await a.locator('.plateau-3d canvas').waitFor();
  console.log('Parcours notifications réussi'); await nav.close();
})().catch(e => { console.error(e); process.exit(1); });
