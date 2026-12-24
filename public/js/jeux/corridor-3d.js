// Le plateau de Corridor en 3D : acajou laqué, planchettes d'érable, pions tournés.
// On ne redessine que lorsque quelque chose bouge, pour ménager la batterie et les télés lentes.
import * as T from '../lib/three.js';
import { N } from '../regles/corridor.js';

const calme = matchMedia('(prefers-reduced-motion: reduce)');
const TUILE = .85, HAUT = .17, MUR_H = .74, MUR_E = .13, MARGE = .5;
const x0 = i => (i % N) - 4, z0 = i => Math.floor(i / N) - 4;

let textures;
function chargerTextures(maxAniso) {
  const l = new T.TextureLoader();
  textures ??= Promise.all(['noyer', 'erable', 'rouge'].map(n => l.loadAsync(`/img/${n}.webp`).then(t => {
    t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; return t;
  }))).catch(e => { textures = null; throw e; });
  return textures;
}
function bloc(l, p, h, rayon, chanfrein) { // boîte aux coins et arêtes adoucis, posée sur y = 0
  const a = l / 2 - chanfrein, b = p / 2 - chanfrein, r = Math.max(rayon - chanfrein, .001), s = new T.Shape();
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new T.ExtrudeGeometry(s, { depth: h - 2 * chanfrein, bevelThickness: chanfrein, bevelSize: chanfrein, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, chanfrein); g.rotateX(-Math.PI / 2);
  return g;
}

// vue : 'jeu' (téléphone, depuis son camp) ou 'photo' (télé et boîte, en angle)
export async function creerScene(el, { vue, place }) {
  const rendu = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  rendu.setPixelRatio(Math.min(devicePixelRatio, 2));
  rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFShadowMap;
  rendu.toneMapping = T.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.15;
  const toile = rendu.domElement;
  const [noyer, erable, rouge] = await chargerTextures(rendu.capabilities.getMaxAnisotropy());

  const scene = new T.Scene();
  // Reflets du vernis : un petit studio avec une grande fenêtre
  const studio = new T.Scene(); studio.background = new T.Color(0x2c1d15);
  for (const [x, y, z, l, h, force] of [[-7, 4, -6, 5, 3, 7], [7, 4, 4, 3, 4, 3]]) {
    const f = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ color: new T.Color(1, .74, .56).multiplyScalar(force), side: T.DoubleSide }));
    f.position.set(x, y, z); f.lookAt(0, 0, 0); studio.add(f);
  }
  const pm = new T.PMREMGenerator(rendu); scene.environment = pm.fromScene(studio, .03).texture; scene.environmentIntensity = .55; pm.dispose();
  const sens = place === 1 ? -1 : 1; // la lumière suit le côté d'où l'on regarde
  const soleil = new T.DirectionalLight(0xfff0dc, 2.6); soleil.position.set(-5 * sens, 11, -3.5 * sens);
  soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.radius = 3; soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .02;
  Object.assign(soleil.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 2, far: 24 });
  scene.add(soleil, new T.AmbientLight(0xffe9d6, .35));

  const mat = (map, color, roughness, echelle = .12, u = .5, v = .5) => {
    const m = new T.MeshStandardMaterial({ map: map.clone(), color, roughness }); m.map.repeat.set(echelle, echelle); m.map.offset.set(u, v); return m;
  };
  const M = {
    socle: mat(noyer, new T.Color(1.15, .3, .2), .5, .09), tuile: mat(noyer, new T.Color(1.7, .46, .3), .4, .2, .16, .24),
    mur: mat(erable, new T.Color(1.22, 1.16, 1.12), .6, .35), pions: [mat(rouge, 0xffffff, .28, .5), mat(erable, new T.Color(1.3, 1.32, 1.4), .32, .5)],
  };
  const maille = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const cote = N + 2 * MARGE - .2;
  const socle = maille(bloc(cote, cote, .38, .45, .07), M.socle); socle.position.y = -.38; scene.add(socle);
  const tuiles = new T.InstancedMesh(bloc(TUILE, TUILE, HAUT, .05, .035), M.tuile, N * N); tuiles.castShadow = tuiles.receiveShadow = true;
  for (let i = 0; i < N * N; i++) {
    tuiles.setMatrixAt(i, new T.Matrix4().makeRotationY((i * 7 % 4) * Math.PI / 2).setPosition(x0(i), 0, z0(i)));
    tuiles.setColorAt(i, new T.Color().setScalar(.82 + ((i * 37) % 11) / 32));
  }
  scene.add(tuiles);
  const sol = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: .4 })); sol.rotation.x = -Math.PI / 2; sol.position.y = -.38; sol.receiveShadow = true; scene.add(sol);

  // Profil du pion : base évasée, taille fine, boule
  const profil = [[0, 0], [.3, 0], [.315, .03], [.3, .09], [.2, .3], [.13, .47], [.115, .52]].map(p => new T.Vector2(...p));
  for (let a = -58; a <= 90; a += 9) profil.push(new T.Vector2(Math.max(Math.cos(a * Math.PI / 180) * .205, 0), .7 + Math.sin(a * Math.PI / 180) * .205));
  profil.push(new T.Vector2(0, .905));
  const gPion = new T.LatheGeometry(profil, 40), gMur = bloc(1.85, MUR_E, MUR_H, .03, .018);
  const pions = [0, 1].map(p => { const o = maille(gPion, M.pions[p]); o.scale.setScalar(1.18); scene.add(o); return o; });
  const poserMur = (o, { o: sensMur, r, c }) => { o.position.set(c - 3.5, .01, r - 3.5); o.rotation.y = sensMur === 'h' ? 0 : Math.PI / 2; };

  // Repères : cases possibles, rangée d'arrivée, dernier départ
  const pastilles = new T.Group(), or = new T.MeshBasicMaterial({ color: 0xffd98a, toneMapped: false });
  scene.add(pastilles);
  const gPastille = new T.CircleGeometry(.17, 32).rotateX(-Math.PI / 2);
  const fantome = new T.Mesh(gMur, new T.MeshStandardMaterial({ map: M.mur.map, transparent: true, opacity: .8, emissive: 0x6b4a1c })); fantome.visible = false; scene.add(fantome);

  // ---------------------------------------------------------------- caméra
  const camera = new T.PerspectiveCamera(vue === 'photo' ? 24 : 14, 1, 1, 120);
  const azimut = vue === 'photo' ? .5 : place === 1 ? Math.PI : 0, hauteur = vue === 'photo' ? .82 : 1.12;
  const dir = new T.Vector3(Math.sin(azimut) * Math.cos(hauteur), Math.sin(hauteur), Math.cos(azimut) * Math.cos(hauteur));
  const d = cote / 2, coins = [-d, d].flatMap(x => [-d, d].flatMap(z => [-.38, vue === 'photo' ? .5 : .3].map(y => new T.Vector3(x, y, z))));
  function cadrer() {
    const l = el.clientWidth, h = el.clientHeight; if (!l || !h) return;
    rendu.setSize(l, h, false); camera.aspect = l / h; camera.clearViewOffset();
    let a = 8, b = 110, dx = 0, dy = 0;
    for (let k = 0; k < 24; k++) { // plus petite distance où tout le plateau entre dans l'image
      const m = (a + b) / 2; camera.position.copy(dir).multiplyScalar(m); camera.lookAt(0, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      const p = coins.map(v => v.clone().project(camera)), xs = p.map(v => v.x), ys = p.map(v => v.y);
      const [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      dx = (x1 + x2) / 2; dy = (y1 + y2) / 2;
      if (x2 - x1 < 1.97 && y2 - y1 < 1.95) b = m; else a = m;
    }
    camera.setViewOffset(l, h, dx * l / 2, -dy * h / 2, l, h); camera.updateMatrixWorld();
    dessiner();
  }

  // ---------------------------------------------------------------- dessin et mouvements
  let demande = 0; const mouvements = new Set();
  function dessiner() { demande ||= requestAnimationFrame(image); }
  function image(t) {
    demande = 0;
    for (const m of mouvements) { m.t0 ??= t; const k = Math.min((t - m.t0) / m.ms, 1); m.pas(k); if (k === 1) mouvements.delete(m); }
    rendu.render(scene, camera);
    if (mouvements.size) dessiner();
  }
  function bouger(ms, pas) { if (calme.matches) pas(1); else mouvements.add({ ms, pas }); dessiner(); }

  const rayon = new T.Raycaster(), plan = new T.Plane(new T.Vector3(0, 1, 0), -HAUT), pt = new T.Vector3();
  const obs = new ResizeObserver(cadrer);
  toile.addEventListener('webglcontextrestored', dessiner); toile.addEventListener('webglcontextlost', e => e.preventDefault());

  const murs = new Map();
  let etatPions = null;
  el.append(toile); obs.observe(el); cadrer();
  return {
    toile,
    // Position touchée, en cases (0 à 9) : { r, c } avec décimales
    viser(e) {
      const b = toile.getBoundingClientRect();
      rayon.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera);
      return rayon.ray.intersectPlane(plan, pt) && { r: pt.z + 4.5, c: pt.x + 4.5 };
    },
    placer(etat, anime, choc) {
      pions.forEach((o, p) => {
        const i = etat.pions[p], de = etatPions?.[p]; if (i === de && !choc.neuf) return;
        const a = o.position.clone(), b = new T.Vector3(x0(i), HAUT, z0(i));
        if (!anime || de === undefined || choc.neuf) { o.position.copy(b); return; }
        const saut = a.distanceTo(b) > 1.2 ? 1.15 : .4;
        bouger(300, k => { const q = 1 - (1 - k) ** 2.2; o.position.lerpVectors(a, b, q); o.position.y = HAUT + Math.sin(Math.PI * q) * saut; });
        choc.toc(calme.matches ? 0 : .28);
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
    image() { rendu.render(scene, camera); return toile.toDataURL('image/png'); },
    fermer() { obs.disconnect(); cancelAnimationFrame(demande); mouvements.clear(); rendu.dispose(); rendu.forceContextLoss(); toile.remove(); },
  };
}
