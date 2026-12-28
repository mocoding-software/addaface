/** The React binding: a head, and one that becomes others, as components. `react` is the consumer's own. */
export type { MorphFace } from "./morph/morph-face.ts";
export type { FaceWeights } from "./player/face-weights.ts";
export type { PortraitClip } from "./player/load-track.ts";
export type { PortraitTrack, TrackMaker, TrackSource } from "./player/track.ts";
export type { HeardVoice, LiveSound, Voice, VoiceMaker } from "./player/voice.ts";
export { LivingPortrait, type LivingPortraitProps } from "./react/living-portrait.tsx";
export { MorphingPortrait, type MorphingPortraitHandle, type MorphingPortraitProps } from "./react/morphing-portrait.tsx";
export type { LivingPortraitHandle, LivingPortraitStatus, UseLivingPortraitOptions } from "./react/use-living-portrait.ts";
