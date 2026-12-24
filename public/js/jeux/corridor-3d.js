// Le plateau de Corridor en 3D : acajou laqué, planchettes d'érable, pions tournés.
import { T, bloc, calme, creerBase } from './scene-3d.js';
import { N, coteDe } from '../regles/corridor.js';

const TUILE = .85, HAUT = .17, MUR_H = .74, MUR_E = .13, MARGE = .5;
const x0 = i => (i % N) - 4, z0 = i => Math.floor(i / N) - 4;

// vue : 'jeu' (téléphone, depuis son camp) ou 'photo' (télé et affiche, en angle)
export async function creerScene(el, { vue, place, nb = 2 }) {
  // Chacun voit le plateau depuis son côté
  const angle = [0, -Math.PI / 2, Math.PI, Math.PI / 2][coteDe(nb, place ?? 0)];
  const photo = vue === 'photo', cote = N + 2 * MARGE - .2, d = cote / 2;
  const base = await creerBase(el, {
    azimut: photo ? .5 : angle, hauteur: photo ? .82 : 1.12, champ: photo ? 24 : 14, tour: photo ? 0 : angle, solY: -.38,
    coins: [-d, d].flatMap(x => [-d, d].flatMap(z => [-.38, photo ? .5 : .3].map(y => new T.Vector3(x, y, z)))),
  });
  const { scene, noyer, erable, rouge, mat, maille, dessiner, bouger } = base;
  const M = {
    socle: mat(noyer, new T.Color(1.15, .3, .2), .5, .09), tuile: mat(noyer, new T.Color(1.7, .46, .3), .4, .2, .16, .24),
    mur: mat(erable, new T.Color(1.22, 1.16, 1.12), .6, .35), pions: [mat(rouge, 0xffffff, .28, .5), mat(erable, new T.Color(1.3, 1.32, 1.4), .32, .5), mat(erable, new T.Color(.2, .75, 3), .3, .5), mat(erable, new T.Color(.22, .75, .2), .3, .5)],
  };
  const socle = maille(bloc(cote, cote, .38, .45, .07), M.socle); socle.position.y = -.38; scene.add(socle);
  const tuiles = new T.InstancedMesh(bloc(TUILE, TUILE, HAUT, .05, .035), M.tuile, N * N); tuiles.castShadow = tuiles.receiveShadow = true;
  for (let i = 0; i < N * N; i++) {
    tuiles.setMatrixAt(i, new T.Matrix4().makeRotationY((i * 7 % 4) * Math.PI / 2).setPosition(x0(i), 0, z0(i)));
    tuiles.setColorAt(i, new T.Color().setScalar(.82 + ((i * 37) % 11) / 32));
  }
  scene.add(tuiles);

  // Profil du pion : base évasée, taille fine, boule
  // À quatre, la tête change aussi de forme : boule, boule, pointe, disque
  const pied = [[0, 0], [.3, 0], [.315, .03], [.3, .09], [.2, .3], [.13, .47], [.115, .52]], tourner = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), 40), boule = [];
  for (let a = -58; a <= 90; a += 9) boule.push([Math.max(Math.cos(a * Math.PI / 180) * .205, 0), .7 + Math.sin(a * Math.PI / 180) * .205]);
  const gBoule = tourner([...pied, ...boule, [0, .905]]);
  const gPions = nb === 2 ? [gBoule, gBoule] : [gBoule, gBoule, tourner([...pied, [.25, .53], [.262, .56], [.25, .59], [.03, 1.03], [0, 1.045]]), tourner([...pied, [.27, .56], [.295, .6], [.295, .68], [.27, .72], [0, .72]])];
  const gMur = bloc(1.85, MUR_E, MUR_H, .03, .018);
  const pions = gPions.map((g, p) => { const o = maille(g, M.pions[p]); o.scale.setScalar(1.18); scene.add(o); return o; });
  const poserMur = (o, { o: sensMur, r, c }) => { o.position.set(c - 3.5, .01, r - 3.5); o.rotation.y = sensMur === 'h' ? 0 : Math.PI / 2; };

  // Repères : cases possibles, rangée d'arrivée, dernier départ
  const pastilles = new T.Group(), or = new T.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false });
  scene.add(pastilles);
  const gPastille = new T.CircleGeometry(.17, 32).rotateX(-Math.PI / 2);
  const fantome = new T.Mesh(gMur, new T.MeshStandardMaterial({ map: M.mur.map, transparent: true, opacity: .8, emissive: 0x6b4a1c })); fantome.visible = false; scene.add(fantome);

  const murs = new Map();
  let etatPions = null;
  const arrets = [];
  function glisser(p, i, choc) {
    const o = pions[p], a = o.position.clone(), b = new T.Vector3(x0(i), HAUT, z0(i)); arrets[p]?.();
    const loin = a.distanceTo(b); if (loin < .01) { o.position.copy(b); return; }
    const saut = loin > 1.2 ? 1.15 : .4;
    arrets[p] = bouger(300, k => { const q = 1 - (1 - k) ** 2.2; o.position.lerpVectors(a, b, q); o.position.y = HAUT + Math.sin(Math.PI * q) * saut; });
    choc?.toc(calme.matches ? 0 : .28);
  }
  return {
    ...base,
    // Position touchée, en cases (0 à 9) : { r, c } avec décimales
    viser(e) { const p = base.viser(e, HAUT); return p && { r: p.z + 4.5, c: p.x + 4.5 }; },
    placer(etat, anime, choc) {
      pions.forEach((o, p) => {
        const i = etat.pions[p], de = etatPions?.[p]; if (i === de && !choc.neuf) return;
        if (!anime || de === undefined || choc.neuf) { arrets[p]?.(); o.position.set(x0(i), HAUT, z0(i)); return; }
        glisser(p, i, choc);
      });
      etatPions = [...etat.pions];
      const vus = new Set();
      for (const m of etat.murs) {
        const k = m.o + m.r + m.c; vus.add(k); if (murs.has(k)) continue;
        const o = maille(gMur, M.mur); poserMur(o, m); scene.add(o); murs.set(k, o);
        if (anime) { const y = o.position.y; bouger(260, t => { o.position.y = y + 1.5 * (1 - t * t); }); choc.toc(calme.matches ? 0 : .25, 1, .75); }
      }
      for (const [k, o] of murs) if (!vus.has(k)) { scene.remove(o); murs.delete(k); }
      dessiner();
    },
    // Montrer un déplacement à l'essai, avant de valider (i = null : retour à la vraie case)
    essayer(p, i, choc) { glisser(p, i ?? etatPions[p], choc); },
    montrer(cases) {
      pastilles.clear();
      for (const i of cases) { const o = new T.Mesh(gPastille, or); o.position.set(x0(i), HAUT + .012, z0(i)); pastilles.add(o); }
      dessiner();
    },
    apercu(m, refus) {
      fantome.visible = !!m;
      if (m) { poserMur(fantome, m); fantome.position.y = .1; fantome.material.color.set(refus ? 0xff3b2a : 0xffe9cf); fantome.material.emissive.set(refus ? 0x8a1008 : 0x6b4a1c); }
      dessiner();
    },
  };
}
