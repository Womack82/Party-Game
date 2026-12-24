// Les seules parties de three.js dont Corridor a besoin. Pour refaire public/js/lib/three.js :
// npx esbuild outils/three-entree.js --bundle --format=esm --minify --outfile=public/js/lib/three.js
export {
  ACESFilmicToneMapping, AmbientLight, BoxGeometry, CanvasTexture, CircleGeometry, Color, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, LatheGeometry,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFSoftShadowMap, PCFShadowMap, BufferGeometry, Float32BufferAttribute, PerspectiveCamera, Plane, PlaneGeometry, PMREMGenerator, Raycaster, RepeatWrapping,
  Scene, ShadowMaterial, Shape, ShapeGeometry, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer,
} from 'three';
