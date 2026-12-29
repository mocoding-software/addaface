import { expect, spyOn, userEvent, waitFor, within } from "storybook/test";

import type { FaceWeights } from "../../src/player/face-weights.ts";
import type { LivingPortraitStatus } from "../../src/react/use-living-portrait.ts";

/**
 * How long a head may take to load and be drawn once, in milliseconds: two megabytes, and its shaders compiled. A
 * pipeline's machine draws in software on two cores, some seven times slower than a laptop; a wait ends as soon as
 * what it waits for is there, so a long one costs a run that passes nothing.
 */
export const HEAD_LOADS_MS = 90_000;

/** How long a line's mouth may take to be heard in its sound, in milliseconds: the model fetched, the sound decoded. */
export const MOUTH_HEARD_MS = 45_000;

/** What a visitor who asks for less motion is matched by. */
const LESS_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * Presses keys on the run's real keyboard — Playwright's — in a vitest run, and on user-event's simulated one in a
 * Storybook someone is looking at: a browser lets sound start from a real press alone, and a page being looked at has
 * had one.
 *
 * @param keys - The keys, in user-event's syntax: `{Enter}`.
 */
export async function pressKeys(keys: string): Promise<void> {
  if (Reflect.has(globalThis, "__vitest_browser__")) {
    const browser = await import("vitest/browser");

    await browser.userEvent.keyboard(keys);

    return;
  }

  await userEvent.keyboard(keys);
}

/**
 * Presses a button by its name, with a real key.
 *
 * @param root - The element holding it.
 * @param name - What it says.
 */
export async function pressButton(root: HTMLElement, name: string): Promise<void> {
  const button = await within(root).findByRole("button", { name });

  button.focus();
  await pressKeys("{Enter}");
}

/**
 * Sets how fast a sound element plays, the clips it is given later too: 0 holds each where it is, so a play never
 * waits for sound to be heard nor lets a clip run.
 *
 * @param sound - The element.
 * @param rate - The rate.
 */
export function holdSound(sound: HTMLAudioElement, rate: number): void {
  sound.defaultPlaybackRate = rate;
  sound.playbackRate = rate;
}

/**
 * Waits until a sound element knows the clip it holds: its length, and so any time in it.
 *
 * @param sound - The element.
 */
export async function expectKnown(sound: HTMLAudioElement): Promise<void> {
  await waitFor(async () => expect(sound.readyState).toBeGreaterThanOrEqual(HTMLMediaElement.HAVE_METADATA), { timeout: MOUTH_HEARD_MS });
}

/**
 * Finds what a head's sound is played by.
 *
 * @param root - The element holding it, or a head's shadow tree.
 * @returns Its element.
 * @throws When there is nothing to say.
 */
export function soundOf(root: ParentNode): HTMLAudioElement {
  const sound = root.querySelector("audio");

  if (sound === null) throw new Error("There is no sound element.");

  return sound;
}

/**
 * The shapes of a word that a face holds.
 *
 * @param weights - What the face shows.
 * @returns Their names.
 */
export function visemesOf(weights: FaceWeights): ReadonlyArray<string> {
  return Object.entries(weights).filter(([name, weight]) => name.startsWith("viseme_") && weight > 0.1).map(([name]) => name);
}

/**
 * Waits until a portrait is as far as a status.
 *
 * @param root - The element holding the portrait's host.
 * @param status - The status.
 */
export async function expectStatus(root: HTMLElement, status: LivingPortraitStatus): Promise<void> {
  await waitFor(async () => expect(within(root).getByLabelText("Status")).toHaveAttribute("data-status", status), { timeout: HEAD_LOADS_MS });
}

/**
 * Reads what a portrait's face shows now.
 *
 * @param root - The element holding the portrait's host.
 * @returns Its weights.
 */
export function faceOf(root: HTMLElement): FaceWeights {
  return JSON.parse(within(root).getByLabelText("Face").dataset.face ?? "{}") as FaceWeights;
}

/**
 * Waits until one of a portrait's targets is well away from rest.
 *
 * @param root - The element holding the portrait's host.
 * @param targets - The targets.
 */
