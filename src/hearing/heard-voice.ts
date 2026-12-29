import type { FaceWeights } from "../player/face-weights.ts";
import type { HeardVoice, LiveSound } from "../player/voice.ts";
import { connectLive } from "./live-source.ts";
import { MODEL_URL } from "./model.ts";

/** HeadAudio's worklet, whole in one file of the package, shipped beside the page's own scripts. */
const WORKLET_URL: string = new URL("@met4citizen/headaudio/dist/headworklet.min.mjs", import.meta.url).href;

/** The least weight a viseme is told at: below it the mouth is at rest. */
const LEAST_WEIGHT = 0.001;

/** The page's one context every sound followed is heard in, its worklet registered; made as the first is followed. */
let listening: Promise<AudioContext> | undefined = undefined;

/**
 * Hears a voice in a sound as it plays — a call's stream, the element playing it —, by HeadAudio's worklet: a
 * `VoiceMaker`. The sound stays the page's to play; the mouth is some 0.1 s behind it. Follow it after a press: a
 * browser runs no audio context before one.
 *
 * @param sound - The stream, or the element.
 * @returns The voice, and what ends the hearing.
 * @throws Rejects when the worklet or the model cannot be loaded, or the stream has no sound in it.
 */
export async function heardVoice(sound: LiveSound): Promise<HeardVoice> {
  const [context, { HeadAudio }] = await Promise.all([listeningContext(), import("@met4citizen/headaudio/modules/headaudio.mjs")]);
  const node = new HeadAudio(context);
  const levels = new Map<string, number>();
  let read: number | undefined = undefined;

  await node.loadModel(MODEL_URL);

  node.onvalue = (name, value) => {
    if (value > LEAST_WEIGHT) levels.set(name, value);
    else levels.delete(name);
  };

  const disconnect = connectLive(context, sound, node);

  if (context.state === "suspended") void context.resume().catch(() => undefined);

  return {
    voice: (): FaceWeights | undefined => {
      const now = performance.now();

      node.update(now - (read ?? now));
      read = now;

      return levels.size === 0 ? undefined : Object.fromEntries(levels);
    },
    close: () => {
      disconnect();
      node.stop();
      node.onvalue = null;
    },
  };
}

/**
 * Answers the context sounds are heard in, HeadAudio's worklet registered in it; one that could not be made is made
 * again the next time.
 *
 * @returns The context.
 * @throws Rejects when the worklet cannot be loaded.
 */
async function listeningContext(): Promise<AudioContext> {
  const made = listening ?? registered();

  listening = made;

  try {
    return await made;
  } catch (error) {
    if (listening === made) listening = undefined;

    throw error;
  }
}

async function registered(): Promise<AudioContext> {
  const context = new AudioContext();

  await context.audioWorklet.addModule(WORKLET_URL);

  return context;
}
