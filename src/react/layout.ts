import type { CSSProperties } from "react";

/** The painting's frame, within the portrait's own box and as wide: what the canvas is laid over. */
export const FRAME: CSSProperties = { position: "relative", width: "100%" };

/** The painting, as wide as the box and as tall as its own proportions make it. */
export const PICTURE: CSSProperties = { display: "block", width: "100%" };

/** The canvas, over the whole painting. */
export const CANVAS: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" };

/** The canvas while there is no head to show on it. */
export const HIDDEN: CSSProperties = { ...CANVAS, visibility: "hidden" };
