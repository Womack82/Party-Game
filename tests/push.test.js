import test from 'node:test';
import assert from 'node:assert/strict';
import { chiffrer, signer, creerCles, notifier, lireAbonnement, deB64, enB64 } from '../src/push.js';
import { Salon } from '../src/salon.js';

const P256 = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', AUTH = 'BTBZMqHH6r4Tts7J_aSIgg';
const abo = (n = 1) => ({ endpoint: `https://web.push.apple.com/essai${n}`, keys: { p256dh: P256, auth: AUTH } });

test('le chiffrement donne exactement l’exemple officiel (RFC 8291, annexe A)', async () => {
  const pub = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', o = deB64(pub), courbe = { name: 'ECDH', namedCurve: 'P-256' };
  const jwk = { kty: 'EC', crv: 'P-256', x: enB64(o.slice(1, 33)), y: enB64(o.slice(33)), d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' };
  const paire = { privateKey: await crypto.subtle.importKey('jwk', jwk, courbe, false, ['deriveBits']), publicKey: await crypto.subtle.importKey('raw', o, courbe, true, []) };
  const r = await chiffrer('When I grow up, I want to be a watermelon', abo().keys, paire, deB64('DGv6ra1nlYgDCS1FRnbzlw'));
  assert.equal(enB64(r), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('la signature du serveur est valide', async () => {
  const cles = await creerCles(), [, jeton, k] = (await signer(abo().endpoint, cles)).match(/^vapid t=(.+), k=(.+)$/);
  const [a, b, s] = jeton.split('.'), pub = await crypto.subtle.importKey('raw', deB64(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, deB64(s), new TextEncoder().encode(`${a}.${b}`)));
  const corps = JSON.parse(new TextDecoder().decode(deB64(b)));
  assert.equal(corps.aud, 'https://web.push.apple.com'); assert.ok(corps.exp * 1000 - Date.now() < 24 * 3600e3);
});
test('on n’envoie qu’aux vrais services de notification', () => {
  assert.ok(lireAbonnement(abo()));
  for (const e of ['http://web.push.apple.com/x', 'https://exemple.com/x', 'https://web.push.apple.com.exemple.com/x', 'https://web.push.apple.com:8443/x', 'n’importe quoi']) assert.equal(lireAbonnement({ ...abo(), endpoint: e }), null);
  assert.equal(lireAbonnement(null), null); assert.equal(lireAbonnement({ ...abo(), keys: { p256dh: 'AA', auth: AUTH } }), null);
});
test('un abonnement disparu est signalé', async t => {
  const cles = await creerCles(), avis = { titre: 'À toi', texte: '', chemin: '/1234', sujet: 'salon-1234' };
  t.mock.method(console, 'warn', () => {});
  const f = t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 201 }));
  assert.equal(await notifier(abo(), avis, cles), 'ok'); assert.equal(f.mock.calls[0].arguments[1].headers.TTL, '86400');
  f.mock.mockImplementation(async () => new Response('', { status: 410 })); assert.equal(await notifier(abo(), avis, cles), 'fini');
  f.mock.mockImplementation(async () => { throw new Error('coupé'); }); assert.equal(await notifier(abo(), avis, cles), 'echec');
});

function entrer(s, nom, n) {
  const l = { id: null, vues: [], envoyer(o) { if (o.t === 'salon') this.vues.push(o); }, fermer() {} };
  s.ajouterLien(l); l.dire = m => s.message(l, JSON.stringify(m)); l.dire({ t: 'bonjour', nom }); if (n) assert.ok(l.dire({ t: 'notif', abo: abo(n) }));
  l.jouer = () => { const p = l.vues.at(-1).partie, x = p.etat.pions[p.ma]; return l.dire({ t: 'coup', n: p.n, depl: x > 40 ? x - 9 : x + 9 }); };
  return l;
}
test('on prévient la personne dont c’est le tour, seulement si elle ne regarde pas', () => {
  const s = new Salon({ code: '1234' }), a = entrer(s, 'Maëlle', 1), b = entrer(s, 'Théo', 2);
  a.dire({ t: 'lancer' }); assert.deepEqual(s.avis, [], 'les deux regardent');
  b.dire({ t: 'loin', oui: true }); assert.ok(a.jouer());
  assert.equal(s.avis.length, 1); assert.equal(s.avis[0].abo.endpoint, abo(2).endpoint);
  assert.deepEqual(s.avis.splice(0)[0].avis, { titre: 'À toi de jouer', texte: 'Maëlle a joué à Corridor.', chemin: '/1234', sujet: 'salon-1234' });
  b.dire({ t: 'loin', oui: false }); a.actif = () => false; assert.ok(b.jouer()); // téléphone verrouillé sans prévenir
  assert.equal(s.avis.splice(0)[0].id, a.id);
  a.actif = () => true; s.retirerLien(b); assert.ok(a.jouer()); assert.equal(s.avis.splice(0).length, 1, 'app fermée');
  a.dire({ t: 'abandonner' }); assert.equal(s.avis.splice(0)[0].avis.titre, 'Partie terminée');
  assert.ok(!JSON.stringify(a.vues).includes('push.apple'), 'les abonnements ne partent jamais vers les téléphones');
});
test('on peut arrêter les notifications', () => {
  const s = new Salon({ code: '1234' }), a = entrer(s, 'Maëlle'), b = entrer(s, 'Théo', 2);
  assert.equal(b.dire({ t: 'notif', abo: abo(2) }), false, 'déjà abonné'); assert.ok(b.dire({ t: 'notif', abo: null }));
  b.dire({ t: 'loin', oui: true }); a.dire({ t: 'lancer' }); a.jouer(); assert.deepEqual(s.avis, []);
});
