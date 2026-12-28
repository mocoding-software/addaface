/**
 * What `embed.js` is built from: both elements, defined as the script loads, and the hearing as what makes a track
 * where `say` is handed none, and hears a voice in a stream or an element `follow` is handed — loaded as the first
 * such clip is said or sound followed, so a page that does neither fetches none of it.
 */
import "./head/element.ts";
import "./element.ts";

import { HeadElement } from "./head/head-element.ts";

HeadElement.track ??= async (sound) => {
  const { heardTrack } = await import("./hearing/heard-tracks.ts");

  return await heardTrack(sound);
};

HeadElement.hearer ??= async (sound) => {
  const { heardVoice } = await import("./hearing/heard-voice.ts");

  return await heardVoice(sound);
};
