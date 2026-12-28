/** Where a recital's faces are shown one after another: a {@link FaceReel} whose faces are left as soon as asked. */
export type RecitalReel = {
  /** Which face is shown, or is being morphed into, by its place. */
  readonly index: number;
  /** Whether the face shown stands as itself, no morph under way. */
  readonly settled: boolean;
  /** Whether no other face is to come: none could be had. */
  readonly alone: boolean;
  /** Moves on to the next face by the seconds passed; stays where it is while that one is not there. */
  readonly step: (seconds: number) => void;
};

/** What says a recital's lines: one sound element, holding the clip of the face shown. */
export type RecitalVoice = {
  /** Reads whether the face shown has a line. */
  readonly has: () => boolean;
  /** Reads whether its line can begin: its clip in the element, its mouth's track there. */
  readonly ready: () => boolean;
  /** Has the element allowed to sound from now on, for a press whose line cannot begin yet. Rejects when refused. */
  readonly unlock: () => Promise<void>;
  /** Says the line from its start. Rejects when it is refused, stopped before it starts, or cannot be played. */
  readonly play: () => Promise<void>;
  /** Goes on with the line where it was silenced. Rejects as {@link RecitalVoice.play} does. */
  readonly resume: () => Promise<void>;
  /** Silences the line where it is. */
  readonly pause: () => void;
};

/** What a recital is told beside its voice. */
export type RecitalOptions = {
  /** Reads how many seconds a face with nothing to say is held. */
  readonly hold: () => number;
  /** Told whether it goes on, as that changes. */
  readonly onSpeaking: (speaking: boolean) => void;
  /** Told why a line is not heard: it cannot be played, or the browser refused one that no press began. */
  readonly onFailure: (error: unknown) => void;
};

/** Where a recital is: at rest, about to say a line, saying it, awaiting the next face, or becoming it. */
type RecitalPhase = "rest" | "cue" | "line" | "waiting" | "morphing";

/** How long a line's track, or the next face, is waited for, in seconds of the frames drawn. */
export const PATIENCE_SECONDS = 8;

/**
 * Has faces say their lines in turn: the one shown says its own, becomes the next, which says its own, and so on
 * through the last, which becomes the first again and rests. It moves by the seconds it is handed and by the end of
 * each line, and stands still, silent, while nobody sees it.
 */
export class Recital {
  protected readonly voice: RecitalVoice;
  protected readonly options: RecitalOptions;
  protected phase: RecitalPhase = "rest";
  protected spent: number = 0;
  protected asked: boolean = false;
  protected seen: boolean = false;
  protected mute: boolean = false;
  protected over: boolean = false;

  /**
   * Starts at rest.
   *
   * @param voice - What says the lines.
   * @param options - The pace and who is told.
   */
  constructor(voice: RecitalVoice, options: RecitalOptions) {
    this.voice = voice;
    this.options = options;
  }

  /**
   * Tells whether something is under way, a morph that ends in silence included.
   *
   * @returns Whether it is.
   */
  get active(): boolean {
    return this.phase !== "rest";
  }

  /**
   * Has the face shown say its line and the others theirs after it. A face still being morphed into speaks once it
   * is there; a recital that goes on, or is over, does as it did. Call it inside a press: the browser lets no sound
   * begin otherwise.
   *
   * @throws Rejects when the browser refuses, or it is stopped before the line starts.
   */
  async speak(): Promise<void> {
    if (this.over) return;

    this.ask(true);

    if (this.active) return;

    if (this.seen && this.voice.ready()) {
      await this.say();

      return;
    }

    this.enter("cue");

    try {
      await this.voice.unlock();
    } catch (error) {
      this.stop();

      throw error;
    }
  }

  /** Falls silent at once and rests on the face shown; a morph under way is finished first. */
  stop(): void {
    this.ask(false);
    this.voice.pause();

    if (this.phase !== "morphing") this.enter("rest");
  }

  /** Is over: silent and at rest for good, its faces gone. */
  end(): void {
    this.stop();
    this.enter("rest");
    this.over = true;
  }

  /** Is told that the line has ended. */
  said(): void {
    if (this.phase === "line") this.enter("waiting");
  }

  /** Is told that the line was silenced by something else: a headset pulled out, the keyboard's own key. */
  silenced(): void {
    if (this.phase === "line" && this.seen) this.stop();
  }

  /**
   * Is told whether anybody sees it: unseen, the line is held where it is and goes on from there once seen again.
   *
   * @param seen - Whether somebody does.
   */
  look(seen: boolean): void {
    if (seen === this.seen) return;

    this.seen = seen;

    if (this.phase !== "line" || this.mute) return;
    if (seen) void this.heard(this.voice.resume());
    else this.voice.pause();
  }

  /**
   * Moves on.
   *
   * @param seconds - How long passed.
   * @param reel - Where the faces are shown.
   */
  step(seconds: number, reel: RecitalReel): void {
    if (!this.seen) return;

    this.spent += seconds;

    if (this.phase === "cue" && (this.voice.ready() || this.spent > PATIENCE_SECONDS)) void this.heard(this.say());
    else if (this.phase === "line" && this.mute && this.spent >= this.options.hold()) this.said();
    else if (this.phase === "waiting") this.leave(seconds, reel);
    else if (this.phase === "morphing") this.follow(seconds, reel);
  }

  protected leave(seconds: number, reel: RecitalReel): void {
    const { index } = reel;

    reel.step(seconds);

    if (reel.index === index) {
      if (reel.alone || this.spent > PATIENCE_SECONDS) this.stop();

      return;
    }

    if (reel.index < index) this.ask(false);

    this.enter("morphing");
    this.arrive(reel);
  }

  protected follow(seconds: number, reel: RecitalReel): void {
    reel.step(seconds);
    this.arrive(reel);
  }

  protected arrive(reel: RecitalReel): void {
    if (reel.settled) this.enter(this.asked ? "cue" : "rest");
  }

  protected async say(): Promise<void> {
    this.enter("line");
    this.mute = !this.voice.has();

    if (this.mute) return;

    try {
      await this.voice.play();
    } catch (error) {
      if (isNamed(error, "AbortError")) throw error;

      if (isNamed(error, "NotAllowedError")) {
        this.stop();

        throw error;
      }

      this.mute = true;
      this.options.onFailure(error);
    }
  }

  protected async heard(sounding: Promise<void>): Promise<void> {
    try {
      await sounding;
    } catch (error) {
      if (!isNamed(error, "AbortError")) this.options.onFailure(error);
    }
  }

  protected ask(speaking: boolean): void {
    if (speaking === this.asked) return;

    this.asked = speaking;
    this.options.onSpeaking(speaking);
  }

  protected enter(phase: RecitalPhase): void {
    this.phase = phase;
    this.spent = 0;
  }
}

function isNamed(error: unknown, name: string): boolean {
  return error instanceof Error && error.name === name;
}
