/** What HeadAudio's processor hears, as it reports it: the parts this package reads. */
declare module "@met4citizen/headaudio/modules/processor.mjs" {
  import type { VisemePrototype } from "@met4citizen/headaudio/modules/training.mjs";

  /** One thing heard, its time in seconds of the samples: a viseme by its number, or the voice starting or ending. */
  export type HeardEvent = {
    readonly event: "ended" | "started";
    readonly t: number;
  } | {
    readonly event: "viseme";
    readonly t: number;
    readonly viseme: number;
  };

  /** The code its worklet runs: hears visemes in the mono samples it is given, as it is given them. */
  export class Processor {
    constructor(options: { readonly sampleRate: number; }, worklet: { readonly port: { postMessage(heard: HeardEvent): void; }; });

    /** What tells one viseme from another, by the model it is given. */
    readonly classifier: { import(data: { readonly model: ReadonlyArray<VisemePrototype>; }): void; };

    /** Hears the next samples. */
    process(samples: Float32Array): void;
  }
}

/** HeadAudio's reader of its own model files. */
declare module "@met4citizen/headaudio/modules/training.mjs" {
  /** One prototype of a viseme, opaque here. */
  export type VisemePrototype = { readonly viseme: number; };

  /** Reads and trains viseme models. */
  export class Training {
    /** Loads a model; rejects when it cannot be. */
    loadModel(url: string): Promise<{ readonly model: ReadonlyArray<VisemePrototype>; }>;
  }
}

/** HeadAudio's node: hears visemes in the sound connected to it, as it plays. */
declare module "@met4citizen/headaudio/modules/headaudio.mjs" {
  /** An audio worklet node with one mono input and no output; its processor is registered by HeadAudio's worklet. */
  export class HeadAudio extends AudioWorkletNode {
    constructor(context: BaseAudioContext);

    /** Told each viseme's weight, by its morph target, as `update` moves it. */
    onvalue: ((name: string, value: number) => void) | null;

    /** Loads the model it tells visemes apart by; rejects when it cannot be. */
    loadModel(url: string): Promise<void>;

    /** Moves the weights on by the milliseconds passed, telling `onvalue` of each that changed. */
    update(milliseconds: number): void;

    /** Has its processor hear no more. */
    stop(): void;
  }
}
