// Base commune aux plateaux en 3D : rendu, éclairage, cadrage, mouvements.
// On ne redessine que lorsque quelque chose bouge, pour ménager la batterie.
import * as T from '../lib/three.js';
export { T };
export const calme = matchMedia('(prefers-reduced-motion: reduce)');

let textures;
function chargerTextures(maxAniso) {
  const l = new T.TextureLoader();
  textures ??= Promise.all(['noyer', 'erable', 'rouge'].map(n => l.loadAsync(`/img/${n}.webp`).then(t => {
    t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = maxAniso; return t;
  }))).catch(e => { textures = null; throw e; });
  return textures;
}
export function bloc(l, p, h, rayon, chanfrein) { // boîte aux coins et arêtes adoucis, posée sur y = 0
  const a = l / 2 - chanfrein, b = p / 2 - chanfrein, r = Math.max(rayon - chanfrein, .001), s = new T.Shape();
  s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new T.ExtrudeGeometry(s, { depth: h - 2 * chanfrein, bevelThickness: chanfrein, bevelSize: chanfrein, bevelSegments: 3, curveSegments: 8 });
  g.translate(0, 0, chanfrein); g.rotateX(-Math.PI / 2);
  return g;
}


// options : azimut et hauteur de la caméra (radians), champ (degrés), coins (points à garder dans l'image), tour (angle dont la lumière suit la caméra)
export async function creerBase(el, { azimut, hauteur, champ, coins, sens = 1, tour = sens < 0 ? Math.PI : 0, ombre = .4, solY = 0 }) {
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
  const soleil = new T.DirectionalLight(0xfff0dc, 2.6); soleil.position.set(-5, 11, -3.5).applyAxisAngle(new T.Vector3(0, 1, 0), tour);
  soleil.castShadow = true; soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.radius = 3; soleil.shadow.bias = -.0004; soleil.shadow.normalBias = .02;
  Object.assign(soleil.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 2, far: 24 });
  scene.add(soleil, new T.AmbientLight(0xffe9d6, .35));

  const mat = (map, color, roughness, echelle = .12, u = .5, v = .5) => {
    const m = new T.MeshStandardMaterial({ map: map.clone(), color, roughness }); m.map.repeat.set(echelle, echelle); m.map.offset.set(u, v); return m;
  };
  const maille = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  const sol = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: ombre })); sol.rotation.x = -Math.PI / 2; sol.position.y = solY; sol.receiveShadow = true; scene.add(sol);

  const camera = new T.PerspectiveCamera(champ, 1, 1, 120);
  const dir = new T.Vector3(Math.sin(azimut) * Math.cos(hauteur), Math.sin(hauteur), Math.cos(azimut) * Math.cos(hauteur));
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


  let demande = 0; const mouvements = new Set();
  function dessiner() { demande ||= requestAnimationFrame(image); }
  function image(t) {
    demande = 0;
    for (const m of mouvements) { m.t0 ??= t; const k = Math.min((t - m.t0) / m.ms, 1); m.pas(k); if (k === 1) mouvements.delete(m); }
    rendu.render(scene, camera);
    if (mouvements.size) dessiner();
  }
  function bouger(ms, pas) { // renvoie de quoi interrompre le mouvement
    if (calme.matches) { pas(1); dessiner(); return () => {}; }
    const m = { ms, pas }; mouvements.add(m); dessiner(); return () => mouvements.delete(m);
  }

  const rayon = new T.Raycaster(), pt = new T.Vector3();
  const obs = new ResizeObserver(cadrer);
  toile.addEventListener('webglcontextrestored', dessiner); toile.addEventListener('webglcontextlost', e => e.preventDefault());
  el.append(toile); obs.observe(el); cadrer();
  function viserRayon(e) {
    const b = toile.getBoundingClientRect();
    rayon.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera);
    return rayon;
  }
  return {
    toile, scene, camera, noyer, erable, rouge, mat, maille, dessiner, bouger, viserRayon,
    // Point touché sur le plan horizontal de hauteur y
    viser: (e, y) => viserRayon(e).ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y), pt),
    image() { rendu.render(scene, camera); return toile.toDataURL('image/png'); },
    fermer() { obs.disconnect(); cancelAnimationFrame(demande); mouvements.clear(); rendu.dispose(); rendu.forceContextLoss(); toile.remove(); },
  };
}
