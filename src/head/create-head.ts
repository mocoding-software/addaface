import type { FaceWeights } from "../player/face-weights.ts";
import type { PortraitEngine } from "../player/portrait-engine.ts";
import { NO_TRACK, type TrackMaker, type TrackSource } from "../player/track.ts";
import type { VoiceMaker, VoiceSource } from "../player/voice.ts";
import { type ClipSound, HeadSound } from "./head-sound.ts";
import { HeadVoice } from "./head-voice.ts";

/** A head by the addresses of its two files. */
export type HeadFiles = {
  /** The URL of the head, a `.glb`. */
  readonly head: string;
  /** The URL of the picture the head was built from. */
  readonly picture: string;
};

/** What a head on a page is told beside its files. */
export type HeadSetting = {
  /** What the picture shows, for a reader who does not see it. */
  readonly alt?: string;
  /** Called whenever the head starts or stops speaking. */
  readonly onSpeaking?: (speaking: boolean) => void;
  /** What makes a clip's track where `say` is handed none: the hearing's `heardTrack`, or a maker of the page's own. */
  readonly track?: TrackMaker;
  /** What hears a voice in a stream or an element `follow` is handed: the hearing's `heardVoice`, or the page's own. */
  readonly hearer?: VoiceMaker;
};

/** Which head it is, and who hears of its speech. */
export type HeadOptions = HeadFiles & HeadSetting;

/**
 * A head whose files' addresses are on their way: its place is held until its picture's is there, and nothing of it is
 * shown if either cannot be had.
 */
export type AwaitedHead = HeadSetting & {
  /** The head's address. */
  readonly head: Promise<string>;
  /** The picture's address. */
  readonly picture: Promise<string>;
};

/** A head on a page. */
export type Head = {
  /**
   * Settles once the head is drawn over the picture. Rejects when the head cannot be drawn — the picture stays — and,
   * for a head whose addresses were awaited, as they did: nothing of it stands there then.
   */
  readonly ready: Promise<void>;
  /** Whether the head is saying something: a clip plays, or the voice it follows sounds now. */
  readonly speaking: boolean;
  /** What the picture shows. */
  alt: string;
  /** Whether the head sleeps: it stands as the picture, whatever is said, and nothing is drawn. */
  asleep: boolean;
  /**
   * Says a clip, in the place of the one before, its mouth moved by the clip's track or by what makes one from the
   * sound — the one handed here, else the maker the head was made with; call it inside a press, since a browser
   * refuses sound outside one. Settles once the clip starts, or is stopped before it does; rejects when it is
   * refused, and with a `TypeError`, nothing played, when there is neither a track nor a maker.
   */
  readonly say: (audio: ClipSound, track?: TrackSource) => Promise<void>;
  /**
   * Follows a sound the page plays itself, in the place of the one followed before: a function read as each frame is
   * drawn, which answers the weights and none in silence, or the sound as it plays — a call's stream, the element
   * playing it —, heard by the hearer handed here, else the one the head was made with. A clip moves the head instead
   * while it sounds. Rejects with a `TypeError`, nothing changed, for a stream or an element with no hearer.
   */
  readonly follow: (voice: VoiceSource, hearer?: VoiceMaker) => Promise<void>;
  /** Ends the clip, and lets go of the voice followed. */
  readonly stop: () => void;
  /**
   * Has the head hold these weights, by blend shape or viseme, while it says nothing, in the place of those it held;
   * none let it go. A clip moves the head instead for as long as it sounds.
   */
  readonly hold: (weights: FaceWeights) => void;
  /** Answers the head's weights as last drawn, by blend shape. */
  readonly weights: () => FaceWeights;
  /** Takes the head off the page and frees it. */
  readonly dispose: () => void;
};

/** The size of every head's picture, in pixels. */
const PICTURE_SIZE = { width: 900, height: 1200 };

/** A picture of the head builder's shape, which holds the picture's place until it says its own. */
const PICTURE_SHAPE = "auto 3 / 4";

/** A head at rest: nothing asked of it. */
const REST: FaceWeights = {};

/** What a visitor who asks for less motion is matched by. */
const LESS_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * Puts a head on a page, as wide as its container: the picture at once, and over it, once loaded, the head built from
 * it, which blinks and glances about at rest and moves its mouth with what it is given to say. It names no host: what
 * it shows is the two files it is handed.
 *
 * @param container - Where it goes, after what is already there.
 * @param options - Which head.
 * @returns The head.
 */
