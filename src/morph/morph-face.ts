import type { PortraitClip } from "../player/load-track.ts";

/** One face of a head that becomes others. */
export type MorphFace = {
  /** The URL of its head, cut from its painting by the same builder as every other face's. */
  readonly head: string;
  /** The URL of its painting, of the same proportions as every other face's. */
  readonly painting: string;
  /** What the painting shows, for a reader who does not see it. */
  readonly alt: string;
  /** Its own line, said as its turn comes; a face with none is held in silence. */
  readonly clip?: PortraitClip;
};
