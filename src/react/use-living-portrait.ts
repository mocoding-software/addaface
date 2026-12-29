import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { FaceWeights } from "../player/face-weights.ts";
import { loadTrack, type PortraitClip } from "../player/load-track.ts";
import { PortraitEngine, type PortraitEngineOptions } from "../player/portrait-engine.ts";
import type { PortraitFiles } from "../player/portrait-files.ts";
import { type PortraitTrack, weightsAt } from "../player/track.ts";
import type { Voice } from "../player/voice.ts";

/** How far a portrait is: its head loading, laid over the painting, or not to be had. The painting shows throughout. */
export type LivingPortraitStatus = "loading" | "ready" | "failed";

/** What a portrait is made of and asked for. */
export type UseLivingPortraitOptions = {
  /** The head's URL. */
  readonly head: string;
  /** The painting's URL. */
  readonly painting: string;
  /** What it says, once asked to speak. */
  readonly clip?: PortraitClip;
  /** What the face holds while it does not speak; its painted expression when not given. */
  readonly weights?: FaceWeights;
  /**
   * A sound the page plays itself: read as each frame is drawn, it answers what that sound asks of the face now, and
   * none while it is silent. A new function for each line wakes a face that stands still.
   */
  readonly voice?: PortraitVoice;
  /** Whether it has no idle motion; read from `prefers-reduced-motion` when not given. A change keeps the head. */
  readonly reducedMotion?: boolean;
  /**
   * Whether it sleeps: the face eases to the painting's pose and stands there, whatever is said, no frame drawn. The
   * head stays, so it wakes at once, easing back. Awake when not given.
   */
  readonly asleep?: boolean;
};

/** Reads what a sound of the page's own asks of the face now; none while it is silent. */
export type PortraitVoice = Voice;

/** The two elements a portrait lives in. */
export type PortraitElements = {
  /** Where the head is drawn. */
  readonly canvas: RefObject<HTMLCanvasElement | null>;
  /** What plays the clip; its time is the face's. */
  readonly sound: RefObject<HTMLAudioElement | null>;
};

/** A living portrait as its page drives it. */
export type LivingPortraitHandle = {
  /** How far it is. */
  readonly status: LivingPortraitStatus;
  /** Why the head could not be had; empty otherwise. */
  readonly failure: string;
  /** The morph targets the face answers to; none until ready. */
  readonly targets: ReadonlyArray<string>;
  /** Whether it is speaking its clip; a sound of the page's own (`voice`) is the page's to know. */
  readonly speaking: boolean;
  /** Speaks the clip from its start: call it inside a press. Rejects when refused, or stopped before it starts. */
  readonly speak: () => Promise<void>;
  /** Stops speaking. */
  readonly stop: () => void;
  /** Reads the weights the face shows now, the idle motion's among them. */
  readonly face: () => FaceWeights;
};

/** What {@link useLivingPortrait} answers: the handle, and what the clip's element tells it. */
export type LivingPortraitState = {
  /** What the page is handed. */
  readonly handle: LivingPortraitHandle;
  /** Tells it that the clip's element started, or stopped for whatever reason. */
  readonly onSound: () => void;
};

/** How far a head is, and the engine drawing it once ready. */
export type Loaded = Pick<LivingPortraitHandle, "failure" | "status" | "targets"> & {
  /** What draws it. */
  readonly engine?: PortraitEngine;
};

/** The face at rest. */
const REST: FaceWeights = {};

/** A head not there yet. */
export const LOADING: Loaded = { status: "loading", failure: "", targets: [] };

/**
 * Brings a painting to life from a component: loads the head and three.js once mounted, lays the head over the
 * painting, and moves it by the clip its sound element plays. A new head or painting starts over; a new clip is
 * readied before it is spoken. Unmounting stops the clip and frees the stage.
 *
 * @param elements - The canvas and the sound element.
 * @param options - The files, the clip and the motion.
 * @returns The handle, and the listener the sound element's events go to.
 */
