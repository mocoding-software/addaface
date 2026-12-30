import { FaceReel, morphShare, type ReelPace } from "./face-reel.ts";
import type { PortraitAddresses } from "../player/portrait-files.ts";

/** What a test of a reel is handed. */
type ReelState = {
  reel: FaceReel<string>;
  opened: ReadonlyArray<string>;
  shown: ReadonlyArray<[face: string, share: number]>;
  turns: ReadonlyArray<number>;
  played: { pace: ReelPace; };
  over: AbortController;
};

const PACE: ReelPace = { hold: 3, morph: 1 };

/**
 * Swaps `console.warn` for a list of what it is told, until the mocks are restored.
 *
 * @returns `warned`, which answers what it was told as one string.
 */
function silencedWarnings(): () => string {
  const lines: Array<string> = [];

  vi.spyOn(console, "warn").mockImplementation((...told: ReadonlyArray<unknown>) => void lines.push(told.map(String).join(" ")));

  return () => lines.join("\n");
}

/**
 * Names a face's files.
 *
 * @param name - The face's name.
 * @returns Its files.
 */
function filesOf(name: string): PortraitAddresses {
  return { head: `${name}.glb`, painting: `${name}.webp` };
}

/**
 * A reel over a stage that writes down what it is asked for: a face opened is its head's file.
 *
 * @param names - The faces.
 * @param missing - The heads that cannot be had.
 * @returns The reel, what it did, its pace to change, and its end.
 */
function reelOver(names: ReadonlyArray<string>, missing: ReadonlyArray<string> = []): ReelState {
  const opened: Array<string> = [];
  const shown: Array<[face: string, share: number]> = [];
  const turns: Array<number> = [];
  const played = { pace: PACE };
  const over = new AbortController();
  const stage = {
    open: async ({ head }: PortraitAddresses): Promise<string> => {
      opened.push(head);
      await nextTask();

      if (missing.includes(head)) throw new Error(`Could not load ${head}`);

      return head;
    },
    morph: (face: string, share: number): void => void shown.push([face, share]),
  };
  const reel = new FaceReel(stage, { faces: names.map(filesOf), pace: () => played.pace, onTurn: (index) => void turns.push(index), gone: over.signal });

  return { reel, opened, shown, turns, played, over };
}

/** Lets what waits for a task have it. */
async function nextTask(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve);
  });
}

/** Lets every face under way be opened. */
async function settled(): Promise<void> {
  for (let task = 0; task < 5; task++) await nextTask();
}

describe("morphShare", () => {
  it("is none while the face is held and whole once the morph is over, slow at either end", () => {
    expect([0, 2.9, 3].map((seconds) => morphShare(seconds, PACE))).to.eql([0, 0, 0]);
    expect(morphShare(3.1, PACE)).to.be.within(0.01, 0.05);
    expect(morphShare(3.5, PACE)).to.be.closeTo(0.5, 1e-9);
    expect([4, 9].map((seconds) => morphShare(seconds, PACE))).to.eql([1, 1]);
  });

  it("is whole at once when a morph takes no time", () => {
    expect([2.9, 3].map((seconds) => morphShare(seconds, { hold: 3, morph: 0 }))).to.eql([0, 1]);
  });
});

describe("FaceReel", () => {
  it("holds each face, morphs into the next, and comes round to the first", async () => {
    const { reel, shown, turns } = reelOver(["colin", "ruth", "dan"]);

    for (let turn = 0; turn < 3; turn++) {
      await settled();
      reel.step(3);
      reel.step(0.5);
      reel.step(0.5);
    }

    expect(turns).to.eql([1, 2, 0]);
    expect(shown).to.eql([
      ["ruth.glb", 0.5],
      ["ruth.glb", 1],
      ["dan.glb", 0.5],
      ["dan.glb", 1],
      ["colin.glb", 0.5],
      ["colin.glb", 1],
    ]);
  });

  it("tells the face shown and whether it stands as itself", async () => {
    const { reel } = reelOver(["colin", "ruth", "dan"]);

    await settled();
    expect([reel.index, reel.settled, reel.alone]).to.eql([0, true, false]);
    reel.step(3.5);
    expect([reel.index, reel.settled]).to.eql([1, false]);
    reel.step(1);
    expect([reel.index, reel.settled]).to.eql([1, true]);
  });

  it("opens the next face alone, and the one after it once that has settled", async () => {
    const { reel, opened } = reelOver(["colin", "ruth", "dan"]);

    await settled();
    reel.step(3.5);
    expect(opened).to.eql(["ruth.glb"]);
    reel.step(1);
    expect(opened).to.eql(["ruth.glb", "dan.glb"]);
  });

  it("holds a face for as long as the next is not there, and morphs from its start once it is", async () => {
    const { reel, shown } = reelOver(["colin", "ruth", "dan"]);

    reel.step(60);
    expect(shown).to.eql([]);
    await settled();
    reel.step(0.5);
    expect(shown).to.eql([["ruth.glb", 0.5]]);
  });

  it("cuts where a morph takes no time, one under way included", async () => {
    const { reel, shown, played } = reelOver(["colin", "ruth", "dan"]);

    await settled();
    reel.step(3.5);
    played.pace = { ...PACE, morph: 0 };
    reel.step(0);
    await settled();
    reel.step(3);
    expect(shown).to.eql([["ruth.glb", 0.5], ["ruth.glb", 1], ["dan.glb", 1]]);
  });
});

describe("FaceReel over faces that are missing", () => {
  let warned: () => string;

  beforeEach(() => {
    warned = silencedWarnings();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("passes one over, saying why, and tries it again a round later", async () => {
    const { reel, turns, opened } = reelOver(["colin", "ruth", "dan"], ["ruth.glb"]);

    await settled();
    reel.step(4);
    await settled();
    reel.step(4);
    expect(turns).to.eql([2, 0]);
    expect(opened).to.eql(["ruth.glb", "dan.glb", "colin.glb", "ruth.glb"]);
    expect(warned()).to.match(/Could not load ruth\.glb/u);
  });

  it("stays where it is when no other can be had", async () => {
    const { reel, turns, opened } = reelOver(["colin", "ruth", "dan"], ["ruth.glb", "dan.glb"]);

    await settled();
    reel.step(60);
    expect([turns, reel.alone]).to.eql([[], true]);
    expect(opened).to.eql(["ruth.glb", "dan.glb"]);
  });
});

describe("FaceReel with nothing to turn to", () => {
  it("never turns over one face", async () => {
    const { reel, opened, turns } = reelOver(["colin"]);

    await settled();
    reel.step(60);
    expect([opened, turns, reel.alone]).to.eql([[], [], true]);
  });

  it("opens no further face once it is over", async () => {
    const { opened, over } = reelOver(["colin", "ruth", "dan"], ["ruth.glb"]);

    over.abort();
    await settled();
    expect(opened).to.eql(["ruth.glb"]);
  });
});
