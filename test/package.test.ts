import { execFileSync } from "node:child_process";
import { existsSync, globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { type Browser, chromium, type Page } from "playwright";

import { serveStatic, type StaticServer } from "./support/static-server.ts";

/** The repository's root. */
const ROOT: string = fileURLToPath(new URL("../", import.meta.url));

/** The package's manifest. */
const MANIFEST = JSON.parse(readFileSync(`${ROOT}package.json`, "utf8")) as { exports: Record<string, string | { types: string; default: string; }>; peerDependencies: Record<string, string>; dependencies?: Record<string, string>; };

/** The fixtures' account: its public folder, and its secret, which hides the link. */
const FOLDER = "UPt4C4A42vBOmuzR";
const SECRET = "fixtures-secret-01";

/**
 * The pages that share a three.js of their own with the light script, each by what its import map names: the one the
 * package is built against, the oldest its peer range takes, and one older than that.
 */
const SHARED_THREE: Readonly<Record<string, { readonly three: string; readonly addons: string; }>> = {
  "/shared": { three: "/node_modules/three/build/three.module.js", addons: "/node_modules/three/examples/jsm/" },
  "/shared-oldest": { three: "/node_modules/three-oldest/build/three.module.js", addons: "/node_modules/three-oldest/examples/jsm/" },
  "/shared-outdated": { three: "/outdated/three.js", addons: "/outdated/addons/" },
};

/** A head's element, as a page drives it. */
type HeadTag = HTMLElement & {
  readonly ready: Promise<void>;
  readonly speaking: boolean;
  say(audio: string, track?: unknown): Promise<void>;
  follow(voice: unknown): Promise<void>;
  stop(): void;
  weights(): Record<string, number>;
};

/**
 * How long a step on a page may take, in milliseconds: a pipeline's machine draws a head in software on two cores,
 * several times slower than a laptop.
 */
const PAGE_MS = 180_000;

/** A host of the site's, or of whoever serves it, named in a built file. */
const OUR_HOST = /https?:\/\/[\w.-]*(?:addaface|mocoding|azureedge)[\w.-]*/gu;

/**
 * Reads the hosts of the site's that built files name.
 *
 * @param pattern - The files, under the repository's root.
 * @returns The hosts, each once.
 */
function ourHostsIn(pattern: string): ReadonlyArray<string> {
  const files = globSync(pattern, { cwd: ROOT });

  expect(files, pattern).not.to.eql([]);

  return [...new Set(files.flatMap((file) => readFileSync(`${ROOT}${file}`, "utf8").match(OUR_HOST) ?? []))].sort();
}

describe("the built package", () => {
  it("holds every file its exports name, a wildcard's folder among them", () => {
    for (const [entry, target] of Object.entries(MANIFEST.exports)) {
      for (const file of typeof target === "string" ? [target] : [target.types, target.default]) {
        const found = file.includes("*") ? globSync(file, { cwd: ROOT }).length > 0 : existsSync(`${ROOT}${file}`);

        expect(found, `${entry} → ${file}`).to.equal(true);
      }
    }
  });

  it("is imported by Node, where there is no browser, through every entry but the two that define elements", () => {
    const entries = Object.entries(MANIFEST.exports).flatMap(([entry, target]) => typeof target === "string" || entry.includes("*") || entry.endsWith("/element") ? [] : [target.default]);
    const script = `await Promise.all(${JSON.stringify(entries)}.map((entry) => import(entry)));`;

    expect(entries.toSorted()).to.eql(["./dist/account.js", "./dist/head.js", "./dist/hearing.js", "./dist/hearing/track.js", "./dist/hearing/voice.js", "./dist/index.js", "./dist/react.js"]);
    expect(() => execFileSync(process.execPath, ["--input-type=module", "--eval", script], { cwd: ROOT, stdio: "pipe" })).not.to.throw();
  });

  it("names no source file in a declaration", () => {
    const naming = globSync("dist/**/*.d.ts", { cwd: ROOT }).filter((file) => /from "\.{1,2}\/[^"]*\.tsx?"/u.test(readFileSync(`${ROOT}${file}`, "utf8")));

    expect(naming).to.eql([]);
  });

  it("names the faces' host and the link's in the addaface layer alone: the generic head, the player and the morph name none", () => {
    expect(ourHostsIn("dist/face/**/*.js")).to.eql(["https://addaface.com", "https://cdn.addaface.com"]);
    expect(ourHostsIn("dist/{head,player,morph,react,account}/**/*.js")).to.eql([]);
    expect(ourHostsIn("dist/{embed.js,embed-files/*.js}")).to.eql(["https://addaface.com", "https://cdn.addaface.com"]);
  });

  it("ships the hearing's model and its worklet beside the modules that load them, and reaches three.js by import() alone from an entry", () => {
    expect(readFileSync(`${ROOT}dist/hearing/model.js`, "utf8")).to.match(/new URL\("\.\.\/assets\/model-en-mixed-[\w-]+\.bin", import\.meta\.url\)/u);
    expect(readFileSync(`${ROOT}dist/hearing/heard-voice.js`, "utf8")).to.match(/new URL\("\.\.\/assets\/headworklet\.min-[\w-]+\.mjs", import\.meta\.url\)/u);

    for (const entry of ["index", "head", "account", "element", "head/element", "react"]) expect(staticGraphOf(`dist/${entry}.js`).filter((file) => /portrait-stage|morphing-stage|hearing/u.test(file)), entry).to.eql([]);
  });

  it("keeps the worklet out of a build that hears tracks alone: of the hearing's entries, the track's reaches no module naming it", () => {
    const naming = (entry: string): ReadonlyArray<string> => staticGraphOf(`dist/${entry}.js`).filter((file) => readFileSync(`${ROOT}${file}`, "utf8").includes("headworklet")).toSorted();

    expect(naming("hearing/track")).to.eql([]);
    expect(naming("hearing/voice")).to.eql(["dist/hearing/heard-voice.js"]);
    expect(naming("hearing")).to.eql(["dist/hearing/heard-voice.js"]);
    expect(staticGraphOf("dist/hearing/track.js")).to.include("dist/hearing/model.js");
  });

  it("leaves the lip-sync library to whoever hears with it: an optional peer the hearing's modules alone import", () => {
    const importing = globSync("dist/**/*.js", { cwd: ROOT }).filter((file) => !file.startsWith("dist/embed") && readFileSync(`${ROOT}${file}`, "utf8").includes("@met4citizen/headaudio"));

    expect(importing.toSorted()).to.eql(["dist/hearing/head-audio.js", "dist/hearing/heard-voice.js"]);
  });

  it("leaves three.js to whoever bundles the library, a peer by a range whose floor is the oldest the light script takes of a page", () => {
    const { peerDependencies, dependencies } = MANIFEST;
    const oldest = /OLDEST_REVISION = (\d+)/u.exec(readFileSync(`${ROOT}src/embed-light-three.ts`, "utf8"))?.[1];

    expect(dependencies).to.equal(undefined);
    expect(peerDependencies.three).to.equal(`>=0.${oldest ?? ""}.0`);
    expect(staticGraphOf("dist/player/portrait-stage.js")).to.eql(["dist/player/portrait-stage.js"]);
    expect(readFileSync(`${ROOT}dist/player/portrait-stage.js`, "utf8")).to.match(/from "three"/u);
  });

  it("builds two scripts: embed.js, which loads the hearing as it runs, bundled in files beside it, and embed-light.js, which names none of it", () => {
    const [full, light] = ["embed.js", "embed-light.js"].map((file) => readFileSync(`${ROOT}dist/${file}`, "utf8"));
    const hearing = ["heard-tracks", "heard-voice"].map((chunk) => new RegExp(`import\\(\`\\./(embed-files/${chunk}-[\\w-]+\\.js)\`\\)`, "u").exec(full ?? "")?.[1]);
    const bundled = globSync("dist/embed-files/{heard-,model-}*.js", { cwd: ROOT }).map((file) => readFileSync(`${ROOT}${file}`, "utf8")).join("\n");

    expect(hearing, "embed.js imports the hearing as it runs").to.not.include(undefined);
    expect(full).to.not.match(/^import[^;]*heard-/mu);
    expect(bundled).to.match(/model-en-mixed/u).and.match(/headworklet\.min/u).and.not.match(/from\s*"@met4citizen/u);
    expect(light).to.not.match(/heard-tracks|heard-voice|model-en-mixed|headaudio|headworklet/u);
  });

  it("bundles three.js in embed.js's stage, and has embed-light.js's stage read the page's by its import map, its own a file loaded as it runs", () => {
    const stages = globSync("dist/embed-files/portrait-stage-*.js", { cwd: ROOT }).map((file) => readFileSync(`${ROOT}${file}`, "utf8")).toSorted((one, other) => one.length - other.length);
    const [light = "", full = ""] = stages;

    expect(stages).to.have.lengthOf(2);
    expect(light).to.match(/import\(`\.\/embed-light-three-own-[\w-]+\.js`\)/u).and.match(/`three`/u).and.not.match(/WebGLRenderer\s*=|class \w+ extends/u);
    expect(light.length).to.be.lessThan(10_000);
    expect(full).to.not.match(/embed-light-three/u);
    expect(full.length).to.be.greaterThan(400_000);
  });
});

describe("embed.js on a page of another site", () => {
  let script: StaticServer;
  let faces: StaticServer;
  let site: StaticServer;
  let browser: Browser;
  let page: Page;
  const failures: Array<string> = [];

  beforeAll(async () => {
    script = await serveStatic(`${ROOT}dist`);
    faces = await serveStatic(`${ROOT}fixtures`);
    site = await serveStatic(ROOT, {
      "/": `<!doctype html><meta charset="utf-8"><title>Another site</title>
        <script type="module" src="${script.origin}/embed.js"></script>
        <talking-head id="head" style="width: 240px" alt="An ink sketch of a man"
          picture="${faces.origin}/cdn/accounts/${FOLDER}/otto/picture.webp" head="${faces.origin}/cdn/accounts/${FOLDER}/otto/head.glb"></talking-head>
        <add-a-face id="linked" style="width: 240px" base="${faces.origin}/cdn/" account="${FOLDER}" face="bear"></add-a-face>
        <add-a-face id="proven" style="width: 240px" base="${faces.origin}/cdn" account="${FOLDER}.${SECRET}" face="otto"></add-a-face>
        <add-a-face id="missing" style="width: 240px" base="${faces.origin}/cdn/" account="${FOLDER}" face="nobody"></add-a-face>`,
      "/light": `<!doctype html><meta charset="utf-8"><title>Another site, with its own tracks</title>
        <script type="module" src="${script.origin}/embed-light.js"></script>
        <talking-head id="head" style="width: 240px" alt="An ink sketch of a man"
          picture="${faces.origin}/cdn/accounts/${FOLDER}/otto/picture.webp" head="${faces.origin}/cdn/accounts/${FOLDER}/otto/head.glb"></talking-head>`,
      "/strict": `<!doctype html><meta charset="utf-8"><title>Another site, under a strict policy</title>
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${script.origin}; connect-src ${script.origin} ${faces.origin}; img-src ${faces.origin}; media-src ${faces.origin}">
        <script type="module" src="${script.origin}/embed.js"></script>
        <talking-head id="head" alt="An ink sketch of a man"
          picture="${faces.origin}/cdn/accounts/${FOLDER}/otto/picture.webp" head="${faces.origin}/cdn/accounts/${FOLDER}/otto/head.glb"></talking-head>
        <add-a-face id="named" base="${faces.origin}/cdn/" account="${FOLDER}" face="bear"></add-a-face>`,
      ...Object.fromEntries(Object.entries(SHARED_THREE).map(([path, three]) => [path, lightPageOver(three, script.origin, `${faces.origin}/cdn/accounts/${FOLDER}/otto`)])),
      "/outdated/three.js": "export const REVISION = \"150\";",
      "/outdated/addons/loaders/GLTFLoader.js": "export class GLTFLoader {}",
    });
    browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
    page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
    page.setDefaultTimeout(PAGE_MS);
    page.on("pageerror", (error) => failures.push(String(error)));
    page.on("requestfailed", (request) => failures.push(`${request.url()} ${request.failure()?.errorText ?? ""}`));
    await page.goto(`${site.origin}/`);
  }, PAGE_MS);

  afterAll(async () => {
    await browser.close();
    await Promise.all([script.close(), faces.close(), site.close()]);
  });

  /**
   * Reads what an element shows, once its head is drawn or it is refused.
   *
   * @param id - The element's id.
   * @returns Whether a canvas is seen, the link's words, and the code it was refused with.
   */
  async function shown(id: string): Promise<{ canvas: boolean; link: string | undefined; refused: string | undefined; }> {
    return await page.evaluate(async (elementId) => {
      const element = document.querySelector(`#${elementId}`) as HTMLElement & { ready: Promise<void>; };
      const refused = await element.ready.then(() => undefined, (error: { code?: string; }) => error.code ?? "failed");
      const canvas = element.shadowRoot?.querySelector("canvas");

      return {
        canvas: canvas !== null && canvas !== undefined && canvas.style.visibility === "visible",
        link: element.shadowRoot?.querySelector("a")?.textContent ?? undefined,
        refused,
      };
    }, id);
  }

  it("defines both elements and draws the generic head, with no link", async () => {
    await page.waitForFunction(() => customElements.get("talking-head") !== undefined && customElements.get("add-a-face") !== undefined);

    expect(await shown("head")).to.eql({ canvas: true, link: undefined, refused: undefined });
    expect(script.asked.filter((path) => path.includes("heard-tracks") || path.endsWith(".bin"))).to.eql([]);
  }, PAGE_MS);

  it("draws a named face from the base its tag names, the link under it unless its account is proven", async () => {
    expect(await shown("linked")).to.eql({ canvas: true, link: "Created with addaface.com", refused: undefined });
    expect(await shown("proven")).to.eql({ canvas: true, link: undefined, refused: undefined });
  }, PAGE_MS);

  it("refuses a face that is not there, and leaves the link", async () => {
    expect(await shown("missing")).to.eql({ canvas: false, link: "Created with addaface.com", refused: "not_found" });
  }, PAGE_MS);

  // The line is said over and over, the other faces asleep: on a pipeline's machine the track is heard, and a frame
  // drawn, only after two seconds of sound are over.
  it("has a head say a line handed no track, by one heard in its sound: the hearing loaded then, and not before", async () => {
    const spoke = await page.evaluate(async (line) => {
      const head = document.querySelector("#head") as HeadTag;

      for (const other of document.querySelectorAll("add-a-face")) other.setAttribute("asleep", "");

      Object.assign(head.shadowRoot?.querySelector("audio") ?? {}, { loop: true });
      await head.say(line);

      return head.speaking;
    }, `${faces.origin}/lines/otto.mp3`);

    await page.waitForFunction(() => Object.keys((document.querySelector("#head") as HeadTag).weights()).some((name) => name.startsWith("viseme_")));

    expect(spoke).to.equal(true);
    expect(script.asked.some((path) => path.includes("heard-tracks"))).to.equal(true);
  }, PAGE_MS);

  it("has a head follow a sound the page plays over and over in an element of its own, heard as it plays, whichever round it is in: the worklet loaded then, and not before", async () => {
    expect(script.asked.filter((path) => path.includes("heard-voice") || path.endsWith(".mjs"))).to.eql([]);

    const followed = await page.evaluate(async (line) => {
      const head = document.querySelector("#head") as HeadTag;
      const call = Object.assign(new Audio(), { crossOrigin: "anonymous", loop: true, src: line });

      head.stop();
      await call.play();
      await head.follow(call);
      Object.assign(window, { call });

      return head.speaking;
    }, `${faces.origin}/lines/otto.mp3`);

    await page.waitForFunction(() => {
      const head = document.querySelector("#head") as HeadTag;

      return head.speaking && Object.keys(head.weights()).some((name) => name.startsWith("viseme_"));
    });

    const after = await page.evaluate(async () => {
      const head = document.querySelector("#head") as HeadTag;

      head.stop();

      return [head.speaking, (window as unknown as { call: HTMLAudioElement; }).call.paused];
    });

    expect(followed).to.equal(false);
    expect(after).to.eql([false, false]);
    expect(script.asked.filter((path) => path.includes("heard-voice") || path.endsWith(".mjs"))).to.have.lengthOf(2);
  }, PAGE_MS);

  it("loads every chunk, the hearing's model and its worklet from beside the script, and nothing fails but the face that is not there", () => {
    const beside = script.asked.filter((path) => path !== "/embed.js");

    expect(beside.every((path) => path.startsWith("/embed-files/")), beside.join(" ")).to.equal(true);
    expect(beside.some((path) => path.endsWith(".bin"))).to.equal(true);
    expect(site.asked.filter((path) => path !== "/" && path !== "/favicon.ico")).to.eql([]);
    expect(failures.filter((failure) => !failure.includes("/nobody/"))).to.eql([]);
  });

  it("as embed-light.js draws a head by a three.js of its own, refuses a line handed no track and a stream handed no hearer, says a line by a track and follows a voice of the page's own, and loads nothing of the hearing", async () => {
    const before = script.asked.length;
    const light = await browser.newPage({ viewport: { width: 600, height: 600 } });
    light.setDefaultTimeout(PAGE_MS);

    light.on("pageerror", (error) => failures.push(String(error)));
    await light.goto(`${site.origin}/light`);

    const refused = await light.evaluate(async (line) => {
      const head = document.querySelector("#head") as HeadTag;
      const sound = head.shadowRoot?.querySelector("audio") as HTMLAudioElement;

      await head.ready;
      sound.defaultPlaybackRate = 0;
      sound.playbackRate = 0;

      const bare = await head.say(line).then(() => "", String);

      await head.say(line, { fps: 1, names: ["jawOpen"], frames: [[1], [1], [1], [1]] });

      return bare;
    }, `${faces.origin}/lines/otto.mp3`);

    await light.waitForFunction(() => {
      const head = document.querySelector("#head") as HeadTag;

      return head.speaking && (head.weights().jawOpen ?? 0) > 0.5;
    });

    const unheard = await light.evaluate(async () => {
      const head = document.querySelector("#head") as HeadTag;

      head.stop();

      const stream = await head.follow(new MediaStream()).then(() => "", String);

      await head.follow(() => ({ viseme_O: 0.5 }));

      return stream;
    });

    await light.waitForFunction(() => {
      const head = document.querySelector("#head") as HeadTag;

      return head.speaking && head.weights().viseme_O === 0.5 && head.weights().jawOpen === undefined;
    });

    const asked = script.asked.slice(before);

    await light.close();

    expect(refused).to.include("needs a track");
    expect(unheard).to.include("needs a hearer");
    expect(asked).to.include("/embed-light.js");
    expect(asked.filter((path) => path.includes("embed-light-three-own"))).to.have.lengthOf(1);
    expect(asked.filter((path) => path.includes("heard-") || path.endsWith(".bin") || path.endsWith(".mjs") || path === "/embed.js")).to.eql([]);
    expect(failures.filter((failure) => !failure.includes("/nobody/"))).to.eql([]);
  }, PAGE_MS);

  it("draws a head and a face named by its account, and has the head say a line heard in its sound, on a page whose policy names the script's origin and the files' alone: each picture a head's file holds is decoded from its bytes, and no blob: address is made for a file", async () => {
    const strict = await browser.newPage({ viewport: { width: 600, height: 600 } });
    const refusals: Array<string> = [];

    strict.setDefaultTimeout(PAGE_MS);
    strict.on("pageerror", (error) => failures.push(String(error)));
    strict.on("console", (message) => {
      if (message.type() === "error") refusals.push(message.text());
    });
    await strict.addInitScript(() => {
      const decode = createImageBitmap;
      const decoded: Array<string> = [];

      Object.assign(window, {
        decoded,
        createImageBitmap: async (source: Blob, options: ImageBitmapOptions) => {
          const picture = await decode(source, options);

          decoded.push(`${source.type} ${String(picture.width > 0)}`);

          return picture;
        },
      });
    });
    await strict.goto(`${site.origin}/strict`);

    const drawn = await strict.evaluate(async (line) => {
      const head = document.querySelector("#head") as HeadTag;
      const named = document.querySelector("#named") as HeadTag;
      const refused = await Promise.all([head, named].map(async (tag) => await tag.ready.then(() => "", String)));

      named.setAttribute("asleep", "");
      Object.assign(head.shadowRoot?.querySelector("audio") ?? {}, { loop: true });
      await head.say(line);

      return [...refused, ...[head, named].map((tag) => tag.shadowRoot?.querySelector("canvas")?.style.visibility), ...(window as unknown as { decoded: Array<string>; }).decoded];
    }, `${faces.origin}/lines/otto.mp3`);

    await strict.waitForFunction(() => Object.keys((document.querySelector("#head") as HeadTag).weights()).some((name) => name.startsWith("viseme_")));
    await strict.close();

    expect(refusals).to.eql([]);
    expect(drawn).to.eql(["", "", "visible", "visible", "image/webp true", "image/webp true"]);
  }, PAGE_MS);

  for (const [path, shares] of [["/shared", true], ["/shared-oldest", true], ["/shared-outdated", false]] as const) {
    it(`as embed-light.js on ${path} draws a head by ${shares ? "the three.js the page's import map names, its own never fetched" : "its own three.js, the page's being older than a head is drawn with"}`, async () => {
      const [before, three] = [script.asked.length, SHARED_THREE[path]?.three ?? ""];
      const light = await browser.newPage({ viewport: { width: 600, height: 600 } });
      light.setDefaultTimeout(PAGE_MS);
    light.setDefaultTimeout(PAGE_MS);

      light.on("pageerror", (error) => failures.push(String(error)));
      await light.goto(`${site.origin}${path}`);

      const drawn = await light.evaluate(async () => {
        const head = document.querySelector("#head") as HTMLElement & { ready: Promise<void>; };
        const refused = await head.ready.then(() => "", String);

        return [refused, head.shadowRoot?.querySelector("canvas")?.style.visibility];
      });

      await light.close();

      expect(drawn).to.eql(["", "visible"]);
      expect(site.asked).to.include(three);
      expect(script.asked.slice(before).filter((asked) => asked.includes("embed-light-three-own"))).to.have.lengthOf(shares ? 0 : 1);
      expect(failures.filter((failure) => !failure.includes("/nobody/"))).to.eql([]);
    }, PAGE_MS);
  }
});

/**
 * Writes a page of another site that loads the light script and names a three.js of its own in an import map.
 *
 * @param named - Where the page's three.js and its addons are.
 * @param script - The origin the script is served from.
 * @param face - The folder the head's two files are in.
 * @returns The page.
 */
function lightPageOver(named: { readonly three: string; readonly addons: string; }, script: string, face: string): string {
  return `<!doctype html><meta charset="utf-8"><title>Another site, drawing with three.js</title>
    <script type="importmap">${JSON.stringify({ imports: { "three": named.three, "three/addons/": named.addons } })}</script>
    <script type="module" src="${script}/embed-light.js"></script>
    <talking-head id="head" style="width: 240px" alt="An ink sketch of a man" picture="${face}/picture.webp" head="${face}/head.glb"></talking-head>`;
}

/**
 * Follows a built module's static imports within the package.
 *
 * @param entry - The module, under the repository's root.
 * @returns Every module it loads as it loads, itself included.
 */
function staticGraphOf(entry: string): ReadonlyArray<string> {
  const seen = new Set<string>();
  const queue = [entry];

  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (seen.has(file)) continue;

    seen.add(file);

    for (const [, specifier = ""] of readFileSync(`${ROOT}${file}`, "utf8").matchAll(/^(?:import|export)\s[^;]*?from\s*"(\.[^"]+)"|^import\s*"(\.[^"]+)"/gmu)) queue.push(new URL(specifier, `file:///${file}`).pathname.slice(1));
  }

  return [...seen];
}
