import {
  type BufferGeometry,
  Group,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  SkinnedMesh,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  WebGLRenderer,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import type { FacePose } from "./idle-motion.ts";

/** The two files a portrait is made of. */
export type PortraitFiles = {
  /** The head's `.glb`, cut from the painting. */
  readonly head: string;
  /** The painting. */
  readonly painting: string;
};

/**
 * Where a head sits in its painting, as its scene's `extras.livingPortrait` states: a pixel is `scale · (R · p)_xy +
 * translation`, y up from the image's bottom edge.
 */
export type StagePlacement = {
  /** The format's version. */
  readonly version: number;
  /** The painting's size in pixels. */
  readonly image: { readonly width: number; readonly height: number; };
  /** Pixels a metre. */
  readonly scale: number;
  /** The rotation R, row by row. */
  readonly rotation: ReadonlyArray<number>;
  /** Where the head's origin is, in pixels right and up. */
  readonly translation: ReadonlyArray<number>;
};

/** The placement this stage reads. */
const PLACEMENT_VERSION = 1;

/** The attribute holding how opaque each vertex of the skin is over the painting, as the loader names `_STAGE`. */
const OPACITY_ATTRIBUTE = "_stage";

/** The most device pixels a CSS pixel is drawn at. */
const MOST_PIXEL_RATIO = 2;

/**
 * What each mesh is drawn after: the painting, then the eyes, teeth and tongue, then how far the skin is and nothing of
 * its colour, then the skin blending over them.
 */
const DRAW_ORDER = {
  painting: -1,
  inside: 1,
  depth: 2,
  skin: 3,
} as const;

/**
 * What fading the skin adds to three's own vertex shader, by the chunk of it each part follows: the skin's opacity, and
 * which way it faces.
 */
const FADE_VERTEX: Readonly<Record<string, string>> = {
  "#include <common>": `attribute float ${OPACITY_ATTRIBUTE};\nvarying float vStage;\nvarying vec3 vFacing;`,
  "#include <begin_vertex>": `vStage = ${OPACITY_ATTRIBUTE};`,
  "#include <project_vertex>": "vFacing = normalize(transformedNormal);",
};

/**
 * What it adds to the fragment shader: the skin is as opaque as its attribute says, less where it turns away sideways —
 * a cheek's edge, which the painting saw edge-on, so its texture is a guess and the painting under it is not. Skin
 * turning away up or down, the lips' inside, stays: behind it are the teeth.
 */
const FADE_FRAGMENT: Readonly<Record<string, string>> = {
  "#include <common>": "varying float vStage;\nvarying vec3 vFacing;",
  "#include <map_fragment>": "diffuseColor.a *= vStage * mix(1.0, smoothstep(0.15, 0.5, vFacing.z), smoothstep(0.2, 0.5, abs(vFacing.x)));",
};

/**
 * A painting whose face is a 3D head laid exactly over it: the painting behind, the head at the painted pose in front,
 * its edge fading into it, all drawn in the painting's own pixels. At rest the picture is the painting.
 */
export class PortraitStage {
  /** The morph targets the face answers to. */
  readonly targets: ReadonlyArray<string>;
  protected readonly canvas: HTMLCanvasElement;
  protected readonly placement: StagePlacement;
  protected readonly renderer: WebGLRenderer;
  protected readonly scene: Scene = new Scene();
  protected readonly camera: OrthographicCamera;
  protected readonly backdrop: Mesh<BufferGeometry, MeshBasicMaterial>;
  protected readonly pose: Group;
  protected readonly meshes: ReadonlyArray<Mesh>;
  protected readonly bones: ReadonlyMap<string, Object3D>;

  /**
   * Lays a loaded head over its painting.
   *
   * @param canvas - Where it is drawn.
   * @param head - The head's scene, as its file holds it.
   * @param painting - The painting.
   * @throws When the head states no placement this stage reads, or the browser gives no WebGL.
   */
  constructor(canvas: HTMLCanvasElement, head: Group, painting: Texture) {
    const placement = placementOf(head);
    const { width, height } = placement.image;
    const nodes: Array<Object3D> = [];

    head.traverse((node) => nodes.push(node));

    this.canvas = canvas;
    this.placement = placement;

    const parts = nodes.filter((node) => node instanceof Mesh);

    for (const part of parts) stageMesh(part);

    this.meshes = [
      ...parts,
      ...parts.filter(isSkin).map(depthOf),
    ];
    this.bones = new Map(nodes.map((node) => [node.name, node]));
    this.targets = Object.keys(this.meshes.find(isSkin)?.morphTargetDictionary ?? {});
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.camera = new OrthographicCamera(0, width, height, 0, 1, 8000);
    this.camera.position.set(0, 0, 4000);

    this.backdrop = backdropOf(painting, width, height);
    this.pose = posed(head, placement);
    this.pose.add(...this.meshes.slice(parts.length));
    this.scene.add(this.backdrop, this.pose);
    this.resize();
  }

  /**
   * Loads a head and its painting, lays the one over the other and hands both to the graphics card, letting the page
   * have the thread back between one step and the next.
   *
   * @param canvas - Where it is drawn; in the document, at its size.
   * @param files - The two files.
   * @param gone - Aborted once the stage is not wanted.
   * @returns The stage, nothing drawn on it yet.
   * @throws Rejects naming the file that cannot be loaded, as the constructor does, and once aborted, nothing kept.
   */
  static async load(canvas: HTMLCanvasElement, files: PortraitFiles, gone: AbortSignal): Promise<PortraitStage> {
    const [head, painting] = await Promise.all([
      loaded(files.head, new GLTFLoader().loadAsync(files.head)),
      loaded(files.painting, new TextureLoader().loadAsync(files.painting)),
    ]);

    await nextTask(gone);

    const stage = new this(canvas, head.scene, painting);

    try {
      await stage.warm(gone);
    } catch (error) {
      stage.dispose();

      throw error;
    }

    return stage;
  }

  /**
   * Draws the face in a pose.
   *
   * @param pose - Its weights and its bones' turns.
   */
  draw(pose: FacePose): void {
    const { weights, eyes, head } = pose;

    for (const { morphTargetDictionary: places = {}, morphTargetInfluences: influences = [] } of this.meshes) {
      for (const [name, place] of Object.entries(places)) influences[place] = weights[name] ?? 0;
    }

    this.bones.get("LeftEye")?.rotation.set(...eyes);
    this.bones.get("RightEye")?.rotation.set(...eyes);
    this.bones.get("Head")?.rotation.set(...head);
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Takes the canvas's size on the page.
   *
   * @returns Whether it had another, and is cleared: draw after.
   */
  resize(): boolean {
    const { clientWidth, clientHeight } = this.canvas;
    const { width, height } = this.placement.image;
    const before = `${this.canvas.width} ${this.canvas.height}`;
    const ratio = Math.min(MOST_PIXEL_RATIO, devicePixelRatio);

    if (before === `${Math.floor((clientWidth || width) * ratio)} ${Math.floor((clientHeight || height) * ratio)}`) return false;

    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(clientWidth || width, clientHeight || height, false);

    return true;
  }

  /** Frees everything the stage holds on the graphics card, its context included: the canvas draws nothing after. */
  dispose(): void {
    this.scene.traverse((node) => {
      if (!(node instanceof Mesh)) return;

      node.geometry.dispose();

      if (node instanceof SkinnedMesh) node.skeleton.dispose();

      for (const material of [node.material].flat() as Array<MeshBasicMaterial>) {
        material.map?.dispose();
        material.dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  protected async warm(gone: AbortSignal): Promise<void> {
    await nextTask(gone);

    const sharpest = this.renderer.capabilities.getMaxAnisotropy();

    for (const texture of texturesOf(this.scene)) {
      texture.anisotropy = sharpest;
      this.renderer.initTexture(texture);
      await nextTask(gone);
    }

    await this.renderer.compileAsync(this.scene, this.camera);
    await nextTask(gone);
  }
}

/**
 * Lets the page have the thread back before the next step.
 *
 * @param gone - Aborted once no further step is wanted.
 * @throws Rejects once aborted.
 */
export async function nextTask(gone: AbortSignal): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve);
  });
  gone.throwIfAborted();
}

/**
 * Awaits a file, naming it when it cannot be had.
 *
 * @param url - Its URL.
 * @param loading - Its loading.
 * @returns The file.
 * @throws Rejects naming the URL, the cause kept.
 */
export async function loaded<TFile>(url: string, loading: Promise<TFile>): Promise<TFile> {
  try {
    return await loading;
  } catch (cause) {
    throw new Error(`Could not load ${url}`, { cause });
  }
}

/**
 * Tells a head's skin from what is inside it.
 *
 * @param mesh - One of its meshes.
 * @returns Whether it is the skin.
 */
export function isSkin(mesh: Mesh): boolean {
  return mesh.geometry.hasAttribute(OPACITY_ATTRIBUTE);
}

/**
 * Reads where a head sits in its painting.
 *
 * @param head - The head's scene.
 * @returns The place its scene states.
 * @throws When it states none of the version this stage reads.
 */
export function placementOf(head: Group): StagePlacement {
  const placement = head.userData.livingPortrait as StagePlacement | undefined;

  if (placement?.version !== PLACEMENT_VERSION) throw new Error(`The head states no placement of version ${PLACEMENT_VERSION} in its painting.`);

  return placement;
}

/**
 * Answers what takes a head to its painted pose: metres to the painting's pixels, by the placement's rotation, scale
 * and shift.
 *
 * @param placement - Where it sits.
 * @returns The matrix.
 */
export function poseMatrix(placement: StagePlacement): Matrix4 {
  const { scale, rotation, translation } = placement;
  const [xx = 0, xy = 0, xz = 0, yx = 0, yy = 0, yz = 0, zx = 0, zy = 0, zz = 0] = rotation.map((entry) => entry * scale);
  const [left = 0, up = 0] = translation;

  return new Matrix4().set(xx, xy, xz, left, yx, yy, yz, up, zx, zy, zz, 0, 0, 0, 0, 1);
}

function texturesOf(scene: Scene): ReadonlySet<Texture> {
  const textures = new Set<Texture>();

  scene.traverse((node) => {
    const map = node instanceof Mesh ? (node.material as MeshBasicMaterial).map : null;

    if (map !== null) textures.add(map);
  });

  return textures;
}

function backdropOf(painting: Texture, width: number, height: number): Mesh<BufferGeometry, MeshBasicMaterial> {
  painting.colorSpace = SRGBColorSpace;

  const backdrop = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map: painting, depthWrite: false }));

  backdrop.position.set(width / 2, height / 2, -2000);
  backdrop.renderOrder = DRAW_ORDER.painting;

  return backdrop;
}

