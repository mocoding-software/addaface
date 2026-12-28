import type { FaceWeights } from "./face-weights.ts";

/** A clip's face, frame by frame: `frames[i][j]` is the weight of the target `names[j]` at `i / fps` seconds. */
export type PortraitTrack = {
  /** Frames a second. */
  readonly fps: number;
  /** The morph targets a frame weighs, in its order; one the head does not have is ignored. */
  readonly names: ReadonlyArray<string>;
  /** The frames, from the clip's start. */
  readonly frames: ReadonlyArray<ReadonlyArray<number>>;
};

/** How many of a track's closing frames are its rest: the silence every recording ends with, 0.2 s at 60 fps. */
const REST_FRAMES = 12;

/** The least weight a face is asked for: below it a target is at rest. */
const LEAST_WEIGHT = 0.001;

/**
 * Takes a track's own resting pose out of it. Azure's frames rest on a slightly open mouth: each target's mean over
 * the closing silence is subtracted and the rest rescaled to reach 1, so the lips meet on silence and on b, m and p.
 *
 * @param track - The track, ending in silence.
 * @param restFrames - How many of its closing frames are that silence.
 * @returns The track at rest where the clip is; the track as it is when it is no longer than its silence, or none of
 *   its frames is.
 */
export function restCalibrated(track: PortraitTrack, restFrames: number = REST_FRAMES): PortraitTrack {
  if (restFrames <= 0 || track.frames.length <= restFrames) return track;

  const closing = track.frames.slice(-restFrames);
  const rest = track.names.map((_, at) => closing.reduce((sum, frame) => sum + (frame[at] ?? 0), 0) / Math.max(1, closing.length));

  return { ...track, frames: track.frames.map((frame) => frame.map((weight, at) => liftedFrom(rest[at] ?? 0, weight))) };
}

/**
 * Reads a track at a time, between its frames.
 *
 * @param track - The track.
 * @param seconds - The clip's time.
 * @returns The weights there; none before its first frame or past its last.
 */
export function weightsAt(track: PortraitTrack, seconds: number): FaceWeights {
  const at = seconds * track.fps;
  const index = Math.floor(at);
  const from = track.frames[index];

  if (from === undefined) return {};

  const to = track.frames[index + 1] ?? from;
  const share = at - index;
  const between = track.names.map((name, target): [string, number] => [name, (from[target] ?? 0) * (1 - share) + (to[target] ?? 0) * share]);

  return Object.fromEntries(between.filter(([, weight]) => weight > LEAST_WEIGHT));
}

function liftedFrom(rest: number, weight: number): number {
  return rest >= 1 ? 0 : Math.max(0, (weight - rest) / (1 - rest));
}

/**
 * What makes a clip's track from its sound: the strategy a page hands over where it has no track of its own. Handed
 * the sound's file, or its address in full, it answers the track as the face is to follow it, nothing taken out.
 */
export type TrackMaker = (sound: Blob | string) => Promise<PortraitTrack>;

/** How a clip's face moves: its recorded frames, or what makes them from its sound. */
export type TrackSource = PortraitTrack | TrackMaker;

/** What a clip with no track is told: a face is moved by a track, and nothing makes one unasked. */
export const NO_TRACK: string = "A clip needs a track: hand over its recorded one or a maker of one, such as `heardTrack` of \"addaface-sdk/hearing\", or have the head made with a maker; the script embed.js hears one by itself, embed-light.js does not.";
