import { PATIENCE_SECONDS, Recital, type RecitalReel, type RecitalVoice } from "./recital.ts";

/** What a test of a recital is handed. */
type RecitalState = {
  recital: Recital;
  reel: ScriptedReel;
  voice: ScriptedVoice;
  speaking: ReadonlyArray<boolean>;
  failures: ReadonlyArray<unknown>;
  pass: (seconds: number) => Promise<void>;
};

/** How many steps of a second a morph takes here. */
const MORPH_STEPS = 2;

/** How long a face with nothing to say is held here, in seconds. */
const HOLD_SECONDS = 3;

/** Faces in turn: the one shown, whether the next is there, and a morph of {@link MORPH_STEPS} steps. */
class ScriptedReel implements RecitalReel {
  index = 0;
  alone = false;
  there = true;
  protected readonly count: number;
  protected morphed = 0;

  constructor(count: number) {
    this.count = count;
  }

  get settled(): boolean {
    return this.morphed === 0;
  }

  step(): void {
    if (!this.there || this.alone) return;
    if (this.morphed === 0) this.index = (this.index + 1) % this.count;

    this.morphed = (this.morphed + 1) % MORPH_STEPS;
  }
}

/** A voice that writes down what it is asked for, by the face shown. */
class ScriptedVoice implements RecitalVoice {
  readonly said: Array<string> = [];
  silent: ReadonlySet<number> = new Set();
  there = true;
  refusal: Error | undefined = undefined;
  protected readonly reel: ScriptedReel;

  constructor(reel: ScriptedReel) {
    this.reel = reel;
  }

  readonly has = (): boolean => !this.silent.has(this.reel.index);
  readonly ready = (): boolean => this.there;
  readonly unlock = async (): Promise<void> => await this.told("unlock");
  readonly play = async (): Promise<void> => await this.told(`play ${this.reel.index}`);
  readonly resume = async (): Promise<void> => await this.told(`resume ${this.reel.index}`);
  readonly pause = (): void => void this.said.push("pause");

  protected async told(what: string): Promise<void> {
    this.said.push(what);
    await Promise.resolve();

    if (this.refusal !== undefined) throw this.refusal;
  }
}

/**
 * A recital of three faces that somebody sees.
 *
 * @returns It, what it plays on, what it told, and `pass`, which lets seconds pass a step at a time.
 */
function recitalOfThree(): RecitalState {
  const reel = new ScriptedReel(3);
  const voice = new ScriptedVoice(reel);
  const speaking: Array<boolean> = [];
  const failures: Array<unknown> = [];
  const recital = new Recital(voice, { hold: () => HOLD_SECONDS, onSpeaking: (is) => void speaking.push(is), onFailure: (error) => void failures.push(error) });

  recital.look(true);

  return {
    recital,
    reel,
    voice,
    speaking,
    failures,
    pass: async (seconds) => {
      for (let second = 0; second < seconds; second++) {
        recital.step(1, reel);
        await Promise.resolve();
      }
    },
  };
}

/**
 * An error of the browser's, by its name.
 *
 * @param name - The name.
 * @returns The error.
 */
function refusal(name: string): Error {
  return new DOMException("No sound.", name);
}

/**
 * Awaits a press the browser refuses.
 *
 * @param press - The press.
 * @returns The name of what it rejects with; none when it does not.
 */
async function nameOfRefusal(press: Promise<void>): Promise<string | undefined> {
  try {
    await press;
  } catch (error) {
    return (error as Error).name;
  }

  return undefined;
}

describe("Recital", () => {
  it("turns to no face and says nothing until it is asked", async () => {
    const { recital, reel, voice, pass } = recitalOfThree();

    await pass(60);
    expect([reel.index, voice.said, recital.active]).to.eql([0, [], false]);
  });

  it("says each face's line in turn, the first one's inside the press, and rests on the first again", async () => {
    const { recital, reel, voice, speaking, pass } = recitalOfThree();

    void recital.speak();
    expect(voice.said).to.eql(["play 0"]);

    for (const next of [1, 2]) {
      await pass(60);
      expect(reel.index).to.equal(next - 1);
      recital.said();
      await pass(MORPH_STEPS);
      expect(voice.said).to.have.length(next);
      await pass(1);
    }

    recital.said();
    await pass(60);
    expect(voice.said).to.eql(["play 0", "play 1", "play 2"]);
    expect([reel.index, reel.settled, recital.active]).to.eql([0, true, false]);
    expect(speaking).to.eql([true, false]);
  });

  it("no longer speaks as soon as it turns back to the first face, which a press then has say its line", async () => {
    const { recital, reel, voice, speaking, pass } = recitalOfThree();

    reel.index = 2;
    void recital.speak();
    recital.said();
    await pass(1);
    expect([reel.index, reel.settled]).to.eql([0, false]);
    expect(speaking).to.eql([true, false]);
    void recital.speak();
    expect(voice.said).to.eql(["play 2"]);
    await pass(2);
    expect(voice.said).to.eql(["play 2", "play 0"]);
  });

  it("falls silent when stopped, rests on the face shown, and goes on from it when asked again", async () => {
    const { recital, reel, voice, pass } = recitalOfThree();

    void recital.speak();
    recital.said();
    await pass(MORPH_STEPS + 1);
    recital.stop();
    expect(voice.said).to.eql(["play 0", "play 1", "pause"]);
    await pass(60);
    expect([reel.index, recital.active]).to.eql([1, false]);
    void recital.speak();
    expect(voice.said.at(-1)).to.equal("play 1");
  });

  it("finishes the morph it is stopped in, and says nothing after it", async () => {
    const { recital, reel, voice, pass } = recitalOfThree();

    void recital.speak();
    recital.said();
    await pass(1);
    recital.stop();
    expect(recital.active).to.equal(true);
    await pass(60);
    expect([reel.index, reel.settled, recital.active]).to.eql([1, true, false]);
    expect(voice.said).to.eql(["play 0", "pause"]);
  });

  it("goes on as it was when asked while it speaks", async () => {
    const { recital, voice } = recitalOfThree();

    void recital.speak();
    await recital.speak();
    expect(voice.said).to.eql(["play 0"]);
  });
});

