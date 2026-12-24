import { son } from '../son.js';
import { N, coteDe, deplacements, refusMur } from '../regles/corridor.js';

const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const NOMS = { '-1,0': 'Vers le haut', '1,0': 'Vers le bas', '0,-1': 'Vers la gauche', '0,1': 'Vers la droite' };

export default {
  id: 'corridor',
  nom: 'Corridor',
  resume: 'Atteins le bord d’en face, bloque avec tes murs. À deux ou à quatre.',
  image: '/img/corridor.webp',
  invitation: 'à Corridor',
  dernier: ({ dernier: d }) => d && { place: d.place, texte: d.mur ? 'pose un mur' : 'avance son pion' },
  detail: ({ reste }, i) => `${reste[i]} mur${reste[i] > 1 ? 's' : ''}`,

  creer(el, jouer, { ma, tele, nb }) {
    // Le haut et la droite de l'écran, en rangées et colonnes, vus de mon côté
    const [hr, hc] = [[-1, 0], [0, 1], [1, 0], [0, -1]][coteDe(nb, ma ?? 0)], [dr, dc] = [hc, -hr], enTravers = hr ? 'h' : 'v';
    el.innerHTML = `<div class="corridor plateau-3d"${jouer ? ' tabindex="0" role="application" aria-label="Plateau de Corridor. Flèches : placer un mur. Espace : le tourner. Entrée : le poser."' : ''}><p class="charge-3d">On sort le plateau…</p></div>${jouer ? '<div class="outils-3d"></div><div class="clavier-3d"></div>' : ''}`;
    const boite = el.querySelector('.corridor'), outils = el.querySelector('.outils-3d'), clavier = el.querySelector('.clavier-3d');
    let scene = null, ferme = false, attente = null, partie = null, actif = false, mur = null, vise = null, pret = false, sauts = [];

    import('./corridor-3d.js').then(m => m.creerScene(boite, { vue: tele ? 'photo' : 'jeu', place: ma ?? 0, nb })).then(s => {
      if (ferme) return s.fermer();
      scene = s; boite.querySelector('p').remove();
      if (jouer) toucher();
      if (attente) maj(...attente);
    }).catch(e => {
      console.warn(e);
      boite.innerHTML = '<p class="charge-3d">Le plateau 3D ne s’affiche pas ici. Recharge la page, ou essaie un autre navigateur.</p>';
    });

    // ---------------------------------------------------------------- choisir un mur ou une case
    function dessinerOutils() {
      if (!outils) return;
      const refus = mur && refusMur(partie.etat, ma, mur);
      scene?.apercu(actif ? mur : null, refus);
      const html = !actif ? '' : mur
        ? `<div><button class="btn contour" data-o="annuler">Annuler</button><button class="btn contour" data-o="tourner">Tourner</button><button class="btn clair" data-o="poser" ${refus ? 'disabled' : ''}>Valider</button></div><p role="status">${refus || 'Glisse le doigt pour le déplacer.'}</p>`
        : vise !== null ? '<div><button class="btn contour" data-o="annuler">Annuler</button><button class="btn clair" data-o="valider">Valider</button></div><p role="status">Le coup te convient ?</p>'
        : `<p>Touche un point pour avancer${partie.etat.reste[ma] ? ', une rainure pour poser un mur' : ''}.</p>`;
      if (outils.dataset.html !== html) { outils.innerHTML = html; outils.dataset.html = html; }
    }
    function choisir(m) { if (m) viser(null); mur = m; dessinerOutils(); }
    // Le pion avance à l'essai ; rien n'est envoyé avant « Valider »
    function viser(i) {
      if (i === partie.etat.pions[ma]) i = null;
      if (i !== null) mur = null;
      if (i !== vise) { vise = i; scene.essayer(ma, i, { toc: (...x) => son.toc(...x) }); }
      scene.montrer(actif ? sauts.filter(x => x !== vise) : []); dessinerOutils();
    }
    function valider() { if (vise !== null && actif) jouer({ depl: vise }); }
    function poser() { if (mur && !refusMur(partie.etat, ma, mur)) { const m = mur; choisir(null); jouer({ mur: m }); } }
    outils?.addEventListener('click', e => {
      const o = e.target.closest('[data-o]')?.dataset.o;
      if (o === 'tourner') choisir({ ...mur, o: mur.o === 'h' ? 'v' : 'h' });
      if (o === 'poser') poser();
      if (o === 'valider') valider();
      if (o === 'annuler') { viser(null); choisir(null); }
    });
    clavier?.addEventListener('click', e => { const i = e.target.dataset.case; if (i && actif && scene) { viser(Number(i)); outils.querySelector('[data-o=valider]')?.focus(); } });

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
        if ((sauts.includes(i) || (vise !== null && i === partie.etat.pions[ma])) && bord < .37) return viser(i);
        if (partie.etat.reste[ma]) choisir(murSous(p));
      });
      boite.addEventListener('keydown', e => {
        if (!actif) return;
        if (vise !== null && (e.key === 'Enter' || e.key === 'Escape')) { e.key === 'Enter' ? valider() : viser(null); return e.preventDefault(); }
        if (!partie.etat.reste[ma]) return;
        const f = { ArrowUp: [hr, hc], ArrowDown: [-hr, -hc], ArrowLeft: [-dr, -dc], ArrowRight: [dr, dc] }[e.key];
        if (f) choisir(mur ? { ...mur, r: borne(mur.r + f[0], 0, N - 2), c: borne(mur.c + f[1], 0, N - 2) } : { o: enTravers, r: 4, c: 4 });
        else if (e.key === ' ' && mur) choisir({ ...mur, o: mur.o === 'h' ? 'v' : 'h' });
        else if (e.key === 'Enter') poser();
        else if (e.key === 'Escape') choisir(null);
        else return;
        e.preventDefault();
      });
    }

    function maj(p, a) {
      const neuf = !partie || p.n < partie.n || (p.n === 0 && partie.n !== 0);
      const efface = !a || partie?.n !== p.n; if (efface) mur = null;
      partie = p; actif = a;
      if (!scene) { attente = [p, a]; return; }
      if (efface && vise !== null) { if (p.etat.pions[ma] !== vise) scene.essayer(ma, null); vise = null; }
      scene.placer(p.etat, pret && !neuf, { neuf, toc: (...x) => son.toc(...x) });
      pret = true;
      sauts = a ? deplacements(p.etat, ma) : [];
      scene.montrer(sauts.filter(x => x !== vise));
      scene.toile.classList.toggle('jouable', a);
      if (clavier) {
        const moi = p.etat.pions[ma];
        clavier.innerHTML = sauts.map(i => {
          const r = Math.floor(i / N) - Math.floor(moi / N), c = (i % N) - (moi % N), y = -(r * hr + c * hc), x = r * dr + c * dc;
          return `<button data-case="${i}">${NOMS[`${Math.sign(y)},${Math.sign(x)}`] ?? `En diagonale, ${x > 0 ? 'à droite' : 'à gauche'}`}${Math.abs(y) + Math.abs(x) === 2 && !(y && x) ? ', en sautant' : ''}</button>`;
        }).join('');
      }
      dessinerOutils();
    }
    return { maj, fermer() { ferme = true; scene?.fermer(); } };
  },
};
