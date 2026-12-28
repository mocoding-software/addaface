import { weightsAt } from "../player/track.ts";
import { type HeardViseme, visemeTrack } from "./viseme-track.ts";

/** An open vowel, a shut p after it, and silence. */
const HEARD: ReadonlyArray<HeardViseme> = [
  { at: 0.1, name: "viseme_aa" },
  { at: 0.5, name: "viseme_PP" },
  { at: 0.8 },
];

describe("visemeTrack", () => {
  it("opens to a viseme's height a tenth of a second after it is heard, and shuts as fast on silence", () => {
    const track = visemeTrack(HEARD, 1);

    expect(weightsAt(track, 0.05)).to.eql({});
    expect(weightsAt(track, 0.3).viseme_aa).to.be.closeTo(0.65, 1e-9);
    expect(weightsAt(track, 0.7)).to.have.all.keys("viseme_PP");
    expect(weightsAt(track, 0.7).viseme_PP).to.be.closeTo(0.75, 1e-9);
    expect(weightsAt(track, 0.95)).to.eql({});
  });

  it("crosses from one viseme to the next", () => {
    const { viseme_aa: falling, viseme_PP: rising } = weightsAt(visemeTrack(HEARD, 1), 0.54);

    expect(falling).to.be.within(0.1, 0.6);
    expect(rising).to.be.within(0.1, 0.7);
  });

  it("passes over a viseme that comes before the one shown was seen", () => {
    const track = visemeTrack([{ at: 0.1, name: "viseme_aa" }, { at: 0.15, name: "viseme_FF" }, { at: 0.24, name: "viseme_E" }], 0.5);

    expect(track.frames.some((frame) => (frame[track.names.indexOf("viseme_FF")] ?? 0) > 0)).to.equal(false);
    expect(weightsAt(track, 0.45)).to.have.all.keys("viseme_E");
  });

  it("lasts as long as the clip, still when nothing was heard", () => {
    const { fps, frames } = visemeTrack([], 2);

    expect(frames.length / fps).to.be.closeTo(2, 0.02);
    expect(frames.flat().every((weight) => weight === 0)).to.equal(true);
  });
});
