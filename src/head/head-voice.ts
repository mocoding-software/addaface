import type { FaceWeights } from "../player/face-weights.ts";
import { type HeardVoice, NO_HEARER, type VoiceMaker, type VoiceSource } from "../player/voice.ts";

/**
 * What a face follows beside its clips, one voice at a time: a function of the page's own, or a sound as it plays —
 * a stream, an element —, heard by the hearer it is handed. The sound is the page's: nothing here plays or stops it.
 */
export class HeadVoice {
  protected readonly onTurn: () => void;
  protected followed: number = 0;
  protected heard: HeardVoice | undefined = undefined;

  /**
   * Follows nothing yet.
   *
   * @param onTurn - Called as a voice is there to follow, and as it is let go.
   */
  constructor(onTurn: () => void) {
    this.onTurn = onTurn;
  }

  /**
   * Whether there is a voice to follow, sounding or not.
   *
   * @returns Whether there is.
   */
  get following(): boolean {
    return this.heard !== undefined;
  }

  /**
   * Follows a voice, in the place of the one before.
   *
   * @param source - A function answering the weights, or a sound as it plays.
   * @param hearer - What hears a voice in a sound; a function needs none.
   * @returns Nothing, once the voice is followed, or another has taken its place before it is.
   * @throws A `TypeError`, the voice before still followed, for a sound with no hearer; rejects as the hearer does.
   */
  async follow(source: VoiceSource, hearer: VoiceMaker | undefined): Promise<void> {
    if (typeof source !== "function" && hearer === undefined) throw new TypeError(NO_HEARER);

    this.release();

    const { followed } = this;
    const heard = typeof source === "function" ? { voice: source, close: () => undefined } : await (hearer as VoiceMaker)(source);

    if (this.followed !== followed) {
      heard.close();

      return;
    }

    this.heard = heard;
    this.onTurn();
  }

  /**
   * What the voice asks of the face now.
   *
   * @returns The weights; none while it is silent, or there is none.
   */
  weights(): FaceWeights | undefined {
    return this.heard?.voice();
  }

  /** Lets go of the voice, and of one on its way. */
  release(): void {
    const { heard } = this;

    this.followed += 1;
    this.heard = undefined;

    if (heard === undefined) return;

    heard.close();
    this.onTurn();
  }
}
