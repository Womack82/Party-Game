// Worker Cloudflare : crée les salons et relaie les WebSockets. L'application (public/) est servie telle quelle.
// Chaque salon est un Durable Object identifié par son code à 4 chiffres.
import { DurableObject } from 'cloudflare:workers';
import { Salon } from './salon.js';

const json = (obj, status = 200) => Response.json(obj, { status });
const DUREE = 48 * 3600e3; // un salon est effacé après 48 h sans que personne n'y entre

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const salon = code => env.SALONS.get(env.SALONS.idFromName('salon-' + code));

    if (pathname === '/api/salons' && request.method === 'POST') {
      for (let i = 0; i < 20; i++) {
        const code = String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));
        if (await salon(code).ouvrir(code)) return json({ code });
      }
      return json({ erreur: 'Impossible de créer un salon. Réessaie dans un instant.' }, 503);
    }
    const m = pathname.match(/^\/api\/salons\/(\d{4})(\/ws)?$/);
    if (m && m[2]) return salon(m[1]).fetch(request);
    const etat = m && await salon(m[1]).etat();
    if (m) return etat ? json({ code: m[1], ...etat }) : json({ erreur: 'Aucun salon avec ce code.' }, 404);
    return json({ erreur: 'Introuvable' }, 404);
  },
};

// Entre deux coups, Cloudflare peut mettre le salon en veille sans couper les téléphones (« hibernation »).
// L'état est donc sauvegardé à chaque changement et relu au réveil.
export class SalonObjet extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.liens = new Map();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => {
      const d = await ctx.storage.get('salon');
      if (!d) return;
      this.salon = new Salon(d);
      for (const ws of ctx.getWebSockets()) this.salon.ajouterLien(this.lien(ws));
    });
  }

  lien(ws) {
    const { id = null, tele = false } = ws.deserializeAttachment() || {};
    const lien = {
      id, tele,
      envoyer: o => { try { ws.send(JSON.stringify(o)); } catch {} },
      fermer: () => { try { ws.close(1000, 'fin'); } catch {} },
    };
    this.liens.set(ws, lien);
    return lien;
  }

  async ouvrir(code) {
    if (this.salon) return false;
    this.salon = new Salon({ code });
    await this.ctx.storage.put('salon', this.salon.d);
    await this.ctx.storage.setAlarm(Date.now() + DUREE);
    return true;
  }
  etat() { return this.salon ? { jeu: this.salon.d.jeu, partie: this.salon.enCours } : null; }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket attendu', { status: 426 });
    const [client, serveur] = Object.values(new WebSocketPair());
    if (!this.salon) { // le navigateur ne voit pas les erreurs HTTP d'un WebSocket : on répond par un code de fermeture
      serveur.accept(); serveur.close(4004, 'introuvable');
      return new Response(null, { status: 101, webSocket: client });
    }
    this.ctx.acceptWebSocket(serveur);
    this.salon.ajouterLien(this.lien(serveur));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, brut) {
    const lien = this.liens.get(ws);
    if (!this.salon || !lien || typeof brut !== 'string' || brut.length > 2000) return;
    const avant = lien.id, avantTele = lien.tele;
    const change = this.salon.message(lien, brut);
    if (lien.id !== avant || lien.tele !== avantTele) {
      try { ws.serializeAttachment({ id: lien.id, tele: lien.tele }); } catch {}
      if (lien.id || lien.tele) await this.ctx.storage.setAlarm(Date.now() + DUREE);
    }
    if (change) await this.ctx.storage.put('salon', this.salon.d);
  }
  webSocketClose(ws) { this.partir(ws); try { ws.close(); } catch {} }
  webSocketError(ws) { this.partir(ws); }
  partir(ws) {
    const lien = this.liens.get(ws);
    this.liens.delete(ws);
    if (lien) this.salon?.retirerLien(lien);
  }

  async alarm() {
    // Une télé peut rester allumée : on ne ferme pas un salon où quelqu'un est encore connecté
    if (this.liens.size) return this.ctx.storage.setAlarm(Date.now() + DUREE);
    this.salon = null;
    await this.ctx.storage.deleteAll();
  }
}
