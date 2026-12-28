import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { ALTS, JAW_OPEN, MISSING, WORD_SECONDS } from "./support/fixtures.ts";
import { drawsDuring, expectMoved, expectStatus, faceOf, nextFrame, preferReducedMotion, someFrames, soundOf, speakAt, stopSpeaking } from "./support/plays.ts";
import { PortraitHost } from "./support/portrait-host.tsx";
import { FACES, SleepSwitch, TargetGallery } from "./support/portrait-scenes.tsx";

/** The React component: Otto's drawing brought to life, as a page drives it. */
const meta = {
  title: "React/LivingPortrait",
  component: PortraitHost,
  argTypes: {
    speaks: { control: "boolean" },
    tracked: { control: "boolean" },
    reducedMotion: { control: "boolean" },
    voiced: { control: "boolean" },
    asleep: { control: "boolean" },
  },
} satisfies Meta<typeof PortraitHost>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The targets that move a mouth. */
const MOUTH = /^(?:jaw|mouth|viseme_)/u;

/** At rest the head is the picture: it answers to its 67 targets and moves by its idle motion alone. */
export const AtRest: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole("img", { name: ALTS.otto })).toBeVisible();
    await expectStatus(canvasElement, "ready");
    await expect(canvasElement.querySelector("canvas")).toBeVisible();
    await expect(within(canvasElement).getByLabelText("Targets")).toHaveAttribute("data-count", "67");
    await waitFor(async () => expect(faceOf(canvasElement).browInnerUp).toBeGreaterThan(0));
    await expect(Object.keys(faceOf(canvasElement)).filter((name) => MOUTH.test(name))).toEqual([]);
    await expect(canvasElement.querySelector("audio")).toBeNull();
  },
};

/**
 * Asked to speak from a press, a clip with no track moves the mouth by the visemes heard in its sound; stopped, the
 * mouth shuts.
 */
export const Speaking: Story = {
  args: { speaks: true },
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");
    await speakAt(canvasElement, WORD_SECONDS.otto);
    await expectMoved(canvasElement, /^viseme_/u);
    await stopSpeaking(canvasElement);
    await waitFor(async () => expect(Object.keys(faceOf(canvasElement)).filter((name) => MOUTH.test(name))).toEqual([]));
    await expect(soundOf(canvasElement).paused).toBe(true);
  },
};

/** A clip with a track handed over beside it: the mouth follows the track, and speaks again from the start. */
export const Tracked: Story = {
  args: { speaks: true, tracked: true },
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");
    await speakAt(canvasElement, WORD_SECONDS.otto);
    await waitFor(async () => expect(faceOf(canvasElement).jawOpen).toBeCloseTo(JAW_OPEN));
    await stopSpeaking(canvasElement);
    await waitFor(async () => expect(faceOf(canvasElement).jawOpen ?? 0).toBe(0));
    await speakAt(canvasElement, 0.1);
    await waitFor(async () => expect(faceOf(canvasElement).jawOpen).toBeCloseTo(JAW_OPEN));
    await stopSpeaking(canvasElement);
  },
};

/** Under the visitor's own `prefers-reduced-motion` nothing moves at rest, and the mouth still speaks. */
export const ReducedMotion: Story = {
  args: { speaks: true, tracked: true },
  beforeEach: preferReducedMotion,
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");

    for (let reading = 0; reading < 20; reading++) {
      await nextFrame();
      await expect(faceOf(canvasElement)).toEqual({});
    }

    await speakAt(canvasElement, WORD_SECONDS.otto);
    await waitFor(async () => expect(faceOf(canvasElement)).toEqual({ jawOpen: expect.closeTo(JAW_OPEN) }));
    await stopSpeaking(canvasElement);
    await waitFor(async () => expect(faceOf(canvasElement)).toEqual({}));
  },
};

/**
 * A sound the page plays itself moves the mouth, with no clip of the portrait's own — and under reduced motion too,
 * where nothing else draws a frame.
 */
export const PageVoiced: Story = {
  args: { voiced: true },
  beforeEach: preferReducedMotion,
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");
    await waitFor(async () => expect(faceOf(canvasElement)).toEqual({ jawOpen: 0.6 }));
    await expect(within(canvasElement).queryByRole("button", { name: "Say it" })).toBeNull();
  },
};

/**
 * Put to sleep in the middle of a word, the face eases to the picture's — its jaw on the way for a while, never at
 * once — and stands there whatever is said, on the same canvas; woken, the word is back as it is said.
 */
export const Asleep: Story = {
  render: () => <SleepSwitch />,
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: "Asleep" });
    const jaw = (): number => faceOf(canvasElement).jawOpen ?? 0;

    await expectStatus(canvasElement, "ready");
    await waitFor(async () => expect(jaw()).toBe(0.6));

    const canvas = canvasElement.querySelector("canvas");
    const falling = await jawsUntil(canvasElement, () => jaw() === 0, async () => await userEvent.click(button));

    await expect(falling.some((open) => open > 0 && open < 0.6)).toBe(true);
    await expect(falling).toEqual(falling.toSorted((one, other) => other - one));

    for (let reading = 0; reading < 20; reading++) {
      await nextFrame();
      await expect(faceOf(canvasElement)).toEqual({});
    }

    const rising = await jawsUntil(canvasElement, () => jaw() === 0.6, async () => await userEvent.click(button));

    await expect(rising.some((open) => open > 0 && open < 0.6)).toBe(true);
    await expect(canvasElement.querySelector("canvas")).toBe(canvas);
  },
};

