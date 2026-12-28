import type { FaceWeights } from "../player/face-weights.ts";
import { loadTrack } from "../player/load-track.ts";
import { NO_TRACK, type PortraitTrack, type TrackSource, weightsAt } from "../player/track.ts";

/** What a face is given to say: a sound's bytes, a file of it, or its URL. */
export type ClipSound = ArrayBuffer | Blob | string;

/** The events of a sound element that start or end speech. */
const TURNS = ["play", "pause", "ended"] as const;

/**
 * What a face says, one clip at a time: the sound, playing in an element of its own, and the track its mouth follows —
 * the caller's, or one its maker makes from the sound. The element's time is the one clock of both.
 */
export class HeadSound {
  /** What plays the sound; it has no controls, so it takes no room on the page. */
  readonly element: HTMLAudioElement;

  protected readonly onTurn: () => void;
  protected said: number = 0;
  protected track: PortraitTrack | undefined = undefined;
  protected held: string | undefined = undefined;

  /**
   * Makes the element, silent.
   *
   * @param onTurn - Called as a clip starts or ends, and as its track is there.
   */
  constructor(onTurn: () => void) {
    this.onTurn = onTurn;
    this.element = document.createElement("audio");

    for (const turn of TURNS) this.element.addEventListener(turn, onTurn);
  }

  /**
   * Whether a clip is playing.
   *
   * @returns Whether it is.
   */
  get speaking(): boolean {
    return !this.element.paused && !this.element.ended;
  }

  /**
   * Plays a clip from its start, in the place of the one before. The sound starts at once, inside the press that asked
   * for it; the mouth follows as soon as the track is there.
   *
   * @param audio - The sound.
   * @param track - How the face moves with it: the clip's own track, or what makes one from the sound.
   * @returns Nothing, once the sound starts, or once it is stopped or another takes its place before it does.
   * @throws Rejects when the browser refuses the sound, and with a `TypeError`, nothing played, for a clip with no track.
   */
  async play(audio: ClipSound, track: TrackSource): Promise<void> {
    if (track === undefined) throw new TypeError(NO_TRACK);

    this.stop();
    this.release();

    const file = typeof audio === "string" || audio instanceof Blob ? audio : new Blob([audio]);

    if (typeof file !== "string") this.held = URL.createObjectURL(file);

    this.element.src = this.held ?? file as string;
    void this.follow(typeof file === "string" ? this.element.src : file, track);

    try {
      await this.element.play();
    } catch (error) {
      if (!isCutShort(error)) throw error;
    }
  }

  /** Ends the clip, if one plays. */
  stop(): void {
    this.element.pause();
  }

  /**
   * What the clip asks of the face now.
   *
   * @returns The weights; none while nothing plays or its track is not there.
   */
  weights(): FaceWeights | undefined {
    return this.track === undefined || !this.speaking ? undefined : weightsAt(this.track, this.element.currentTime);
  }

  /** Ends the clip and lets go of its sound. */
  dispose(): void {
    for (const turn of TURNS) this.element.removeEventListener(turn, this.onTurn);

    this.stop();
    this.release();
  }

  /** Lets go of the clip before: its track, and the address its bytes were played from. */
  protected release(): void {
    this.said += 1;
    this.track = undefined;

    if (this.held !== undefined) URL.revokeObjectURL(this.held);

    this.held = undefined;
  }

  /**
   * Readies the clip's track, unless another clip has taken its place by then: the caller's own, or the one its maker
   * makes from the sound. One that cannot be had leaves the mouth shut and the sound playing.
   *
   * @param sound - The clip's file, or its address in full.
   * @param source - The caller's track, or what makes one.
   */
  protected async follow(sound: Blob | string, source: TrackSource): Promise<void> {
    const { said } = this;

    try {
      const track = await (typeof source === "function" ? source(sound) : loadTrack({ audio: this.element.src, track: source }));

      if (this.said !== said) return;

      this.track = track;
      this.onTurn();
    } catch (error) {
      if (this.said === said) console.error("talking-head: the mouth cannot follow this sound.", error);
    }
  }
}

/**
 * Says whether a sound did not start because it was stopped, or another took its place, meanwhile: what was asked of
 * it, and no failure of its.
 *
 * @param error - What its start was rejected with.
 * @returns Whether it was.
 */
function isCutShort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}
