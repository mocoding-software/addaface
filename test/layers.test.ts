import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, normalize, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

/** How a source names another module: in a statement that stays, in one of types alone, or as it runs. */
type ImportKind = "static" | "type" | "dynamic";

/** One module a source names. */
type SourceImport = {
  /** The source, from `src/`, with forward slashes. */
  readonly file: string;
  /** What it names, as written. */
  readonly specifier: string;
  /** The module named, from `src/`, when it is one of the package's own. */
  readonly target: string | undefined;
  readonly kind: ImportKind;
};

/** The package's sources. */
const SRC: string = fileURLToPath(new URL("../src/", import.meta.url));

/** Each folder of the sources, and the folders its modules may import from. */
const LAYERS: Readonly<Record<string, ReadonlyArray<string>>> = {
  account: ["account"],
  player: ["player"],
  hearing: ["hearing", "player"],
  morph: ["morph", "player"],
  head: ["head", "player"],
  face: ["face", "head", "account", "player"],
  react: ["react", "morph", "player"],
};

/** The modules that hold three.js: what a page fetches only once a head is to be shown. */
const HEAVY: ReadonlyArray<string> = ["player/portrait-stage.ts", "morph/morphing-stage.ts"];

/** The light script's own three.js, and the module that reads the page's or it: what its build names three.js by. */
const OWN_THREE = "embed-light-three-own.ts";
const PAGE_THREE = "embed-light-three.ts";

/** A statement naming a module: whether it is of types alone, and the module. */
const FROM: RegExp = /^[ \t]*(?:import|export)\s+(type\s+)?[\w$*{},\s]*?\s*from\s*"([^"]+)"/gmu;

/** A statement importing a module for what loading it does. */
const BARE: RegExp = /^[ \t]*import\s*"([^"]+)"/gmu;

/** A module imported as the code runs. */
const DYNAMIC: RegExp = /\bimport\(\s*"([^"]+)"\s*\)/gu;

/**
 * Lists the files under a folder of the sources.
 *
 * @returns Each, from `src/`, with forward slashes.
 */
