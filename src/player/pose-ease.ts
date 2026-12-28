import type { FaceWeights } from "./face-weights.ts";
import type { FacePose, Turn } from "./idle-motion.ts";

/** How long a face takes from one pose to another as it falls asleep or wakes, in seconds. */
export const EASE_SECONDS = 0.2;

/**
 * Answers a face on its way from one pose to another, slow to leave and slow to arrive.
 *
 * @param from - The pose it leaves.
 * @param to - The pose it goes to, which may itself move meanwhile.
 * @param seconds - How long it has been under way.
 * @returns The pose between the two; `to` itself once {@link EASE_SECONDS} have passed.
 */
export function easedPose(from: FacePose, to: FacePose, seconds: number): FacePose {
  if (seconds >= EASE_SECONDS) return to;

  const share = eased(seconds / EASE_SECONDS);

  return { weights: weightsBetween(from.weights, to.weights, share), eyes: turnBetween(from.eyes, to.eyes, share), head: turnBetween(from.head, to.head, share) };
}

/**
 * Answers how far something is that leaves slowly and arrives slowly.
 *
 * @param spent - The share of its time that is over.
 * @returns The share of its way it has gone, 0 to 1.
 */
export function eased(spent: number): number {
  const within = Math.min(1, Math.max(0, spent));

  return within * within * (3 - 2 * within);
}

function weightsBetween(from: FaceWeights, to: FaceWeights, share: number): FaceWeights {
  const names = new Set([
    ...Object.keys(from),
    ...Object.keys(to),
  ]);

  return Object.fromEntries([...names].map((name) => [name, between(from[name] ?? 0, to[name] ?? 0, share)]));
}

function turnBetween(from: Turn, to: Turn, share: number): Turn {
  return [
    between(from[0], to[0], share),
    between(from[1], to[1], share),
    between(from[2], to[2], share),
  ];
}

function between(from: number, to: number, share: number): number {
  return from + (to - from) * share;
}
