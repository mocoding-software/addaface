import { heardTrack } from "../src/hearing.ts";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor } from "storybook/test";

import { SPEAKING_CHANGE } from "../src/head/element.ts";
import { ALTS, filesOf, JAW_OPEN, JAW_TRACK, LINES, MISSING, WORD_SECONDS } from "./support/fixtures.ts";
import { CallPage } from "./support/call-page.tsx";
import { drawsDuring, MOUTH_HEARD_MS, nextFrame, preferReducedMotion, pressButton, someFrames, visemesOf } from "./support/plays.ts";
import { expectAlive, headIn, partsOf, sayAt, TagPage } from "./support/tag-page.tsx";

/** The generic element: a head by its two files' addresses, on a page of someone's own. */
const meta = {
  title: "Elements/talking-head",
  component: TagPage,
  args: { tag: tagOf(), line: LINES.otto },
} satisfies Meta<typeof TagPage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** The targets that move a mouth. */
const MOUTH = /^(?:jaw|mouth|viseme_)/u;

/**
 * The picture is there at once and the head over it once loaded, exactly as large; at rest it moves by its idle motion
 * alone, its mouth shut. It names no host and shows no link.
 */
export const AtRest: Story = {
  args: { line: undefined },
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);

    await expect(partsOf(head).picture).toHaveAttribute("src", filesOf("otto").picture);
    await expect(head.speaking).toBe(false);
    await expectAlive(head, ALTS.otto);
    await expect(partsOf(head).link).toBeNull();
    await expect(canvasElement.querySelector("a")).toBeNull();
    await waitFor(async () => expect(head.weights().browInnerUp).toBeGreaterThan(0));
    await expect(Object.keys(head.weights()).filter((name) => MOUTH.test(name))).toEqual([]);
  },
};

/**
 * At a press it says a sound it is handed with no track: the mouth moves by what is heard in the sound, the element
 * says it speaks and tells its page so, once as it starts and once as it is stopped.
 */
export const Speaks: Story = {
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);
    const told = fn();

    head.addEventListener(SPEAKING_CHANGE, () => told(head.speaking));
    await expectAlive(head, ALTS.otto);
    await sayAt(canvasElement, WORD_SECONDS.otto);
    await waitFor(async () => expect(told.mock.calls).toEqual([[true]]));
    await waitFor(async () => expect(visemesOf(head.weights())).not.toEqual([]), { timeout: MOUTH_HEARD_MS });

    head.stop();
    await waitFor(async () => expect(visemesOf(head.weights())).toEqual([]));
    await expect(head.speaking).toBe(false);
    await expect(told.mock.calls).toEqual([[true], [false]]);
  },
};

/** Handed a track beside the sound, the mouth follows the track; a second press says it again from its start. */
export const SpeaksByItsTrack: Story = {
  args: { track: JAW_TRACK },
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);

    await expectAlive(head, ALTS.otto);
    await sayAt(canvasElement, WORD_SECONDS.otto);
    await waitFor(async () => expect(head.weights().jawOpen).toBeCloseTo(JAW_OPEN));
    await expect(visemesOf(head.weights())).toEqual([]);
    await sayAt(canvasElement, WORD_SECONDS.otto / 2);
    await waitFor(async () => expect(head.weights().jawOpen).toBeCloseTo(JAW_OPEN));

    head.stop();
    await waitFor(async () => expect(head.weights().jawOpen ?? 0).toBe(0));
  },
};

/**
 * It holds the expression it is told to while it says nothing, in the place of the one before; a clip moves it instead
 * for as long as it sounds, and an empty one lets it go.
 */
export const Holds: Story = {
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);
    const held = (): ReadonlyArray<string> => Object.keys(head.weights()).filter((name) => MOUTH.test(name));

    head.hold({ mouthSmileLeft: 0.6, mouthSmileRight: 0.6 });
    await expectAlive(head, ALTS.otto);
    await waitFor(async () => expect(head.weights()).toMatchObject({ mouthSmileLeft: 0.6, mouthSmileRight: 0.6 }));

    head.hold({ jawOpen: 1 });
    await waitFor(async () => expect(head.weights().jawOpen).toBe(1));
    await expect(held()).toEqual(["jawOpen"]);
    await sayAt(canvasElement, WORD_SECONDS.otto);
    await waitFor(async () => expect(visemesOf(head.weights())).not.toEqual([]), { timeout: MOUTH_HEARD_MS });
    await expect(head.weights().jawOpen ?? 0).toBe(0);

    head.stop();
    await waitFor(async () => expect(head.weights().jawOpen).toBe(1));

    head.hold({});
    await waitFor(async () => expect(held()).toEqual([]));
  },
};

