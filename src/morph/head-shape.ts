/** Where a part's vertices are and which way they face, three numbers a vertex, in the file's own units. */
export type PartShape = {
  /** The places. */
  readonly positions: Float32Array;
  /** The normals, of any length: their direction alone is read. */
  readonly normals: Float32Array;
};

/**
 * What tells one head from another beside its pictures. Every head is cut from one template: its triangles, texture
 * coordinates, joints' weights and morph targets are the same numbers, so two heads blend number by number.
 */
export type HeadShape = {
  /** Its parts, by name. */
  readonly parts: ReadonlyMap<string, PartShape>;
  /** The part that is its skin. */
  readonly skin: string;
  /** Where each joint is in its parent, three numbers a joint. */
  readonly joints: Float32Array;
  /** Each joint's inverse bind matrix, column by column: 16 numbers a joint, the first of them metres a unit. */
  readonly inverses: Float32Array;
  /** What takes the head from metres to its painting's pixels, a 4×4 matrix column by column. */
  readonly pose: Float32Array;
};

/** The same points in two paintings, two numbers each: pixels right and up from the bottom left. */
export type PaintedPoints = {
  /** Where the one painting shows them. */
  readonly from: ReadonlyArray<number>;
  /** Where the other does. */
  readonly to: ReadonlyArray<number>;
};

/**
 * Tells whether two heads are cut from one template, so that one can become the other.
 *
 * @param one - A head.
 * @param other - Another.
 * @returns Whether they have the same parts, of as many vertices, on as many joints.
 */
export function areAlike(one: HeadShape, other: HeadShape): boolean {
  const samePart = ([name, { positions }]: [string, PartShape]): boolean => other.parts.get(name)?.positions.length === positions.length;

  return one.parts.size === other.parts.size && one.joints.length === other.joints.length && [...one.parts].every(samePart);
}

/**
 * Writes the numbers between two lists of them.
 *
 * @param into - Where they are written.
 * @param from - The one list.
 * @param to - The other, as long.
 * @param share - How far they are from the one to the other, 0 to 1.
 */
export function blendInto(into: Float32Array, from: Float32Array, to: Float32Array, share: number): void {
  for (let at = 0; at < from.length; at++) into[at] = from[at] + (to[at] - from[at]) * share;
}

/**
 * Finds where two paintings show the same points of a head at rest: every vertex of the skin that faces the reader in
 * both.
 *
 * @param from - The one head.
 * @param to - The other, cut from the same template.
 * @returns The points.
 */
export function paintedPoints(from: HeadShape, to: HeadShape): PaintedPoints {
  const [shownFrom, shownTo] = [from, to].map(shownVertices);
  const both = [...shownFrom.keys()].filter((vertex) => shownTo.has(vertex));

  return { from: both.flatMap((vertex) => shownFrom.get(vertex) ?? []), to: both.flatMap((vertex) => shownTo.get(vertex) ?? []) };
}

/**
 * Lays a head's skin on its painting.
 *
 * @param shape - The head.
 * @returns Where each vertex facing the reader is, in pixels, by the vertex.
 */
function shownVertices(shape: HeadShape): ReadonlyMap<number, ReadonlyArray<number>> {
  const { parts, skin, inverses, pose } = shape;
  const { positions, normals } = parts.get(skin) ?? { positions: new Float32Array(), normals: new Float32Array() };
  const shown = new Map<number, ReadonlyArray<number>>();
  const along = (row: number, numbers: Float32Array, at: number): number => pose[row] * numbers[at] + pose[row + 4] * numbers[at + 1] + pose[row + 8] * numbers[at + 2];

  for (let at = 0; at < positions.length; at += 3) {
    if (along(2, normals, at) > 0) shown.set(at / 3, [along(0, positions, at) * inverses[0] + pose[12], along(1, positions, at) * inverses[0] + pose[13]]);
  }

  return shown;
}
