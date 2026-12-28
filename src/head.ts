/** The generic head: a picture and the head built from it, by their two addresses. It names no host. */
export { createHead, type Head, type HeadFiles, type HeadOptions } from "./head/create-head.ts";
export type { ClipSound } from "./head/head-sound.ts";
export type { FaceWeights } from "./player/face-weights.ts";
export type { PortraitTrack, TrackMaker, TrackSource } from "./player/track.ts";
export type { HeardVoice, LiveSound, Voice, VoiceMaker, VoiceSource } from "./player/voice.ts";
