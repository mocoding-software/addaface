import type { PaintedPoints } from "./head-shape.ts";

/** A painting divided into cells: its size in pixels, and how many cells it is across and down. */
export type WarpGrid = {
  /** Its width. */
  readonly width: number;
  /** Its height. */
  readonly height: number;
  /** Cells across. */
  readonly columns: number;
  /** Cells down. */
  readonly rows: number;
};

/** One axis of a warp: every node's offset along it, and whether it is held there. */
type Sheet = {
  readonly offsets: Float32Array;
  readonly held: ReadonlyArray<boolean>;
};

/** How many times the free nodes are evened out: past it none moves by a tenth of a pixel. */
const ROUNDS = 60;

/** How far a node goes toward its neighbours' mean in a round, and past it: what makes so few rounds enough. */
const OVER_RELAXATION = 1.85;

/**
 * Answers how one painting bends into another: a grid half way between the two, each node's offset to where the other
 * shows it — and, taken away, to where the one does. Nodes under the points go with them, the rest evenly between
 * them and the edges, along which a node may slide and which it never leaves.
 *
 * @param grid - The paintings' size and the cells.
 * @param points - Where the two show the same points.
 * @returns Two numbers a node, right and up in pixels, row by row from the top left.
 */
export function warpBetween(grid: WarpGrid, points: PaintedPoints): Float32Array {
  const { columns, rows } = grid;
  const held = heldNodes(grid, points);
  const across = sheetOf(grid, (column, _, node) => (column === 0 || column === columns ? 0 : held.get(node)?.[0]));
  const up = sheetOf(grid, (_, row, node) => (row === 0 || row === rows ? 0 : held.get(node)?.[1]));

  for (let round = 0; round < ROUNDS; round++) {
    evenOut(across, columns + 1);
    evenOut(up, columns + 1);
  }

  return Float32Array.from({ length: across.offsets.length * 2 }, (_, at) => (at % 2 === 0 ? across : up).offsets[at >> 1]);
}

/**
 * Gathers the points on the grid's nodes, each point on the node it is nearest half way between the paintings.
 *
 * @param grid - The grid.
 * @param points - The points.
 * @returns Half the way from the one painting to the other, right and up, by the node; the mean of a node's points.
 */
function heldNodes(grid: WarpGrid, points: PaintedPoints): ReadonlyMap<number, readonly [number, number]> {
  const { width, height, columns, rows } = grid;
  const { from, to } = points;
  const sums = new Map<number, [across: number, up: number, count: number]>();

  for (let at = 0; at < from.length; at += 2) {
    const column = Math.round(((from[at] + to[at]) / 2 / width) * columns);
    const row = Math.round((1 - (from[at + 1] + to[at + 1]) / 2 / height) * rows);

    if (column < 0 || column > columns || row < 0 || row > rows) continue;

    const node = row * (columns + 1) + column;
    const [across, up, count] = sums.get(node) ?? [0, 0, 0];

    sums.set(node, [across + (to[at] - from[at]) / 2, up + (to[at + 1] - from[at + 1]) / 2, count + 1]);
  }

  return new Map([...sums].map(([node, [across, up, count]]) => [node, [across / count, up / count]]));
}

function sheetOf(grid: WarpGrid, offsetAt: (column: number, row: number, node: number) => number | undefined): Sheet {
  const line = grid.columns + 1;
  const offsets = Array.from({ length: line * (grid.rows + 1) }, (_, node) => offsetAt(node % line, Math.floor(node / line), node));

  return { offsets: Float32Array.from(offsets, (offset) => offset ?? 0), held: offsets.map((offset) => offset !== undefined) };
}

/**
 * Takes every free node of a sheet to its neighbours' mean, once: over and over, it lies as a sheet stretched between
 * its held nodes does. Past an edge the neighbour is the one within, mirrored.
 *
 * @param sheet - The sheet, whose offsets are changed.
 * @param line - How many nodes a row has.
 */
function evenOut(sheet: Sheet, line: number): void {
  const { offsets, held } = sheet;

  for (let node = 0; node < offsets.length; node++) {
    if (held[node]) continue;

    const column = node % line;
    const left = offsets[column === 0 ? node + 1 : node - 1];
    const right = offsets[column === line - 1 ? node - 1 : node + 1];
    const above = offsets[node < line ? node + line : node - line];
    const below = offsets[node + line < offsets.length ? node + line : node - line];

    offsets[node] += ((left + right + above + below) / 4 - offsets[node]) * OVER_RELAXATION;
  }
}
