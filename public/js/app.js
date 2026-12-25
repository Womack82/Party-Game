// Party Game : l'application (téléphone et télé). Les règles sont vérifiées par le serveur, ici on affiche et on envoie.
import { JEUX, jeu } from './jeux/index.js';
import { AIDE } from './jeux/aide.js';
import { son } from './son.js';
import qrcode from './qrcode.js';

const VERSION = 'v1.20'; // à changer à chaque modification, en même temps que version.json

const $ = s => document.querySelector(s);
const app = $('#app');
const h = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const memoire = {
  lire(k) { try { return JSON.parse(localStorage.getItem(`party-game-${k}`)); } catch { return null; } },
  ecrire(k, v) { try { localStorage.setItem(`party-game-${k}`, JSON.stringify(v)); } catch {} },
};
const ICONES = {
  retour: '<path d="M15 5l-7 7 7 7"/>',
  son: '<path d="M4 10v4h4l5 4V6l-5 4zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/>',
  muet: '<path d="M4 10v4h4l5 4V6l-5 4zM17 10l4 4M21 10l-4 4"/>',
  inviter: '<path d="M12 15V4M8 7.5L12 4l4 3.5M6 11H5v9h14v-9h-1"/>',
  tele: '<path d="M3 6h18v11H3zM8 21h8M12 17v4"/>',
};
const icone = n => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONES[n]}</svg>`;

// ------------------------------------------------------------------ état
const S = {
  ecran: 'accueil', // accueil | nom | salon | tele
  nom: memoire.lire('nom') || '', code: null, vue: null, moi: null, ws: null, essais: 0, erreur: '', dernier: null, suite: null,
};
let plateau = null; // { jeu, maj }

const moi = () => S.vue?.personnes.find(p => p.id === S.moi);
const nomDe = id => S.vue.personnes.find(p => p.id === id)?.nom ?? 'Personne partie';
const lienSalon = () => `${location.origin}/${S.code}`;
const liste = noms => (noms.length < 2 ? noms.join('') : `${noms.slice(0, -1).join(', ')} et ${noms.at(-1)}`);

// ------------------------------------------------------------------ navigation
function aller(chemin, remplacer) {
  if (chemin !== location.pathname) history[remplacer ? 'replaceState' : 'pushState'](null, '', chemin);
  router();
}
function router() {
  const m = location.pathname.match(/^\/(tele\/?)?(\d{4})?$/);
  deconnecter();
  S.erreur = S.erreurSuivante || ''; S.erreurSuivante = '';
  S.vue = null; S.code = m?.[2] || null; S.suite = null;
  if (m?.[1]) { S.ecran = 'tele'; S.code ? connecter() : creerSalon(true); }
  else if (S.code) { S.ecran = 'salon'; connecter(); }
  else { S.ecran = 'accueil'; chercherDernier(); }
  rendre();
}
addEventListener('popstate', router);

async function creerSalon(tele, jeuChoisi) {
  try {
    const r = await fetch('/api/salons', { method: 'POST' });
    const d = await r.json();
    if (!r.ok) throw new Error(d.erreur);
    S.jeuVoulu = jeuChoisi;
    aller((tele ? '/tele/' : '/') + d.code, tele);
  } catch (e) {
    S.erreur = e.message && !(e instanceof TypeError) ? e.message : 'Pas de connexion Internet. Vérifie le réseau, puis réessaie.';
    rendre();
  }
}
async function rejoindre(code) {
  if (!/^\d{4}$/.test(code)) { S.erreur = 'Le code du salon a 4 chiffres.'; return rendre(); }
  try {
    const r = await fetch(`/api/salons/${code}`);
    if (r.ok) return aller((S.ecran === 'tele' ? '/tele/' : '/') + code);
    S.erreur = `Le salon ${code} n’existe pas ou il est fermé. Vérifie le code.`;
  } catch { S.erreur = 'Pas de connexion Internet. Vérifie le réseau, puis réessaie.'; }
  rendre();
}
// Propose de revenir dans le dernier salon s'il est encore ouvert
async function chercherDernier() {
  const code = memoire.lire('dernier'); S.dernier = null;
  if (!code) return;
  try {
    const r = await fetch(`/api/salons/${code}`);
    if (r.status === 404) return memoire.ecrire('dernier', null);
    if (r.ok && S.ecran === 'accueil') { S.dernier = code; S.dernierJeu = (await r.json()).jeu; for (const el of document.querySelectorAll('.affiche-reprise')) el.innerHTML = htmlDernier(el.dataset.id); }
  } catch {}
}

// ------------------------------------------------------------------ connexion au salon
let minuterie, battement, dernierSigne = 0;
// Un jeton par salon (clé « s1234 » : le « s » garde l'ordre d'ajout) : il permet de retrouver sa place.
const jetons = () => memoire.lire('jetons') || {};
function garderJeton(code, jeton) {
  const autres = Object.entries(jetons()).filter(([c]) => c !== code).slice(-9);
  memoire.ecrire('jetons', Object.fromEntries(jeton ? [...autres, [code, jeton]] : autres));
}
function deconnecter() {
  clearTimeout(minuterie); clearInterval(battement);
  const ws = S.ws; S.ws = null;
  if (ws) ws.close();
  $('#reseau').hidden = true;
}
function connecter() {
  clearTimeout(minuterie); clearInterval(battement);
  const ancien = S.ws; S.ws = null; ancien?.close();
  const code = S.code, ws = S.ws = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/salons/${code}/ws`);
  dernierSigne = Date.now();
  ws.onopen = () => {
    dernierSigne = Date.now();
    ws.send(JSON.stringify({ t: 'bonjour', tele: S.ecran === 'tele', jeton: jetons()['s' + code], nom: S.nom }));
  };
  ws.onmessage = e => {
    if (ws !== S.ws) return;
    dernierSigne = Date.now();
    if (e.data === 'pong') return;
    S.essais = 0; $('#reseau').hidden = true;
    recevoir(JSON.parse(e.data));
  };
  ws.onclose = e => {
    if (ws !== S.ws) return;
    S.ws = null; clearInterval(battement);
    if (e.code === 4004) {
      memoire.ecrire('dernier', null);
      if (S.ecran === 'tele') return creerSalon(true);
      S.erreurSuivante = `Le salon ${code} est fermé. Ouvres-en un nouveau en choisissant un jeu.`;
      return aller('/', true);
    }
    if (S.essais++) $('#reseau').hidden = false;
    minuterie = setTimeout(connecter, Math.min(400 * 2 ** S.essais, 6000));
  };
  battement = setInterval(() => {
    if (Date.now() - dernierSigne > 32000) return connecter(); // plus de réponse : on repart à neuf
    if (ws.readyState === 1) ws.send('ping');
  }, 12000);
}
const envoyer = m => { if (S.ws?.readyState === 1) S.ws.send(JSON.stringify(m)); };

