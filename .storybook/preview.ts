import type { Preview } from "@storybook/react-vite";
import { configure } from "storybook/test";

/**
 * How long a `waitFor` or a `findBy` query waits, in milliseconds. Testing Library's one second is too short for a head
 * drawn in software on a pipeline's two cores; a wait is over as soon as its assertion holds, so a longer one costs
 * nothing.
 */
const WAITS_MS = 45_000;

configure({ asyncUtilTimeout: WAITS_MS });

/** Every story on a plain page, as wide as a face is shown on one. */
const preview: Preview = {
  parameters: { layout: "centered" },
};

export default preview;
