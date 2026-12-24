import { son } from '../son.js';
import { N, deplacements, refusMur } from '../regles/corridor.js';

const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const NOMS = { '-1,0': 'Vers le haut', '1,0': 'Vers le bas', '0,-1': 'Vers la gauche', '0,1': 'Vers la droite' };

export default {
  id: 'corridor',
  nom: 'Corridor',
  resume: 'Atteins le bord d’en face. Bloque l’autre avec tes murs.',
  image: '/img/corridor.webp',
  invitation: 'à Corridor',
  dernier: ({ dernier: d }) => d && { place: d.place, texte: d.mur ? 'pose un mur' : 'avance son pion' },
  detail: ({ reste }, i) => `${reste[i]} mur${reste[i] > 1 ? 's' : ''}`,

  creer(el, jouer, { ma, tele }) {
    el.innerHTML = `<div class="corridor"${jouer ? ' tabindex="0" role="application" aria-label="Plateau de Corridor. Flèches : placer un mur. Espace : le tourner. Entrée : le poser."' : ''}><p class="corridor-charge">On sort le plateau…</p></div>${jouer ? '<div class="corridor-outils"></div><div class="corridor-clavier"></div>' : ''}`;
    const boite = el.querySelector('.corridor'), outils = el.querySelector('.corridor-outils'), clavier = el.querySelector('.corridor-clavier');
    let scene = null, ferme = false, attente = null, partie = null, actif = false, mur = null, pret = false, sauts = [];

    import('./corridor-3d.js').then(m => m.creerScene(boite, { vue: tele ? 'photo' : 'jeu', place: ma ?? 0 })).then(s => {
      if (ferme) return s.fermer();
      scene = s; boite.querySelector('p').remove();
      if (jouer) toucher();
      if (attente) maj(...attente);
    }).catch(e => {
      console.warn(e);
      boite.innerHTML = '<p class="corridor-charge">Le plateau 3D ne s’affiche pas ici. Recharge la page, ou essaie un autre navigateur.</p>';
    });

    // ---------------------------------------------------------------- choisir un mur ou une case
    function dessinerOutils() {
      if (!outils) return;
      const refus = mur && refusMur(partie.etat, ma, mur);
      scene?.apercu(actif ? mur : null, refus);
      const html = !actif ? '' : mur
        ? `<div><button class="btn contour" data-o="tourner">Tourner</button><button class="btn clair" data-o="poser" ${refus ? 'disabled' : ''}>Poser le mur</button><button class="btn contour" data-o="annuler">Annuler</button></div><p role="status">${refus || 'Glisse le doigt pour le déplacer.'}</p>`
        : `<p>Touche un point pour avancer${partie.etat.reste[ma] ? ', une rainure pour poser un mur' : ''}.</p>`;
      if (outils.dataset.html !== html) { outils.innerHTML = html; outils.dataset.html = html; }
    }
    function choisir(m) { mur = m; dessinerOutils(); }
    function poser() { if (mur && !refusMur(partie.etat, ma, mur)) { const m = mur; choisir(null); jouer({ mur: m }); } }
    outils?.addEventListener('click', e => {
      const o = e.target.closest('[data-o]')?.dataset.o;
      if (o === 'tourner') choisir({ ...mur, o: mur.o === 'h' ? 'v' : 'h' });
      if (o === 'poser') poser();
      if (o === 'annuler') choisir(null);
    });
    clavier?.addEventListener('click', e => { const i = e.target.dataset.case; if (i && actif) jouer({ depl: Number(i) }); });

    // Le mur va dans la rainure la plus proche du doigt
    function murSous({ r, c }) {
      const gr = Math.round(r), gc = Math.round(c), vertical = Math.abs(c - gc) < Math.abs(r - gr);
      return vertical ? { o: 'v', r: borne(Math.round(r) - 1, 0, N - 2), c: borne(gc - 1, 0, N - 2) } : { o: 'h', r: borne(gr - 1, 0, N - 2), c: borne(Math.round(c) - 1, 0, N - 2) };
    }
    function toucher() {
      let debut = null;
      const t = scene.toile;
      t.addEventListener('pointerdown', e => { if (actif && e.isPrimary) { debut = { x: e.clientX, y: e.clientY, glisse: false }; t.setPointerCapture(e.pointerId); } });
      t.addEventListener('pointermove', e => {
        if (!debut || !actif) return;
        if (!debut.glisse && Math.hypot(e.clientX - debut.x, e.clientY - debut.y) < 10) return;
        debut.glisse = true;
        const p = scene.viser(e); if (!p || !partie.etat.reste[ma]) return;
        // pendant le glissement, le mur garde son sens : on le change avec « Tourner »
        const m = murSous(p); if (mur) m.o = mur.o;
        if (mur) { m.r = borne(Math.round(p.r) - 1, 0, N - 2); m.c = borne(Math.round(p.c) - 1, 0, N - 2); }
        if (!mur || m.r !== mur.r || m.c !== mur.c) choisir(m);
      });
      t.addEventListener('pointercancel', () => { debut = null; });
      t.addEventListener('pointerup', e => {
        const d = debut; debut = null; if (!d || d.glisse || !actif) return;
        const p = scene.viser(e); if (!p || p.r < -.5 || p.c < -.5 || p.r > N + .5 || p.c > N + .5) return;
        const r = Math.floor(p.r), c = Math.floor(p.c), i = r * N + c, bord = Math.max(Math.abs(p.r - r - .5), Math.abs(p.c - c - .5));
        if (sauts.includes(i) && bord < .37) { choisir(null); return jouer({ depl: i }); }
        if (partie.etat.reste[ma]) choisir(murSous(p));
      });
      boite.addEventListener('keydown', e => {
        if (!actif || !partie.etat.reste[ma]) return;
        const s = ma === 1 ? -1 : 1, f = { ArrowUp: [-s, 0], ArrowDown: [s, 0], ArrowLeft: [0, -s], ArrowRight: [0, s] }[e.key];
        if (f) choisir(mur ? { ...mur, r: borne(mur.r + f[0], 0, N - 2), c: borne(mur.c + f[1], 0, N - 2) } : { o: 'h', r: 4, c: 4 });
        else if (e.key === ' ' && mur) choisir({ ...mur, o: mur.o === 'h' ? 'v' : 'h' });
        else if (e.key === 'Enter') poser();
        else if (e.key === 'Escape') choisir(null);
        else return;
        e.preventDefault();
      });
    }

    function maj(p, a) {
      const neuf = !partie || p.n < partie.n || (p.n === 0 && partie.n !== 0);
      if (!a || partie?.n !== p.n) mur = null;
      partie = p; actif = a;
      if (!scene) { attente = [p, a]; return; }
      scene.placer(p.etat, pret && !neuf, { neuf, toc: (...x) => son.toc(...x) });
      pret = true;
      sauts = a ? deplacements(p.etat, ma) : [];
      scene.montrer(sauts);
      scene.toile.classList.toggle('jouable', a);
      if (clavier) {
        const moi = p.etat.pions[ma], s = ma === 1 ? -1 : 1;
        clavier.innerHTML = sauts.map(i => {
          const dr = (Math.floor(i / N) - Math.floor(moi / N)) * s, dc = ((i % N) - (moi % N)) * s;
          return `<button data-case="${i}">${NOMS[`${Math.sign(dr)},${Math.sign(dc)}`] ?? `En diagonale, ${dc > 0 ? 'à droite' : 'à gauche'}`}${Math.abs(dr) + Math.abs(dc) === 2 && !(dr && dc) ? ', en sautant' : ''}</button>`;
        }).join('');
      }
      dessinerOutils();
    }
    return { maj, fermer() { ferme = true; scene?.fermer(); } };
  },
};