function recevoir(m) {
  if (m.t === 'nom') { S.ecran = 'nom'; S.suite = 'salon'; return rendre(); }
  if (m.t === 'refus') { S.erreurSuivante = m.raison; return aller('/', true); }
  if (m.t === 'bienvenue') {
    S.moi = m.moi; garderJeton('s' + S.code, m.jeton); memoire.ecrire('dernier', S.code);
    if (N.actives) N.envoyer().catch(() => {});
    if (document.visibilityState !== 'visible') signalerLoin();
    if (S.jeuVoulu) { envoyer({ t: 'jeu', jeu: S.jeuVoulu }); S.jeuVoulu = null; }
    return;
  }
  if (m.t !== 'salon') return;
  const avant = S.vue; S.vue = m;
  if (m.partie && m.partie.ma !== null) memoire.ecrire('dernier-jeu', m.jeu);
  if (m.partie?.resultat && avant?.partie && !avant.partie.resultat) {
    const { gagnant } = m.partie.resultat;
    if (gagnant !== null && (m.partie.ma === null || m.partie.ma === gagnant)) setTimeout(() => son.victoire(), 700);
  }
  rendre();
  annoncer(avant, m);
}
function annoncer(avant, m) {
  const p = m.partie; if (!p) return;
  const d = avant?.partie?.n !== p.n && jeu(m.jeu).dernier(p.etat), coup = d ? `${nomDe(p.places[d.place])} : ${d.texte}. ` : '';
  const texte = coup + phrase(); if ($('#annonce').textContent !== texte) $('#annonce').textContent = texte;
}

