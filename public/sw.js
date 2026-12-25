// Reçoit les notifications, même app fermée. Ne garde aucun fichier en mémoire : l'app se met à jour comme avant.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let a = {}; try { a = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(a.titre || 'Party Game', {
    body: a.texte || 'Il y a du nouveau dans ta partie.', tag: a.sujet || 'party-game', renotify: true,
    icon: '/icons/icon-192.png?v=2', data: { chemin: a.chemin || '/' },
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { chemin } = e.notification.data;
  e.waitUntil((async () => {
    const [ouverte] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!ouverte) return self.clients.openWindow(chemin);
    ouverte.postMessage({ chemin });
    return ouverte.focus();
  })());
});
