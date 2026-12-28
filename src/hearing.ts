/**
 * Hearing how a sound moves a mouth: a track in a clip's sound, what a page hands `say` or a clip where it has no
 * recorded one, and a voice in a sound as it plays, what it hands `follow` for a stream or an element. It stands on
 * HeadAudio, an optional peer dependency — install `@met4citizen/headaudio` to import this entry.
 */
export { trackFromSound } from "./hearing/head-audio.ts";
export { heardVoice } from "./hearing/heard-voice.ts";
export { heardTrack } from "./hearing/heard-tracks.ts";
