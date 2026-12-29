import { defineConfig } from "vitest/config";

/** The check of what `pnpm build` wrote: the package's files, and `embed.js` on a page of another origin. */
export default defineConfig({
  test: {
    name: "package",
    globals: true,
    environment: "node",
    include: ["test/package.test.ts"],
    setupFiles: ["test/support/setup.ts"],
    testTimeout: 180_000,
  },
});
