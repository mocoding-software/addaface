/**
 * What a stage of `embed-light.js` imports as three.js, in the build of that script alone: the page's copy where its
 * import map names `three` and `three/addons/`, as three.js's own pages do, so a page drawing with three.js fetches
 * it once; else the script's own, a file beside it. Read once, as the first head is drawn.
 */
import type * as Own from "./embed-light-three-own.ts";

/** What the page's import map is asked for, by the names three.js documents: the library, and the loader of heads. */
const NAMES: ReadonlyArray<string> = ["three", "three/addons/loaders/GLTFLoader.js"];

/** The oldest three.js a stage draws with: the floor of the package's peer range, as a revision. */
const OLDEST_REVISION = 160;

/**
 * Reads three.js as the page's import map names it.
 *
 * @returns The library and the loader of heads.
 * @throws Rejects when the map names neither or either cannot be loaded, or the page's is older than a stage needs.
 */
async function ofPage(): Promise<ReadonlyArray<typeof Own>> {
  const [three, loader] = await Promise.all(NAMES.map(async (name) => await import(/* @vite-ignore */ name) as typeof Own));

  if (three === undefined || loader === undefined || !(Number(three.REVISION) >= OLDEST_REVISION)) throw new RangeError("The page's three.js is older than a head is drawn with.");

  return [three, loader];
}

/**
 * Reads the script's own three.js.
 *
 * @returns It, as the library and as the loader of heads.
 */
async function ofScript(): Promise<ReadonlyArray<typeof Own>> {
  const own = await import("./embed-light-three-own.ts");

  return [own, own];
}

const [three, loader] = await ofPage().catch(ofScript) as [typeof Own, typeof Own];

export const {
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
} = three;
export const { GLTFLoader } = loader;
