// Les règles de chaque jeu, montrées par le bouton « Règles ». Une étape = { titre, texte, dessin (facultatif) }.
// Les couleurs des dessins sont des classes, définies dans style.css (« Dessins des règles »).

// ---- dessins de Corridor : plateau vu de dessus, une case = 20
const cases = (cols, rangs) => Array.from({ length: cols * rangs }, (_, i) => `<rect class="d-case" x="${(i % cols) * 20 + 2}" y="${Math.floor(i / cols) * 20 + 2}" width="16" height="16" rx="2"/>`).join('');
const pion = (c, r, k) => `<circle class="d-pion${k}" cx="${c * 20 + 10}" cy="${r * 20 + 10}" r="6"/>`;
const point = (c, r) => `<circle class="d-point" cx="${c * 20 + 10}" cy="${r * 20 + 10}" r="3.2"/>`;
const mur = (o, c, r) => (o === 'h' ? `<rect class="d-mur" x="${c * 20 + 2}" y="${r * 20 - 2}" width="36" height="4" rx="1"/>` : `<rect class="d-mur" x="${c * 20 - 2}" y="${r * 20 + 2}" width="4" height="36" rx="1"/>`);
const fleche = d => `<path class="d-fleche" d="${d}"/>`;
const corridor = (alt, cols, rangs, dedans) => `<svg viewBox="-3 -3 ${cols * 20 + 6} ${rangs * 20 + 6}" role="img" aria-label="${alt}"><rect class="d-plateau" x="-3" y="-3" width="${cols * 20 + 6}" height="${rangs * 20 + 6}" rx="5"/>${cases(cols, rangs)}${dedans}</svg>`;

// ---- dessins de Qawale : piles vues de côté, puis plateau vu de dessus
const galet = (x, y, k) => `<rect class="d-galet${k}" x="${x - 13}" y="${y - 7}" width="26" height="7.4" rx="3.7"/>`;
const pile = (c, ...pierres) => `<rect class="d-creux" x="${c * 34 + 2}" y="48" width="30" height="3" rx="1.5"/>${pierres.map((k, n) => galet(c * 34 + 17, 48 - n * 7.6, k)).join('')}`;
const cote = (alt, dedans, haut = 0) => `<svg viewBox="0 ${haut} 136 ${56 - haut}" role="img" aria-label="${alt}"><rect class="d-plateau" y="49" width="136" height="6" rx="3"/>${dedans}</svg>`;
const dessus = (alt, etat) => `<svg viewBox="-3 -3 86 86" role="img" aria-label="${alt}"><rect class="d-plateau" x="-3" y="-3" width="86" height="86" rx="6"/>${[...etat].map((k, i) => `<ellipse class="${k === '.' ? 'd-creux' : `d-galet${k}`}" cx="${(i % 4) * 20 + 10}" cy="${Math.floor(i / 4) * 20 + 10}" rx="8" ry="7"/>`).join('')}</svg>`;

export const AIDE = {
  corridor: [
    { titre: 'Le but', texte: 'Amène ton pion sur la rangée d’en face, n’importe quelle case, avant l’autre.' },
    { titre: 'À ton tour', texte: 'Avance ton pion d’une case, ou pose un mur. Jamais les deux. Le pion va tout droit ou de côté, pas en diagonale.',
      dessin: corridor('Un pion et les quatre cases où il peut aller', 5, 3, pion(2, 1, 0) + point(2, 0) + point(2, 2) + point(1, 1) + point(3, 1)) },
    { titre: 'Les murs', texte: 'Tu as dix murs, ou cinq si vous êtes quatre. Un mur bloque deux cases et reste là toute la partie. Tu peux ralentir les autres, mais il faut toujours leur laisser un passage.',
      dessin: corridor('Un mur devant le pion, qui doit faire le tour', 5, 3, mur('h', 2, 1) + pion(2, 2, 1) + fleche('M42 50H30V14M26 19l4-6 4 6')) },
    { titre: 'Face à face', texte: 'Si l’autre pion est juste devant toi, saute par-dessus. Si un mur ou le bord bloque derrière lui, passe en diagonale.',
      dessin: corridor('Un pion saute par-dessus l’autre', 5, 3, pion(1, 1, 0) + pion(2, 1, 1) + point(3, 1) + fleche('M32 22Q50 4 66 21M60 20l7 2 1-7')) },
    { titre: 'À quatre', texte: 'Chacun part du milieu d’un côté et vise celui d’en face. On joue dans le sens des aiguilles d’une montre. On ne saute qu’un pion à la fois : s’il y en a un deuxième juste derrière, passe en diagonale.',
      dessin: corridor('Quatre pions, un au milieu de chaque côté', 5, 5, pion(2, 4, 0) + pion(0, 2, 1) + pion(2, 0, 2) + pion(4, 2, 3) + fleche('M50 78V46M46 52l4-6 4 6')) },
  ],
  qawale: [
    { titre: 'Le but', texte: 'Aligne quatre pierres de ta couleur, vues du dessus : en rangée, en colonne ou en diagonale. Seule la pierre du haut de chaque pile compte.',
      dessin: dessus('Quatre pierres bordeaux alignées en diagonale', '02.1.0121.0.2..0') },
    { titre: 'Au départ', texte: 'Vous avez huit pierres chacun. Deux pierres neutres, couleur moutarde, attendent dans chaque coin.' },
    { titre: 'À ton tour', texte: 'Ajoute une de tes pierres sur une pile, n’importe laquelle. Une pierre seule compte comme une pile.',
      dessin: cote('Une pierre bordeaux s’ajoute sur deux pierres neutres', pile(0, 2, 2, 0) + pile(1) + pile(2) + pile(3) + fleche('M17 3v14M13 12l4 6 4-6')) },
    { titre: 'Puis sème la pile', texte: 'Déplace toute la pile en laissant une pierre sur chaque case. Celle du dessous tombe en premier, donc la tienne finit au bout du chemin.',
      dessin: cote('Les trois pierres sont semées sur trois cases, la bordeaux en dernier', pile(0) + pile(1, 2) + pile(2, 2) + pile(3, 0) + fleche('M17 40Q30 22 48 34M41 33l8 2 0-8') + fleche('M53 33Q66 20 82 33M75 32l8 2 0-8') + fleche('M87 33Q100 20 116 33M109 32l8 2 0-8'), 12) },
    { titre: 'Le chemin', texte: 'Tout droit ou de côté, jamais en diagonale. Tu peux tourner, mais pas revenir tout de suite sur la case que tu viens de quitter.' },
    { titre: 'Fin de partie', texte: 'Si ton coup aligne les deux couleurs à la fois, tu gagnes. Si toutes les pierres sont posées sans alignement, c’est une égalité.' },
  ],
};