// Retour dans l'app : on se reconnecte tout de suite, et on charge la nouvelle version s'il y en a une
async function reveil() {
  if (document.visibilityState !== 'visible') return;
  if (S.code && (!S.ws || Date.now() - dernierSigne > 15000)) { S.essais = 0; connecter(); }
  try {
    const { version } = await (await fetch('/version.json', { cache: 'no-store' })).json();
    const saisie = $('dialog[open]') || document.activeElement?.matches('input');
    if (version !== VERSION && !saisie && sessionStorage.rechargee !== version) { sessionStorage.rechargee = version; location.reload(); }
  } catch {}
  garderEcran();
}
document.addEventListener('visibilitychange', reveil);
addEventListener('online', reveil);
// Pendant une partie et sur la télé, l'écran ne s'éteint pas
let verrou = null;
async function garderEcran() {
  const utile = S.ecran === 'tele' || S.vue?.partie;
  if (!utile) { verrou?.release().catch(() => {}); verrou = null; return; }
  if ((verrou && !verrou.released) || !navigator.wakeLock) return;
  try { verrou = await navigator.wakeLock.request('screen'); } catch {}
}

// ------------------------------------------------------------------ notifications
// Actives d'office (demande d'Alex) : aucun bouton, le téléphone demande l'autorisation au premier toucher dans un salon.
// Sur iPhone, elles ne marchent que si l'app est ajoutée à l'écran d'accueil : on l'explique une seule fois.
const N = {
  possible: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
  get actives() { return this.possible && Notification.permission === 'granted'; },
  async abonnement() {
    const reg = await navigator.serviceWorker.register('/sw.js'); await navigator.serviceWorker.ready;
    const { cle } = await (await fetch('/api/notifications')).json();
    const options = { userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(cle.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)) };
    try { return await reg.pushManager.subscribe(options); }
    catch (e) { const vieux = await reg.pushManager.getSubscription(); if (!vieux) throw e; await vieux.unsubscribe(); return reg.pushManager.subscribe(options); }
  },
  async envoyer() { const abo = (await this.abonnement()).toJSON(); envoyer({ t: 'notif', abo: { endpoint: abo.endpoint, keys: abo.keys } }); },
};
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.chemin && e.data.chemin !== location.pathname) aller(e.data.chemin); });
const signalerLoin = () => envoyer({ t: 'loin', oui: document.visibilityState !== 'visible' });
document.addEventListener('visibilitychange', signalerLoin);
let autorisationDemandee = false;
app.addEventListener('click', async () => {
  if (S.ecran !== 'salon' || !S.vue || !N.possible || Notification.permission !== 'default' || autorisationDemandee) return;
  autorisationDemandee = true;
  if (await Notification.requestPermission() === 'granted') N.envoyer().catch(() => {}); // tout de suite après le toucher, sinon l'iPhone refuse
});
function expliquerIphone() {
  const iphone = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); // un iPad se présente comme un Mac
  if (N.possible || !iphone || navigator.standalone || memoire.lire('aide-notif') || $('dialog[open]')) return;
  memoire.ecrire('aide-notif', true);
  expliquer('Pour savoir quand c’est à toi', ['Dans Safari, touche le bouton Partager, puis « Sur l’écran d’accueil ».', 'Ferme l’onglet Safari, puis ouvre Party Game avec sa nouvelle icône.', `Tape le code ${S.code || S.dernierCode} et le même prénom : tu retrouves ta place.`, 'Accepte les notifications.']);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && enJeu()) expliquerIphone(); }); // de retour en pleine partie
function expliquer(titre, lignes) {
  $('#i-titre').textContent = titre; $('#i-texte').innerHTML = lignes.map(l => `<li>${l.replace(/« /g, '«\u00a0').replace(/ »/g, '\u00a0»')}</li>`).join(''); $('#info').showModal();
}

