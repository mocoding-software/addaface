import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";

import { CAST, MISSING, SPEAKING_CAST, WORD_SECONDS } from "./support/fixtures.ts";
import { MorphHost } from "./support/morph-host.tsx";
import { askedFor, drawsDuring, endLine, expectMoved, expectStatus, faceOf, holdSound, manyFrames, pressButton, someFrames, soundOf, speakAt, stopSpeaking, watchingNetwork } from "./support/plays.ts";

/** The React component: Otto becoming the bear and back — a drawing and a render, two heads, one canvas. */
const meta = {
  title: "React/MorphingPortrait",
  component: MorphHost,
  argTypes: {
    cycle: { control: "boolean" },
    speaks: { control: "boolean" },
    hold: { control: { type: "number", step: 0.1 } },
    morph: { control: { type: "number", step: 0.1 } },
    reducedMotion: { control: "boolean" },
  },
} satisfies Meta<typeof MorphHost>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Faces that change by the clock, over one clip, quickly. */
const BY_THE_CLOCK = { cycle: true, speaks: true, hold: 0.3, morph: 0.4 } as const;

/** Faces that say their lines, the morph between them short. */
const BY_THEIR_LINES = { faces: SPEAKING_CAST, morph: 0.4 } as const;

/** The visemes heard in a sound. */
const VISEME = /^viseme_/u;

/** A face that is not there. */
const NOBODY = { head: MISSING.head, painting: MISSING.picture, alt: "Nobody" };

/** Long enough for a head to load and be handed over on a pipeline's machine, in milliseconds. */
const TURNS_MS = 90_000;

/**
 * Asked to speak, the first face says its line, becomes the second, which says its own by the same element, and comes
 * back to the first, silent. Until then nothing turns, nothing is heard, the element has fetched none of its line and
 * the page nothing of the second face.
 */
export const Reciting: Story = {
  args: { ...BY_THEIR_LINES, hold: 0 },
  beforeEach: watchingNetwork,
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");
    await manyFrames();
    await expect(turnsOf(canvasElement)).toEqual(["0"]);

    const sound = soundOf(canvasElement);

    await expect(sound.paused).toBe(true);
    await expect(sound.readyState).toBe(HTMLMediaElement.HAVE_NOTHING);
    await expect(askedFor("/otto/")).toHaveLength(2);
    await expect([...askedFor("/bear/"), ...askedFor("/lines/")]).toEqual([]);
    await speakAt(canvasElement, WORD_SECONDS.otto);
    await expectMoved(canvasElement, VISEME);
    await expect(turnsOf(canvasElement)).toEqual(["0"]);

    const { duration } = sound;

    endLine(canvasElement);
    await expectSaying(canvasElement, "0 1");
    await expect(askedFor("/bear/")).toHaveLength(2);
    await expect(soundOf(canvasElement)).toBe(sound);
    await expect(within(canvasElement).getByRole("img", { name: CAST[1].alt })).toBeVisible();
    await waitFor(async () => expect(Math.abs(sound.duration - duration)).toBeGreaterThan(0.1));
    sound.currentTime = WORD_SECONDS.bear;
    await expectMoved(canvasElement, VISEME);
    await expect(within(canvasElement).getByRole("button", { name: "Stop" })).toBeVisible();
    endLine(canvasElement);
    await within(canvasElement).findByRole("button", { name: "Say it" });
    await expectTurns(canvasElement, "0 1 0");
    await manyFrames();
    await expect(turnsOf(canvasElement)).toEqual(["0", "1", "0"]);
    await expect(Object.keys(faceOf(canvasElement)).filter((name) => VISEME.test(name))).toEqual([]);
    await expect(canvasElement.querySelectorAll("canvas")).toHaveLength(1);
  },
};

