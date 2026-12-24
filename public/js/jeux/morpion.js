import { son } from '../son.js';
const calme = matchMedia('(prefers-reduced-motion: reduce)');

export default {
  id: 'morpion',
  nom: 'Morpion',
  resume: 'Trois signes en ligne. Vite joué.',
  exemple: { cases: [0, null, 1, null, 0, null, 1, null, 0] },
  invitation: 'au Morpion',
  dernier: ({ dernier: i, cases }) => (i === null ? null : { place: cases[i], texte: `rangée ${Math.floor(i / 3) + 1}, colonne ${(i % 3) + 1}` }),

  creer(el, jouer) {
    const balise = jouer ? 'button type="button"' : 'div';
    el.innerHTML = `<div class="morpion">${Array.from({ length: 9 }, (_, i) => `<${balise} class="creux" data-i="${i}"></${balise.split(' ')[0]}>`).join('')}</div>`;
    const cases = [...el.querySelectorAll('.creux')];
    if (jouer) cases.forEach((b, i) => b.addEventListener('click', () => jouer({ i })));
    let pret = false;
    return {
      maj({ etat, resultat }, actif) {
        const ligne = resultat?.ligne || [];
        cases.forEach((b, i) => {
          const p = etat.cases[i], avant = b.firstChild;
          if (p === null) avant?.remove();
          else if (!avant) {
            const s = document.createElement('i'); s.className = `signe j${p}`; b.append(s);
            if (pret) {
              son.toc(calme.matches ? 0 : .13, 1, .8);
              if (!calme.matches) s.animate([{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 170, easing: 'cubic-bezier(.5,0,.9,.6)' });
            }
          }
          b.classList.toggle('gagne', ligne.includes(i));
          if (jouer) { b.disabled = !actif || p !== null; b.setAttribute('aria-label', `Rangée ${Math.floor(i / 3) + 1}, colonne ${(i % 3) + 1}, ${p === null ? 'libre' : p ? 'rond' : 'croix'}`); }
        });
        el.firstChild.classList.toggle('fini', ligne.length > 0);
        pret = true;
      },
    };
  },
};
