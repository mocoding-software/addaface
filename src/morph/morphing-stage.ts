import {
  Box2,
  BufferAttribute,
  type BufferGeometry,
  DataTexture,
  DynamicDrawUsage,
  type Group,
  ImageBitmapLoader,
  type IUniform,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  type MeshBasicMaterial,
  PlaneGeometry,
  type Skeleton,
  SkinnedMesh,
  SRGBColorSpace,
  Texture,
  Vector2,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import { areAlike, blendInto, type HeadShape, paintedPoints, type PartShape } from "./head-shape.ts";
import { warpBetween, type WarpGrid } from "./painting-warp.ts";
import type { PortraitFiles } from "../player/portrait-files.ts";
import { isSkin, loaded, nextTask, placementOf, poseMatrix, PortraitStage, type StagePlacement } from "../player/portrait-stage.ts";

/** A face ready to become the one shown: its shape, its pictures on the graphics card, and how the painting bends. */
export type StagedFace = {
  /** The head's shape, laid on the stage's painting. */
  readonly shape: HeadShape;
  /** The head's texture. */
  readonly texture: Texture;
  /** The painting. */
  readonly painting: Texture;
  /** How the painting shown as it was opened bends into its own: a grid half way between, offset by offset. */
  readonly warp: Float32Array;
};

/** What a material crossing into another picture reads beside its own, as each frame is drawn. */
type Crossing = {
  /** The other picture. */
  readonly next: IUniform<Texture>;
  /** How far the two have crossed. */
  readonly share: IUniform<number>;
  /** The varying that says where the other picture has a pixel: where its own does, or where the painting bends to. */
  readonly uv: "vMapUv" | "vNextUv";
};

/** How many cells the painting bends in, across; as many down as keep them square. */
const COLUMNS = 36;

/** How far two paintings' proportions may be apart, as a share of them. */
const SAME_PROPORTIONS = 0.01;

/** How many rows of a picture are handed to the graphics card in one frame. */
const BAND_ROWS = 256;

/** The attribute holding where the next painting shows each node of the backdrop. */
const NEXT_UV = "nextUv";

/**
 * What crossing adds to three's own shaders. The two pictures are mixed as the eye sees them, by the square roots of
 * their light: mixed as light, white paper covers a dark photograph a quarter of the way in.
 */
const CROSS_FRAGMENT = {
  declared: "uniform sampler2D nextMap;\nuniform float crossed;",
  mixed: (uv: string): string => `vec4 crossing = mix(sqrt(texture2D(map, vMapUv)), sqrt(texture2D(nextMap, ${uv})), crossed);\ndiffuseColor *= crossing * crossing;`,
} as const;

/**
 * A stage whose face becomes others: heads cut from one template blend vertex by vertex — their shape, their joints
 * and their place in their paintings —, their textures cross, and the painting behind bends from the one into the
 * other, its features kept under the head's. It holds two faces at most, in one context, and one set of morph targets.
 */
export class MorphingStage extends PortraitStage {
  protected readonly share: IUniform<number> = { value: 0 };
  protected readonly nextTexture: IUniform<Texture>;
  protected readonly nextPainting: IUniform<Texture>;
  protected readonly geometries: ReadonlyMap<string, BufferGeometry>;
  protected readonly surfaces: ReadonlySet<MeshBasicMaterial>;
  protected readonly skeletons: ReadonlySet<Skeleton>;
  protected readonly grid: WarpGrid;
  protected shape: HeadShape;
  protected heading: StagedFace | undefined = undefined;

  /**
   * Lays the first head over its painting.
   *
   * @param canvas - Where it is drawn.
   * @param head - The head's scene, as its file holds it.
   * @param painting - The painting.
   * @throws When the head states no placement this stage reads, or the browser gives no WebGL.
   */
  constructor(canvas: HTMLCanvasElement, head: Group, painting: Texture) {
    super(canvas, head, painting);

    const { width, height } = this.placement.image;

    this.shape = shapeOf(head, this.placement);
    this.geometries = new Map(this.meshes.map(({ name, geometry }) => [name, geometry]));
    this.surfaces = new Set(this.meshes.map((mesh) => mesh.material as MeshBasicMaterial));
    this.skeletons = new Set(this.meshes.filter((mesh) => mesh instanceof SkinnedMesh).map((mesh) => mesh.skeleton));
    this.nextTexture = { value: textureOf(this.surfaces) };
    this.nextPainting = { value: painting };
    this.grid = { width, height, columns: COLUMNS, rows: Math.round((COLUMNS * height) / width) };

    for (const [name, geometry] of this.geometries) reshapeable(geometry, this.shape.parts.get(name));
    for (const surface of this.surfaces) crossing(surface, { next: this.nextTexture, share: this.share, uv: "vMapUv" });

    crossing(this.backdrop.material, { next: this.nextPainting, share: this.share, uv: "vNextUv" });
    this.backdrop.geometry.dispose();
    this.backdrop.geometry = bendable(this.grid);
  }

  /**
   * Loads the first head and its painting, as {@link PortraitStage.load} does.
   *
   * @param canvas - Where it is drawn; in the document, at its size.
   * @param files - The two files.
   * @param gone - Aborted once the stage is not wanted.
   * @returns The stage, nothing drawn on it yet.
   * @throws Rejects naming the file that cannot be loaded, as the constructor does, and once aborted, nothing kept.
   */
  static override async load(canvas: HTMLCanvasElement, files: PortraitFiles, gone: AbortSignal): Promise<MorphingStage> {
    return await super.load(canvas, files, gone) as MorphingStage;
  }

  /**
   * Loads the face the one now shown is to become, and hands its pictures to the graphics card, a band of them a
   * frame. Nothing of it is shown yet.
   *
   * @param files - Its two files.
   * @param gone - Aborted once the stage is not wanted.
   * @returns The face, for {@link morph}.
   * @throws Rejects naming the file that cannot be loaded, when the head is cut from another template or its painting
   *   has other proportions than the first, and once aborted.
   */
  async open(files: PortraitFiles, gone: AbortSignal): Promise<StagedFace> {
    const [{ scene }, painting] = await Promise.all([
      loaded(files.head, new GLTFLoader().loadAsync(files.head)),
      loaded(files.painting, new ImageBitmapLoader().setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none" }).loadAsync(files.painting)),
    ]);

    await nextTask(gone);

    const shape = shapeOf(scene, this.placement);
    const texture = textureOf(new Set([...headMeshes(scene)].map((mesh) => mesh.material as MeshBasicMaterial)));

    if (!areAlike(this.shape, shape)) throw new Error(`${files.head} is cut from another template than the first face.`);

    const warp = warpBetween(this.grid, paintedPoints(this.shape, shape));

    return { shape, warp, texture: await this.uploaded(texture.image as ImageBitmap, gone), painting: await this.uploaded(painting, gone) };
  }

  /**
   * Puts the face shown on its way to the one opened after it, for the next frame drawn. At the whole way it is that
   * face, and the one it was is freed.
   *
   * @param face - The face, as {@link open} readied it.
   * @param share - How much of the way it has gone, 0 to 1.
   */
  morph(face: StagedFace, share: number): void {
    const { shape, warp } = face;

    if (this.heading !== face) this.headFor(face);

    this.share.value = share;

    for (const [name, geometry] of this.geometries) blendPart(geometry, this.shape.parts.get(name), shape.parts.get(name), share);
    for (const skeleton of this.skeletons) blendJoints(skeleton, this.shape, shape, share);

    this.pose.matrix.fromArray(blended(this.shape.pose, shape.pose, share));
    this.pose.matrixWorldNeedsUpdate = true;
    bend(this.backdrop.geometry, this.grid, "position", (at) => warp[at] * (2 * share - 1));

    if (share >= 1) this.settle(face);
  }

  protected headFor(face: StagedFace): void {
    const { texture, painting, warp } = face;

    this.heading = face;
    this.nextTexture.value = texture;
    this.nextPainting.value = painting;
    bend(this.backdrop.geometry, this.grid, "uv", (at) => -warp[at]);
    bend(this.backdrop.geometry, this.grid, NEXT_UV, (at) => warp[at]);
  }

  protected settle(face: StagedFace): void {
    const { shape, texture, painting } = face;

    textureOf(this.surfaces).dispose();
    this.backdrop.material.map?.dispose();

    for (const surface of this.surfaces) surface.map = texture;

    this.backdrop.material.map = painting;
    this.shape = shape;
    this.share.value = 0;
    this.heading = undefined;

    for (const attribute of ["position", "uv", NEXT_UV]) bend(this.backdrop.geometry, this.grid, attribute, () => 0);
  }

  protected async uploaded(picture: ImageBitmap | HTMLImageElement, gone: AbortSignal): Promise<Texture> {
    const { width, height } = picture;
    const source = new Texture(picture);
    const texture = new DataTexture(null, width, height);

    texture.source.dataReady = false;
    texture.colorSpace = SRGBColorSpace;
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    texture.needsUpdate = true;

    for (let top = 0; top < height; top += BAND_ROWS) {
      const bottom = Math.min(height, top + BAND_ROWS);

      texture.mipmapsAutoUpdate = bottom === height;
      await nextFrame(gone);
      this.renderer.copyTextureToTexture(source, texture, new Box2(new Vector2(0, top), new Vector2(width, bottom)), new Vector2(0, top));
    }

    if (picture instanceof ImageBitmap) picture.close();

    return texture;
  }
}

async function nextFrame(gone: AbortSignal): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
  gone.throwIfAborted();
}

function headMeshes(head: Group): ReadonlySet<Mesh> {
  const meshes = new Set<Mesh>();

  head.traverse((node) => {
    if (node instanceof Mesh) meshes.add(node);
  });

  return meshes;
}

/**
 * Finds the one texture a head's parts share.
 *
 * @param surfaces - Their materials.
 * @returns The texture.
 * @throws When they wear none.
 */
function textureOf(surfaces: ReadonlySet<MeshBasicMaterial>): Texture {
  const [texture] = [...surfaces].flatMap(({ map }) => map ?? []);

  if (texture === undefined) throw new Error("The head wears no texture.");

  return texture;
}

/**
 * Reads a loaded head's shape, laid on a painting of the stage's size.
 *
 * @param head - The head's scene, as its file holds it.
 * @param stage - Where the stage's first head sits: its painting's size is the stage's.
 * @returns The shape.
 * @throws When the head states no placement, its painting has other proportions, or it has no skin or skeleton.
 */
function shapeOf(head: Group, stage: StagePlacement): HeadShape {
  const placement = placementOf(head);
  const meshes = [...headMeshes(head)];
  const skin = meshes.find(isSkin);
  const { image } = placement;
  const scale = stage.image.width / image.width;

  if (!(skin instanceof SkinnedMesh)) throw new Error("The head has no skin on joints.");
  if (Math.abs((image.height * scale) / stage.image.height - 1) > SAME_PROPORTIONS) throw new Error("The head's painting has other proportions than the first face's.");

  const { bones, boneInverses } = skin.skeleton as Skeleton;

  return {
    parts: new Map(meshes.map(({ name, geometry }) => [name, { positions: numbersOf(geometry, "position"), normals: numbersOf(geometry, "normal") }])),
    skin: skin.name,
    joints: Float32Array.from(bones.flatMap(({ position }) => position.toArray())),
    inverses: Float32Array.from(boneInverses.flatMap(({ elements }) => elements)),
    pose: Float32Array.from(new Matrix4().makeScale(scale, scale, scale).multiply(poseMatrix(placement)).elements),
  };
}

function numbersOf(geometry: BufferGeometry, name: string): Float32Array {
  const attribute = geometry.getAttribute(name);
  const numbers = new Float32Array(attribute.count * 3);

  for (let at = 0; at < attribute.count; at++) numbers.set([attribute.getX(at), attribute.getY(at), attribute.getZ(at)], at * 3);

  return numbers;
}

/**
 * Gives a part vertices of its own that a morph writes a frame at a time, the rest of its geometry as it was loaded.
 *
 * @param geometry - The part's.
 * @param shape - Its shape.
 */
function reshapeable(geometry: BufferGeometry, shape: PartShape | undefined): void {
  if (shape === undefined) return;

  Object.assign(geometry.attributes, { position: rewritten(shape.positions), normal: rewritten(shape.normals) });
}

function rewritten(numbers: Float32Array): BufferAttribute {
  return new BufferAttribute(numbers.slice(), 3).setUsage(DynamicDrawUsage);
}

function blendPart(geometry: BufferGeometry, from: PartShape | undefined, to: PartShape | undefined, share: number): void {
  if (from === undefined || to === undefined) return;

  const places = geometry.getAttribute("position");
  const normals = geometry.getAttribute("normal");

  blendInto(places.array as Float32Array, from.positions, to.positions, share);
  blendInto(normals.array as Float32Array, from.normals, to.normals, share);
  places.needsUpdate = true;
  normals.needsUpdate = true;
}

function blendJoints(skeleton: Skeleton, from: HeadShape, to: HeadShape, share: number): void {
  const joints = blended(from.joints, to.joints, share);
  const inverses = blended(from.inverses, to.inverses, share);

  for (const [index, bone] of skeleton.bones.entries()) bone.position.fromArray(joints, index * 3);
  for (const [index, inverse] of skeleton.boneInverses.entries()) inverse.fromArray(inverses, index * 16);
}

function blended(from: Float32Array, to: Float32Array, share: number): Float32Array {
  const between = new Float32Array(from.length);

  blendInto(between, from, to, share);

  return between;
}

/**
 * A painting's rectangle in cells, each node of which can be moved, and shown where either of two paintings has it.
 *
 * @param grid - The cells.
 * @returns The geometry, flat.
 */
function bendable(grid: WarpGrid): BufferGeometry {
  const { width, height, columns, rows } = grid;
  const geometry = new PlaneGeometry(width, height, columns, rows);

  Object.assign(geometry.attributes, { [NEXT_UV]: geometry.getAttribute("uv").clone() });

  for (const attribute of Object.values(geometry.attributes)) (attribute as BufferAttribute).setUsage(DynamicDrawUsage);

  return geometry;
}

/**
 * Moves the nodes of a bendable painting off their places in the flat one.
 *
 * @param geometry - The painting.
 * @param grid - Its cells.
 * @param name - What is moved: the nodes themselves, or where one of the pictures has them.
 * @param offsetAt - How far, in pixels: right at a node's even number, up at its odd one.
 */
function bend(geometry: BufferGeometry, grid: WarpGrid, name: string, offsetAt: (at: number) => number): void {
  const { width, height, columns, rows } = grid;
  const attribute = geometry.getAttribute(name);
  const placed = name === "position";

  for (let node = 0; node < attribute.count; node++) {
    const right = (node % (columns + 1)) / columns + offsetAt(node * 2) / width;
    const up = 1 - Math.floor(node / (columns + 1)) / rows + offsetAt(node * 2 + 1) / height;

    attribute.setXY(node, placed ? (right - 0.5) * width : right, placed ? (up - 0.5) * height : up);
  }

  attribute.needsUpdate = true;
}

function crossing(material: MeshBasicMaterial, into: Crossing): void {
  const { next, share, uv } = into;
  const before = material.onBeforeCompile.bind(material);
  const key = `${uv} ${material.customProgramCacheKey()}`;
  const own = uv === "vNextUv";

  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    Object.assign(shader.uniforms, { nextMap: next, crossed: share });
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${CROSS_FRAGMENT.declared}${own ? "\nvarying vec2 vNextUv;" : ""}`)
      .replace("#include <map_fragment>", CROSS_FRAGMENT.mixed(uv));

    if (own) shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\nattribute vec2 ${NEXT_UV};\nvarying vec2 vNextUv;`).replace("#include <uv_vertex>", `#include <uv_vertex>\nvNextUv = ${NEXT_UV};`);
  };
  material.customProgramCacheKey = () => key;
}
