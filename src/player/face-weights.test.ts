import { layerWeights } from "./face-weights.ts";

describe("layerWeights", () => {
  it("keeps every target either set names, and adds up the ones both do", () => {
    expect(layerWeights({ jawOpen: 0.5, browInnerUp: 0.2 }, { browInnerUp: 0.05, eyeBlinkLeft: 1 })).to.eql({ jawOpen: 0.5, browInnerUp: 0.25, eyeBlinkLeft: 1 });
  });

  it("goes no further than the target does", () => {
    expect(layerWeights({ eyeBlinkLeft: 0.7 }, { eyeBlinkLeft: 0.9 })).to.eql({ eyeBlinkLeft: 1 });
  });
});