/** Stopped, the face shown falls silent and stays; asked again, it is the one that speaks. */
export const Stopped: Story = {
  args: BY_THEIR_LINES,
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");
    await speakAt(canvasElement, WORD_SECONDS.otto);
    endLine(canvasElement);
    await expectSaying(canvasElement, "0 1");
    await stopSpeaking(canvasElement);
    await expect(soundOf(canvasElement).paused).toBe(true);
    await manyFrames();
    await expect(turnsOf(canvasElement)).toEqual(["0", "1"]);
    await speakAt(canvasElement, WORD_SECONDS.bear);
    await expectMoved(canvasElement, VISEME);
    endLine(canvasElement);
    await expectTurns(canvasElement, "0 1 0");
    await within(canvasElement).findByRole("button", { name: "Say it" });
  },
};

/** Pressed before the head is there, the line begins once it is, by the press's leave. */
export const PressedEarly: Story = {
  args: BY_THEIR_LINES,
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole("button", { name: "Say it" });
    holdSound(soundOf(canvasElement), 0);
    await pressButton(canvasElement, "Say it");
    await within(canvasElement).findByRole("button", { name: "Stop" });
    await expectStatus(canvasElement, "ready");
    await expectSaying(canvasElement, "0");
    await stopSpeaking(canvasElement);
  },
};

/** Off the screen the line is held at its word, and goes on from there once the face is back. */
export const HeldOffScreen: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div data-scroller tabIndex={0} style={{ height: "100vh", overflowY: "auto" }}>
      <MorphHost {...BY_THEIR_LINES} />
      <div style={{ height: "200vh" }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const scroller = canvasElement.querySelector("[data-scroller]") as HTMLElement;
    const sound = soundOf(canvasElement);

    await expectStatus(canvasElement, "ready");
    await speakAt(canvasElement, WORD_SECONDS.otto);
    scroller.scrollTo({ top: scroller.scrollHeight });
    await waitFor(async () => expect(sound.paused).toBe(true));
    await expect(within(canvasElement).getByRole("button", { name: "Stop" })).toBeInTheDocument();
    scroller.scrollTo({ top: 0 });
    await waitFor(async () => expect(sound.paused).toBe(false));
    await expect(sound.currentTime).toBeCloseTo(WORD_SECONDS.otto, 1);
    await stopSpeaking(canvasElement);
  },
};

/** Under reduced motion the faces still say their lines, each cut to; then nothing is drawn. */
export const RecitingStill: Story = {
  args: { faces: SPEAKING_CAST, reducedMotion: true },
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");
    await speakAt(canvasElement, WORD_SECONDS.otto);
    await expectMoved(canvasElement, VISEME);
    endLine(canvasElement);
    await expectSaying(canvasElement, "0 1");
    endLine(canvasElement);
    await expectTurns(canvasElement, "0 1 0");
    await within(canvasElement).findByRole("button", { name: "Say it" });
    await waitFor(async () => expect(await drawsDuring(canvasElement, someFrames)).toBe(0));
  },
};

/** A face that cannot be had is passed over, and one with nothing to say is held for a moment. */
export const Speechless: Story = {
  args: { faces: [SPEAKING_CAST[0], NOBODY, CAST[1]], hold: 0.3, morph: 0.4 },
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");
    await speakAt(canvasElement, WORD_SECONDS.otto);
    endLine(canvasElement);
    await expectTurns(canvasElement, "0 2 0");
    await within(canvasElement).findByRole("button", { name: "Say it" });
  },
};

/** By the clock, one face becomes the other and comes back, on the canvas and in the context it began with. */
export const Morphing: Story = {
  args: { cycle: true, hold: 0.3, morph: 0.4 },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("img", { name: CAST[0].alt })).toBeVisible();
    await expectStatus(canvasElement, "ready");

    const canvas = canvasElement.querySelector("canvas");

    await expectTurns(canvasElement, "0 1 0");
    await expect(canvasElement.querySelectorAll("canvas")).toHaveLength(1);
    await expect(canvasElement.querySelector("canvas")).toBe(canvas);
    await expect(canvas?.getContext("webgl2")?.isContextLost()).toBe(false);
    await expect(canvasElement.querySelector("audio")).toBeNull();
  },
};