function posed(head: Group, placement: StagePlacement): Group {
  const pose = new Group();

  pose.matrixAutoUpdate = false;
  pose.matrix.copy(poseMatrix(placement));
  pose.add(head);

  return pose;
}

/**
 * Readies one mesh of the head for the stage: never culled, since its bounds are its rest pose's, and drawn in its
 * turn — the skin last, in a material that fades it where its opacity says.
 *
 * @param mesh - The mesh.
 */
function stageMesh(mesh: Mesh): void {
  mesh.frustumCulled = false;
  mesh.renderOrder = isSkin(mesh) ? DRAW_ORDER.skin : DRAW_ORDER.inside;

  if (isSkin(mesh)) mesh.material = fading(mesh.material as Material);
}

/**
 * Makes what is drawn before the skin so that only its nearest layer blends: the same skin, writing its depth alone.
 * Without it a nostril's wing, fading, shows the dark lining behind it and not the painting. It fades by the same
 * shader, so that both reach the same depth.
 *
 * @param skin - The skin, staged.
 * @returns It, sharing its geometry and its skeleton.
 */
function depthOf(skin: Mesh): Mesh {
  const depth = skin.clone();

  depth.renderOrder = DRAW_ORDER.depth;
  depth.material = fading(skin.material as Material);
  depth.material.colorWrite = false;

  return depth;
}

function fading(painted: Material): Material {
  const material = painted.clone();

  material.transparent = true;
  material.depthWrite = true;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = withLines(shader.vertexShader, FADE_VERTEX);
    shader.fragmentShader = withLines(shader.fragmentShader, FADE_FRAGMENT);
  };

  return material;
}

function withLines(shader: string, lines: Readonly<Record<string, string>>): string {
  return Object.entries(lines).reduce((text, [chunk, line]) => text.replace(chunk, `${chunk}\n${line}`), shader);
}
