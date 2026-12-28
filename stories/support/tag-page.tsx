import { heardTrack } from "../../src/hearing.ts";
import { type CSSProperties, type FC, useRef } from "react";
import { expect, waitFor } from "storybook/test";

import type { HeadElement } from "../../src/head/head-element.ts";
import type { PortraitTrack } from "../../src/player/track.ts";
import { expectKnown, HEAD_LOADS_MS, holdSound, pressButton, soundOf } from "./plays.ts";

/** What a {@link TagPage} holds. */
export type TagPageProps = {
  /** The tag, as a page's author writes it. */
  tag: string;
  /** The sound its button has the head say; no button without one. */
  line?: string;
  /** How the head moves with it, where the page knows; heard in the sound when not given. */
  track?: PortraitTrack;
};

/** Either element: a head on a page. */
export type HeadTag = HeadElement<unknown>;

/** The page: the head, and the button under it. */
const PAGE: CSSProperties = { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12, font: "14px system-ui, sans-serif" };

/** A button of the page's own. */
export const BUTTON: CSSProperties = { padding: "6px 14px", border: "1px solid #c4c7d0", borderRadius: 6, background: "#fff", font: "inherit", cursor: "pointer" };

/**
 * A page of someone's own: the tag, as they wrote it, and a button of theirs that has the head speak.
 *
 * @param props - The tag and what it says.
 * @returns The page.
 */
export const TagPage: FC<TagPageProps> = (props) => {
  const { tag, line, track } = props;
  const page = useRef<HTMLDivElement>(null);
  const say = async (): Promise<void> => {
    try {
      await headIn(page.current as HTMLElement).say(line as string, track ?? heardTrack);
    } catch (error) {
      console.warn(error);
    }
  };

  return (
    <div ref={page} style={PAGE}>
      <div dangerouslySetInnerHTML={{ __html: tag }} />
      {line === undefined ? null : <button type="button" style={BUTTON} onClick={() => void say()}>Say it</button>}
    </div>
  );
};

/**
 * Finds the head on a page.
 *
 * @param root - The element holding the page.
 * @returns Its element, whichever of the two it is.
 */
export function headIn(root: HTMLElement): HeadTag {
  return root.querySelector("talking-head, add-a-face") as HeadTag;
}

/**
 * Finds what is in a head's shadow tree.
 *
 * @param head - The element.
 * @returns Its picture, its canvas, the link under it and what plays its sound, each where there is one.
 */
export function partsOf(head: HeadTag): { picture: HTMLImageElement | null; canvas: HTMLCanvasElement | null; link: HTMLAnchorElement | null; sound: HTMLAudioElement } {
  const tree = head.shadowRoot as ShadowRoot;

  return { picture: tree.querySelector("img"), canvas: tree.querySelector("canvas"), link: tree.querySelector("a"), sound: soundOf(tree) };
}

/**
 * Waits until a head is drawn over its picture, as wide as the page says and as tall as the picture.
 *
 * @param head - The element.
 * @param alt - What its picture shows.
 */
export async function expectAlive(head: HeadTag, alt: string): Promise<void> {
  await waitFor(async () => expect(partsOf(head).canvas).toHaveStyle({ visibility: "visible" }), { timeout: HEAD_LOADS_MS });
  await head.ready;

  const { picture, canvas } = partsOf(head);
  const { width, height } = head.getBoundingClientRect();

  await expect(picture).toBeVisible();
  await expect(picture).toHaveAttribute("alt", alt);
  await expect(height / width).toBeCloseTo(4 / 3, 1);
  await expect(boxOf(canvas)).toEqual(boxOf(picture));
}

/**
 * Reads where an element is on the page.
 *
 * @param element - The element.
 * @returns Its left, its top, its width and its height, in pixels; none of one that is not there.
 */
export function boxOf(element: Element | null): ReadonlyArray<number> {
  const { left, top, width, height } = element?.getBoundingClientRect() ?? new DOMRect();

  return [left, top, width, height];
}

/**
 * Has the head say its line by the page's button, with a real key, and holds the sound at a word: the mouth follows
 * the sound's time wherever it stands, and a play never waits for sound to be heard.
 *
 * @param root - The element holding the page.
 * @param seconds - The word's time in the sound.
 */
export async function sayAt(root: HTMLElement, seconds: number): Promise<void> {
  const head = headIn(root);
  const { sound } = partsOf(head);

  holdSound(sound, 0);
  await pressButton(root, "Say it");
  await waitFor(async () => expect(head.speaking).toBe(true));
  await expectKnown(sound);
  sound.currentTime = seconds;
}