function filesUnderSrc(): ReadonlyArray<string> {
  return readdirSync(SRC, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(SRC, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .toSorted();
}

/**
 * Reads the modules a source names.
 *
 * @param file - The source, from `src/`.
 * @returns Every module it imports or exports from, however it does.
 */
function importsOf(file: string): ReadonlyArray<SourceImport> {
  const text = readFileSync(join(SRC, file), "utf8");
  const named = (specifier: string, kind: ImportKind): SourceImport => ({
    file,
    specifier,
    target: specifier.startsWith(".") ? normalize(join(dirname(file), specifier)).split(sep).join("/") : undefined,
    kind,
  });

  return [
    ...[...text.matchAll(FROM)].map(([, type, specifier]) => named(specifier ?? "", type === undefined ? "static" : "type")),
    ...[...text.matchAll(BARE)].map(([, specifier]) => named(specifier ?? "", "static")),
    ...[...text.matchAll(DYNAMIC)].map(([, specifier]) => named(specifier ?? "", "dynamic")),
  ];
}

/**
 * Names the folder of the sources a module is in.
 *
 * @param file - The module, from `src/`.
 * @returns The folder; none for an entry, which is beside the folders.
 */
function layerOf(file: string): string | undefined {
  return file.includes("/") ? file.slice(0, file.indexOf("/")) : undefined;
}

/**
 * Tells whether a specifier names a package or a module of it.
 *
 * @param specifier - The specifier.
 * @param name - The package.
 * @returns Whether it does.
 */
function isOf(specifier: string, name: string): boolean {
  return specifier === name || specifier.startsWith(`${name}/`);
}

/**
 * Writes an import as a failure shows it.
 *
 * @param named - The import.
 * @returns The source, how it imports, and what.
 */
function shown({ file, specifier, kind }: SourceImport): string {
  return `${file} (${kind}) ${specifier}`;
}

const FILES: ReadonlyArray<string> = filesUnderSrc();
const SOURCES: ReadonlyArray<string> = FILES.filter((file) => /\.tsx?$/u.test(file) && !/\.test\.tsx?$/u.test(file));
const IMPORTS: ReadonlyArray<SourceImport> = SOURCES.flatMap(importsOf);

describe("the sources' imports, as this suite reads them", () => {
  it("are found in a statement over several lines, in one of types, in one that runs and in a bare one", () => {
    const found = (file: string, specifier: string): ReadonlyArray<ImportKind> => IMPORTS.filter((named) => named.file === file && named.specifier === specifier).map(({ kind }) => kind);

    expect(found("player/portrait-stage.ts", "three")).to.eql(["static"]);
    expect(found("player/portrait-stage.ts", "./portrait-files.ts")).to.eql(["type"]);
    expect(found("head/create-head.ts", "../player/portrait-stage.ts")).to.eql(["dynamic"]);
    expect(found("embed.ts", "./element.ts")).to.eql(["static"]);
    expect(IMPORTS.find((named) => named.file === "face/create-face.ts" && named.specifier === "../account/embed-key.ts")?.target).to.equal("account/embed-key.ts");
  });

  it("name a module of the package by a relative path alone", () => {
    expect(IMPORTS.filter(({ specifier }) => specifier.startsWith("#") || isOf(specifier, "addaface-sdk")).map(shown)).to.eql([]);
  });
});

describe("the package's layers", () => {
  it("are every folder of the sources", () => {
    expect([...new Set(SOURCES.map(layerOf).filter((layer) => layer !== undefined))].toSorted()).to.eql(Object.keys(LAYERS).toSorted());
  });

  for (const [layer, allowed] of Object.entries(LAYERS)) {
    it(`${layer}/ imports of the package only ${allowed.map((folder) => `${folder}/`).join(", ")}`, () => {
      const strays = IMPORTS.filter(({ file, target }) => layerOf(file) === layer && target !== undefined && !allowed.includes(layerOf(target) ?? ""));

      expect(strays.map(shown)).to.eql([]);
    });
  }
});

describe("what the package names and loads", () => {
  it("names the site's CDN under face/ alone, in one source", () => {
    const naming = FILES.filter((file) => readFileSync(join(SRC, file), "utf8").includes("cdn.addaface.com"));

    expect(naming.filter((file) => !file.startsWith("face/"))).to.eql([]);
    expect(naming.filter((file) => SOURCES.includes(file))).to.eql(["face/faces-base.ts"]);
  });

  it("imports react under react/ alone", () => {
    const users = IMPORTS.filter(({ specifier }) => isOf(specifier, "react") || isOf(specifier, "react-dom")).map(({ file }) => file);

    expect(users.filter((file) => layerOf(file) !== "react" && file !== "react.ts")).to.eql([]);
    expect(users).to.not.eql([]);
  });

  it("imports three.js in the heavy modules alone, and in the light script's own copy of it", () => {
    const users = IMPORTS.filter(({ specifier, kind }) => kind !== "type" && isOf(specifier, "three"));

    expect([...new Set(users.map(({ file }) => file))].toSorted()).to.eql([...HEAVY, OWN_THREE].toSorted());
  });

  it("reaches the light script's own three.js as it runs, from what reads the page's first, which no source imports: the build of that script names it", () => {
    expect(IMPORTS.filter(({ target, kind }) => target === OWN_THREE && kind !== "type").map(shown)).to.eql([`${PAGE_THREE} (dynamic) ./${OWN_THREE}`]);
    expect(IMPORTS.filter(({ target }) => target === PAGE_THREE).map(shown)).to.eql([]);
  });

  it("imports the lip-sync library, an optional peer, under hearing/ alone, which no other folder imports, and of the entries only the hearing and, as it runs, the script that hears", () => {
    const users = IMPORTS.filter(({ specifier }) => isOf(specifier, "@met4citizen/headaudio")).map(({ file }) => file);
    const hearers = IMPORTS.filter(({ file, target }) => target !== undefined && layerOf(target) === "hearing" && layerOf(file) !== "hearing").map(({ file }) => file);

    expect(users).to.not.eql([]);
    expect(users.filter((file) => layerOf(file) !== "hearing")).to.eql([]);
    expect([...new Set(hearers)].toSorted()).to.eql(["embed.ts", "hearing.ts"]);
    expect(IMPORTS.filter(({ file, target }) => file === "embed.ts" && layerOf(target ?? "") === "hearing").map(({ specifier, kind }) => `${kind} ${specifier}`)).to.eql(["dynamic ./hearing/heard-tracks.ts", "dynamic ./hearing/heard-voice.ts"]);
  });

  it("names a heavy module for its types in no module an entry of the version's promise declares by: a consumer's types need none of three.js", () => {
    const typed = IMPORTS.filter(({ file, target, kind }) => kind === "type" && target !== undefined && HEAVY.includes(target) && !HEAVY.includes(file));

    expect(typed.map(shown)).to.eql([]);
  });

  it("loads a heavy module as it runs from every module but another heavy one", () => {
    const users = IMPORTS.filter(({ target }) => target !== undefined && HEAVY.includes(target));

    expect(users.filter(({ file, kind }) => kind === "static" && !HEAVY.includes(file)).map(shown)).to.eql([]);
    expect(users.filter(({ kind }) => kind === "dynamic").map(({ target }) => target).toSorted()).to.eql([
      "morph/morphing-stage.ts",
      "player/portrait-stage.ts",
      "player/portrait-stage.ts",
    ]);
  });
});
