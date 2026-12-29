/** The two files a portrait is made of. */
export type PortraitFiles = {
  /** The head's `.glb`, cut from the painting. */
  readonly head: string;
  /** The painting. */
  readonly painting: string;
};
