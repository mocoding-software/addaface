import type { FaceWeights } from "./face-weights.ts";

/** A turn of a bone from its rest, in radians about x, y and z. */
export type Turn = readonly [x: number, y: number, z: number];

/** Where the eyes look from the painted gaze, in radians: across, toward the picture's right, then up. */
type Gaze = readonly [across: number, up: number];

/** What a head shows in one frame: its weights, and how far its eyes and the head itself are turned. */
export type FacePose = {
  /** Its morph targets' weights. */
  readonly weights: FaceWeights;
  /** Both eyes' turn, the glance. */
  readonly eyes: Turn;
  /** The head's turn, the sway. */
  readonly head: Turn;
};

/** Where the idle motion stands: its clock and what it has drawn at random. Times are seconds of its own clock. */
export type IdleState = {
  /** How long it has run. */
  readonly clock: number;
  /** When the blink under way began; none between blinks. */
  readonly blinkAt: number | undefined;
  /** When the next blink begins. */
  readonly nextBlink: number;
  /** Where the eyes look. */
  readonly gaze: Gaze;
  /** Where they are heading. */
  readonly gazeTarget: Gaze;
  /** When they next pick another place. */
  readonly nextGaze: number;
};

/** The idle motion before its first step. */
export const IDLE_START: IdleState = { clock: 0, blinkAt: undefined, nextBlink: 3, gaze: [0, 0], gazeTarget: [0, 0], nextGaze: 2 };

/** The painting's own pose: no weight, no turn. */
export const STILL: FacePose = { weights: {}, eyes: [0, 0, 0], head: [0, 0, 0] };

/**
 * How far the head sways about x, y and z, in radians: a nod of 0.7°, a turn of 1.1°, a tilt of 0.5°. The skin's edge
 * holds against the painting past 4°; this is what reads as breathing and not as a head being moved.
 */
const SWAY: Turn = [
  0.012,
  0.02,
  0.008,
];

/** How long a blink lasts, lid down and up. */
const BLINK_SECONDS = 0.18;

/** How long after a face stops speaking it may blink, then glance away, in seconds. */
const AFTER_SPEECH = { blink: 1, glance: 0.8 } as const;

/** How fast the eyes reach where they are heading: a glance is most of the way there in a tenth of a second. */
const GAZE_RATE = 14;

/**
 * Moves the idle motion on: a blink every 5 to 10 seconds, a glance every 1.2 to 4. While the face speaks it begins
 * neither: its eyes hold the painted gaze, a blink under way ends, the next blink waits until a second after and the
 * next glance 0.8.
 *
 * @param state - Where it stands.
 * @param seconds - How long passed.
 * @param speaking - Whether the face speaks.
 * @param random - Draws a number from 0 to 1, once a blink begins and three times a glance does.
 * @returns Where it stands now.
 */
export function stepIdle(state: IdleState, seconds: number, speaking: boolean, random: () => number): IdleState {
  const clock = state.clock + seconds;

  return { clock, ...stepBlink(state, clock, speaking, random), ...stepGaze(state, seconds, headedFor(state, clock, speaking, random)) };
}

/**
 * Answers what the idle motion shows: the blink, the glance, and a slow sway and breathing brow off its clock alone.
 *
 * @param state - Where it stands.
 * @returns The pose.
 */
export function idlePose(state: IdleState): FacePose {
  const { clock, blinkAt, gaze } = state;
  const lids = blinkAt === undefined ? 0 : Math.sin((Math.PI * (clock - blinkAt)) / BLINK_SECONDS) ** 0.7;
  const blink: FaceWeights = lids === 0 ? {} : { eyeBlinkLeft: lids, eyeBlinkRight: lids };

  return {
    weights: { ...blink, browInnerUp: (0.5 + 0.5 * Math.sin(clock * 0.31)) * 0.06 },
    eyes: [
      -gaze[1],
      gaze[0],
      0,
    ],
    head: [
      Math.sin(clock * 0.83) * SWAY[0],
      Math.sin(clock * 0.47 + 1) * SWAY[1],
      Math.sin(clock * 0.61 + 2) * SWAY[2],
    ],
  };
}

function stepBlink(state: IdleState, clock: number, speaking: boolean, random: () => number): Pick<IdleState, "blinkAt" | "nextBlink"> {
  const { blinkAt } = state;
  const nextBlink = speaking ? Math.max(state.nextBlink, clock + AFTER_SPEECH.blink) : state.nextBlink;

  if (blinkAt === undefined) return clock < nextBlink ? { blinkAt, nextBlink } : { blinkAt: clock, nextBlink: clock + 5 + random() * 5 };

  return { blinkAt: clock - blinkAt < BLINK_SECONDS ? blinkAt : undefined, nextBlink };
}

function headedFor(state: IdleState, clock: number, speaking: boolean, random: () => number): Pick<IdleState, "gazeTarget" | "nextGaze"> {
  const { gazeTarget, nextGaze } = state;

  if (speaking) return { gazeTarget: IDLE_START.gaze, nextGaze: Math.max(nextGaze, clock + AFTER_SPEECH.glance) };
  if (clock < nextGaze) return { gazeTarget, nextGaze };

  return { gazeTarget: [(random() - 0.5) * 0.11, (random() - 0.5) * 0.05], nextGaze: clock + 1.2 + random() * 2.8 };
}

function stepGaze(state: IdleState, seconds: number, heading: Pick<IdleState, "gazeTarget" | "nextGaze">): Pick<IdleState, "gaze" | "gazeTarget" | "nextGaze"> {
  const [across, up] = state.gaze;
  const [toAcross, toUp] = heading.gazeTarget;
  const share = 1 - Math.exp(-seconds * GAZE_RATE);

  return { gaze: [across + (toAcross - across) * share, up + (toUp - up) * share], ...heading };
}