/** The faces go on changing while the clip is spoken, which stands at a word: a play lets no clip run. */
export const Speaking: Story = {
  args: BY_THE_CLOCK,
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");
    await expect(canvasElement.querySelector("audio")).toHaveAttribute("loop");
    await speakAt(canvasElement, WORD_SECONDS.otto);
    await expectMoved(canvasElement, VISEME);

    const before = turnsOf(canvasElement).length;

    await waitFor(async () => expect(turnsOf(canvasElement).length).toBeGreaterThan(before + 1), { timeout: TURNS_MS });
    await expect(within(canvasElement).getByRole("button", { name: "Stop" })).toBeVisible();
    await stopSpeaking(canvasElement);
  },
};

/** Under reduced motion a face is cut to, drawn once, and nothing is drawn until the next. */
export const ReducedMotion: Story = {
  args: { cycle: true, hold: 1.5, reducedMotion: true },
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");
    await expectTurns(canvasElement, "0 1");
    await expect(await drawsDuring(canvasElement, someFrames)).toBe(0);
    await expect(faceOf(canvasElement)).toEqual({});
    await expectTurns(canvasElement, "0 1 0");
  },
};

/** Off the screen the face is held, however long; back on it, it goes on. */
export const OffScreen: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div data-scroller tabIndex={0} style={{ height: "100vh", overflowY: "auto" }}>
      <MorphHost cycle hold={0.3} morph={0.4} />
      <div style={{ height: "200vh" }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const scroller = canvasElement.querySelector("[data-scroller]") as HTMLElement;

    await expectStatus(canvasElement, "ready");
    await expectTurns(canvasElement, "0 1");
    scroller.scrollTo({ top: scroller.scrollHeight });
    await waitFor(async () => expect(await drawsDuring(canvasElement, someFrames)).toBe(0));

    const held = turnsOf(canvasElement).length;

    await expect(await drawsDuring(canvasElement, manyFrames)).toBe(0);
    await expect(turnsOf(canvasElement)).toHaveLength(held);
    scroller.scrollTo({ top: 0 });
    await waitFor(async () => expect(turnsOf(canvasElement).length).toBeGreaterThan(held), { timeout: TURNS_MS });
  },
};

/** A face that cannot be had is passed over, and the others go on. */
export const PassedOver: Story = {
  args: { cycle: true, faces: [CAST[0], NOBODY, CAST[1]], hold: 0.3, morph: 0.4 },
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");
    await expectTurns(canvasElement, "0 2 0");
  },
};

/** With no first head the first picture stands, and nothing else is loaded. */
export const Failed: Story = {
  args: { faces: [{ ...CAST[0], head: MISSING.head }, CAST[1]] },
  beforeEach: watchingNetwork,
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "failed");
    await expect(within(canvasElement).getByRole("img", { name: CAST[0].alt })).toBeVisible();
    await expect(canvasElement.querySelector("canvas")).not.toBeVisible();
    await expect([...askedFor("/bear/"), ...askedFor("/lines/")]).toEqual([]);
  },
};

/**
 * Reads the faces a portrait has shown.
 *
 * @param canvasElement - The story's canvas.
 * @returns Their places, in turn.
 */
function turnsOf(canvasElement: HTMLElement): ReadonlyArray<string> {
  return (within(canvasElement).getByLabelText("Faces").dataset.turns ?? "").split(" ");
}

async function expectTurns(canvasElement: HTMLElement, turns: string): Promise<void> {
  await waitFor(async () => expect(turnsOf(canvasElement).join(" ")).toMatch(new RegExp(`^${turns}`, "u")), { timeout: TURNS_MS });
}

/**
 * Waits until the last of the faces shown says its line.
 *
 * @param canvasElement - The story's canvas.
 * @param turns - The faces shown by then.
 */
async function expectSaying(canvasElement: HTMLElement, turns: string): Promise<void> {
  await expectTurns(canvasElement, turns);
  await waitFor(async () => expect(soundOf(canvasElement).paused).toBe(false), { timeout: TURNS_MS });
}
