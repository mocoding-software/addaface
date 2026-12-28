import { NO_TRACK, type PortraitTrack, restCalibrated, type TrackSource } from "./track.ts";

/** What a portrait says: the sound, and how the face moves with it. */
export type PortraitClip = {
  /** The sound's URL. */
  readonly audio: string;
  /**
   * How the face moves: the track recorded beside the sound, its JSON's URL, or what makes one from the sound — the
   * hearing's `heardTrack`, or a maker of the page's own.
   */
  readonly track: TrackSource | string;
};

/**
 * Answers how a clip's face moves: its own track with the recording's resting pose taken out, or the one its maker
 * makes from its sound, as it is.
 *
 * @param clip - The clip.
 * @returns The track the face follows.
 * @throws Rejects when the track cannot be loaded or made, and with a `TypeError` for a clip that has none.
 */
export async function loadTrack(clip: PortraitClip): Promise<PortraitTrack> {
  const { audio, track } = clip;

  if (track === undefined) throw new TypeError(NO_TRACK);
  if (typeof track === "function") return await track(audio);

  return restCalibrated(typeof track === "string" ? await fetchedTrack(track) : track);
}

/**
 * Fetches a file of a portrait's.
 *
 * @param url - Its URL.
 * @param gone - Aborted once it is not wanted.
 * @returns The answer, a success.
 * @throws Rejects naming the URL when the server has no such file, and as `fetch` does.
 */
export async function fetched(url: string, gone?: AbortSignal): Promise<Response> {
  const response = await fetch(url, { signal: gone });

  if (!response.ok) throw new Error(`Could not load ${url}`);

  return response;
}

async function fetchedTrack(url: string): Promise<PortraitTrack> {
  const response = await fetched(url);

  return await response.json() as PortraitTrack;
}
