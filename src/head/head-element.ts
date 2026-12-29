import type { FaceWeights } from "../player/face-weights.ts";
import type { TrackMaker, TrackSource } from "../player/track.ts";
import { NO_HEARER, type VoiceMaker, type VoiceSource } from "../player/voice.ts";
import type { Head, HeadSetting } from "./create-head.ts";
import type { ClipSound } from "./head-sound.ts";

/** The event an element sends as its head starts or stops speaking. */
export const SPEAKING_CHANGE: string = "speakingchange";

/** The attributes every head's element follows beside those naming it. */
export const SETTING_ATTRIBUTES: ReadonlyArray<string> = ["alt", "asleep"];

/** The element as a page lays it out: a block, as wide as the page says, unless it is hidden. */
const LAYOUT = ":host { display: block; } :host([hidden]) { display: none; }";

/**
 * What both elements are: a head in a shadow tree, made as the element names one on a page and freed as it leaves, and
 * the head's surface on the element. A subclass says which attributes name the head, and makes it.
 */
export abstract class HeadElement<TSource> extends HTMLElement {
  /**
   * What makes a clip's track where `say` is handed none: set here for every head element of the page, or on one
   * element's class for that one. None unless a page, or the script that defined the elements, sets one: `embed.js`
   * sets the hearing, `embed-light.js` nothing.
   */
  static track: TrackMaker | undefined = undefined;

  /**
   * What hears a voice in a stream or an element `follow` is handed with no hearer: set as `track` is. `embed.js` sets
   * the hearing, `embed-light.js` nothing.
   */
  static hearer: VoiceMaker | undefined = undefined;

  protected readonly root: ShadowRoot;
  protected mounted: Head | undefined = undefined;
  protected held: FaceWeights = {};
  protected followed: readonly [VoiceSource, VoiceMaker | undefined] | undefined = undefined;
  protected shown: string = "";
  protected waiting: Array<(ready: Promise<void>) => void> = [];

  constructor() {
    super();

    const layout = new CSSStyleSheet();

    layout.replaceSync(LAYOUT);
    this.root = this.attachShadow({ mode: "open" });
    this.root.adoptedStyleSheets = [layout];
  }

  /**
   * Settles once the head is drawn over the picture — the next one's, while the element names none or is on no page.
   * Rejects when the head is not shown, with the error that says why; and when the head cannot be drawn: the picture
   * stays.
   *
   * @returns A promise of it.
   */
  get ready(): Promise<void> {
    return this.mounted?.ready ?? new Promise((resolve) => {
      this.waiting.push(resolve);
    });
  }

  /**
   * Whether the head is saying something; a {@link SPEAKING_CHANGE} event follows each change.
   *
   * @returns Whether it is.
   */
  get speaking(): boolean {
    return this.mounted?.speaking ?? false;
  }

  /**
   * Says a clip, in the place of the one before. Call it inside a press: a browser refuses sound outside one.
   *
   * @param audio - The sound: its bytes, a file or a URL.
   * @param track - How the head moves with it: the clip's own track, or what makes one from the sound; the page's
   * maker (`track` of the element's class) when not given.
   * @returns Nothing, once the sound starts, or is stopped before it does.
   * @throws Rejects when the browser refuses the sound, there is neither a track nor a maker, or no head to say it.
   */
  async say(audio: ClipSound, track?: TrackSource): Promise<void> {
    if (this.mounted === undefined) throw new Error(`<${this.localName}> has nothing to speak with: put it on the page, named whole.`);

    await this.mounted.say(audio, track ?? (this.constructor as typeof HeadElement).track);
  }

  /**
   * Follows a sound the page plays itself, in the place of the one followed before: a function answering the weights
   * as each frame is drawn, none in silence, or the sound as it plays — a call's stream, the element playing it. A
   * clip moves the head instead while it sounds. What is followed is the element's: a head not there yet follows it
   * once it is, and so does the next one.
   *
   * @param voice - The function, the stream or the element.
   * @param hearer - What hears a voice in a stream or an element; the page's (`hearer` of the element's class) when
   * not given.
   * @returns Nothing, once the head follows it; at once while there is no head.
   * @throws A `TypeError`, nothing changed, for a stream or an element with no hearer; rejects as the hearer does.
   */
  async follow(voice: VoiceSource, hearer?: VoiceMaker): Promise<void> {
    const heard = hearer ?? (this.constructor as typeof HeadElement).hearer;

    if (typeof voice !== "function" && heard === undefined) throw new TypeError(NO_HEARER);

    this.followed = [voice, heard];
    await this.mounted?.follow(voice, heard);
  }

  /** Ends what the head is saying, and lets go of the voice it follows. */
  stop(): void {
    this.followed = undefined;
    this.mounted?.stop();
  }

  /**
   * Has the head hold an expression while it says nothing — `{ mouthSmileLeft: 0.6 }` —, in the place of the one it
   * held; an empty object lets it go. A clip moves the head instead for as long as it sounds. What is held is the
   * element's: a head not there yet takes it once it is, and so does the next one, by other files.
   *
   * @param weights - How far each blend shape or viseme goes, 0 to 1, by its name; one left out is at rest.
   */
  hold(weights: FaceWeights): void {
    this.held = { ...weights };
    this.mounted?.hold(this.held);
  }

  /**
   * Answers the head's weights as last drawn, by blend shape.
   *
   * @returns The weights.
   */
  weights(): FaceWeights {
    return this.mounted?.weights() ?? {};
  }

  /** Shows the head as the element enters a page; one that was only moved keeps the head it had. */
  connectedCallback(): void {
    this.show();
  }

  /** Frees the head once the element has left the page, unless it is back by then. */
  disconnectedCallback(): void {
    queueMicrotask(() => this.show());
  }

  /**
   * Follows an attribute. The names, changed one after the other, are one change.
   *
   * @param name - The attribute.
   * @param _before - What it was, unread.
   * @param now - What it is; `null` once it is gone.
   */
  attributeChangedCallback(name: string, _before: string | null, now: string | null): void {
    if (!SETTING_ATTRIBUTES.includes(name)) queueMicrotask(() => this.show());
    else if (this.mounted !== undefined && name === "alt") this.mounted.alt = now ?? "";
    else if (this.mounted !== undefined) this.mounted.asleep = now !== null;
  }

  /** Brings the head to what the element says: the one it names, or none while it names none or is on no page. */
  protected show(): void {
    const source = this.isConnected ? this.named() : undefined;
    const shown = source === undefined ? "" : JSON.stringify(source);

    if (shown === this.shown) return;

    this.mounted?.dispose();
    this.mounted = undefined;
    this.shown = shown;

    if (source === undefined) return;

    this.mounted = this.mount(source, {
      alt: this.getAttribute("alt") ?? "",
      onSpeaking: () => this.dispatchEvent(new Event(SPEAKING_CHANGE)),
    });
    this.mounted.asleep = this.hasAttribute("asleep");
    this.mounted.hold(this.held);

    if (this.followed !== undefined) void this.mounted.follow(...this.followed).catch((error: unknown) => console.error(`<${this.localName}> cannot follow this voice.`, error));

    for (const settle of this.waiting.splice(0)) settle(this.mounted.ready);
  }

  /**
   * Reads which head the element names.
   *
   * @returns The head; `undefined` while it names none whole.
   */
  protected abstract named(): TSource | undefined;

  /**
   * Makes the head the element names, in its shadow tree.
   *
   * @param source - Which head.
   * @param setting - What it is told beside.
   * @returns The head.
   */
  protected abstract mount(source: TSource, setting: HeadSetting): Head;
}