/**
 * It follows a voice of the page's own — a function answering what a sound the page plays asks of the face now —: the
 * mouth moves as the function says, the element speaks while it answers anything and tells its page, and a clip takes
 * the face while it sounds. Stopped, it lets the voice go.
 */
export const FollowsAVoice: Story = {
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);
    const told = fn();
    let said: Record<string, number> | undefined = undefined;

    head.addEventListener(SPEAKING_CHANGE, () => told(head.speaking));
    await expectAlive(head, ALTS.otto);
    await head.follow(() => said);
    await someFrames();
    await expect([head.speaking, told.mock.calls]).toEqual([false, []]);

    said = { viseme_O: 0.5 };
    await waitFor(async () => expect(head.weights().viseme_O).toBe(0.5));
    await expect(told.mock.calls).toEqual([[true]]);

    said = undefined;
    await waitFor(async () => expect(visemesOf(head.weights())).toEqual([]));
    await waitFor(async () => expect(told.mock.calls).toEqual([[true], [false]]));

    said = { viseme_O: 0.5 };
    await waitFor(async () => expect(head.weights().viseme_O).toBe(0.5));
    head.stop();
    await waitFor(async () => expect(visemesOf(head.weights())).toEqual([]));
    await expect(head.speaking).toBe(false);
  },
};

/** Under reduced motion a voice it follows still wakes it: frames go on through the voice's silence. */
export const FollowsAVoiceStill: Story = {
  beforeEach: preferReducedMotion,
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);
    let said: Record<string, number> | undefined = undefined;

    await expectAlive(head, ALTS.otto);
    await head.follow(() => said);
    await someFrames();
    await expect(head.weights()).toEqual({});

    said = { viseme_aa: 0.6 };
    await waitFor(async () => expect(head.weights()).toEqual({ viseme_aa: 0.6 }));
  },
};

/**
 * It follows a sound the page plays in an element of its own — a call's voice —, heard as it plays: the mouth moves by
 * the visemes in it, the sound stays the page's, and stopping the head leaves it playing.
 */
export const FollowsAnElement: StoryObj<typeof CallPage> = {
  render: (args) => <CallPage {...args} />,
  args: { tag: tagOf(), line: LINES.otto, hands: "element" },
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);
    const call = canvasElement.querySelector("audio[aria-label]") as HTMLAudioElement;

    await expectAlive(head, ALTS.otto);
    await pressButton(canvasElement, "Answer");
    await waitFor(async () => expect(visemesOf(head.weights())).not.toEqual([]), { timeout: MOUTH_HEARD_MS });
    await waitFor(async () => expect(head.speaking).toBe(true), { timeout: MOUTH_HEARD_MS });
    await expect(partsOf(head).sound.paused).toBe(true);

    head.stop();
    await waitFor(async () => expect(visemesOf(head.weights())).toEqual([]));
    await expect([head.speaking, call.paused]).toEqual([false, false]);
    call.pause();
  },
};

/** It follows a stream of sound — what a call hands a page — the same way. */
export const FollowsAStream: StoryObj<typeof CallPage> = {
  ...FollowsAnElement,
  args: { ...FollowsAnElement.args, hands: "stream" },
};

/**
 * Asleep it stands as the picture, whatever it holds or is given to say, and draws nothing; woken, it is back at what
 * it held, on the same canvas.
 */
export const Asleep: Story = {
  args: { tag: tagOf({ asleep: true }) },
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);

    head.hold({ jawOpen: 1 });
    await expectAlive(head, ALTS.otto);

    const { canvas } = partsOf(head);

    await waitFor(async () => expect(await drawsDuring(head.shadowRoot as ShadowRoot, someFrames)).toBe(0));
    await expect(head.weights()).toEqual({});
    await sayAt(canvasElement, WORD_SECONDS.otto);
    await expect(await drawsDuring(head.shadowRoot as ShadowRoot, someFrames)).toBe(0);
    await expect(head.weights()).toEqual({});
    head.stop();

    head.removeAttribute("asleep");
    await waitFor(async () => expect(head.weights().jawOpen).toBe(1));

    head.setAttribute("asleep", "");
    await waitFor(async () => expect(head.weights()).toEqual({}));
    await expect(partsOf(head).canvas).toBe(canvas);
  },
};

