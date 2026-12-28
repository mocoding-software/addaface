import { execFileSync } from "node:child_process";
import { globSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { type InputOptions, type Plugin, rolldown } from "rolldown";

/** The repository's root, which every path here is under. */
const ROOT: string = fileURLToPath(new URL("../", import.meta.url));

/** Where the package's files are built. */
const DIST = "dist";

/** The browsers the built files run in. */
const BROWSER_TARGET: ReadonlyArray<string> = ["chrome111", "edge111", "firefox114", "safari16.4"];

/**
 * What the library leaves to whoever bundles it: its dependencies' modules and the optional renderer. A dependency's
 * file that is no module — the hearing's model — is shipped in the package instead, beside the module that loads it.
 */
const EXTERNAL: ReadonlyArray<RegExp> = [/^three(?:\/|$)/u, /^@met4citizen\/headaudio\/modules\/.+\.mjs$/u, /^react(?:\/|$)/u];

/** A relative specifier of a declaration that names a source file, which the package does not ship. */
const SOURCE_SPECIFIER = /(?<=from "\.{1,2}\/[^"]*)\.tsx?(?=")/gu;

/** What every file of the built script opens with: whose code it bundles, since a minifier drops their own headers. */
const NOTICE = "/*! addaface-sdk (MIT, © Mocoding) — bundles three.js (MIT, © three.js authors) and, in embed.js alone, HeadAudio (MIT, © 2025 Mika Suominen); see THIRD-PARTY-NOTICES.md in the package. */";

/** What both builds share: a browser's code, and a file named by `new URL(…, import.meta.url)` shipped beside it. */
const SHARED: InputOptions = {
  cwd: ROOT,
  platform: "browser",
  transform: { target: [...BROWSER_TARGET], jsx: "react-jsx" },
  experimental: { resolveNewUrlToAsset: true },
};

/** Builds the library: one module a source module, so a consumer's bundler splits and shares what it imports. */
async function buildLibrary(): Promise<void> {
  const sources = globSync("src/**/*.{ts,tsx}", { cwd: ROOT }).filter((file) => !/\.(?:test|d)\.tsx?$/u.test(file) && !/^src\/embed[\w-]*\.ts$/u.test(file));
  const bundle = await rolldown({ ...SHARED, input: sources, external: [...EXTERNAL] });

  try {
    await bundle.write({
      dir: DIST,
      format: "esm",
      preserveModules: true,
      preserveModulesRoot: "src",
      entryFileNames: "[name].js",
      assetFileNames: "assets/[name]-[hash][extname]",
    });
  } finally {
    await bundle.close();
  }
}

/** The module the light script's own three.js is in, which alone names the library there. */
const OWN_THREE = "src/embed-light-three-own.ts";

/**
 * Has every source but {@link OWN_THREE} import three.js from the module that reads it of the page's import map, or
 * of the script's own copy where the page names none. three.js's own modules name one another as they do.
 */
const PAGE_THREE: Plugin = {
  name: "page-three",
  resolveId: (source, importer = "") => (/^three(?:\/|$)/u.test(source) && importer.startsWith(`${ROOT}src/`) && !importer.endsWith(OWN_THREE) ? `${ROOT}src/embed-light-three.ts` : null),
};

/**
 * The scripts a page loads, each whole in itself, and what its build adds: `embed`, with the hearing and three.js of
 * its own, and `embed-light`, with no hearing and the page's three.js where it shares one.
 */
const SCRIPTS: Readonly<Record<string, ReadonlyArray<Plugin>>> = { "embed": [], "embed-light": [PAGE_THREE] };

/**
 * Builds one script a page loads: both elements in one module, and the files it loads by itself beside it, named by
 * their content, so the two scripts share what is the same in both.
 *
 * @param name - The script, as its source and its file are named.
 */
async function buildEmbed(name: string): Promise<void> {
  const bundle = await rolldown({ ...SHARED, input: { [name]: `src/${name}.ts` }, plugins: [...SCRIPTS[name] ?? []] });

  try {
    await bundle.write({
      dir: DIST,
      format: "esm",
      minify: true,
      banner: NOTICE,
      entryFileNames: "[name].js",
      chunkFileNames: "embed-files/[name]-[hash].js",
      assetFileNames: "embed-files/[name]-[hash][extname]",
    });
  } finally {
    await bundle.close();
  }
}

/** Has every declaration name the built module beside it, where the compiler left the source's name. */
function declareBuiltModules(): void {
  for (const file of globSync(`${DIST}/**/*.d.ts`, { cwd: ROOT })) {
    const path = `${ROOT}${file}`;

    writeFileSync(path, readFileSync(path, "utf8").replaceAll(SOURCE_SPECIFIER, ".js"));
  }
}

rmSync(new URL(DIST, new URL("../", import.meta.url)), { recursive: true, force: true });
await buildLibrary();
for (const script of Object.keys(SCRIPTS)) await buildEmbed(script);
execFileSync("pnpm", ["exec", "tsc", "-p", "tsconfig.build.json"], { cwd: ROOT, stdio: "inherit" });
declareBuiltModules();
console.log(`Built ${DIST}/`);