export function createHead(container: Element | ShadowRoot, options: HeadOptions): Head {
  return new MountedHead(container, options);
}

/**
 * Puts a head on a page whose files' addresses are not there yet: what a layer that works them out builds on.
 *
 * @param container - Where it goes, after what is already there.
 * @param awaited - The addresses on their way.
 * @returns The head.
 */
export function awaitHead(container: Element | ShadowRoot, awaited: AwaitedHead): Head {
  return new MountedHead(container, awaited);
}

class MountedHead implements Head {
  readonly ready: Promise<void>;

  protected readonly frame: HTMLElement;
  protected readonly picture: HTMLImageElement;
  protected readonly canvas: HTMLCanvasElement;
  protected readonly sound: HeadSound;
  protected readonly voice: HeadVoice;
  /** Aborted once nothing more of the head's files is wanted: it is off the page, or they could not be had. */
  protected readonly unwanted: AbortController = new AbortController();
  /** Aborted once the head is off the page. */
  protected readonly gone: AbortController = new AbortController();
  protected readonly motion: MediaQueryList = window.matchMedia(LESS_MOTION);
  protected engine: PortraitEngine | undefined = undefined;
  protected sleeping: boolean = false;
  protected readonly maker: TrackMaker | undefined;
  protected readonly hearer: VoiceMaker | undefined;
  protected readonly onSpeaking: ((speaking: boolean) => void) | undefined;
  protected held: FaceWeights = REST;
  protected spoke: boolean = false;

  constructor(container: Element | ShadowRoot, options: AwaitedHead | HeadOptions) {
    const { alt = "", onSpeaking, track, hearer } = options;

    this.maker = track;
    this.hearer = hearer;
    this.onSpeaking = onSpeaking;

    this.picture = document.createElement("img");
    this.picture.alt = alt;
    this.canvas = filling(document.createElement("canvas"));
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.style.visibility = "hidden";
    this.sound = new HeadSound(() => this.turned());
    this.voice = new HeadVoice(() => this.turned());
    this.frame = document.createElement("div");
    this.frame.style.position = "relative";
    this.frame.append(this.sound.element);
    container.append(this.frame);
    this.motion.addEventListener("change", () => this.engine?.wake(), { signal: this.gone.signal });
    this.ready = typeof options.picture === "string" ? this.showAddressed(options as HeadOptions) : this.showAwaited(options as AwaitedHead);
    void Promise.allSettled([this.ready]);
  }

  get speaking(): boolean {
    return this.sound.speaking || this.voice.weights() !== undefined;
  }

  get alt(): string {
    return this.picture.alt;
  }

  set alt(alt: string) {
    this.picture.alt = alt;
  }

  get asleep(): boolean {
    return this.sleeping;
  }

  set asleep(asleep: boolean) {
    this.sleeping = asleep;
    this.engine?.wake();
  }

  async say(audio: ClipSound, track?: TrackSource): Promise<void> {
    const source = track ?? this.maker;

    if (source === undefined) throw new TypeError(NO_TRACK);

    await this.sound.play(audio, source);
  }

  async follow(voice: VoiceSource, hearer?: VoiceMaker): Promise<void> {
    await this.voice.follow(voice, hearer ?? this.hearer);
  }

  stop(): void {
    this.sound.stop();
    this.voice.release();
  }

  hold(weights: FaceWeights): void {
    this.held = weights;
    this.engine?.wake();
  }

  weights(): FaceWeights {
    return this.engine?.face() ?? REST;
  }

  dispose(): void {
    this.gone.abort();
    this.unwanted.abort();
    this.sound.dispose();
    this.voice.release();
    this.engine?.dispose();
    this.engine = undefined;
    this.frame.remove();
  }

  /**
   * Shows a head whose files' addresses are known: the picture at once, then the head.
   *
   * @param files - The addresses.
   */
  protected async showAddressed(files: HeadFiles): Promise<void> {
    askPlainlyToo(this.picture, files.picture);
    this.sound.element.before(this.picture, this.canvas);

    await this.bringAlive(files);
  }

