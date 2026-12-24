// Le plateau de Qawale en 3D : bois laqué noir, seize emplacements cernés d'un filet clair, galets de hêtre.
import { T, bloc, creerBase } from './scene-3d.js';
import { N } from '../regles/qawale.js';

const EP = .21, RAYON = .41, SOL = .1; // épaisseur et rayon d'un galet, hauteur du dessus des emplacements
const contour = a => 1 + .085 * Math.cos(2 * a + .4) + .055 * Math.cos(3 * a - .7);
const hasard = i => ((Math.sin(i * 91.7 + 3.1) * 43758.5) % 1 + 1) % 1;
export const centre = i => ({ x: i % N - 1.5, z: Math.floor(i / N) - 1.5 });

function galet(rayon, ep) { // disque irrégulier, aplati, aux bords ronds
  const T1 = 56, P = 22, pos = [], uv = [], idx = [];
  for (let p = 0; p <= P; p++) {
    const f = -Math.PI / 2 + Math.PI * p / P, s = Math.sin(f), r = Math.cos(f) ** .42, y = Math.sign(s) * Math.abs(s) ** .8 * ep / 2;
    for (let t = 0; t < T1; t++) {
      const a = 2 * Math.PI * t / T1, x = Math.cos(a) * contour(a) * r * rayon, z = Math.sin(a) * contour(a) * r * rayon;
      pos.push(x, y + ep / 2, z); uv.push(x, z + y * .6);
      if (p < P) { const q = p * T1 + t, n = p * T1 + (t + 1) % T1; idx.push(q, q + T1, n, n, q + T1, n + T1); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function plaque(rayon) {
  const s = new T.Shape();
  for (let t = 0; t <= 60; t++) { const a = 2 * Math.PI * t / 60, k = contour(a) * rayon; s[t ? 'lineTo' : 'moveTo'](Math.cos(a) * k, -Math.sin(a) * k); }
  return new T.ShapeGeometry(s).rotateX(-Math.PI / 2);
}

export async function creerScene(el, { vue }) {
  const photo = vue === 'photo', d = 2.32;
  const base = await creerBase(el, {
    azimut: photo ? .72 : 0, hauteur: photo ? .8 : .98, champ: photo ? 24 : 15, ombre: .32, solY: -.2,
    coins: [-d, d].flatMap(x => [-d, d].flatMap(z => [-.2, z < 0 ? .75 : .1].map(y => new T.Vector3(x, y, z)))),
  });
  const { scene, erable, mat, maille, dessiner, bouger } = base;
  const noir = new T.MeshStandardMaterial({ color: 0x1d1a19, roughness: .5 }), noirVif = new T.MeshStandardMaterial({ color: 0x141211, roughness: .32 });
  const teintes = [new T.Color(.34, .055, .065), new T.Color(1.25, 1.1, 1.05), new T.Color(.7, .54, .1)];
  const matieres = teintes.map((c, i) => mat(erable, c, .5, .42, .2 + i * .23, .3)), brillantes = matieres.map(m => { const b = m.clone(); b.emissive.copy(m.color).multiplyScalar(.14); return b; });
  const socle = maille(bloc(2 * d, 2 * d, .2, .32, .05), noir); socle.position.y = -.2; scene.add(socle);

  const gCreux = galet(RAYON, .16), gFilet = plaque(RAYON * 1.13), gFond = plaque(RAYON * 1.075), gGalet = galet(RAYON, EP);
  const filet = new T.MeshStandardMaterial({ color: 0xb58a5c, roughness: .7 }), or = new T.MeshBasicMaterial({ color: 0xffd257, toneMapped: false });
  const halos = [];
  for (let i = 0; i < N * N; i++) {
    const { x, z } = centre(i), tour = hasard(i) * Math.PI * 2;
    const a = new T.Mesh(gFilet, filet), b = new T.Mesh(gFond, noirVif), c = maille(gCreux, noirVif), h = new T.Mesh(plaque(RAYON * 1.2), or);
    a.receiveShadow = b.receiveShadow = true;
    [[h, .002], [a, .004], [b, .007], [c, -.06]].forEach(([o, y]) => { o.position.set(x, y, z); o.rotation.y = tour; scene.add(o); });
    h.visible = false; halos.push(h);
  }

  // Chaque galet va vers sa place ; un nouveau mouvement remplace le précédent
  const galets = []; let compteur = 0;
  function creerGalet(couleur, ou) {
    const o = maille(gGalet, matieres[couleur]), n = compteur++;
    o.rotation.y = hasard(n + 40) * Math.PI * 2; o.userData = { couleur, dx: (hasard(n) - .5) * .07, dz: (hasard(n + 9) - .5) * .07 };
    if (ou) o.position.copy(ou); scene.add(o); galets.push(o); return o;
  }
  const lieu = (o, i, niveau, plus = 0) => { const { x, z } = centre(i); return new T.Vector3(x + o.userData.dx, SOL + niveau * EP * .97 + plus, z + o.userData.dz); };
  function aller(o, i, niveau, { ms = 0, plus = 0, arc = 0 } = {}) {
    const a = o.position.clone(), b = lieu(o, i, niveau, plus); o.userData.stop?.(); o.userData.case = i;
    if (!ms || a.distanceTo(b) < .001) { o.position.copy(b); return; }
    o.userData.stop = bouger(ms, k => { const q = 1 - (1 - k) ** 2.4; o.position.lerpVectors(a, b, q); o.position.y += Math.sin(Math.PI * q) * arc; });
  }

  let piles = [], portes = [];
  return {
    ...base,
    placer(etat) { // tout remettre en place d'un coup
      for (const o of galets) { o.userData.stop?.(); scene.remove(o); } galets.length = 0; portes = []; compteur = 0;
      piles = etat.map((pile, i) => pile.map((c, k) => { const o = creerGalet(c); aller(o, i, k); return o; })); dessiner();
    },
    // Ajouter une pierre sur la pile et soulever le tout
    prendre(i, couleur) {
      const o = creerGalet(couleur); o.position.copy(lieu(o, i, piles[i].length, 1.6));
      portes = [...piles[i], o]; piles[i] = []; portes.forEach((g, k) => aller(g, i, k, { ms: 260, plus: .32 }));
    },
    // Avancer d'une case : la pierre du dessous se pose, les autres restent en l'air
    deposer(i) {
      const o = portes.shift(), n = piles[i].length; piles[i].push(o); aller(o, i, n, { ms: 240, arc: .25 });
      portes.forEach((g, k) => aller(g, i, n + 1 + k, { ms: 240, plus: .32, arc: .1 }));
    },
    montrer(cases) { halos.forEach((o, i) => { o.visible = cases.includes(i); }); dessiner(); },
    feter(ligne) { ligne.forEach((i, k) => { const o = piles[i].at(-1); o.material = brillantes[o.userData.couleur]; aller(o, i, piles[i].length - 1, { ms: 420 + k * 110, plus: .16, arc: .5 }); }); },
    viser(e) { // une pile haute dépasse de sa case : on regarde d'abord le galet touché
      const t = base.viserRayon(e).intersectObjects(galets.filter(o => !portes.includes(o)), false)[0]; if (t) return t.object.userData.case;
      const p = base.viser(e, SOL); if (!p) return null;
      const c = Math.floor(p.x + 2), r = Math.floor(p.z + 2); return c >= 0 && c < N && r >= 0 && r < N ? r * N + c : null;
    },
  };
}
