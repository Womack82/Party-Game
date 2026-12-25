// Notifications (Web Push) : chiffrement du message (RFC 8291) et signature du serveur (VAPID, RFC 8292).
// Rien que l'API Web Crypto : fonctionne dans Cloudflare et dans Node.
const texte = s => new TextEncoder().encode(s);
export const enB64 = o => btoa(String.fromCharCode(...new Uint8Array(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const coller = (...morceaux) => { const r = new Uint8Array(morceaux.reduce((n, m) => n + m.length, 0)); let i = 0; for (const m of morceaux) { r.set(m, i); i += m.length; } return r; };

// Les services de notification connus. On n'envoie rien ailleurs : l'adresse vient du téléphone.
const SERVICES = /^(web\.push\.apple\.com|[\w-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)$/;
export function lireAbonnement(a) {
  try {
    const u = new URL(a.endpoint), { p256dh, auth } = a.keys;
    if (u.protocol !== 'https:' || u.port || !SERVICES.test(u.hostname) || a.endpoint.length > 1000) return null;
    if (deB64(p256dh).length !== 65 || deB64(auth).length !== 16) return null;
    return { endpoint: u.href, keys: { p256dh, auth } };
  } catch { return null; }
}

// Les clés du serveur, créées une seule fois puis gardées dans le stockage de Cloudflare (jamais dans Git)
export async function creerCles() {
  const { publicKey, privateKey } = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { publique: enB64(await crypto.subtle.exportKey('raw', publicKey)), privee: await crypto.subtle.exportKey('jwk', privateKey) };
}

async function hkdf(sel, secret, info, longueur) {
  const cle = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sel, info }, cle, longueur * 8));
}
// paire et sel : seulement fixés par les tests
export async function chiffrer(message, { p256dh, auth }, paire, sel = crypto.getRandomValues(new Uint8Array(16))) {
  const courbe = { name: 'ECDH', namedCurve: 'P-256' }, leur = deB64(p256dh);
  paire ??= await crypto.subtle.generateKey(courbe, true, ['deriveBits']);
  const mienne = new Uint8Array(await crypto.subtle.exportKey('raw', paire.publicKey));
  const partage = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', leur, courbe, false, []) }, paire.privateKey, 256));
  const secret = await hkdf(deB64(auth), partage, coller(texte('WebPush: info\0'), leur, mienne), 32);
  const cle = await crypto.subtle.importKey('raw', await hkdf(sel, secret, texte('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(sel, secret, texte('Content-Encoding: nonce\0'), 12);
  const corps = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cle, coller(texte(message), new Uint8Array([2]))));
  return coller(sel, new Uint8Array([0, 0, 16, 0, 65]), mienne, corps);
}

export async function signer(endpoint, cles) {
  const partie = o => enB64(texte(JSON.stringify(o)));
  // « sub » : contact demandé par la norme. Adresse neutre, pour ne donner aucune donnée personnelle.
  const brut = `${partie({ typ: 'JWT', alg: 'ES256' })}.${partie({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:party-game@example.com' })}`;
  const cle = await crypto.subtle.importKey('jwk', cles.privee, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return `vapid t=${brut}.${enB64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, cle, texte(brut)))}, k=${cles.publique}`;
}

// Renvoie « ok », « fini » (l'abonnement n'existe plus) ou « echec »
export async function notifier(abo, avis, cles) {
  try {
    const r = await fetch(abo.endpoint, {
      method: 'POST', redirect: 'manual',
      headers: { Authorization: await signer(abo.endpoint, cles), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high', Topic: avis.sujet },
      body: await chiffrer(JSON.stringify(avis), abo.keys),
    });
    if (r.ok) return 'ok';
    console.warn('Notification refusée', r.status, (await r.text()).slice(0, 200));
    return r.status === 404 || r.status === 410 ? 'fini' : 'echec';
  } catch (e) { console.warn('Notification non envoyée', e.message); return 'echec'; }
}
