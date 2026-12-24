import { son } from '../son.js';
import { N, suivantes } from '../regles/qawale.js';

const pluriel = n => `${n} pierre${n > 1 ? 's' : ''}`;
const nomCase = i => `rangée ${Math.floor(i / N) + 1}, colonne ${i % N + 1}`;
const COULEURS = ['bordeaux', 'claire', 'neutre'];

export default {
  id: 'qawale',
  nom: 'Qawale',
  resume: 'Empile, sème, aligne quatre pierres.',
  image: '/img/qawale.webp',
  invitation: 'à Qawale',
  dernier: ({ dernier: d }) => d && { place: d.place, texte: `déplace la pile ${nomCase(d.de)}, jusqu’à ${nomCase(d.chemin.at(-1))}` },
  detail: ({ reste }, i) => pluriel(reste[i]),

  creer(el, jouer, { ma, tele }) {
    el.innerHTML = `<div class="plateau-3d"><p class="charge-3d">On sort le plateau…</p></div>${jouer ? '<div class="outils-3d"></div><div class="clavier-3d"></div>' : ''}`;
    const boite = el.querySelector('.plateau-3d'), outils = el.querySelector('.outils-3d'), clavier = el.querySelector('.clavier-3d');
    let scene = null, ferme = false, attente = null, partie = null, actif = false, vu = null, tour = 0;
    let coup = null; // coup en préparation : { de, chemin, reste (pierres encore en main) }

    import('./qawale-3d.js').then(m => m.creerScene(boite, { vue: tele ? 'photo' : 'jeu' })).then(s => {
      if (ferme) return s.fermer();
      scene = s; boite.querySelector('p').remove(); if (jouer) toucher(); if (attente) maj(...attente);
    }).catch(e => { console.warn(e); boite.innerHTML = '<p class="charge-3d">Le plateau 3D ne s’affiche pas ici. Recharge la page, ou essaie un autre navigateur.</p>'; });

    const ici = () => coup.chemin.at(-1) ?? coup.de, avant = () => (coup.chemin.length > 1 ? coup.chemin.at(-2) : coup.chemin.length ? coup.de : null);
    const choix = () => (!actif ? [] : !coup ? partie.etat.piles.flatMap((p, i) => (p.length ? [i] : [])) : coup.reste ? suivantes(ici(), avant()) : []);
    function choisir(i) { // vrai si la case touchée a servi
      if (!choix().includes(i)) return false;
      if (!coup) { coup = { de: i, chemin: [], reste: partie.etat.piles[i].length + 1 }; scene.prendre(i, ma); son.toc(.2, .7, 1.3); }
      else { coup.chemin.push(i); coup.reste--; scene.deposer(i); son.toc(.18, 1, 1.15); }
      montrer(); return true;
    }
    function annuler() { coup = null; scene.placer(partie.etat.piles); montrer(); }
    function montrer() {
      scene.montrer(coup ? choix() : []);
      if (!outils) return;
      const html = !actif ? '' : !coup ? '<p>Touche une pile : ta pierre s’ajoute dessus.</p>'
        : `<div><button class="btn contour" data-o="annuler">Recommencer</button>${coup.reste ? '' : '<button class="btn clair" data-o="valider">Valider</button>'}</div><p role="status">${coup.reste ? `Encore ${pluriel(coup.reste)} à semer, une par case.` : 'Le coup te convient ?'}</p>`;
      if (outils.dataset.html !== html) { outils.innerHTML = html; outils.dataset.html = html; }
      clavier.innerHTML = choix().map(i => { const p = partie.etat.piles[i]; return `<button data-case="${i}">${coup ? 'Vers ' : ''}${nomCase(i)}${coup ? '' : `, ${pluriel(p.length)}, dessus ${COULEURS[p.at(-1)]}`}</button>`; }).join('');
    }
    outils?.addEventListener('click', e => {
      const o = e.target.closest('[data-o]')?.dataset.o;
      if (o === 'annuler') annuler();
      if (o === 'valider' && coup && !coup.reste) { const { de, chemin } = coup; jouer({ de, chemin }); }
    });
    clavier?.addEventListener('click', e => { const i = e.target.dataset.case; if (i && choisir(Number(i))) clavier.querySelector('button')?.focus(); });
    function toucher() { // toucher case par case, ou glisser le doigt le long du chemin
      const t = scene.toile; let derniere = null;
      t.addEventListener('pointerdown', e => { if (!actif || !e.isPrimary) return; t.setPointerCapture(e.pointerId); derniere = scene.viser(e); choisir(derniere); });
      t.addEventListener('pointermove', e => { if (derniere === null || !coup) return; const i = scene.viser(e); if (i !== null && i !== derniere) { derniere = i; choisir(i); } });
      for (const f of ['pointerup', 'pointercancel']) t.addEventListener(f, () => { derniere = null; });
    }

    // Rejouer sous les yeux de tous le coup qui vient d'arriver
    function rejouer(d, fin) {
      const n = ++tour, etape = k => {
        if (n !== tour || ferme) return;
        if (k < 0) { scene.prendre(d.de, d.place); son.toc(.2, .7, 1.3); } else if (k < d.chemin.length) { scene.deposer(d.chemin[k]); son.toc(.18, 1, 1.15); } else return fin();
        setTimeout(etape, k < 0 ? 520 : 330, k + 1);
      };
      etape(-1);
    }
    function maj(p, a) {
      const change = vu === null || p.n !== vu || (p.n === 0 && partie?.etat.dernier);
      if (!scene) { attente = [p, a]; partie = p; return; }
      const mien = coup && !coup.reste && p.etat.dernier?.place === ma && p.n === vu + 1, suite = vu !== null && p.n === vu + 1, avantCoup = partie;
      partie = p; actif = a;
      scene.toile.classList.toggle('jouable', a);
      if (!change) { if (!a && coup) annuler(); else montrer(); return; }
      vu = p.n; coup = null; tour++;
      const fin = () => { if (p.resultat?.ligne?.length) scene.feter(p.resultat.ligne); actif = a; montrer(); };
      if (mien) return fin(); // déjà montré pendant la préparation
      if (!suite) { scene.placer(p.etat.piles); return fin(); }
      scene.placer(avantCoup.etat.piles); actif = false; montrer();
      rejouer(p.etat.dernier, fin);
    }
    return { maj, fermer() { ferme = true; tour++; scene?.fermer(); } };
  },
};
