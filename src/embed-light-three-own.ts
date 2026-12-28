/**
 * The script's own three.js, the parts a stage draws with and no more: what `embed-light.js` loads where the page
 * shares none. Every name a stage imports of three.js is here, or the build fails.
 */
export {
  Box2,
  BufferAttribute,
  DataTexture,
  DynamicDrawUsage,
  Group,
  ImageBitmapLoader,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  REVISION,
  Scene,
  SkinnedMesh,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  WebGLRenderer,
} from "three";
export { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
