import { Processor } from "@met4citizen/headaudio/modules/processor.mjs";
import { Training } from "@met4citizen/headaudio/modules/training.mjs";

import type { PortraitTrack } from "../player/track.ts";
import { MODEL_URL } from "./model.ts";
import { type HeardViseme, visemeTrack, VISEMES } from "./viseme-track.ts";

/** The rate HeadAudio hears at, in samples a second; a clip is decoded to it. */
const SAMPLE_RATE = 16_000;

/**
 * How long after a viseme is spoken its mouth would be seen, in seconds: HeadAudio names it by a vote of its last six
 * windows, and the mouth takes a tenth of a second to get there. The track is moved back by as much.
 */
const LATENCY_SECONDS = 0.1;

/** The silence heard after a clip, in seconds, which ends its last viseme. */
const CLOSING_SECONDS = 0.2;

/**
 * Makes the track of a clip that was recorded with none, from its sound alone. The clip is decoded and heard whole, at
 * once, by the code HeadAudio's worklet runs, so nothing sounds, no press is needed and the same clip answers the same
 * track.
 *
 * @param audio - The clip's URL, or its bytes in a container the browser decodes; the bytes are left as they are.
 * @returns The track, over the visemes that move a mouth.
 * @throws Rejects when the clip or the model cannot be loaded, or the clip decoded.
 */
export async function trackFromSound(audio: ArrayBuffer | string): Promise<PortraitTrack> {
  const [clip, { model }] = await Promise.all([decoded(audio), new Training().loadModel(MODEL_URL)]);
  const heard: Array<HeardViseme> = [];
  const listener = new Processor({ sampleRate: SAMPLE_RATE }, {
    port: {
      postMessage: (told) => {
        const at = told.t - LATENCY_SECONDS;

        if (told.event !== "started") heard.push(told.event === "viseme" ? { at, name: VISEMES[told.viseme] } : { at });
      },
    },
  });

  listener.classifier.import({ model });
  listener.process(clip.getChannelData(0));
  listener.process(new Float32Array(CLOSING_SECONDS * SAMPLE_RATE));

  return visemeTrack(heard, clip.duration);
}

async function decoded(audio: ArrayBuffer | string): Promise<AudioBuffer> {
  return await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(typeof audio === "string" ? await fetched(audio) : audio.slice(0));
}

async function fetched(audio: string): Promise<ArrayBuffer> {
  const response = await fetch(audio);

  if (!response.ok) throw new Error(`Could not load ${audio}`);

  return await response.arrayBuffer();
}
