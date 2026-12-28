import type { FaceWeights } from "./face-weights.ts";

/**
 * A sound that plays outside the face, as the face follows it: read as each frame is drawn, it answers what the sound
 * asks of the face now, and none while it is silent.
 */
export type Voice = () => FaceWeights | undefined;

/** A sound as it plays: a stream of it — a call's, a microphone's — or the element playing it. */
export type LiveSound = HTMLMediaElement | MediaStream;

/** What a face is given to follow: a voice of the page's own, or a sound as it plays, which a hearer makes a voice of. */
export type VoiceSource = LiveSound | Voice;

/** A voice heard in a sound as it plays, and what ends the hearing. */
export type HeardVoice = {
  /** What the sound asks of the face now. */
  readonly voice: Voice;
  /** Ends the hearing and lets go of what it held of the sound; the sound itself goes on. */
  readonly close: () => void;
};

/**
 * What hears a voice in a sound as it plays: the strategy a page hands over to have a face follow a stream or an
 * element. The hearing's `heardVoice` is one.
 */
export type VoiceMaker = (sound: LiveSound) => Promise<HeardVoice>;

/** What a stream or an element followed with no hearer is told: nothing hears a sound unasked. */
export const NO_HEARER: string = "A stream or an element needs a hearer: hand over one, such as `heardVoice` of \"addaface-sdk/hearing\", have the head made with one, or follow a function that answers the weights itself; the script embed.js hears by itself, embed-light.js does not.";