export function useLivingPortrait(elements: PortraitElements, options: UseLivingPortraitOptions): LivingPortraitState {
  const { canvas, sound } = elements;
  const { head, painting, clip, weights = REST, reducedMotion, voice, asleep = false } = options;
  const [speaking, setSpeaking] = useState(false);
  const track = useTrack(clip);
  const held = useRef(weights);

  held.current = weights;

  const voiced = useRef(voice);

  voiced.current = voice;

  const sleeping = useRef(asleep);

  sleeping.current = asleep;

  const stilled = useRef(false);
  const motion = useMemo((): PortraitEngineOptions => ({
    still: () => stilled.current,
    asleep: () => sleeping.current,
    speaking: () => isPlaying(sound.current) || voiced.current?.() !== undefined,
    weights: () => spokenWeights(sound.current, track.current) ?? voiced.current?.() ?? held.current,
  }), [sound, track]);

  const start = useCallback((gone: AbortSignal) => startedOn(canvas.current, { head, painting }, motion, gone), [canvas, head, painting, motion]);
  const { engine, status, failure, targets } = useEngine(start);

  useEffect(() => {
    stilled.current = reducedMotion ?? prefersReducedMotion();
    engine?.wake();
  }, [engine, reducedMotion, weights, speaking, voice, asleep]);

  const verbs = useMemo(() => ({
    speak: () => playFromStart(sound.current),
    stop: () => sound.current?.pause(),
    face: () => engine?.face() ?? REST,
  }), [sound, engine]);

  const handle = useMemo(() => ({ status, failure, targets, speaking, ...verbs }), [status, failure, targets, speaking, verbs]);
  const onSound = useCallback(() => setSpeaking(isPlaying(sound.current)), [sound]);

  return { handle, onSound };
}

/**
 * Starts an engine once mounted, and frees it as the component goes or another is to be started.
 *
 * @param start - Loads what the engine draws and starts it; a new function starts over.
 * @returns How far the head is, and the engine drawing it once ready.
 */
export function useEngine(start: (gone: AbortSignal) => Promise<Loaded>): Loaded {
  const [loaded, setLoaded] = useState(LOADING);

  useEffect(() => {
    const gone = new AbortController();

    void (async () => {
      const outcome = await start(gone.signal);

      if (gone.signal.aborted) {
        outcome.engine?.dispose();

        return;
      }

      gone.signal.addEventListener("abort", () => outcome.engine?.dispose());
      setLoaded(outcome);
    })();

    return () => {
      gone.abort();
      setLoaded(LOADING);
    };
  }, [start]);

  return loaded;
}

/**
 * Answers a head that is not to be had.
 *
 * @param error - Why.
 * @returns It, saying so.
 */
export function failed(error: unknown): Loaded {
  return { status: "failed", failure: messageOf(error), targets: [] };
}

/**
 * Readies a clip's track as it is handed over, so the face has it before the clip is asked for. A track that cannot be
 * had leaves the mouth shut while the clip plays, and says so in the console.
 *
 * @param clip - The clip.
 * @returns Its track, once there.
 */
export function useTrack(clip: PortraitClip | undefined): RefObject<PortraitTrack | undefined> {
  const ready = useRef<PortraitTrack | undefined>(undefined);
  const audio = clip?.audio;
  const track = clip?.track;

  useEffect(() => {
    let gone = false;

    const load = async (): Promise<void> => {
      if (audio === undefined || track === undefined) return;

      try {
        const loaded = await loadTrack({ audio, track });

        if (!gone) ready.current = loaded;
      } catch (error) {
        console.warn(`The portrait's mouth stays shut: ${messageOf(error)}`);
      }
    };

    void load();

    return () => {
      gone = true;
      ready.current = undefined;
    };
  }, [audio, track]);

  return ready;
}

/**
 * Tells whether a sound element plays.
 *
 * @param sound - The element.
 * @returns Whether it does.
 */
export function isPlaying(sound: HTMLAudioElement | null): boolean {
  return sound !== null && !sound.paused && !sound.ended;
}

/**
 * Reads what a clip asks of the face now.
 *
 * @param sound - What plays it.
 * @param track - Its track, once there.
 * @returns The weights; none while it does not play or its track is not there.
 */
export function spokenWeights(sound: HTMLAudioElement | null, track: PortraitTrack | undefined): FaceWeights | undefined {
  return sound === null || track === undefined || !isPlaying(sound) ? undefined : weightsAt(track, sound.currentTime);
}

/**
 * Plays a clip from its start.
 *
 * @param sound - What plays it.
 * @throws Rejects when the browser refuses, or it is stopped before it starts.
 */
export async function playFromStart(sound: HTMLAudioElement | null): Promise<void> {
  if (sound === null) return;

  sound.currentTime = 0;
  await sound.play();
}

/**
 * Reads the visitor's own setting.
 *
 * @returns Whether they ask for less motion.
 */
export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

async function startedOn(canvas: HTMLCanvasElement | null, files: PortraitFiles, options: PortraitEngineOptions, gone: AbortSignal): Promise<Loaded> {
  if (canvas === null) return LOADING;

  try {
    const { PortraitStage } = await import("../player/portrait-stage.ts");
    const stage = await PortraitStage.load(canvas, files, gone);

    return { status: "ready", failure: "", targets: stage.targets, engine: new PortraitEngine(stage, canvas, options) };
  } catch (error) {
    return failed(error);
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