describe("Recital that has to wait", () => {
  it("waits for a next face that is not there yet, rather than passing it over", async () => {
    const { recital, reel, voice, pass } = recitalOfThree();

    reel.there = false;
    void recital.speak();
    recital.said();
    await pass(PATIENCE_SECONDS - 1);
    expect(reel.index).to.equal(0);
    reel.there = true;
    await pass(MORPH_STEPS + 1);
    expect(voice.said).to.eql(["play 0", "play 1"]);
  });

  it("rests where it is once its patience is over", async () => {
    const { recital, reel, speaking, pass } = recitalOfThree();

    reel.there = false;
    void recital.speak();
    recital.said();
    await pass(PATIENCE_SECONDS + 1);
    expect([reel.index, recital.active]).to.eql([0, false]);
    expect(speaking).to.eql([true, false]);
  });

  it("rests at once when no other face can be had", async () => {
    const { recital, reel, pass } = recitalOfThree();

    reel.alone = true;
    void recital.speak();
    recital.said();
    await pass(1);
    expect(recital.active).to.equal(false);
  });

  it("has the press allow the sound of a line whose track is not there, and says it once it is", async () => {
    const { recital, voice, pass } = recitalOfThree();

    voice.there = false;
    await recital.speak();
    await pass(2);
    expect(voice.said).to.eql(["unlock"]);
    voice.there = true;
    await pass(1);
    expect(voice.said).to.eql(["unlock", "play 0"]);
  });

  it("says a line without its track once its patience is over", async () => {
    const { recital, voice, pass } = recitalOfThree();

    voice.there = false;
    await recital.speak();
    await pass(PATIENCE_SECONDS + 1);
    expect(voice.said).to.eql(["unlock", "play 0"]);
  });
});

describe("Recital nobody sees", () => {
  it("holds its line and goes on with it once seen", async () => {
    const { recital, reel, voice, pass } = recitalOfThree();

    void recital.speak();
    recital.look(false);
    recital.silenced();
    await pass(60);
    recital.look(true);
    recital.look(true);
    expect(voice.said).to.eql(["play 0", "pause", "resume 0"]);
    expect([reel.index, recital.active]).to.eql([0, true]);
  });

  it("neither turns nor begins a line", async () => {
    const { recital, reel, voice, pass } = recitalOfThree();

    void recital.speak();
    recital.said();
    recital.look(false);
    await pass(60);
    expect(reel.index).to.equal(0);
    recital.look(true);
    await pass(MORPH_STEPS + 1);
    expect(voice.said).to.eql(["play 0", "play 1"]);
  });
});

describe("Recital with a line that is not heard", () => {
  it("holds a face with nothing to say, then goes on", async () => {
    const { recital, reel, voice, pass } = recitalOfThree();

    voice.silent = new Set([0]);
    void recital.speak();
    recital.look(false);
    recital.look(true);
    await pass(HOLD_SECONDS);
    expect(reel.index).to.equal(0);
    await pass(MORPH_STEPS + 1);
    expect(voice.said).to.eql(["play 1"]);
  });

  it("holds a face whose line cannot be played the same way, and says why", async () => {
    const { recital, reel, voice, failures, pass } = recitalOfThree();

    voice.refusal = refusal("NotSupportedError");
    await recital.speak();
    expect(failures).to.eql([voice.refusal]);
    voice.refusal = undefined;
    await pass(HOLD_SECONDS + 1);
    expect(reel.index).to.equal(1);
  });

  it("rejects the press the browser refuses, and rests", async () => {
    const { recital, voice } = recitalOfThree();

    voice.refusal = refusal("NotAllowedError");
    expect(await nameOfRefusal(recital.speak())).to.equal("NotAllowedError");
    expect(recital.active).to.equal(false);
    voice.there = false;
    expect(await nameOfRefusal(recital.speak())).to.equal("NotAllowedError");
    expect(recital.active).to.equal(false);
  });

  it("rests when the browser refuses a later line, and says why", async () => {
    const { recital, voice, failures, pass } = recitalOfThree();

    await recital.speak();
    recital.said();
    voice.refusal = refusal("NotAllowedError");
    await pass(MORPH_STEPS + 4);
    expect([failures, recital.active]).to.eql([[voice.refusal], false]);
  });

  it("says nothing of a line stopped before it is heard", async () => {
    const { recital, voice, failures, pass } = recitalOfThree();

    await recital.speak();
    recital.said();
    voice.refusal = refusal("AbortError");
    await pass(MORPH_STEPS + 4);
    expect(failures).to.eql([]);
  });

  it("stops when something else silences its line", async () => {
    const { recital, speaking } = recitalOfThree();

    await recital.speak();
    recital.silenced();
    expect([recital.active, speaking]).to.eql([false, [true, false]]);
  });
});

describe("Recital that is over", () => {
  it("falls silent in the middle of a morph and is asked in vain", async () => {
    const { recital, voice, pass } = recitalOfThree();

    void recital.speak();
    recital.said();
    await pass(1);
    recital.end();
    await recital.speak();
    expect([recital.active, voice.said]).to.eql([false, ["play 0", "pause"]]);
  });
});
