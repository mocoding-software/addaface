import type { PaintedPoints } from "./head-shape.ts";
import { warpBetween, type WarpGrid } from "./painting-warp.ts";

/** A painting of the size a head is cut from, in cells of 25 pixels. */
const GRID: WarpGrid = { width: 900, height: 1200, columns: 36, rows: 48 };

/**
 * A face 200 pixels across in the middle of the painting, and where another painting has it.
 *
 * @param right - How far right of it, in pixels.
 * @param up - How far up.
 * @returns The points.
 */
function faceMoved(right: number, up: number): PaintedPoints {
  const from = Array.from({ length: 41 * 41 }, (_, at) => [350 + (at % 41) * 5, 600 + Math.floor(at / 41) * 5]).flat();

  return { from, to: from.map((place, at) => place + (at % 2 === 0 ? right : up)) };
}

/**
 * Reads a warp at a node.
 *
 * @param warp - The warp.
 * @param column - The node's column.
 * @param row - Its row, from the top.
 * @returns How far it is moved, right and up.
 */
function at(warp: Float32Array, column: number, row: number): readonly [number, number] {
  const node = (row * (GRID.columns + 1) + column) * 2;

  return [
    warp[node],
    warp[node + 1],
  ];
}

describe("warpBetween", () => {
  it("leaves a painting flat whose face is where the other's is", () => {
    expect(Math.max(...warpBetween(GRID, faceMoved(0, 0)).map(Math.abs))).to.equal(0);
  });

  it("moves the nodes under the face half the way it goes, and those around it less and less", () => {
    const warp = warpBetween(GRID, faceMoved(60, -40));
    const [right, up] = at(warp, 18, 20);
    const across = [24, 28, 32, 35].map((column) => at(warp, column, 20)[0]);

    expect(right).to.be.closeTo(30, 1e-3);
    expect(up).to.be.closeTo(-20, 1e-3);
    expect(across.every((offset) => offset > 0 && offset < 30)).to.equal(true);
    expect(across).to.eql(across.toSorted((one, other) => other - one));
  });

  it("keeps every edge where it is, its nodes sliding along it alone", () => {
    const warp = warpBetween(GRID, faceMoved(60, -40));

    for (const row of [0, 12, 24, 48]) expect([at(warp, 0, row)[0], at(warp, 36, row)[0]]).to.eql([0, 0]);
    for (const column of [0, 12, 24, 36]) expect([at(warp, column, 0)[1], at(warp, column, 48)[1]]).to.eql([0, 0]);

    expect(at(warp, 18, 0)[0]).to.be.greaterThan(0);
  });

  it("folds nowhere: along every row each node stays left of the next in both paintings", () => {
    const warp = warpBetween(GRID, faceMoved(120, 90));

    for (let row = 0; row <= GRID.rows; row++) {
      for (let column = 0; column < GRID.columns; column++) {
        const nearer = at(warp, column + 1, row)[0] - at(warp, column, row)[0];

        expect(Math.abs(nearer)).to.be.lessThan(25);
      }
    }
  });

  it("passes over a point off the painting", () => {
    expect(Math.max(...warpBetween(GRID, { from: [-200, 600, 450, 1500], to: [-180, 600, 450, 1520] }).map(Math.abs))).to.equal(0);
  });
});
