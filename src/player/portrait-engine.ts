import { type FaceWeights, layerWeights } from "./face-weights.ts";
import { type FacePose, IDLE_START, idlePose, type IdleState, stepIdle, STILL } from "./idle-motion.ts";
import { EASE_SECONDS, easedPose } from "./pose-ease.ts";

/**
 * What an engine draws on, as far as it asks: a stage, named by what is asked of it, so that what draws frames names
 * no three.js and a consumer's types need none.
 */
export type DrawnStage = {
  /** Draws a frame of the face at a pose. */
  draw(pose: FacePose): void;
  /** Fits the drawing to its canvas, and says whether the size changed. */
  resize(): boolean;
  /** Frees what the stage holds. */
  dispose(): void;
};

/** What an engine draws beyond the idle motion, and whether there is any. */
export type PortraitEngineOptions = {
  /** Reads whether the face has no idle motion: it moves when it speaks alone. */
  readonly still: () => boolean;
  /** Reads whether the face sleeps: it stands at the painting's pose, whatever is spoken or held. */
  readonly asleep: () => boolean;
  /** Reads whether a clip is being spoken. */
  readonly speaking: () => boolean;
  /** Reads whether speech may start at any frame, unannounced — a voice is followed —, so frames go on in silence. */
  readonly listening?: () => boolean;
  /** Reads what the face is asked for now: the clip's weights, or those it holds between clips. */
  readonly weights: () => FaceWeights;
  /** Moves on what changes beside the face, before each frame of a face awake: handed the seconds since the last. */
  readonly step?: (seconds: number) => void;
  /** Told whether its canvas is on the screen of a page being looked at: once at the start, and as that changes. */
  readonly onSeen?: (seen: boolean) => void;
};

/** A face on its way to what it is asked for: the pose it left, and how long ago in seconds. */
type Easing = {
  readonly from: FacePose;
  readonly seconds: number;
};

/** How long the canvas keeps a size before it is drawn at it, in milliseconds: scaled by the page until then. */
const SIZE_SETTLES_MS = 150;

/** The longest step the idle motion takes, in seconds: a page that stood still does not jump. */
const LONGEST_STEP = 0.1;

/**
 * The imperative half of a living portrait: draws its stage a frame at a time while its canvas is on the screen of a
 * page being looked at and something moves, and once whenever it is asked to. The face starts at the painting's pose
 * and eases into what it is asked for, back to the painting's as it falls asleep, and out of it again as it wakes.
 */
export class PortraitEngine {
  protected readonly stage: DrawnStage;
  protected readonly options: PortraitEngineOptions;
  protected readonly watching: AbortController = new AbortController();
  protected idle: IdleState = IDLE_START;
  protected shown: FacePose | undefined = undefined;
  protected sleeping: boolean = false;
  protected easing: Easing = { from: STILL, seconds: 0 };
  protected onScreen: boolean = false;
  protected request: number | undefined = undefined;
  protected settling: ReturnType<typeof setTimeout> | undefined = undefined;
  protected last: number | undefined = undefined;

  /**
   * Draws the first frame and starts watching the canvas.
   *
   * @param stage - What it draws.
   * @param canvas - The stage's canvas.
   * @param options - What it draws there.
   */
  constructor(stage: DrawnStage, canvas: HTMLCanvasElement, options: PortraitEngineOptions) {
    this.stage = stage;
    this.options = options;
    this.advance(0);
    this.watch(canvas);
  }

  /**
   * Reads the weights of the frame last drawn, the idle motion's among them.
   *
   * @returns The weights by target; none at rest.
   */
  face(): FaceWeights {
    return this.shown?.weights ?? STILL.weights;
  }

  /** Draws the face as it is now asked, unless it sleeps as it did, and goes on while something moves. */
  wake(): void {
    if (this.request !== undefined || this.watching.signal.aborted) return;

    this.request = requestAnimationFrame(this.frame);
  }

  /**
   * Lets time pass at once for a face that stands still: it is drawn as it is after. Nothing happens while frames are
   * drawn, which count the time themselves, or while nobody sees it.
   *
   * @param seconds - How long.
   */
  pass(seconds: number): void {
    if (this.request === undefined && this.seen() && !this.watching.signal.aborted) this.advance(seconds);
  }

  /** Stops drawing and frees the stage. */
  dispose(): void {
    this.watching.abort();

    if (this.request !== undefined) cancelAnimationFrame(this.request);

    this.stage.dispose();
  }

  protected readonly frame = (now: number): void => {
    this.request = undefined;

    if (this.watching.signal.aborted) return;

    this.advance(Math.min(LONGEST_STEP, (now - (this.last ?? now)) / 1000));

    const moving = this.seen() && this.moves();

    this.last = moving ? now : undefined;
    this.request = moving ? requestAnimationFrame(this.frame) : undefined;
  };

  protected seen(): boolean {
    return this.onScreen && !document.hidden;
  }

  protected look(): void {
    this.options.onSeen?.(this.seen());
    this.wake();
  }

  protected advance(seconds: number): void {
    const { still, asleep, speaking, step } = this.options;

    if (asleep() !== this.sleeping) {
      this.sleeping = asleep();
      this.idle = IDLE_START;
      this.easing = { from: this.shown ?? STILL, seconds: 0 };
    }

    const atOnce = still() || (this.sleeping && !this.onScreen);

    this.easing = { ...this.easing, seconds: atOnce ? EASE_SECONDS : this.easing.seconds + seconds };

    if (!this.sleeping) step?.(seconds);
    if (!still() && !this.sleeping) this.idle = stepIdle(this.idle, seconds, speaking(), Math.random);

    const next = easedPose(this.easing.from, this.pose(), this.easing.seconds);

    if (next === this.shown) return;

    this.shown = next;
    this.stage.draw(next);
  }

  protected moves(): boolean {
    const { still, speaking, listening } = this.options;

    return this.easing.seconds < EASE_SECONDS || (!this.sleeping && (!still() || speaking() || listening?.() === true));
  }

  protected pose(): FacePose {
    const { still, weights } = this.options;

    if (this.sleeping) return STILL;

    const idle = still() ? STILL : idlePose(this.idle);

    return { ...idle, weights: layerWeights(weights(), idle.weights) };
  }

  protected watch(canvas: HTMLCanvasElement): void {
    const { signal } = this.watching;
    const seen = new IntersectionObserver((entries) => {
      this.onScreen = entries.at(-1)?.isIntersecting ?? false;
      this.look();
    });
    const sized = new ResizeObserver(() => {
      clearTimeout(this.settling);
      this.settling = setTimeout(() => {
        if (this.stage.resize()) this.stage.draw(this.shown ?? STILL);
      }, SIZE_SETTLES_MS);
    });

    seen.observe(canvas);
    sized.observe(canvas);
    document.addEventListener("visibilitychange", () => this.look(), { signal });
    signal.addEventListener("abort", () => {
      seen.disconnect();
      sized.disconnect();
      clearTimeout(this.settling);
    });
  }
}
