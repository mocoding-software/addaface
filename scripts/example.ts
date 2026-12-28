import { fileURLToPath } from "node:url";

import { serveStatic } from "../test/support/static-server.ts";

/** The repository's root: the example reads the built script and the fixtures from it. */
const ROOT: string = fileURLToPath(new URL("../", import.meta.url));

const { origin } = await serveStatic(ROOT);

console.log(`The example is at ${origin}/example/index.html — build first (pnpm build); Ctrl+C stops it.`);