// ------------------------------------------------------------------ morceaux d'écran
const htmlErreur = () => `<p class="erreur" role="alert">${h(S.erreur)}</p>`;
const htmlSon = () => `<button class="rond" data-a="son" aria-label="${son.actif ? 'Couper le son' : 'Remettre le son'}">${icone(son.actif ? 'son' : 'muet')}</button>`;
const htmlDernier = id => (S.dernier && S.dernierJeu === id ? `<button class="btn-regles plein" data-a="revenir">Rejoindre (${S.dernier})</button>` : '');
const imageBoite = j => `<span class="boite-image"><img src="${j.image}" alt="" width="640" height="520"></span>`;
const qr = () => { const q = qrcode(0, 'M'); q.addData(lienSalon()); q.make(); return `<div class="qr" role="img" aria-label="QR code pour entrer dans le salon ${S.code}">${q.createSvgTag({ scalable: true, margin: 0 })}</div>`; };
const champCode = texte => `<form class="code-form" data-f="code"><label for="code">${texte}</label>
  <div><input id="code" name="code" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0000" ${S.erreur ? 'aria-invalid="true"' : ''}><button class="btn clair">Rejoindre</button></div></form>`;

// Dans cette partie, encore en jeu ?
const enJeu = () => { const p = S.vue?.partie; return !!p && !p.resultat && p.ma !== null && !p.sortis.includes(p.ma); };
const enAttente = () => { const p = S.vue.partie; return p.places.find((x, i) => !p.sortis.includes(i) && !S.vue.personnes.find(y => y.id === x)?.la); };
const aDeux = () => S.vue.partie.places.length - S.vue.partie.sortis.length === 2;
function phrase() {
  const { partie: p, jeu: id } = S.vue;
  if (!p) return `${jeu(id).nom} est sur la table.`;
  if (p.resultat) {
    const g = p.resultat.gagnant;
    if (g === null) return 'Match nul.';
    const { abandon } = p.resultat;
    if (abandon) return g === p.ma ? `${abandon} abandonne, tu gagnes !` : p.sortis.includes(p.ma) ? `Tu abandonnes. ${nomDe(p.places[g])} gagne.` : `${abandon} abandonne, ${nomDe(p.places[g])} gagne !`;
    return g === p.ma ? 'Tu as gagné !' : `${nomDe(p.places[g])} gagne !`;
  }
  const absent = enAttente();
  if (absent && p.etat.tour !== p.ma) return `On attend le retour de ${nomDe(absent)}.`;
  return p.etat.tour === p.ma ? 'À toi de jouer' : `Au tour de ${nomDe(p.places[p.etat.tour])}`;
}
const plaque = i => {
  const p = S.vue.partie, q = S.vue.personnes.find(x => x.id === p.places[i]);
  const sortie = p.sortis.includes(i), actif = p.resultat ? p.resultat.gagnant === i : p.etat.tour === i;
  return `<li class="plaque${actif ? ' active' : ''}${q?.la ? '' : ' absente'}${sortie ? ' sortie' : ''}"><i class="jeton j${i}"></i><span class="plaque-nom">${h(q?.nom ?? 'Parti')}${sortie ? '<small>Abandon</small>' : jeu(S.vue.jeu).detail ? `<small>${jeu(S.vue.jeu).detail(p.etat, i)}</small>` : ''}</span></li>`;
};

// ------------------------------------------------------------------ écrans
// Une bande du mur d'affiches : les couleurs, l'écriture et le plateau du jeu
const affiche = (j, attrs) => `<button class="affiche" data-jeu="${j.id}" ${attrs}><span class="affiche-texte"><span class="affiche-nom">${j.nom}</span></span>${imageBoite(j)}</button>`;
// À l'accueil, l'affiche entière ouvre le jeu, et les boutons « Règles » et « Rejoindre » (salon qu'on vient de quitter) sont posés dessus
const grandeAffiche = j => `<div class="affiche" data-jeu="${j.id}"><div class="affiche-texte"><button class="affiche-ouvrir" data-a="ouvrir" data-id="${j.id}"><span class="affiche-nom">${j.nom}</span><span class="affiche-infos">${j.resume}</span></button>
  <button class="btn-regles" data-a="regles" data-id="${j.id}" aria-label="Règles de ${j.nom}">Règles</button><div class="affiche-reprise" data-id="${j.id}">${htmlDernier(j.id)}</div></div>${imageBoite(j)}</div>`;
