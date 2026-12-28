import type { LiveSound } from "../player/voice.ts";
import { connectLive } from "./live-source.ts";

/** What stands in for HeadAudio's node: what it was asked, and what tells its weights. */
type Node = {
  readonly asked: Array<unknown>;
  onvalue: ((name: string, value: number) => void) | null;
};

const made = vi.hoisted(() => ({ nodes: [] as Array<Node>, contexts: [] as Array<{ state: string; modules: Array<string>; resumed: number; }>, refused: false }));

vi.mock("./live-source.ts", () => ({ connectLive: vi.fn() }));
vi.mock("./model.ts", () => ({ MODEL_URL: "https://cdn.example.com/model.bin" }));
vi.mock("@met4citizen/headaudio/modules/headaudio.mjs", () => ({
  HeadAudio: class {
    readonly asked: Array<unknown> = [];
    onvalue: Node["onvalue"] = null;

    constructor(context: unknown) {
      this.asked.push(["made in", context]);
      made.nodes.push(this);
    }

    async loadModel(url: string): Promise<void> {
      await Promise.resolve(this.asked.push(["model", url]));
    }

    update(milliseconds: number): void {
      this.asked.push(["update", milliseconds]);
    }

    stop(): void {
      this.asked.push("stop");
    }
  },
}));

/** A call's stream, as far as the hearing reads it: not at all. */
const STREAM = { id: "call" } as unknown as LiveSound;

describe("heardVoice", () => {
  let heardVoice: typeof import("./heard-voice.ts").heardVoice;
  let disconnected: number;
  let now: number;

  beforeEach(async () => {
    made.nodes.length = 0;
    made.contexts.length = 0;
    made.refused = false;
    disconnected = 0;
    now = 1000;
    vi.resetModules();
    vi.mocked(connectLive).mockReset().mockReturnValue(() => void (disconnected += 1));
    vi.stubGlobal("performance", { now: () => now });
    vi.stubGlobal("AudioContext", class {
      state: string = "suspended";
      readonly modules: Array<string> = [];
      resumed: number = 0;
      readonly audioWorklet = {
        addModule: async (url: string): Promise<void> => {
          if (made.refused) throw new Error("Could not load the worklet");

          await Promise.resolve(this.modules.push(url));
        },
      };

      constructor() {
        made.contexts.push(this);
      }

      async resume(): Promise<void> {
        this.resumed += 1;
        await Promise.reject(new Error("no press yet"));
      }
    });
    ({ heardVoice } = await import("./heard-voice.ts"));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hears a sound in the page's one context, its worklet registered once, the model loaded and the sound connected, and starts the context where it stands", async () => {
    await heardVoice(STREAM);
    await heardVoice(STREAM);

    expect(made.contexts).to.have.lengthOf(1);
    expect(made.contexts[0]?.modules).to.have.lengthOf(1);
    expect(made.contexts[0]?.modules[0]).to.match(/headworklet\.min\.mjs$/u);
    expect(made.contexts[0]?.resumed).to.equal(2);
    expect(made.nodes[0]?.asked).to.eql([["made in", made.contexts[0]], ["model", "https://cdn.example.com/model.bin"]]);
    expect(vi.mocked(connectLive).mock.calls[0]).to.eql([made.contexts[0], STREAM, made.nodes[0]]);
  });

  it("leaves a context that runs as it is", async () => {
    await heardVoice(STREAM);
    Object.assign(made.contexts[0] ?? {}, { state: "running" });
    await heardVoice(STREAM);

    expect(made.contexts[0]?.resumed).to.equal(1);
  });

  it("answers the visemes told since, each read moving them on by the time passed, and none in silence", async () => {
    const { voice } = await heardVoice(STREAM);
    const [node] = made.nodes;

    expect(voice()).to.equal(undefined);

    node?.onvalue?.("viseme_aa", 0.4);
    node?.onvalue?.("viseme_PP", 0.0005);
    now += 16;
    expect(voice()).to.eql({ viseme_aa: 0.4 });

    node?.onvalue?.("viseme_aa", 0);
    expect(voice()).to.equal(undefined);
    expect(node?.asked.slice(2)).to.eql([["update", 0], ["update", 16], ["update", 0]]);
  });

  it("ends the hearing: the sound disconnected, the node stopped and told of nothing more", async () => {
    const { close } = await heardVoice(STREAM);

    close();

    expect(disconnected).to.equal(1);
    expect(made.nodes[0]?.asked.at(-1)).to.equal("stop");
    expect(made.nodes[0]?.onvalue).to.equal(null);
  });

  it("rejects where the worklet cannot be loaded, and makes a context again the next time", async () => {
    made.refused = true;
    await expect(heardVoice(STREAM)).rejects.toThrow("Could not load the worklet");

    made.refused = false;
    await heardVoice(STREAM);
    expect(made.contexts).to.have.lengthOf(2);
  });
});