/** Under the visitor's own `prefers-reduced-motion` nothing moves at rest, and the mouth still speaks. */
export const ReducedMotion: Story = {
  beforeEach: preferReducedMotion,
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);

    await expectAlive(head, ALTS.otto);

    for (let reading = 0; reading < 20; reading++) {
      await nextFrame();
      await expect(head.weights()).toEqual({});
    }

    await sayAt(canvasElement, WORD_SECONDS.otto);
    await waitFor(async () => expect(visemesOf(head.weights())).not.toEqual([]), { timeout: MOUTH_HEARD_MS });
    head.stop();
    await waitFor(async () => expect(head.weights()).toEqual({}));
  },
};

/** What the picture shows follows `alt`, and other files are another head: the one before is taken away whole. */
export const Renamed: Story = {
  args: { line: undefined },
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);

    await expectAlive(head, ALTS.otto);

    const { canvas } = partsOf(head);

    head.setAttribute("alt", "Otto");
    await expect(partsOf(head).picture).toHaveAttribute("alt", "Otto");
    await expect(partsOf(head).canvas).toBe(canvas);

    head.setAttribute("head", filesOf("bear").head);
    head.setAttribute("picture", filesOf("bear").picture);
    head.setAttribute("alt", ALTS.bear);
    await waitFor(async () => expect(partsOf(head).picture).toHaveAttribute("src", filesOf("bear").picture));
    await expectAlive(head, ALTS.bear);
    await expect(partsOf(head).canvas).not.toBe(canvas);
    await expect(head.shadowRoot?.querySelectorAll("img, canvas")).toHaveLength(2);
  },
};

/**
 * A tag that names no head whole shows nothing and has nothing to speak with; named, it is the head, and `ready`
 * asked for before is that head's. Off the page it is freed.
 */
export const NamedLater: Story = {
  args: { tag: `<talking-head alt="${ALTS.otto}" style="width: 320px"></talking-head>`, line: undefined },
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);
    const { ready } = head;
    const refusal: unknown = await head.say(LINES.otto, heardTrack).then(() => undefined, (error: unknown) => error);

    await expect(refusal).toBeInstanceOf(Error);
    await expect(head.shadowRoot?.querySelector("img, canvas")).toBeNull();
    await expect(head.weights()).toEqual({});

    head.setAttribute("picture", filesOf("otto").picture);
    head.setAttribute("head", filesOf("otto").head);
    await ready;
    await expectAlive(head, ALTS.otto);

    const page = head.parentElement as HTMLElement;

    head.remove();
    await waitFor(async () => expect(head.shadowRoot?.querySelector("img, canvas")).toBeNull());
    page.append(head);
    await expectAlive(head, ALTS.otto);
  },
};

/** A head that cannot be loaded leaves the picture, and `ready` says why. */
export const NoHead: Story = {
  args: { tag: tagOf({ head: MISSING.head }), line: undefined },
  play: async ({ canvasElement }) => {
    const head = headIn(canvasElement);
    const refusal: unknown = await head.ready.then(() => undefined, (error: unknown) => error);
    const { picture, canvas } = partsOf(head);

    await expect(refusal).toMatchObject({ message: `Could not load ${MISSING.head}` });
    await expect(picture).toBeVisible();
    await waitFor(async () => expect(picture?.naturalWidth).toBeGreaterThan(0));
    await expect(canvas).not.toBeVisible();
    await expect(head.weights()).toEqual({});
  },
};

/**
 * The tag as a page's author writes it.
 *
 * @param named - What it says in the place of Otto's own: another head, or that it sleeps.
 * @returns The markup.
 */
function tagOf(named: { head?: string; asleep?: boolean } = {}): string {
  const { head, picture } = filesOf("otto");

  return `<talking-head picture="${picture}" head="${named.head ?? head}" alt="${ALTS.otto}"${named.asleep === true ? " asleep" : ""} style="width: 320px"></talking-head>`;
}
