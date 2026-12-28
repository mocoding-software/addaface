/** A face made on addaface.com, on a page: a head by its account and key, and the link to the site under it. */
export { createFace, type Face, type FaceAddresses, type FaceOptions, type FaceSource, type NamedFace } from "./face/create-face.ts";
export { FACES_BASE } from "./face/faces-base.ts";
export { type FaceRefusal, FaceRefused } from "./face/public-file.ts";
export type { ClipSound } from "./head/head-sound.ts";
export type { FaceWeights } from "./player/face-weights.ts";
export type { PortraitTrack, TrackMaker, TrackSource } from "./player/track.ts";
export type { HeardVoice, LiveSound, Voice, VoiceMaker, VoiceSource } from "./player/voice.ts";
