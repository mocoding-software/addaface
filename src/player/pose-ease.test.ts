import { type FacePose, STILL } from "./idle-motion.ts";
import { EASE_SECONDS, easedPose } from "./pose-ease.ts";

/** A face in the middle of a word, its eyes aside and its head turned. */
const SPEAKING: FacePose = { weights: { jawOpen: 0.8 }, eyes: [-0.02, 0.1, 0], head: [0.01, -0.02, 0.004] };

describe("easedPose", () => {
  it("leaves from the pose it was in and arrives at the other itself, 0.2 s later", () => {
    expect(easedPose(SPEAKING, STILL, 0)).to.eql(SPEAKING);
    expect(easedPose(SPEAKING, STILL, EASE_SECONDS)).to.equal(STILL);
    expect(easedPose(SPEAKING, STILL, 9)).to.equal(STILL);
  });

  it("is half way at half the time, every weight of either pose and every turn", () => {
    const half = easedPose(SPEAKING, { ...STILL, weights: { mouthSmileLeft: 0.4 } }, EASE_SECONDS / 2);

    expect(half.weights.jawOpen).to.be.closeTo(0.4, 1e-9);
    expect(half.weights.mouthSmileLeft).to.be.closeTo(0.2, 1e-9);
    expect(half.eyes[1]).to.be.closeTo(0.05, 1e-9);
    expect(half.head[1]).to.be.closeTo(-0.01, 1e-9);
  });

  it("leaves slowly and arrives slowly, never past either pose", () => {
    const opened = [0.1, 0.3, 0.7, 0.9].map((share) => easedPose(STILL, SPEAKING, share * EASE_SECONDS).weights.jawOpen ?? 0);

    expect(opened[0]).to.be.within(0, 0.05);
    expect(opened[3]).to.be.within(0.75, 0.8);
    expect(opened).to.eql([...opened].sort((one, other) => one - other));
  });
});
