import { type PortraitTrack, restCalibrated, weightsAt } from "./track.ts";

/** A track of two targets at 10 fps that opens the jaw fully from a rest of 0.2, and closes on that rest. */
const TRACK: PortraitTrack = { fps: 10, names: ["jawOpen", "mouthPucker"], frames: [[0.2, 0], [0.6, 0], [1, 0.4], [0.1, 0], [0.2, 0], [0.2, 0]] };

describe("restCalibrated", () => {
  it("takes the closing frames' mean out of each target and rescales the rest to reach 1", () => {
    const { frames } = restCalibrated(TRACK, 2);

    expect(frames.map(([jaw]) => Number(jaw?.toFixed(6)))).to.eql([0, 0.5, 1, 0, 0, 0]);
    expect(frames.map(([, pucker]) => pucker)).to.eql([0, 0, 0.4, 0, 0, 0]);
  });

  it("leaves a target that rests fully on at rest", () => {
    expect(restCalibrated({ fps: 10, names: ["jawOpen"], frames: [[1], [1]] }, 1).frames).to.eql([[0], [0]]);
  });

  it("answers a track with no frames as it is", () => {
    expect(restCalibrated({ ...TRACK, frames: [] }).frames).to.eql([]);
  });

  it("answers a track no longer than its silence, and one with no silence asked of it, as it is", () => {
    expect(restCalibrated(TRACK, 6)).to.equal(TRACK);
    expect(restCalibrated(TRACK, 0)).to.equal(TRACK);
  });
});

describe("weightsAt", () => {
  it("reads a frame at its time, and between two the share of each", () => {
    expect(weightsAt(TRACK, 0.2)).to.eql({ jawOpen: 1, mouthPucker: 0.4 });

    const { jawOpen, mouthPucker } = weightsAt(TRACK, 0.15);

    expect(jawOpen).to.be.closeTo(0.8, 1e-9);
    expect(mouthPucker).to.be.closeTo(0.2, 1e-9);
  });

  it("leaves out a target at rest", () => {
    expect(weightsAt(TRACK, 0)).to.eql({ jawOpen: 0.2 });
  });

  it("holds the last frame until it is over, and is at rest before the first and after the last", () => {
    expect(weightsAt(TRACK, 0.55).jawOpen).to.be.closeTo(0.2, 1e-9);
    expect(weightsAt(TRACK, 0.6)).to.eql({});
    expect(weightsAt(TRACK, -0.1)).to.eql({});
  });
});
