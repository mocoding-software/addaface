import type { PortraitTrack } from "../player/track.ts";

/** A viseme heard in a clip, or the silence after one. */
export type HeardViseme = {
  /** When, in seconds of the clip. */
  readonly at: number;
  /** The viseme's morph target, `viseme_aa` among them; none for silence. */
  readonly name?: string;
};

/** Frames a second, a recorded track's. */
const FPS = 60;

/** The least a viseme is held before another takes the mouth, in seconds; silence takes it at once. */
const HOLD_SECONDS = 0.12;

/** How long a viseme takes to rise to its height, or to fall from it, in seconds. */
const RAMP_SECONDS = 0.1;

/** How sharp the rise is about its middle. */
const EASE_SHARPNESS = 5;

/** How far a mouth goes to each viseme, in HeadAudio's numbering: the lips close harder on p and f than they open. */
const HEIGHTS: ReadonlyMap<string, number> = new Map([
  ["viseme_aa", 0.65],
  ["viseme_E", 0.65],
  ["viseme_I", 0.65],
  ["viseme_O", 0.65],
  ["viseme_U", 0.65],
  ["viseme_PP", 0.75],
  ["viseme_SS", 0.65],
  ["viseme_TH", 0.65],
  ["viseme_DD", 0.65],
  ["viseme_FF", 0.75],
  ["viseme_kk", 0.65],
  ["viseme_nn", 0.65],
  ["viseme_RR", 0.65],
  ["viseme_CH", 0.65],
]);

/** The visemes that move a mouth, by their morph targets, each at the number HeadAudio gives it; silence has none. */
export const VISEMES: ReadonlyArray<string> = [...HEIGHTS.keys()];

/**
 * Turns the visemes heard in a clip into its track: the mouth crosses from one to the next over a tenth of a second,
 * and holds each long enough to be seen — HeadAudio's own animation, over the clip's time instead of the page's.
 *
 * @param heard - What was heard, in order.
 * @param seconds - How long the clip lasts.
 * @returns The track, a target a viseme.
 */
export function visemeTrack(heard: ReadonlyArray<HeardViseme>, seconds: number): PortraitTrack {
  const shown = heldVisemes(heard);
  const frames: Array<Array<number>> = [];
  let levels = VISEMES.map(() => 0);

  for (let frame = 0; frame <= Math.ceil(seconds * FPS); frame++) {
    const active = shown.findLast(({ at }) => at <= frame / FPS)?.name;

    levels = VISEMES.map((name, at) => Math.min(1, Math.max(0, (levels[at] ?? 0) + (name === active ? 1 : -1) / (RAMP_SECONDS * FPS))));
    frames.push(levels.map((level, at) => eased(level) * (HEIGHTS.get(VISEMES[at] ?? "") ?? 0)));
  }

  return { fps: FPS, names: VISEMES, frames };
}

/**
 * Leaves out of what was heard every viseme that would take the mouth before the one it holds was seen.
 *
 * @param heard - What was heard, in order.
 * @returns What the mouth shows, each from when it takes it.
 */
function heldVisemes(heard: ReadonlyArray<HeardViseme>): Array<HeardViseme> {
  const shown: Array<HeardViseme> = [];

  for (const next of heard) {
    const last = shown.at(-1);

    if (next.name === last?.name) continue;

    if (next.name === undefined || last?.name === undefined || next.at - last.at >= HOLD_SECONDS) shown.push(next);
  }

  return shown;
}

/**
 * Eases a rise: slow at both ends, 0 at 0 and 1 at 1.
 *
 * @param level - How far the rise is, 0 to 1.
 * @returns How far it shows.
 */
function eased(level: number): number {
  const sigmoid = (at: number): number => 1 / (1 + Math.exp(-EASE_SHARPNESS * at));
  const lowest = sigmoid(-1);

  return (sigmoid(2 * level - 1) - lowest) / (sigmoid(1) - lowest);
}