/**
 * Asleep, the portrait draws nothing as its page wakes it — carried off the screen and back, as a swipe carries a
 * slide, and its tab looked at again —, though each draws a portrait that is awake.
 */
export const AsleepUnderWakes: Story = {
  render: () => (
    <div data-slide>
      <SleepSwitch />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const slide = canvasElement.querySelector("[data-slide]") as HTMLElement;
    const wakes = async (): Promise<void> => {
      for (const translate of ["200vw", "none"]) {
        slide.style.setProperty("translate", translate);
        await someFrames();
      }

      document.dispatchEvent(new Event("visibilitychange"));
      await someFrames();
    };

    await expectStatus(canvasElement, "ready");
    await expect(await drawsDuring(canvasElement, wakes)).toBeGreaterThan(0);
    await userEvent.click(within(canvasElement).getByRole("button", { name: "Asleep" }));
    await waitFor(async () => expect(await drawsDuring(canvasElement, someFrames)).toBe(0));
    await expect(await drawsDuring(canvasElement, wakes)).toBe(0);
  },
};

/**
 * Resized frame after frame, as a page's transition does, the portrait is scaled by the page and drawn at its new size
 * once that stands still, never a buffer a frame. Nothing else moves, so the frames are as short as they come.
 */
export const Resized: Story = {
  render: () => (
    <div data-frame>
      <PortraitHost reducedMotion />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector("[data-frame] > div") as HTMLElement;
    const canvas = canvasElement.querySelector("canvas") as HTMLCanvasElement;
    const widths = Array.from({ length: 20 }, (_, step) => 295 - step * 5);
    const drawnAt: Array<number> = [];
    const watching = new MutationObserver((changes) => void drawnAt.push(...changes.map(() => canvas.width)));

    await expectStatus(canvasElement, "ready");
    watching.observe(canvas, { attributeFilter: ["width"] });

    for (const width of widths) {
      frame.style.setProperty("width", `${String(width)}px`);
      await nextFrame();
    }

    const ratio = Math.min(2, devicePixelRatio);

    await waitFor(async () => expect([canvas.width, canvas.height]).toEqual([Math.floor(200 * ratio), Math.floor(canvas.clientHeight * ratio)]));
    await expect(drawnAt.length).toBeLessThan(widths.length / 2);
    watching.disconnect();
  },
};

/** Off the screen the face stands still, and goes on once it is back. */
export const OffScreen: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <div data-scroller tabIndex={0} style={{ height: "100vh", overflowY: "auto" }}>
      <PortraitHost />
      <div style={{ height: "200vh" }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const scroller = canvasElement.querySelector("[data-scroller]") as HTMLElement;
    const brow = (): number | undefined => faceOf(canvasElement).browInnerUp;

    await expectStatus(canvasElement, "ready");
    await expectMoving(brow);
    scroller.scrollTo({ top: scroller.scrollHeight });
    await waitFor(async () => {
      const before = brow();

      await someFrames();
      await expect(brow()).toBe(before);
    });
    scroller.scrollTo({ top: 0 });
    await expectMoving(brow);
  },
};

/** One target at a time, each at its full weight: an open jaw, a blink, a smile and three visemes. */
export const Targets: Story = {
  render: () => <TargetGallery />,
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "ready");

    for (const [name, weights] of Object.entries(FACES)) {
      await userEvent.click(within(canvasElement).getByRole("button", { name }));
      await waitFor(async () => expect(faceOf(canvasElement)).toEqual(weights));
    }
  },
};

/** A head that cannot be loaded leaves the picture, and says why. */
export const Failed: Story = {
  args: { head: MISSING.head },
  play: async ({ canvasElement }) => {
    await expectStatus(canvasElement, "failed");
    await expect(within(canvasElement).getByLabelText("Status")).toHaveTextContent(`Could not load ${MISSING.head}`);
    await expect(within(canvasElement).getByRole("img", { name: ALTS.otto })).toBeVisible();
    await expect(canvasElement.querySelector("canvas")).not.toBeVisible();
    await expect(within(canvasElement).getByLabelText("Targets")).toHaveAttribute("data-count", "0");
  },
};

async function expectMoving(reading: () => number | undefined): Promise<void> {
  const before = reading();

  await waitFor(async () => expect(reading()).not.toBe(before));
}

/**
 * Reads the jaw at every frame from a press on until it is where it is awaited.
 *
 * @param canvasElement - The story's canvas.
 * @param there - Whether it is there.
 * @param press - The press.
 * @returns How far open it was, a reading a frame.
 */
async function jawsUntil(canvasElement: HTMLElement, there: () => boolean, press: () => Promise<void>): Promise<ReadonlyArray<number>> {
  const jaws: Array<number> = [];
  const read = (): void => {
    jaws.push(faceOf(canvasElement).jawOpen ?? 0);
    reading = requestAnimationFrame(read);
  };
  let reading = requestAnimationFrame(read);

  await press();
  await waitFor(async () => expect(there()).toBe(true));
  cancelAnimationFrame(reading);

  return jaws;
}