export async function expectMoved(root: HTMLElement, targets: RegExp): Promise<void> {
  await waitFor(async () => expect(Math.max(0, ...Object.entries(faceOf(root)).filter(([name]) => targets.test(name)).map(([, weight]) => weight))).toBeGreaterThan(0.1), { timeout: MOUTH_HEARD_MS });
}

/**
 * Has a portrait speak by its button, with a real key, and holds the clip at a word until {@link stopSpeaking}. Whether
 * sound is heard is not asked: the face follows the clip's time wherever it stands.
 *
 * @param root - The element holding the portrait's host.
 * @param seconds - The word's time in the clip.
 */
export async function speakAt(root: HTMLElement, seconds: number): Promise<void> {
  const sound = soundOf(root);

  holdSound(sound, 0);

  if (sound.preload !== "none") await expectKnown(sound);

  await pressButton(root, "Say it");
  await waitFor(async () => expect(sound.paused).toBe(false), { timeout: MOUTH_HEARD_MS });
  await expectKnown(sound);
  sound.currentTime = seconds;
}

/**
 * Stops a portrait by its button, waits for it to have stopped, and lets the next clip run.
 *
 * @param root - The element holding the portrait's host.
 */
export async function stopSpeaking(root: HTMLElement): Promise<void> {
  await pressButton(root, "Stop");
  await within(root).findByRole("button", { name: "Say it" });
  holdSound(soundOf(root), 1);
}

/**
 * Has the line being said be over, as the element says it is at its end: a play lets no clip run to it.
 *
 * @param root - The element holding the portrait's host.
 */
export function endLine(root: HTMLElement): void {
  soundOf(root).dispatchEvent(new Event("ended"));
}

/**
 * How many times a head draws while a scene plays, counted at its WebGL context.
 *
 * @param root - The element holding its canvas, or a head's shadow tree.
 * @param scene - What the play does meanwhile.
 * @returns The draws; not a number where there is no context.
 */
export async function drawsDuring(root: ParentNode, scene: () => Promise<void>): Promise<number> {
  const context = root.querySelector("canvas")?.getContext("webgl2");
  const drawn = { times: 0 };

  if (context === undefined || context === null) return Number.NaN;

  const draw = context.drawElements.bind(context);

  context.drawElements = (...drawing) => {
    drawn.times += 1;
    draw(...drawing);
  };

  try {
    await scene();
  } finally {
    Reflect.deleteProperty(context, "drawElements");
  }

  return drawn.times;
}

/** Waits for the next frame the page draws. */
export async function nextFrame(): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
}

/** Waits for five frames: long enough for what a change wakes to be drawn. */
export async function someFrames(): Promise<void> {
  for (let frame = 0; frame < 5; frame++) await nextFrame();
}

/** Waits for sixty frames, a second: long enough for what should not happen to have happened. */
export async function manyFrames(): Promise<void> {
  for (let round = 0; round < 12; round++) await someFrames();
}

/**
 * Makes the page answer `prefers-reduced-motion: reduce` as a visitor's setting does, every other query as before —
 * `all`, which always matches, stands in for it. A story's `beforeEach`.
 *
 * @returns Puts the page's own `matchMedia` back.
 */
export function preferReducedMotion(): () => void {
  const matchMedia = window.matchMedia.bind(window);

  window.matchMedia = (query: string): MediaQueryList => matchMedia(query === LESS_MOTION ? "all" : query);

  return () => {
    window.matchMedia = matchMedia;
  };
}

/**
 * Has the page's `fetch` remember what is asked of it, every request going through. A story's `beforeEach`.
 *
 * @returns Puts the page's own back.
 */
export function watchingNetwork(): () => void {
  const watching = spyOn(globalThis, "fetch");

  return () => watching.mockRestore();
}

/**
 * Lists what the page has asked the network for by `fetch` since {@link watchingNetwork}, among the addresses holding
 * some text.
 *
 * @param part - The text: a file's address, or a part of it.
 * @returns The addresses asked for, sorted.
 */
export function askedFor(part: string): ReadonlyArray<string> {
  const { calls } = (globalThis.fetch as unknown as { mock: { calls: ReadonlyArray<ReadonlyArray<unknown>> } }).mock;

  return calls.map(([address]) => String(address)).filter((address) => address.includes(part)).toSorted();
}