const FILTRES = { tous: 'Tous', duo: 'À deux', groupe: 'En groupe' };
const genre = j => (j.groupe ? 'groupe' : 'duo');
function accueil() {
  // La dernière partie jouée passe en premier, en grand
  const joue = memoire.lire('dernier-jeu'), filtrer = new Set(JEUX.map(genre)).size > 1, f = filtrer ? S.filtre || 'tous' : 'tous';
  const jeux = JEUX.filter(j => f === 'tous' || genre(j) === f).sort((a, b) => (b.id === joue) - (a.id === joue));
  return `<main class="mur">
    <header><h1>Party Game</h1>
    ${filtrer ? `<nav aria-label="Filtrer les jeux">${Object.entries(FILTRES).map(([k, t]) => `<button data-a="filtre" data-id="${k}" aria-pressed="${k === f}">${t}</button>`).join('')}</nav>` : '<p>Choisis un jeu, puis invite quelqu’un.</p>'}
    ${S.erreur ? htmlErreur() : ''}</header>
    <div class="affiches">${jeux.map(grandeAffiche).join('')}</div>
    <div class="bas"><form class="rejoindre" data-f="code"><label for="code">Un code ?</label><input id="code" name="code" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0000" ${S.erreur ? 'aria-invalid="true"' : ''}><button class="btn clair">Rejoindre</button></form>
    ${JEUX.some(j => j.tele) ? `<section class="sur-tele">${icone('tele')}<p>Pour jouer sur la télé, ouvre <a href="/tele">${h(location.host)}/tele</a> dans son navigateur, ou envoie-lui l’écran d’un ordinateur.</p></section>` : ''}
    <footer>${S.nom ? `<button class="lien" data-a="nom">Tu joues sous le nom ${h(S.nom)}. Changer</button>` : ''}<span>${VERSION}</span></footer></div>
  </main>`;
}
function ecranNom() {
  return `<main class="page nom"><form data-f="nom">
    <h1><label for="nom">Comment tu t’appelles ?</label></h1>
    <input id="nom" name="nom" maxlength="16" autocomplete="given-name" autocapitalize="words" enterkeyhint="go" value="${h(S.nom)}">
    ${S.erreur ? htmlErreur() : '<p>Les autres verront ce prénom.</p>'}
    <button class="btn clair large">${S.suite ? 'Entrer' : 'Enregistrer'}</button>
    <button type="button" class="lien" data-a="annuler">Retour à l’accueil</button></form></main>`;
}
const entete = () => `<header class="barre"><button class="rond" data-a="sortir" aria-label="Quitter le salon">${icone('retour')}</button>
  <h1>Salon ${S.code}</h1><div>${S.vue ? `<button class="btn-regles" data-a="regles" data-id="${S.vue.jeu}" aria-label="Règles de ${jeu(S.vue.jeu).nom}">Règles</button>` : ''}${htmlSon()}</div></header>`;

