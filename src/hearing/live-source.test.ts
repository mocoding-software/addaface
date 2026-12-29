// @vitest-environment jsdom
import { connectLive } from "./live-source.ts";

/** A node of a context that notes what it is connected to, and what it is made of. */
type Source = {
  readonly of: unknown;
  readonly asked: Array<unknown>;
  connect(to: unknown): void;
  disconnect(from: unknown): void;
};

/** What hears the sound, and where a routed element's sound goes on to. */
const HEARER = { name: "hearer" } as unknown as AudioNode;
const SPEAKERS = { name: "speakers" };

describe("connectLive", () => {
  let sources: Array<Source>;
  let context: AudioContext;

  /**
   * Makes a stream with sound in it, or with none yet.
   *
   * @param tracks - How many audio tracks it has.
   * @returns The stream.
   */
  const stream = (tracks: number = 1): MediaStream => ({ getAudioTracks: () => Array.from({ length: tracks }) }) as unknown as MediaStream;

  /**
   * Makes an element that plays a stream it was given, or a file of its own.
   *
   * @param playing - What it plays, and how its sound is read.
   * @returns The element.
   */
  const element = (playing: { srcObject?: MediaStream; captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream; }): HTMLMediaElement => Object.assign(document.createElement("audio"), { srcObject: null, ...playing });

  beforeEach(() => {
    sources = [];

    const source = (of: unknown): Source => {
      const asked: Array<unknown> = [];
      const made = { of, asked, connect: (to: unknown) => void asked.push(["connect", to]), disconnect: (from: unknown) => void asked.push(["disconnect", from]) };

      sources.push(made);

      return made;
    };

    context = { destination: SPEAKERS, createMediaStreamSource: source, createMediaElementSource: source } as unknown as AudioContext;
  });

  it("connects a stream as it is, and disconnects it", () => {
    const call = stream();
    const disconnect = connectLive(context, call, HEARER);

    expect(sources.map(({ of, asked }) => [of, asked])).to.eql([[call, [["connect", HEARER]]]]);

    disconnect();
    expect(sources[0]?.asked).to.eql([["connect", HEARER], ["disconnect", HEARER]]);
  });

  it("connects an element by the stream it was given", () => {
    const call = stream();

    connectLive(context, element({ srcObject: call }), HEARER);

    expect(sources.map(({ of }) => of)).to.eql([call]);
  });

  for (const capture of ["captureStream", "mozCaptureStream"] as const) {
    it(`connects an element that plays a file by a stream captured of it, as ${capture} answers one`, () => {
      const captured = stream();

      connectLive(context, element({ [capture]: () => captured }), HEARER);

      expect(sources.map(({ of }) => of)).to.eql([captured]);
    });
  }

  it("captures an element that plays a file anew each time it starts playing — a capture falls silent once it seeks or loops —, the one before disconnected", () => {
    const captures = [stream(), stream()];
    const playing = element({ captureStream: () => captures.shift() ?? stream(0) });
    const [first, next] = captures;

    connectLive(context, playing, HEARER);
    playing.dispatchEvent(new Event("playing"));
    playing.dispatchEvent(new Event("playing"));

    expect(sources.map(({ of, asked }) => [of, asked.length])).to.eql([[first, 2], [next, 1]]);
  });

  it("waits for an element given a stream with no sound yet, connects it as it starts playing, and again only as it is given another", () => {
    const [first, next] = [stream(), stream()];
    const playing = element({ srcObject: stream(0) });
    const disconnect = connectLive(context, playing, HEARER);

    expect(sources).to.eql([]);

    Object.assign(playing, { srcObject: first });
    for (const _ of [1, 2]) playing.dispatchEvent(new Event("playing"));
    expect(sources.map(({ of }) => of)).to.eql([first]);

    Object.assign(playing, { srcObject: next });
    playing.dispatchEvent(new Event("playing"));
    expect(sources.map(({ of, asked }) => [of, asked.length])).to.eql([[first, 2], [next, 1]]);

    disconnect();
    Object.assign(playing, { srcObject: stream() });
    playing.dispatchEvent(new Event("playing"));
    expect(sources.map(({ asked }) => asked.length)).to.eql([2, 2]);
  });

  it("routes an element no stream can be captured of through the context, on to the speakers, once however often it is connected", () => {
    const playing = element({});
    const disconnect = connectLive(context, playing, HEARER);

    disconnect();
    connectLive(context, playing, HEARER);

    expect(sources.map(({ of }) => of)).to.eql([playing]);
    expect(sources[0]?.asked).to.eql([["connect", SPEAKERS], ["connect", HEARER], ["disconnect", HEARER], ["connect", HEARER]]);
  });
});
