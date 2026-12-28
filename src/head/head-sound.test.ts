// @vitest-environment jsdom
import { settled } from "../../test/support/drawn.ts";
import { openPage, type Page } from "../../test/support/page-context.ts";
import type { Mock } from "vitest";

import type { PortraitTrack, TrackMaker } from "../player/track.ts";
import { HeadSound } from "./head-sound.ts";

/** A jaw that opens over a second, short enough to be left as it is. */
const TRACK: PortraitTrack = { fps: 1, names: ["jawOpen"], frames: [[0], [1], [1]] };

/** Waits until what was heard is heard, and what was held for it is let go. */
const heard = settled;

describe("HeadSound", () => {
  let page: Page;
  let turns: Array<string>;
  let sound: HeadSound;
  let maker: Mock<TrackMaker>;

  beforeEach(() => {
    page = openPage();
    turns = [];
    maker = vi.fn<TrackMaker>().mockResolvedValue(TRACK);
    sound = new HeadSound(() => void turns.push("turn"));
  });

  it("plays the sound of an address, and answers the weights of its track at the sound's own time", async () => {
    await sound.play("https://example.com/plain.mp3", maker);
    await heard();
    sound.element.currentTime = 0.5;

    expect(sound.speaking).to.equal(true);
    expect(sound.element.src).to.equal("https://example.com/plain.mp3");
    expect(maker).toHaveBeenCalledExactlyOnceWith("https://example.com/plain.mp3");
    expect(sound.weights()).to.eql({ jawOpen: 0.5 });
  });

  it("follows the caller's own track, nothing made of the sound", async () => {
    await sound.play("https://example.com/hello.mp3", TRACK);
    await heard();
    sound.element.currentTime = 1;

    expect(sound.weights()).to.eql({ jawOpen: 1 });
    expect(maker).not.toHaveBeenCalled();
  });

  it("hands a maker the file it plays, and the bytes it is given as a file", async () => {
    const file = new Blob(["RIFF"]);

    await sound.play(file, maker);
    await sound.play(new Uint8Array([82, 73, 70, 70]).buffer, maker);

    expect(maker.mock.calls[0]).to.eql([file]);
    expect(maker.mock.calls[1]?.[0]).to.be.an.instanceOf(Blob);
  });

  it("refuses a clip with no track, playing nothing, and says where one is made", async () => {
    await expect(sound.play("https://example.com/bare.mp3", undefined as unknown as PortraitTrack)).rejects.toThrow(/needs a track.*heardTrack/u);
    expect(sound.speaking).to.equal(false);
    expect(sound.element.getAttribute("src")).to.equal(null);
  });

  it("takes bytes for what they are as they are said: the same ones filled anew are heard anew", async () => {
    const { buffer } = new Uint8Array([82, 73, 70, 70]);
    let hearings = 0;

    maker.mockImplementation(async () => await Promise.resolve({ ...TRACK, fps: hearings += 1 }));
    await sound.play(buffer, maker);
    await sound.play(buffer, maker);
    await heard();

    expect(hearings).to.equal(2);
  });

  for (const [kind, audio] of [["a file", new Blob(["RIFF"])], ["bytes", new Uint8Array([82, 73, 70, 70]).buffer]] as const) {
    it(`plays ${kind} from an address of their own, let go of with the next sound`, async () => {
      await sound.play(audio, maker);
      await heard();

      const { src } = sound.element;

      expect([...page.held]).to.eql([src]);

      await sound.play("https://example.com/next.mp3", maker);

      expect([...page.held]).to.eql([]);
    });
  }

  it("asks nothing of the face once stopped, and says it turned", async () => {
    await sound.play("https://example.com/stopped.mp3", maker);
    await heard();
    turns.splice(0);
    sound.stop();

    expect(sound.speaking).to.equal(false);
    expect(sound.weights()).to.equal(undefined);
    expect(turns).to.have.lengthOf(1);
  });

  it("rejects a sound the browser refuses", async () => {
    page.refuseSound(true);

    await expect(sound.play("https://example.com/refused.mp3", maker)).rejects.toThrow("the visitor has not acted");
    expect(sound.speaking).to.equal(false);
  });

  it("takes a sound stopped, or another in its place, before it starts for what was asked of it, not for a failure", async () => {
    const stopped = sound.play("https://example.com/hello.mp3", maker);

    sound.stop();
    await expect(stopped).resolves.toBeUndefined();
    expect([sound.speaking, turns.length]).to.eql([false, 1]);

    const replaced = sound.play("https://example.com/hello.mp3", maker);

    await sound.play("https://example.com/next.mp3", maker);
    await expect(replaced).resolves.toBeUndefined();
    expect([sound.speaking, sound.element.src]).to.eql([true, "https://example.com/next.mp3"]);

    const gone = sound.play("https://example.com/hello.mp3", maker);

    sound.dispose();
    await expect(gone).resolves.toBeUndefined();
  });

  it("drops the track of a sound another has taken the place of", async () => {
    const late = Promise.withResolvers<PortraitTrack>();

    maker.mockImplementation(async (audio) => (audio === "https://example.com/first.mp3" ? await late.promise : TRACK));
    await sound.play("https://example.com/first.mp3", maker);
    await sound.play("https://example.com/second.mp3", maker);
    late.resolve({ fps: 1, names: ["browInnerUp"], frames: [[1], [1]] });
    await heard();
    sound.element.currentTime = 1;

    expect(sound.weights()).to.eql({ jawOpen: 1 });
  });

  it("plays on with the mouth shut when no track can be had, and says why in the console", async () => {
    const complaints = vi.spyOn(console, "error").mockImplementation(() => undefined);

    maker.mockImplementation(async () => await Promise.reject(new Error("Could not load it")));

    try {
      await sound.play("https://example.com/unheard.mp3", maker);
      await heard();

      expect(complaints).toHaveBeenCalledTimes(1);
    } finally {
      complaints.mockRestore();
    }

    expect(sound.speaking).to.equal(true);
    expect(sound.weights()).to.equal(undefined);
  });

  it("says nothing in the console of a track that cannot be had once another sound has taken its place", async () => {
    const complaints = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const late = Promise.withResolvers<PortraitTrack>();

    maker.mockImplementation(async (audio) => (audio === "https://example.com/lost.mp3" ? await late.promise : TRACK));

    try {
      await sound.play("https://example.com/lost.mp3", maker);
      await sound.play("https://example.com/found.mp3", maker);
      late.reject(new Error("Could not load it"));
      await heard();

      expect(complaints).not.toHaveBeenCalled();
    } finally {
      complaints.mockRestore();
    }
  });

  it("falls silent and lets go of its bytes as it goes", async () => {
    await sound.play(new Blob(["RIFF"]), maker);
    await heard();
    turns.splice(0);
    sound.dispose();

    expect(sound.speaking).to.equal(false);
    expect([...page.held]).to.eql([]);
    expect(turns).to.eql([]);
  });
});
