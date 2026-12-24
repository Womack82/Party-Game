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
    el.innerHTML = `<div class="corridor plateau-3d"${jouer ? ' tabindex="0" role="application" aria-label="Plateau de Corridor. Flèches : placer un mur. Espace : le tourner. Entrée : le poser."' : ''}><p class="charge-3d">On sort le plateau…</p></div>${jouer ? '<div class="outils-3d"><button class="reserve"></button><div class="commandes"></div></div><div class="clavier-3d"></div>' : ''}`;
    const boite = el.querySelector('.corridor'), outils = el.querySelector('.outils-3d'), reserve = el.querySelector('.reserve'), commandes = el.querySelector('.commandes'), clavier = el.querySelector('.clavier-3d');
    let scene = null, ferme = false, attente = null, partie = null, actif = false, mur = null, vise = null, pret = false, sauts = [], porte = false; // porte : un mur est sous le doigt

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
        : `<p>Touche un point pour avancer${partie.etat.reste[ma] ? ' ou glisse un mur sur le plateau' : ''}.</p>`;
      if (commandes.dataset.html !== html) { commandes.innerHTML = html; commandes.dataset.html = html; }
      // Mes murs, devant moi. Ils laissent la place aux boutons pendant qu'on prépare un coup.
      const n = partie.etat.reste[ma] - (porte ? 1 : 0), enCoup = !porte && (mur || vise !== null);
      reserve.hidden = !!enCoup || !!partie.resultat; commandes.hidden = porte; reserve.disabled = !actif || !partie.etat.reste[ma];
      if (reserve.childElementCount !== n) reserve.innerHTML = '<i></i>'.repeat(n);
      reserve.setAttribute('aria-label', `Poser un mur. Il t’en reste ${n}.`);
    }
    function choisir(m) { if (m && vise !== null) viser(null); mur = m; scene.montrer(actif && !m ? sauts.filter(x => x !== vise) : []); dessinerOutils(); }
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
    // Le mur se tient au-dessus du doigt, pour qu'on voie où il va. Renvoie null hors du plateau.
    function murPorte(e) {
      const p = scene.viser({ clientX: e.clientX, clientY: e.clientY - (e.pointerType === 'mouse' ? 0 : 56) });
      if (!p || Math.min(p.r, p.c) < -.6 || Math.max(p.r, p.c) > N + .6) return null;
      return { o: mur?.o ?? enTravers, r: borne(Math.round(p.r) - 1, 0, N - 2), c: borne(Math.round(p.c) - 1, 0, N - 2) };
    }
    const pareil = (a, b) => a === b || (a && b && a.o === b.o && a.r === b.r && a.c === b.c);
    // Prendre un mur dans la réserve et le glisser sur le plateau
    function glisserReserve() {
      let depart = null, volant = null, glisse = false;
      const finir = () => { volant?.remove(); volant = null; depart = null; porte = false; };
      reserve.addEventListener('pointerdown', e => { if (e.isPrimary && !reserve.disabled) { depart = e; glisse = false; reserve.setPointerCapture(e.pointerId); } });
      reserve.addEventListener('pointermove', e => {
        if (!depart) return;
        if (!actif) { finir(); return dessinerOutils(); }
        if (!glisse && Math.hypot(e.clientX - depart.clientX, e.clientY - depart.clientY) < 8) return;
        if (!glisse) { glisse = porte = true; volant = document.createElement('i'); volant.className = 'mur-volant'; document.body.append(volant); dessinerOutils(); }
        const m = murPorte(e);
        volant.hidden = !!m; volant.style.width = `${scene.toile.clientWidth * .18}px`; volant.style.left = `${e.clientX}px`; volant.style.top = `${e.clientY - (e.pointerType === 'mouse' ? 0 : 56)}px`;
        if (!pareil(m, mur)) choisir(m);
      });
      reserve.addEventListener('pointerup', () => { if (glisse && mur) son.toc(.12, 1, .8); finir(); dessinerOutils(); });
      reserve.addEventListener('pointercancel', () => { const g = glisse; finir(); if (g) choisir(null); else dessinerOutils(); });
      // Simple toucher, ou clavier : le mur arrive au centre
      reserve.addEventListener('click', () => { if (glisse) { glisse = false; return; } if (actif && scene) { choisir({ o: enTravers, r: 4, c: 4 }); boite.focus({ preventScroll: true }); } });
    }
    function toucher() {
      let debut = null;
      glisserReserve();
      const t = scene.toile;
      t.addEventListener('pointerdown', e => { if (actif && e.isPrimary) { debut = { x: e.clientX, y: e.clientY, glisse: false, p: { ...scene.viser(e) }, mur }; t.setPointerCapture(e.pointerId); } });
      t.addEventListener('pointermove', e => {
        if (!debut || !actif) return;
        if (!debut.glisse && Math.hypot(e.clientX - debut.x, e.clientY - debut.y) < 10) return;
        debut.glisse = true;
        if (!partie.etat.reste[ma]) return;
        // Un mur déjà là suit le mouvement du doigt, où qu'on touche ; sinon il apparaît au-dessus du doigt
        const p = debut.mur && scene.viser(e), d = debut.mur;
        const m = p ? { o: d.o, r: borne(d.r + Math.round(p.r - debut.p.r), 0, N - 2), c: borne(d.c + Math.round(p.c - debut.p.c), 0, N - 2) } : murPorte(e);
        if (m && !pareil(m, mur)) choisir(m);
      });
      t.addEventListener('pointercancel', () => { debut = null; });
      t.addEventListener('pointerup', e => {
        const d = debut; debut = null; if (!d || d.glisse || !actif) return;
        const p = scene.viser(e); if (!p || p.r < -.5 || p.c < -.5 || p.r > N + .5 || p.c > N + .5) return;
        const r = Math.floor(p.r), c = Math.floor(p.c), i = r * N + c, bord = Math.max(Math.abs(p.r - r - .5), Math.abs(p.c - c - .5));
        if (!mur && (sauts.includes(i) || (vise !== null && i === partie.etat.pions[ma])) && bord < .37) return viser(i);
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
      scene.montrer(mur ? [] : sauts.filter(x => x !== vise));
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