function htmlPersonnes(avecRetrait) {
  const v = S.vue;
  return `<ul class="personnes">${v.personnes.map(p => `<li class="${p.la ? '' : 'absente'}"><span>${h(p.nom)}${p.id === S.moi ? ' (toi)' : ''}</span>
    ${p.la ? (p.victoires ? `<b>${p.victoires} victoire${p.victoires > 1 ? 's' : ''}</b>` : '') : avecRetrait ? `<button class="lien" data-a="retirer" data-id="${p.id}" aria-label="Retirer ${h(p.nom)}">Absent · Retirer</button>` : '<em>Absent</em>'}</li>`).join('')}</ul>`;
}
const NOMBRES = ['zéro', 'une', 'deux', 'trois', 'quatre'];
const attente = v => { const n = v.requis - v.prochaines.length; return n > 1 ? `En attente de ${NOMBRES[n]} autres personnes` : 'En attente d’une autre personne'; };
const htmlFormats = v => (v.formats ? `<div class="formats" role="group" aria-label="Nombre de personnes">${v.formats.map(n => `<button data-a="format" data-id="${n}" aria-pressed="${n === v.requis}" class="${n === 4 ? 'quatre' : ''}"><span>${Array.from({ length: n }, (_, k) => `<i class="jeton j${k}"></i>`).join('')}</span>À ${NOMBRES[n]}</button>`).join('')}</div>` : '');
function table() { // le salon, avant la partie
  const v = S.vue, pret = v.prochaines.length >= v.requis;
  return `<main class="page salon">${entete()}
    <section class="invitation"><div><p>Sur place, scanne ce code.<br>À distance, envoie le lien.</p>
      <button class="btn clair" data-a="inviter">${icone('inviter')}<span>Envoyer le lien</span></button></div>${qr()}</section>
    <section aria-labelledby="t-table"><h2 id="t-table">Autour de la table</h2>${htmlPersonnes(true)}</section>
    <section aria-labelledby="t-jeu"><h2 id="t-jeu">Le jeu</h2>
      <div class="choix">${JEUX.map(j => affiche(j, `data-a="jeu" data-id="${j.id}" aria-pressed="${j.id === v.jeu}"`) + (j.id === v.jeu ? htmlFormats(v) : '')).join('')}</div></section>
    <div class="action"><button class="btn clair large" data-a="lancer" ${pret ? '' : 'disabled'}>${pret ? `Jouer ${jeu(v.jeu).invitation}` : attente(v)}</button>
    ${pret && v.personnes.filter(p => p.la).length > v.requis ? `<p>Cette partie : ${h(liste(v.prochaines.map(nomDe)))}. Qui gagne reste.</p>` : ''}</div>
  </main>`;
}
function cadrePartie() {
  return `<main class="page partie">${entete()}<ul class="plaques"></ul><p class="phrase"></p><div class="plateau"></div><div class="action"></div></main>`;
}
function majPartie() {
  const v = S.vue, p = v.partie;
  // À quatre, ma plaque en premier, puis les autres dans l'ordre des tours
  const nb = p.places.length, debut = nb > 2 ? p.ma ?? 0 : 0;
  $('.plaques').classList.toggle('quatre', nb === 4);
  $('.plaques').innerHTML = p.places.map((_, k) => plaque((debut + k) % nb)).join('');
  const ph = $('.phrase'); ph.textContent = phrase();
  ph.classList.toggle('a-moi', !p.resultat && p.ma === p.etat.tour);
  const actif = !p.resultat && p.ma === p.etat.tour;
  plateau.maj(p, actif);
  const bas = $('.action'); if (!bas) return;
  const pret = v.prochaines.length >= v.requis;
  const html = p.resultat
    ? `<button class="btn clair large" data-a="lancer" ${pret ? '' : 'disabled'}>${!pret ? attente(v) : v.prochaines.every(x => p.places.includes(x)) ? 'Rejouer' : `Suite : ${h(liste(v.prochaines.map(nomDe)))}`}</button><button class="btn contour large" data-a="accueil">Changer de jeu</button>`
    : !enJeu() ? `<p>Tu regardes. ${v.prochaines.length ? 'Qui gagne reste, puis la file avance.' : ''}</p>` : enAttente() ? `<button class="btn contour large" data-a="sans" data-id="${enAttente()}">Ne plus attendre ${h(nomDe(enAttente()))}</button>` : '<button class="lien" data-a="abandonner">Abandonner la partie</button>';
  if (bas.dataset.html !== html) { bas.innerHTML = html; bas.dataset.html = html; }
}
function tele() {
  const v = S.vue;
  if (!v) return `<main class="tele tele-attente"><h1>Party Game</h1>${S.erreur ? `${htmlErreur()}<button class="btn clair" data-a="recharger">Réessayer</button>` : '<p>On prépare la table…</p>'}</main>`;
  return `<main class="tele tele-table"><section class="tele-entrer"><h1>Party Game</h1><p>Scanne pour jouer, ou va sur <strong>${h(location.host)}</strong> et tape le code</p>
      <div class="tele-code">${S.code}</div>${qr()}</section>
    <section class="tele-salle"><div class="boite" data-jeu="${v.jeu}">${imageBoite(jeu(v.jeu))}<span class="boite-nom">${jeu(v.jeu).nom}</span></div>
      ${v.personnes.length ? htmlPersonnes(false) : '<p>La table est vide. Qui commence ?</p>'}
      ${v.personnes.length ? `<p>${v.prochaines.length >= v.requis ? 'Tout est prêt. Lancez la partie depuis un téléphone.' : 'Il manque encore quelqu’un.'}</p>` : ''}
      <details><summary>Un salon est déjà ouvert ?</summary>${champCode('Tape son code')}${S.erreur ? htmlErreur() : ''}</details></section></main>`;
}
const cadreTele = () => `<main class="tele tele-partie"><div class="plateau"></div><aside><ul class="plaques"></ul><p class="phrase"></p>
  <div class="tele-rappel">${qr()}<p>Salon<br><strong>${S.code}</strong></p></div></aside></main>`;

