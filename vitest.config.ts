import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

/** The share of the sources every run together must reach, by each measure. */
const FLOOR = 80;

/**
 * How long a story may play, in milliseconds: a head is two megabytes drawn in software, and a morphing story loads
 * several, one after another.
 */
const STORY_PLAYS_MS = 60_000;

/**
 * Two runs, one coverage: `unit`, the suites beside their sources in Node — a suite that needs a page asks for jsdom
 * in its first line —, and `stories`, every story played in headless Chromium on real WebGL, a file
 * at a time: several heads drawn at once in software take longer than one after another, and by how much varies.
 */
export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/*.d.ts", "src/embed*.ts"],
      reporter: ["text-summary", "html", "cobertura"],
      thresholds: { lines: FLOOR, functions: FLOOR, branches: FLOOR, statements: FLOOR },
    },
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          globals: true,
          environment: "node",
          include: ["src/**/*.test.{ts,tsx}", "test/**/*.test.ts"],
          exclude: ["test/package.test.ts"],
          setupFiles: ["test/support/setup.ts"],
        },
      },
      {
        extends: true,
        plugins: [storybookTest({ configDir: ".storybook" })],
        test: {
          name: "stories",
          browser: { enabled: true, headless: true, provider: playwright(), instances: [{ browser: "chromium" }] },
          fileParallelism: false,
          testTimeout: STORY_PLAYS_MS,
        },
      },
    ],
  },
});
