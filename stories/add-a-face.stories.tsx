import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";

import "../src/element.ts";
import { ALTS, BASE, type FaceKey, filesOf, FOLDER, LINES, SECRET, WORD_SECONDS } from "./support/fixtures.ts";
import { askedFor, manyFrames, MOUTH_HEARD_MS, visemesOf, watchingNetwork } from "./support/plays.ts";
import { boxOf, expectAlive, headIn, type HeadTag, partsOf, sayAt, TagPage } from "./support/tag-page.tsx";

/** A face made on addaface.com, on a customer's page: named by its account and key, its files under the fixtures' base. */
const meta = {
  title: "Elements/add-a-face",
  component: TagPage,
  args: { tag: tagOf(FOLDER, "otto"), line: LINES.otto },
} satisfies Meta<typeof TagPage>;

export default meta;

type Story = StoryObj<typeof meta>;

/** What the link under a face says. */
const CREATED_WITH = "Created with addaface.com";

/**
 * A face by its account's folder and its key: the picture, the head over it and the link to the site; at a press the
 * mouth moves with the sound.
 */
export const Named: Story = {
  play: async ({ canvasElement }) => {
    const face = headIn(canvasElement);

    await expectAlive(face, ALTS.otto);
    await expectLinkInside(face);
    await expect(visemesOf(face.weights())).toEqual([]);

    await sayAt(canvasElement, WORD_SECONDS.otto);
    await waitFor(async () => expect(visemesOf(face.weights())).not.toEqual([]), { timeout: MOUTH_HEARD_MS });

    face.stop();
    await waitFor(async () => expect(visemesOf(face.weights())).toEqual([]));
    await expect(face.speaking).toBe(false);
  },
};

/** The same face with its account's secret in the tag: the folder is named by it, so there is no link. */
export const WithoutTheLink: Story = {
  args: { tag: tagOf(`${FOLDER}.${SECRET}`, "otto"), line: undefined },
  play: async ({ canvasElement }) => {
    const face = headIn(canvasElement);

    await expectAlive(face, ALTS.otto);
    await expect(partsOf(face).link).toBeNull();
    await expect(canvasElement.querySelector("a")).toBeNull();
  },
};

/** A secret the folder is not named by proves nothing: the face is read all the same, and the link stays. */
export const WithAnotherSecret: Story = {
  args: { tag: tagOf(`${FOLDER}.not-its-secret`, "otto"), line: undefined },
  play: async ({ canvasElement }) => {
    const face = headIn(canvasElement);

    await expectAlive(face, ALTS.otto);
    await expectLinkInside(face);
  },
};

/** A face that is not there: `ready` says so, and its place is held, still, with the link alone. */
export const NoSuchFace: Story = {
  args: { tag: tagOf(FOLDER, "nobody"), line: undefined },
  play: async ({ canvasElement }) => {
    await expectStill(headIn(canvasElement), "not_found");
  },
};

/** A key no path holds is no face either, and nothing is asked of the network for it. */
export const NoSuchKey: Story = {
  args: { tag: tagOf(FOLDER, "../otto"), line: undefined },
  beforeEach: watchingNetwork,
  play: async ({ canvasElement }) => {
    await expectStill(headIn(canvasElement), "not_found");
    await expect(askedFor("/otto/")).toEqual([]);
  },
};

/** A tag that names the face by its two files' addresses: the same face at once, the link under it. */
export const ByAddresses: Story = {
  args: { tag: `<add-a-face head="${filesOf("otto").head}" picture="${filesOf("otto").picture}" alt="${ALTS.otto}" style="width: 320px"></add-a-face>`, line: undefined },
  play: async ({ canvasElement }) => {
    const face = headIn(canvasElement);

    await expect(partsOf(face).picture).toHaveAttribute("src", filesOf("otto").picture);
    await expectAlive(face, ALTS.otto);
    await expectLinkInside(face);
  },
};

/**
 * Far down a page, a named face holds its place and its link and reads nothing; its files are asked for as it nears
 * the screen, once each.
 */
export const ReadNearTheScreen: Story = {
  args: { tag: tagOf(FOLDER, "bear"), line: undefined },
  parameters: { layout: "fullscreen" },
  beforeEach: watchingNetwork,
  render: (args) => (
    <div data-scroller tabIndex={0} style={{ height: "100vh", overflowY: "auto" }}>
      <div style={{ height: "300vh" }} />
      <TagPage {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const scroller = canvasElement.querySelector("[data-scroller]") as HTMLElement;
    const face = headIn(canvasElement);

    await waitFor(async () => expect(partsOf(face).link).toHaveTextContent(CREATED_WITH));
    await manyFrames();
    await expect(askedFor("/bear/")).toEqual([]);
    await expect(face.shadowRoot?.querySelector("img, canvas")).toBeNull();
    await expect(boxOf(face)[3] / boxOf(face)[2]).toBeCloseTo(4 / 3, 1);

    scroller.scrollTo({ top: scroller.scrollHeight });
    await expectAlive(face, ALTS.bear);
    await expect(askedFor("/bear/")).toEqual([new URL(filesOf("bear").head, document.baseURI).href]);
    await expect(face.shadowRoot?.querySelector("img")?.src).toBe(new URL(filesOf("bear").picture, document.baseURI).href);
    await expectLinkInside(face);
  },
};

/**
 * The tag as the console shows it, with the base the fixtures are under.
 *
 * @param account - What it names the account by.
 * @param key - The face's key.
 * @returns The markup.
 */
function tagOf(account: string, key: string): string {
  return `<add-a-face account="${account}" face="${key}" base="${BASE}" alt="${ALTS[key as FaceKey] ?? "Nobody"}" style="width: 320px"></add-a-face>`;
}

/**
 * Asserts that a refused face says why to its page and holds its place with the link alone.
 *
 * @param face - The element.
 * @param code - Why it is refused.
 */
async function expectStill(face: HeadTag, code: string): Promise<void> {
  const refusal: unknown = await face.ready.then(() => undefined, (error: unknown) => error);
  const [, , width = 0, height = 0] = boxOf(face);

  await expect(refusal).toMatchObject({ name: "FaceRefused", code });
  await expect(face.shadowRoot?.querySelector("img, canvas")).toBeNull();
  await expect(height / width).toBeCloseTo(4 / 3, 1);
  await expectLinkInside(face);
}

/**
 * Asserts that the link to the site stands whole inside the face, large enough to press.
 *
 * @param face - The element.
 */
async function expectLinkInside(face: HeadTag): Promise<void> {
  const link = partsOf(face).link as HTMLAnchorElement;
  const frame = face.getBoundingClientRect();
  const { left, right, bottom, height } = link.getBoundingClientRect();

  await expect(link).toHaveTextContent(CREATED_WITH);
  await expect(link).toHaveAttribute("href", "https://addaface.com");
  await expect(link.scrollWidth).toBeLessThanOrEqual(link.clientWidth);
  await expect(left).toBeGreaterThan(frame.left);
  await expect(right).toBeLessThan(frame.right);
  await expect(bottom).toBeLessThan(frame.bottom);
  await expect(height).toBeGreaterThanOrEqual(24);
}