  /**
   * Shows a head whose files' addresses are on their way: its place held, the picture as its address is there, then
   * the head. One whose addresses cannot be had is taken away, its place still held.
   *
   * @param awaited - The addresses.
   */
  protected async showAwaited(awaited: AwaitedHead): Promise<void> {
    this.frame.prepend(heldPlace());

    await this.bringAlive(await this.addressed(awaited));
  }

  /**
   * Waits for both addresses of an awaited head, showing its picture as soon as that one is there.
   *
   * @param awaited - The addresses.
   * @returns Both.
   * @throws Rejects as either address did, what was shown of the head taken away.
   */
  protected async addressed(awaited: AwaitedHead): Promise<HeadFiles> {
    try {
      const [head, picture] = await Promise.all([awaited.head, this.paint(awaited.picture)]);

      return { head, picture };
    } catch (error) {
      this.withdraw();

      throw error;
    }
  }

  /**
   * Shows the picture of an awaited head, once its address is there.
   *
   * @param address - The picture's address, on its way.
   * @returns The address.
   */
  protected async paint(address: Promise<string>): Promise<string> {
    const picture = await address;

    this.unwanted.signal.throwIfAborted();
    this.picture.src = picture;
    this.sound.element.before(filling(this.picture), this.canvas);

    return picture;
  }

  /**
   * Draws the head over the picture, and has it live.
   *
   * @param files - The addresses of the two files.
   */
  protected async bringAlive(files: HeadFiles): Promise<void> {
    const [{ PortraitStage }, { PortraitEngine }] = await Promise.all([import("../player/portrait-stage.ts"), import("../player/portrait-engine.ts")]);
    const stage = await PortraitStage.load(this.canvas, { head: files.head, painting: files.picture }, this.unwanted.signal);

    this.engine = new PortraitEngine(stage, this.canvas, {
      still: () => this.motion.matches,
      asleep: () => this.sleeping,
      speaking: () => this.speaking,
      listening: () => this.voice.following,
      weights: () => (this.sound.speaking ? this.sound.weights() ?? REST : this.voice.weights() ?? this.held),
      step: () => this.told(),
    });
    this.canvas.style.visibility = "visible";
  }

  /** Draws the head as it is now asked, and tells of its speech. */
  protected turned(): void {
    if (this.gone.signal.aborted) return;

    this.engine?.wake();
    this.told();
  }

  /** Tells whoever listens that the head started or stopped speaking, if it did. */
  protected told(): void {
    if (this.spoke === this.speaking) return;

    this.spoke = this.speaking;
    this.onSpeaking?.(this.spoke);
  }

  /** Takes what is shown of the head away and reads nothing more of it. */
  protected withdraw(): void {
    this.unwanted.abort();
    this.picture.remove();
    this.canvas.remove();
  }
}

/**
 * Asks for the picture as the head's stage will ask for it again, so one answer serves both. One whose host answers no
 * other site is asked for again, plainly, and shows all the same: the head alone cannot be drawn from there.
 *
 * @param picture - The picture's element.
 * @param address - Its URL.
 */
function askPlainlyToo(picture: HTMLImageElement, address: string): void {
  Object.assign(picture.style, { display: "block", width: "100%", height: "auto", aspectRatio: PICTURE_SHAPE });
  picture.crossOrigin = "anonymous";
  picture.addEventListener("error", () => {
    picture.crossOrigin = null;
    picture.src = address;
  }, { once: true });
  picture.src = address;
}

/**
 * Holds a head's place before there is a picture, by a drawing of nothing of a picture's size, which a page's layout
 * fits as it would the picture.
 *
 * @returns The drawing.
 */
function heldPlace(): SVGSVGElement {
  const place = document.createElementNS("http://www.w3.org/2000/svg", "svg");

  for (const [side, size] of Object.entries(PICTURE_SIZE)) place.setAttribute(side, String(size));

  place.setAttribute("aria-hidden", "true");
  Object.assign(place.style, { display: "block", width: "100%", height: "auto" });

  return place;
}

/**
 * Lays an element over the whole of the head's frame.
 *
 * @param layer - The element.
 * @returns It.
 */
function filling<TLayer extends HTMLElement>(layer: TLayer): TLayer {
  Object.assign(layer.style, { position: "absolute", inset: "0", width: "100%", height: "100%" });

  return layer;
}
