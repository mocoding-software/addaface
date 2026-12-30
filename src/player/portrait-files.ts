/** The two files a portrait is made of, by their addresses. */
export type PortraitAddresses = {
  /** The URL of the head's `.glb`, cut from the painting. */
  readonly head: string;
  /** The painting's URL. */
  readonly painting: string;
};

/** The two files a portrait is made of, each by its address or as what the page holds of it already. */
export type PortraitFiles = {
  /** The head's `.glb`, cut from the painting: its address, or its bytes. */
  readonly head: Blob | string;
  /** The painting: its address, its bytes, or the element the page shows it in, loaded as another site's. */
  readonly painting: Blob | HTMLImageElement | string;
};