let dernierHtml = '';
function rendre() {
  const enPartie = S.vue?.partie && (S.ecran === 'salon' || S.ecran === 'tele');
  // Dans un salon, l'app prend l'ambiance du jeu ; sinon elle reste neutre
  document.body.dataset.jeu = S.ecran === 'accueil' ? '' : S.vue?.jeu || S.jeuVoulu || (S.ecran === 'nom' && jeu(S.suite)?.id) || '';
  const fond = getComputedStyle(document.body).getPropertyValue('--feutre').trim();
  document.querySelector('meta[name=theme-color]').content = fond;
  garderEcran();
  if (enPartie) {
    if (!plateau || plateau.jeu !== S.vue.jeu || plateau.ma !== S.vue.partie.ma || plateau.nb !== S.vue.partie.places.length) {
      app.innerHTML = S.ecran === 'tele' ? cadreTele() : cadrePartie(); dernierHtml = '';
      plateau?.fermer?.();
      const jouable = S.ecran !== 'tele' && S.vue.partie.ma !== null;
      plateau = { jeu: S.vue.jeu, ma: S.vue.partie.ma, nb: S.vue.partie.places.length, ...jeu(S.vue.jeu).creer($('.plateau'), jouable ? c => envoyer({ t: 'coup', n: S.vue.partie.n, ...c }) : null, { ma: S.vue.partie.ma, tele: S.ecran === 'tele', nb: S.vue.partie.places.length }) };
      scrollTo(0, 0);
    }
    return majPartie();
  }
  plateau?.fermer?.(); plateau = null;
  const html = S.ecran === 'accueil' ? accueil() : S.ecran === 'nom' ? ecranNom() : S.ecran === 'tele' ? tele() : S.vue ? table()
    : `<main class="page salon">${entete()}<p class="phrase">On ouvre le salon…</p></main>`;
  if (html === dernierHtml) return;
  // On garde ce que la personne est en train de taper et le bouton sélectionné au clavier
  const el = document.activeElement, cible = el?.id ? `#${el.id}` : el?.dataset?.a ? `[data-a="${el.dataset.a}"]${el.dataset.id ? `[data-id="${el.dataset.id}"]` : ''}` : null;
  const saisi = el?.matches?.('input') ? el.value : null, ouvert = $('details')?.open;
  app.innerHTML = dernierHtml = html;
  if (ouvert && $('details')) $('details').open = true;
  const c = cible && $(cible); if (c) { if (saisi !== null) c.value = saisi; c.focus({ preventScroll: true }); }
  else if (S.ecran === 'nom') $('#nom').focus();
}

