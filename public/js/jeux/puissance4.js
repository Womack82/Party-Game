import { son } from '../son.js';
const COLS = 7, RANGS = 6;
const calme = matchMedia('(prefers-reduced-motion: reduce)');

export default {
  id: 'puissance4',
  nom: 'Puissance 4',
  resume: 'Aligne quatre pions avant l’autre.',
  exemple: { cases: [...'..............', ...'...0...', ...'..110..', ...'.0101..', ...'.10010.'].map(x => (x === '.' ? null : Number(x))) },
  invitation: 'au Puissance 4',
  dernier: ({ dernier: i, cases }) => (i === null ? null : { place: cases[i], texte: `colonne ${(i % COLS) + 1}` }),

  creer(el, jouer) {
    el.innerHTML = `<div class="p4"><div class="p4-pions"></div><div class="p4-face"></div>${jouer ? `<div class="p4-cols">${
      Array.from({ length: COLS }, (_, c) => `<button type="button" data-col="${c}" aria-label="Colonne ${c + 1}"><i class="pion"></i></button>`).join('')}</div>` : ''}</div>`;
    const pions = el.querySelector('.p4-pions'), boutons = [...el.querySelectorAll('[data-col]')];
    const poses = new Map(); // case → élément
    boutons.forEach(b => b.addEventListener('click', () => jouer({ col: Number(b.dataset.col) })));

    function poser(i, p, anime) {
      const r = Math.floor(i / COLS), d = document.createElement('i');
      d.className = `pion j${p}`;
      d.style.left = `${((i % COLS) / COLS) * 100}%`; d.style.top = `${(r / RANGS) * 100}%`;
      pions.append(d); poses.set(i, d);
      if (!anime) return;
      const ms = calme.matches ? 0 : 190 * Math.sqrt(r + 1);
      son.toc(ms / 1000);
      if (!ms) return;
      son.toc((ms + 170) / 1000, .35);
      const haut = -(r + 1) * 100;
      d.animate([ // chute, petit rebond, arrêt
        { transform: `translateY(${haut}%)`, easing: 'cubic-bezier(.55,.05,.85,.5)' },
        { transform: 'none', offset: ms / (ms + 170), easing: 'cubic-bezier(.2,.6,.5,1)' },
        { transform: `translateY(${haut * .045}%)`, offset: (ms + 80) / (ms + 170), easing: 'cubic-bezier(.5,0,.8,.4)' },
        { transform: 'none' },
      ], ms + 170);
    }
    function vider(anime) { // on ouvre la trappe : tous les pions tombent
      for (const d of poses.values()) {
        if (!anime || calme.matches) { d.remove(); continue; }
        d.animate([{ transform: 'none' }, { transform: 'translateY(700%)' }], { duration: 480, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' }).onfinish = () => d.remove();
      }
      poses.clear();
    }

    let pret = false;
    return {
      maj({ etat, resultat, ma }, actif) {
        const { cases } = etat;
        if ([...poses.keys()].some(i => cases[i] === null)) vider(pret);
        const neufs = cases.flatMap((p, i) => (p !== null && !poses.has(i) ? [i] : []));
        for (const i of neufs) poser(i, cases[i], pret && neufs.length === 1);
        pret = true;
        const ligne = resultat?.ligne || [];
        pions.classList.toggle('fini', ligne.length > 0);
        for (const [i, d] of poses) d.classList.toggle('gagne', ligne.includes(i));
        boutons.forEach((b, c) => { b.disabled = !actif || cases[c] !== null; b.firstChild.className = `pion j${ma ?? 0}`; });
      },
    };
  },
};
