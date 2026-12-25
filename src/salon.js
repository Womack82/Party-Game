// Un salon : les personnes présentes, le jeu choisi, la partie en cours et les victoires.
// On y reste d'un jeu à l'autre, sans retaper de code. Aucune dépendance à Cloudflare : testable avec Node.
//
// Une connexion (« lien ») est un objet { envoyer(obj), fermer(), actif(), id, tele, loin } fourni par le worker.
import { JEUX } from './jeux/index.js';
import { lireAbonnement } from './push.js';

const MAX_PERSONNES = 12;
const MAX_LIENS = 40;
const cle = n => n.toLocaleLowerCase('fr');
export const nettoyerNom = n => String(n ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();

export class Salon {
  constructor(donnees) {
    // file : ordre de passage. Les premières personnes connectées de la file jouent.
    this.d = { code: '', jeu: 'corridor', format: 2, personnes: [], file: [], partie: null, places: [], premier: null, ...donnees };
    // Un salon sauvegardé avec un jeu retiré depuis revient au premier jeu
    if (!Object.hasOwn(JEUX, this.d.jeu)) Object.assign(this.d, { jeu: 'corridor', partie: null, places: [] });
    this.liens = new Set();
    this.avis = []; // notifications à envoyer : le worker les prend après chaque message
  }

  personne(id) { return this.d.personnes.find(p => p.id === id); }
  connectee(id) { for (const l of this.liens) if (l.id === id) return true; return false; }

  // Regarde l'app en ce moment ? Un téléphone verrouillé reste parfois « connecté » un moment.
  regarde(id) { for (const l of this.liens) if (l.id === id && !l.loin && (l.actif?.() ?? true)) return true; return false; }

  // ---------------------------------------------------------------- connexions
  ajouterLien(lien) {
    if (this.liens.size >= MAX_LIENS) { lien.fermer(); return false; }
    this.liens.add(lien); return true;
  }
  retirerLien(lien) { if (this.liens.delete(lien) && (lien.id || lien.tele)) this.diffuser(); }

  // Traite un message. Renvoie true si le salon a changé (donc à sauvegarder).
  message(lien, brut) {
    let m; try { m = JSON.parse(brut); } catch { return false; }
    if (!m || typeof m !== 'object') return false;
    if (m.t === 'bonjour') return this.bonjour(lien, m);
    const moi = lien.id && this.personne(lien.id);
    if (!moi) return false;
    if (m.t === 'loin') { lien.loin = !!m.oui; return false; }
    if (m.t === 'notif') { // s'abonner aux notifications de ce salon, ou arrêter (abo vide)
      const abo = lireAbonnement(m.abo);
      if ((abo?.endpoint ?? null) === (moi.abo?.endpoint ?? null) && abo?.keys.auth === moi.abo?.keys.auth) return false;
      moi.abo = abo; return true;
    }
    const avant = { tour: this.aQui(), enCours: this.enCours };
    const change = this.action(moi, m);
    if (change) { this.prevenir(moi, m.t, avant); this.diffuser(); }
    return change;
  }

  bonjour(lien, m) {
    if (m.tele) { lien.tele = true; lien.id = null; this.diffuser(); return false; }
    let p = m.jeton && this.d.personnes.find(x => x.jeton === m.jeton);
    if (!p) {
      const nom = nettoyerNom(m.nom);
      if (!nom) { lien.envoyer({ t: 'nom' }); return false; } // pas encore dans ce salon : le téléphone demande le prénom
      // Même prénom qu'une personne déconnectée : c'est elle qui revient (autre téléphone, navigateur vidé…)
      p = this.d.personnes.find(x => cle(x.nom) === cle(nom) && !this.connectee(x.id));
      if (!p) {
        if (this.d.personnes.length >= MAX_PERSONNES) {
          const absente = this.d.personnes.find(x => !this.connectee(x.id) && !this.joue(x.id));
          if (!absente) { lien.envoyer({ t: 'refus', raison: 'Ce salon est complet (12 personnes).' }); return false; }
          this.retirer(absente.id);
        }
        p = { id: crypto.randomUUID().slice(0, 8), jeton: '', nom: this.nomLibre(nom), victoires: 0 };
        this.d.personnes.push(p); this.d.file.push(p.id);
      }
      p.jeton = crypto.randomUUID();
    }
    lien.id = p.id; lien.tele = false;
    lien.envoyer({ t: 'bienvenue', moi: p.id, jeton: p.jeton });
    this.diffuser();
    return true;
  }
  // Qui doit jouer maintenant
  aQui() { return this.enCours ? this.d.places[this.d.partie.etat.tour] : null; }
  // Prépare une notification pour qui n'a pas l'app sous les yeux : son tour arrive, ou la partie vient de finir
  prevenir(moi, geste, avant) {
    const d = this.d, nom = JEUX[d.jeu].nom, tour = this.aQui();
    const ajouter = (id, titre, texte) => {
      const p = this.personne(id);
      if (p?.abo && id !== moi.id && !this.regarde(id)) this.avis.push({ id, abo: p.abo, avis: { titre, texte, chemin: '/' + d.code, sujet: 'salon-' + d.code } });
    };
    if (tour && (tour !== avant.tour || !avant.enCours)) {
      ajouter(tour, 'À toi de jouer', geste === 'coup' ? `${moi.nom} a joué à ${nom}.` : geste === 'lancer' ? `${moi.nom} a lancé une partie de ${nom}.` : `La partie de ${nom} continue.`);
    } else if (avant.enCours && !this.enCours && d.partie) {
      for (const id of d.places) ajouter(id, 'Partie terminée', geste === 'coup' ? `${moi.nom} a joué le dernier coup à ${nom}.` : `${moi.nom} a abandonné à ${nom}.`);
    }
  }
  nomLibre(nom) {
    const pris = new Set(this.d.personnes.map(p => cle(p.nom)));
    let essai = nom;
    for (let n = 2; pris.has(cle(essai)); n++) essai = `${nom.slice(0, 13)} ${n}`;
    return essai;
  }

  // ---------------------------------------------------------------- actions
  // Combien de personnes jouent : le choix du salon si le jeu le permet
  get joueurs() { const j = JEUX[this.d.jeu]; return j.formats?.includes(this.d.format) ? this.d.format : j.joueurs; }
  get enCours() { return !!this.d.partie && !this.d.partie.resultat; }
  joue(id) { const k = this.d.places.indexOf(id); return this.enCours && k >= 0 && !this.d.partie.sortis?.includes(k); }

  // Quelqu'un sort de la partie. À plus de deux, les autres continuent ; à deux, l'autre gagne
  // (sauf si on a seulement cessé d'attendre une personne absente : gagne = false).
  sortir(id, gagne) {
    const { partie, places, jeu } = this.d, place = places.indexOf(id);
    partie.sortis = [...(partie.sortis || []), place];
    const restent = places.map((_, k) => k).filter(k => !partie.sortis.includes(k));
    if (restent.length > 1) JEUX[jeu].abandonner(partie.etat, place);
    else if (gagne) this.terminer({ gagnant: restent[0], abandon: this.personne(id).nom });
    else this.d.partie = null;
  }

  action(moi, m) {
    const d = this.d;
    switch (m.t) {
      case 'jeu': // choisir le jeu (hors partie)
        if (this.enCours || !Object.hasOwn(JEUX, m.jeu)) return false;
        d.jeu = m.jeu; d.partie = null; return true;
      case 'format': // à deux, à quatre… (avant la partie)
        if (d.partie || !JEUX[d.jeu].formats?.includes(m.nb)) return false;
        d.format = m.nb; return true;
      case 'lancer': return this.lancer();
      case 'coup': {
        const place = d.places.indexOf(moi.id);
        // n : numéro du coup, pour ignorer un double envoi
        if (!this.joue(moi.id) || m.n !== d.partie.n) return false;
        const jeu = JEUX[d.jeu];
        if (!jeu.jouer(d.partie.etat, place, m)) return false;
        d.partie.n++;
        const r = jeu.resultat(d.partie.etat);
        if (r) this.terminer(r);
        return true;
      }
      case 'abandonner':
        if (!this.joue(moi.id)) return false;
        this.sortir(moi.id, true); return true;
      case 'sans': // ne plus attendre une personne absente
        if (!this.joue(moi.id) || !this.joue(m.id) || this.connectee(m.id)) return false;
        this.sortir(m.id, false); return true;
      case 'accueil': // retour au choix du jeu, une fois la partie finie
        if (this.enCours || !d.partie) return false;
        d.partie = null; return true;
      case 'retirer': // enlever une personne partie sans prévenir
        if (!this.personne(m.id) || this.connectee(m.id)) return false;
        this.retirer(m.id); return true;
      case 'quitter':
        for (const l of this.liens) if (l.id === moi.id) { l.id = null; l.fermer(); }
        if (this.joue(moi.id)) this.sortir(moi.id, true);
        this.retirer(moi.id); return true;
    }
    return false;
  }
  retirer(id) {
    const d = this.d;
    if (this.joue(id)) this.sortir(id, false);
    d.personnes = d.personnes.filter(p => p.id !== id);
    d.file = d.file.filter(x => x !== id);
  }

  // Qui jouera la prochaine partie : les premières personnes connectées de la file
  prochaines() { return this.d.file.filter(id => this.connectee(id)).slice(0, this.joueurs); }

  lancer() {
    const d = this.d;
    if (this.enCours) return false;
    const jeu = JEUX[d.jeu], nb = this.joueurs, choisies = this.prochaines();
    if (choisies.length < nb) return false;
    // Chacun garde sa place (donc sa couleur) d'une partie à l'autre
    const places = d.places.length === nb ? d.places.map(id => (choisies.includes(id) ? id : null)) : Array(nb).fill(null);
    const nouvelles = choisies.filter(id => !places.includes(id));
    const reste = [...nouvelles];
    d.places = places.map(id => id ?? reste.shift());
    // La première nouvelle personne commence ; sinon on alterne
    const premier = d.places.indexOf(nouvelles.length ? nouvelles[0] : d.premier);
    const debut = nouvelles.length ? premier : (premier + 1) % nb;
    d.premier = d.places[debut];
    d.partie = { n: 0, etat: jeu.creer(debut, nb), resultat: null };
    return true;
  }
  terminer(r) {
    const d = this.d;
    d.partie.resultat = r;
    const gagnante = r.gagnant === null ? null : d.places[r.gagnant];
    if (gagnante) this.personne(gagnante).victoires++;
    // Qui gagne reste, les autres retournent en fin de file. Match nul : la personne qui a commencé cède sa place.
    const sortantes = d.places.filter(id => (gagnante ? id !== gagnante : id === d.premier));
    d.file = [...d.file.filter(id => !sortantes.includes(id)), ...sortantes];
  }

  // ---------------------------------------------------------------- ce que chacun voit
  vue(lien) {
    const d = this.d, jeu = JEUX[d.jeu];
    const place = d.partie ? d.places.indexOf(lien.id) : -1;
    return {
      t: 'salon', code: d.code, jeu: d.jeu,
      personnes: d.personnes.map(p => ({ id: p.id, nom: p.nom, victoires: p.victoires, la: this.connectee(p.id) })),
      prochaines: this.prochaines(), requis: this.joueurs, formats: jeu.formats,
      tele: [...this.liens].some(l => l.tele),
      partie: d.partie && {
        n: d.partie.n, resultat: d.partie.resultat, sortis: d.partie.sortis || [],
        places: d.places.map(id => { const p = this.personne(id); return p ? id : null; }),
        ma: place < 0 ? null : place,
        etat: jeu.vue ? jeu.vue(d.partie.etat, place < 0 ? null : place) : d.partie.etat,
      },
    };
  }
  diffuser() { for (const l of this.liens) if (l.id || l.tele) l.envoyer(this.vue(l)); }
}