// ------------------------------------------------------------------ gestes
function demander(titre, texte, oui, garder = false) { // renvoie « oui », « garder » ou une chaîne vide
  $('#q-garder').hidden = !garder;
  const d = $('#question');
  $('#q-titre').textContent = titre; $('#q-texte').textContent = texte; $('#q-oui').textContent = oui;
  d.returnValue = ''; d.showModal();
  return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'non' ? '' : d.returnValue), { once: true }));
}
const gestes = {
  ouvrir(b) {
    if (S.nom) return creerSalon(false, b.dataset.id);
    S.suite = b.dataset.id; S.ecran = 'nom'; S.erreur = ''; rendre();
  },
  regles(b) {
    const d = $('#regles'), id = b.dataset.id; d.dataset.jeu = id;
    $('#r-titre').textContent = `Règles de ${jeu(id).nom}`;
    $('#r-corps').innerHTML = AIDE[id].map(x => `<section class="${x.dessin ? 'avec-dessin' : ''}"><h3>${x.titre}</h3><p>${x.texte}</p>${x.dessin || ''}</section>`).join('');
    d.showModal(); d.firstElementChild.scrollTop = 0;
  },
  filtre(b) { S.filtre = b.dataset.id; rendre(); },
  nom() { S.ecran = 'nom'; S.suite = null; S.erreur = ''; rendre(); },
  annuler() { aller('/'); },
  revenir() { aller('/' + S.dernier); },
  recharger() { S.erreur = ''; router(); },
  son(b) { son.basculer(); b.outerHTML = htmlSon(); $('[data-a=son]').focus(); dernierHtml = ''; },
  jeu(b) { envoyer({ t: 'jeu', jeu: b.dataset.id }); },
  format(b) { envoyer({ t: 'format', nb: Number(b.dataset.id) }); },
  lancer() { envoyer({ t: 'lancer' }); },
  accueil() { envoyer({ t: 'accueil' }); },
  retirer(b) { envoyer({ t: 'retirer', id: b.dataset.id }); },
  async abandonner() { if (await demander('Abandonner la partie ?', aDeux() ? 'L’autre personne gagne. Vous restez dans le salon.' : 'Ton pion quitte le plateau et les autres continuent.', 'Abandonner')) envoyer({ t: 'abandonner' }); },
  async sans(b) {
    const { id } = b.dataset, nom = nomDe(id);
    if (await demander(`Ne plus attendre ${nom} ?`, aDeux() ? 'La partie s’arrête, sans gagnant.' : 'Son pion quitte le plateau et vous continuez.', 'Ne plus attendre')) envoyer({ t: 'sans', id });
  },
  async sortir() {
    if (enJeu()) {
      const choix = await demander('Quitter la partie ?', `Garde ta place pour la reprendre depuis l’accueil. Ou abandonne : ${aDeux() ? 'l’autre personne gagne' : 'les autres continuent sans toi'}.`, 'Abandonner et quitter', true);
      if (!choix) return;
      if (choix === 'garder') { S.dernierCode = S.code; aller('/'); return expliquerIphone(); }
    }
    envoyer({ t: 'quitter' }); garderJeton('s' + S.code, null); memoire.ecrire('dernier', null);
    aller('/');
  },
  async inviter(b) {
    const url = lienSalon();
    if (navigator.share) { try { await navigator.share({ title: 'Party Game', text: `Viens jouer ${jeu(S.vue.jeu).invitation} avec moi`, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const t = b.querySelector('span');
    try { await navigator.clipboard.writeText(url); t.textContent = 'Lien copié'; } catch { t.textContent = url.replace(/^https?:\/\//, ''); }
    setTimeout(() => { t.textContent = 'Envoyer le lien'; }, 4000);
  },
};
app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) gestes[b.dataset.a](b); });
$('#regles').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); }); // toucher à côté ferme
app.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, v = f.querySelector('input').value.trim();
  if (f.dataset.f === 'code') return rejoindre(v);
  if (!v) { S.erreur = 'Écris ton prénom pour continuer.'; return rendre(); }
  S.nom = v; S.erreur = ''; memoire.ecrire('nom', v); document.activeElement?.blur();
  if (S.suite === 'salon') { S.ecran = 'salon'; S.suite = null; connecter(); rendre(); }
  else if (S.suite) creerSalon(false, S.suite);
  else aller('/');
});

// Pas de zoom (demande d'Alex) : l'iPhone ignore en partie la balise viewport
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault());
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

router(); reveil();
