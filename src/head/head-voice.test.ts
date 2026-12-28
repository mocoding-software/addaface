import type { HeardVoice, LiveSound, VoiceMaker } from "../player/voice.ts";
import { HeadVoice } from "./head-voice.ts";

/** A stream, as far as a voice that hands it on reads it: not at all. */
const STREAM = { id: "call" } as unknown as LiveSound;

describe("HeadVoice", () => {
  let turns: number;
  let closed: Array<string>;
  let voice: HeadVoice;

  /**
   * Makes a hearer that answers a jaw wide open, and notes its hearing closed.
   *
   * @param name - What the hearing is noted as.
   * @returns The hearer.
   */
  const hearer = (name: string): VoiceMaker => async () => await Promise.resolve({ voice: () => ({ jawOpen: 1 }), close: () => void closed.push(name) });

  beforeEach(() => {
    turns = 0;
    closed = [];
    voice = new HeadVoice(() => void (turns += 1));
  });

  it("follows nothing at first", () => {
    expect([voice.following, voice.weights()]).to.eql([false, undefined]);
  });

  it("follows a function of the page's own, read anew each time, with no hearer", async () => {
    let said: Record<string, number> | undefined = undefined;

    await voice.follow(() => said, undefined);
    expect([voice.following, voice.weights(), turns]).to.eql([true, undefined, 1]);

    said = { jawOpen: 0.5 };
    expect(voice.weights()).to.eql({ jawOpen: 0.5 });
  });

  it("follows a sound as it plays by what its hearer hears in it, the sound handed on as it is", async () => {
    const heard = vi.fn(hearer("call"));

    await voice.follow(STREAM, heard);

    expect(heard).toHaveBeenCalledExactlyOnceWith(STREAM);
    expect([voice.following, voice.weights()]).to.eql([true, { jawOpen: 1 }]);
  });

  it("refuses a sound with no hearer, the voice before still followed, and says where one is had", async () => {
    await voice.follow(STREAM, hearer("kept"));

    await expect(voice.follow(STREAM, undefined)).rejects.toThrow(/needs a hearer.*heardVoice.*embed-light\.js/u);
    expect([voice.following, closed]).to.eql([true, []]);
  });

  it("closes the hearing before as another voice takes its place, and as it is let go", async () => {
    await voice.follow(STREAM, hearer("first"));
    await voice.follow(STREAM, hearer("second"));
    expect(closed).to.eql(["first"]);

    voice.release();
    voice.release();
    expect([closed, voice.following, voice.weights(), turns]).to.eql([["first", "second"], false, undefined, 4]);
  });

  it("closes a hearing that is there only after another voice took its place, or after it was let go", async () => {
    const late = Promise.withResolvers<HeardVoice>();
    const first = voice.follow(STREAM, async () => await late.promise);

    await voice.follow(() => ({ jawOpen: 0.2 }), undefined);
    late.resolve({ voice: () => ({ jawOpen: 1 }), close: () => void closed.push("late") });
    await first;
    expect([closed, voice.weights()]).to.eql([["late"], { jawOpen: 0.2 }]);

    const gone = voice.follow(STREAM, hearer("gone"));

    voice.release();
    await gone;
    expect([closed, voice.following]).to.eql([["late", "gone"], false]);
  });

  it("rejects as its hearer does, following nothing", async () => {
    await expect(voice.follow(STREAM, async () => await Promise.reject(new Error("No sound in it")))).rejects.toThrow("No sound in it");
    expect(voice.following).to.equal(false);
  });
});
