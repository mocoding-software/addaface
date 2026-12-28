import { areAlike, blendInto, type HeadShape, paintedPoints } from "./head-shape.ts";

/** A skin of three vertices — two that face the reader, one that faces away — and a tongue of one, in thousandths. */
const HEAD: HeadShape = {
  parts: new Map([
    ["Head_Mesh", { positions: Float32Array.of(0, 0, 50, 100, 200, 50, 0, 0, -50), normals: Float32Array.of(0, 0, 1, 0.6, 0, 0.8, 0, 0, -1) }],
    ["Tongue", { positions: Float32Array.of(0, -10, 20), normals: Float32Array.of(0, 0, 1) }],
  ]),
  skin: "Head_Mesh",
  joints: Float32Array.of(0, 0.1, 0),
  inverses: Float32Array.of(0.001, 0, 0, 0, 0, 0.001, 0, 0, 0, 0, 0.001, 0, 0, 0, 0, 1),
  pose: Float32Array.of(2000, 0, 0, 0, 0, 2000, 0, 0, 0, 0, 2000, 0, 450, 600, 0, 1),
};

describe("areAlike", () => {
  it("tells two heads of one template, whatever their shapes, from one with other parts or vertices", () => {
    const [skin] = HEAD.parts.values();
    const wider = { ...skin, positions: skin.positions.map((place) => place * 2) };

    expect(areAlike(HEAD, { ...HEAD, parts: new Map([...HEAD.parts, ["Head_Mesh", wider]]) })).to.equal(true);
    expect(areAlike(HEAD, { ...HEAD, parts: new Map([["Head_Mesh", skin]]) })).to.equal(false);
    expect(areAlike(HEAD, { ...HEAD, parts: new Map([...HEAD.parts, ["Tongue", skin]]) })).to.equal(false);
    expect(areAlike(HEAD, { ...HEAD, joints: new Float32Array(6) })).to.equal(false);
  });
});

describe("blendInto", () => {
  it("writes the numbers between two lists, either list at its own end", () => {
    const between = new Float32Array(2);

    blendInto(between, Float32Array.of(0, 10), Float32Array.of(8, -10), 0.25);
    expect([...between]).to.eql([2, 5]);
    blendInto(between, Float32Array.of(0, 10), Float32Array.of(8, -10), 1);
    expect([...between]).to.eql([8, -10]);
  });
});

describe("paintedPoints", () => {
  it("answers where each painting shows the skin that faces the reader in both, in its pixels", () => {
    const moved: HeadShape = { ...HEAD, pose: Float32Array.of(1000, 0, 0, 0, 0, 1000, 0, 0, 0, 0, 1000, 0, 400, 650, 0, 1) };
    const { from, to } = paintedPoints(HEAD, moved);

    expect(from.map(Math.round)).to.eql([450, 600, 650, 1000]);
    expect(to.map(Math.round)).to.eql([400, 650, 500, 850]);
  });

  it("leaves out a vertex turned away in either", () => {
    const turned: HeadShape = { ...HEAD, pose: Float32Array.of(0, 0, -2000, 0, 0, 2000, 0, 0, 2000, 0, 0, 0, 450, 600, 0, 1) };

    expect(paintedPoints(HEAD, turned)).to.eql({ from: [], to: [] });
  });
});
