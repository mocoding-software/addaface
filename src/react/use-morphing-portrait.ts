import { type RefObject, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { FaceReel, type ReelPace } from "../morph/face-reel.ts";
import { FacesAhead } from "../morph/faces-ahead.ts";
import type { PortraitClip } from "../player/load-track.ts";
import type { MorphFace } from "../morph/morph-face.ts";
import type { MorphingPortraitHandle } from "./morphing-portrait.tsx";
import { PortraitEngine } from "../player/portrait-engine.ts";
import type { PortraitAddresses, PortraitFiles } from "../player/portrait-files.ts";
import { Recital, type RecitalReel } from "../morph/recital.ts";
import type { PortraitTrack } from "../player/track.ts";
import { failed, isPlaying, type Loaded, LOADING, playFromStart, type PortraitElements, prefersReducedMotion, spokenWeights, useEngine, useTrack } from "./use-living-portrait.ts";

/** What a morphing portrait is made of and asked for. */
export type UseMorphingPortraitOptions = {
  /** The faces, in turn. */
  readonly faces: ReadonlyArray<MorphFace>;
  /** Whether the faces change by the clock, over and over, instead of as each has said its line. */
  readonly cycle: boolean;
  /** What is said, over and over, by faces that change by the clock. */
  readonly clip?: PortraitClip;
  /** How long a face is held, in seconds: by the clock, or one with nothing to say. */
  readonly hold: number;
  /** How long a morph takes, in seconds. */
  readonly morph: number;
  /** Whether faces are cut to and the idle motion is still; read from `prefers-reduced-motion` when not given. */
  readonly reducedMotion?: boolean;
};

/** What {@link useMorphingPortrait} answers: the handle, what the sound element holds, and what it tells. */
export type MorphingPortraitState = {
  /** What the page is handed. */
  readonly handle: MorphingPortraitHandle;
  /** The sound the element holds: the clip, or the line of the face shown. None when there is nothing to say. */
  readonly audio: string | undefined;
  /** Tells it that the sound started, or stopped for whatever reason. */
  readonly onSound: () => void;
  /** Tells it that the sound was heard to its end. */
  readonly onEnded: () => void;
};

/** The face shown, or being morphed into, and its line's sound where that was fetched ahead. */
type Turn = {
  readonly index: number;
  readonly audio?: string;
};

/** Whose turn it is: as the page is rendered, as the stage last had it, and as the page last committed it. */
type Turning = {
  readonly turn: Turn;
  readonly turned: RefObject<Turn>;
  readonly placed: RefObject<Turn>;
  readonly turnTo: (next: Turn) => void;
};

/** What a {@link Show} and its stage are given: the faces, the sound element, the motion, and whose turn it is. */
type Stand = Omit<Turning, "turn"> & {
  readonly faces: ReadonlyArray<MorphFace>;
  readonly sound: RefObject<HTMLAudioElement | null>;
  readonly still: () => boolean;
  readonly pace: () => ReelPace;
  readonly onSpeaking: (speaking: boolean) => void;
  readonly gone: AbortSignal;
};

/** What moves the faces on and what is said meanwhile: the clock and one clip, or the lines of the faces. */
type Show = Pick<MorphingPortraitHandle, "speak" | "stop"> & Pick<MorphingPortraitState, "onEnded" | "onSound"> & {
  /** Answers where a face's files are loaded from. */
  readonly files: (files: PortraitAddresses) => Promise<PortraitFiles>;
  /** Reads how long a face is held once it may be left, and how long a morph takes. */
  readonly pace: () => ReelPace;
  /** Answers a face's line as it was fetched, if it was. */
  readonly soundOf: (index: number) => string | undefined;
  /** Reads how the mouth moves with what the sound element holds. */
  readonly track: () => PortraitTrack | undefined;
  /** Reads whether frames are drawn under reduced motion too. */
  readonly active: () => boolean;
  /** Moves the reel on by a frame. */
  readonly step: (seconds: number, reel: RecitalReel) => void;
  /** Told whether anybody sees the portrait. */
  readonly look: (seen: boolean) => void;
  /** Told that there is no head to play on, or no longer. */
  readonly end: () => void;
};

/** The first face, before any other is turned to. */
const FIRST: Turn = { index: 0 };

/**
 * Plays faces into one another from a component, on one canvas: the first is laid over its painting once mounted. They
 * change by the clock, or, once asked to speak, as each has said its line: the other faces and every line are fetched
 * from that asking on, none before. The faces are told apart by their files: another list starts over.
 *
 * @param elements - The canvas and the sound element.
 * @param options - The faces, what is said and the pace.
 * @returns The handle, what the sound element holds, and the listeners its events go to.
 */
export function useMorphingPortrait(elements: PortraitElements, options: UseMorphingPortraitOptions): MorphingPortraitState {
  const { canvas, sound } = elements;
  const { faces, cycle, clip, hold, morph, reducedMotion } = options;
  const [speaking, setSpeaking] = useState(false);
  const { turn, turned, placed, turnTo } = useTurn();
  const track = useTrack(cycle ? clip : undefined);
  const stilled = useRef(false);
  const shown = useRef(faces);
  const pace = useRef<ReelPace>({ hold, morph });
  const show = useRef<Show | undefined>(undefined);

  shown.current = faces;
  pace.current = { hold, morph };

  const files = filesOf(faces);
  const start = useCallback(async (gone: AbortSignal) => {
    turnTo(FIRST);

    if (canvas.current === null || files === "") return LOADING;

    const stand: Stand = {
      faces: shown.current,
      sound,
      still: () => stilled.current,
      pace: () => (stilled.current ? { ...pace.current, morph: 0 } : pace.current),
      turned,
      placed,
      turnTo,
      onSpeaking: setSpeaking,
      gone,
    };

    show.current = cycle ? byClock(stand, track) : byLines(stand);
    gone.addEventListener("abort", show.current.end);

    return await startedOn(canvas.current, show.current, stand);
  }, [canvas, cycle, files, placed, sound, track, turned, turnTo]);
  const { engine, status } = useEngine(start);

  useEffect(() => {
    stilled.current = reducedMotion ?? prefersReducedMotion();
    engine?.wake();

    if (!cycle || !stilled.current) return undefined;

    const passing = setInterval(() => engine?.pass(hold), hold * 1000);

    return () => clearInterval(passing);
  }, [engine, reducedMotion, cycle, hold, speaking]);

  const verbs = useMemo(() => ({
    speak: async () => await show.current?.speak(),
    stop: () => show.current?.stop(),
    face: () => engine?.face() ?? {},
  }), [engine]);
  const handle = useMemo(() => ({ status, index: turn.index, speaking, ...verbs }), [status, turn, speaking, verbs]);
  const onSound = useCallback(() => show.current?.onSound(), []);
  const onEnded = useCallback(() => show.current?.onEnded(), []);

  return { handle, audio: cycle ? clip?.audio : lineOf(faces, turn), onSound, onEnded };
}

/**
 * Tells one list of faces from another by what is loaded for them.
 *
 * @param faces - The faces.
 * @returns Their files' URLs, as one string.
 */
export function filesOf(faces: ReadonlyArray<MorphFace>): string {
  return faces.map(({ head, painting, clip }) => [head, painting, clip?.audio].join(" ")).join("\n");
}

/**
 * Keeps whose turn it is, for the frames drawn between a turn and the page's having taken it.
 *
 * @returns The turn, and how it is passed on.
 */
function useTurn(): Turning {
  const [turn, setTurn] = useState(FIRST);
  const turned = useRef(turn);
  const placed = useRef(turn);
  const turnTo = useCallback((next: Turn) => {
    turned.current = next;
    setTurn(next);
  }, []);

  useLayoutEffect(() => {
    placed.current = turn;
  }, [turn]);

  return { turn, turned, placed, turnTo };
}

/**
 * Answers the line of the face whose turn it is; for one with none another's, which is not played: the element stays
 * the one a press let sound.
 *
 * @param faces - The faces.
 * @param turn - The turn.
 * @returns The sound's URL; none when no face has a line.
 */
function lineOf(faces: ReadonlyArray<MorphFace>, turn: Turn): string | undefined {
  return turn.audio ?? faces[turn.index]?.clip?.audio ?? faces.find(({ clip }) => clip !== undefined)?.clip?.audio;
}

function byClock(stand: Stand, track: RefObject<PortraitTrack | undefined>): Show {
  const { sound, pace, onSpeaking } = stand;
  const told = (): void => onSpeaking(isPlaying(sound.current));

  return {
    files: async (files) => await Promise.resolve(files),
    pace,
    soundOf: () => undefined,
    track: () => track.current,
    active: () => isPlaying(sound.current),
    step: (seconds, reel) => reel.step(seconds),
    look: () => undefined,
    end: () => undefined,
    speak: () => playFromStart(sound.current),
    stop: () => sound.current?.pause(),
    onSound: told,
    onEnded: told,
  };
}

function byLines(stand: Stand): Show {
  const { faces, sound, pace, turned, placed, onSpeaking, gone } = stand;
  const ahead = new FacesAhead(faces, gone);
  const recital = new Recital({
    has: () => faces[turned.current.index]?.clip !== undefined,
    ready: () => placed.current === turned.current && ahead.heard(turned.current.index),
    unlock: () => unlocked(sound.current),
    play: () => playFromStart(sound.current),
    resume: async () => await sound.current?.play(),
    pause: () => sound.current?.pause(),
  }, { hold: () => pace().hold, onSpeaking, onFailure: (error) => console.warn("A line is not heard.", error) });

  return {
    files: (files) => ahead.files(files),
    pace: () => ({ ...pace(), hold: 0 }),
    soundOf: (index) => ahead.sound(index),
    track: () => ahead.track(turned.current.index),
    active: () => recital.active,
    step: (seconds, reel) => recital.step(seconds, reel),
    look: (seen) => recital.look(seen),
    end: () => recital.end(),
    speak: async () => {
      ahead.begin();
      await recital.speak();
    },
    stop: () => recital.stop(),
    onSound: () => {
      if (sound.current?.paused === true && !sound.current.ended) recital.silenced();
    },
    onEnded: () => recital.said(),
  };
}

/**
 * Has a sound element allowed to play later, whatever it then holds: started inside a press and stopped before it is
 * heard.
 *
 * @param sound - The element.
 * @throws Rejects when the browser refuses.
 */
async function unlocked(sound: HTMLAudioElement | null): Promise<void> {
  const started = sound?.play();

  sound?.pause();

  try {
    await started;
  } catch (error) {
    if (!(error instanceof DOMException && error.name === "AbortError")) throw error;
  }
}

async function startedOn(canvas: HTMLCanvasElement, show: Show, stand: Stand): Promise<Loaded> {
  const { faces, sound, still, turnTo, gone } = stand;

  try {
    const [{ MorphingStage }, first] = await Promise.all([import("../morph/morphing-stage.ts"), show.files(faces[0])]);
    const stage = await MorphingStage.load(canvas, first, gone);
    const reel = new FaceReel({
      open: async (files, over) => await stage.open(await show.files(files), over),
      morph: (face, share) => stage.morph(face, share),
    }, { faces, pace: show.pace, onTurn: (index) => turnTo({ index, audio: show.soundOf(index) }), gone });
    const engine = new PortraitEngine(stage, canvas, {
      still,
      asleep: () => false,
      speaking: () => still() && show.active(),
      weights: () => spokenWeights(sound.current, show.track()) ?? {},
      step: (seconds) => show.step(seconds, reel),
      onSeen: show.look,
    });

    return { status: "ready", failure: "", targets: stage.targets, engine };
  } catch (error) {
    if (!gone.aborted) console.warn("The portrait stays a painting.", error);

    show.end();

    return failed(error);
  }
}
