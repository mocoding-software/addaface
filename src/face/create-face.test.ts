// @vitest-environment jsdom
import { drawn, type Drawn, HEARD, settled } from "../../test/support/drawn.ts";
import { openPage, type Page } from "../../test/support/page-context.ts";
import { folderOf, newEmbedSecret } from "../account/embed-key.ts";
import { PortraitStage } from "../player/portrait-stage.ts";
import { createFace, type FaceOptions } from "./create-face.ts";
import { FACES_BASE } from "./faces-base.ts";
import { FaceRefused } from "./public-file.ts";

vi.mock("../player/portrait-stage.ts", () => ({ PortraitStage: { load: vi.fn() } }));
vi.mock("../player/portrait-engine.ts", () => ({ PortraitEngine: vi.fn() }));
vi.mock("../player/load-track.ts", () => ({ loadTrack: vi.fn() }));

/** A face named by its files' addresses. */
const FILES = { head: "https://cdn.example.com/head.glb", picture: "https://cdn.example.com/picture.webp" };

/** A face's key. */
const KEY = "9f2c6e1b7a4d40c8b35e0d7f1a682c94";

/** The link to the site. */
const CREATED_WITH = "Created with addaface.com";

/** An account's secret, and the folder it names. */
const SECRET = newEmbedSecret();
const FOLDER = await folderOf(SECRET);

/** What a test reads: the page, and what was asked of the stage and the engine. */
let page: Page;
let stage: Drawn;

beforeEach(() => {
  page = openPage();
  stage = drawn();
});

/**
 * Says where a face's two files are under a base.
 *
 * @param base - The base, whole, ending in `/`.
 * @param folder - The account's folder.
 * @param key - The face's key.
 * @returns The picture's address and the head's.
 */
function filesUnder(base: string, folder: string = FOLDER, key: string = KEY): { picture: string; head: string; } {
  return { picture: `${base}accounts/${folder}/${key}/picture.webp`, head: `${base}accounts/${folder}/${key}/head.glb` };
}

/**
 * Has a face's two files answer under a base: the head to the read a face makes of it, the picture to one made of a
 * picture the browser does not show.
 *
 * @param base - The base, whole, ending in `/`.
 * @returns The picture's address and the head's.
 */
function stored(base: string): { picture: string; head: string; } {
  const at = filesUnder(base);

  page.answer(at.picture, () => new Response("picture"));
  page.answer(at.head, () => new Response("head"));

  return at;
}

/**
 * Waits until a face below the screen is watched for: its account read, and nothing asked for yet.
 *
 * @param watched - What the page watches.
 */
async function watchedBy(watched: ReadonlyArray<Element>): Promise<void> {
  while (watched.length === 0) await settled();
}

describe("createFace, of a face named by its files' addresses", () => {
  it("shows the picture at once, the head's canvas over it once drawn, and always the link under them, nothing asked for but the two", async () => {
    const face = createFace(document.body, { ...FILES, alt: "A sailor" });
    const picture = document.querySelector("img");
    const canvas = document.querySelector("canvas");
    const link = document.querySelector("a");

    expect(picture).to.have.attribute("src", FILES.picture);
    expect(picture).to.have.attribute("alt", "A sailor");
    expect(picture).to.have.attribute("crossorigin", "anonymous");
    expect(link).to.have.text(CREATED_WITH);

    await face.ready;

    const frame = document.body.firstElementChild as HTMLElement;

    expect(canvas?.style.visibility).to.equal("visible");
    expect(stage.loads[0]?.[0]).to.equal(canvas);
    expect(stage.loads[0]?.[1]).to.eql({ head: FILES.head, painting: picture });
    expect(frame.style.position).to.equal("relative");
    expect([...frame.children]).to.eql([picture?.parentElement, link]);
    expect(page.requests).to.eql([]);
  });

  it("shows the link whatever account is named beside the addresses, and where the head cannot be drawn", async () => {
    vi.mocked(PortraitStage.load).mockRejectedValue(new Error("Could not load the head"));

    await expect(createFace(document.body, { ...FILES, account: `${FOLDER}.${SECRET}` }).ready).rejects.toThrow("Could not load the head");
    expect(document.querySelector("img")).to.have.attribute("src", FILES.picture);
    expect(document.querySelectorAll("a")).to.have.lengthOf(1);
  });

  it("is its head's whole surface: its words, its sleep, what it says, holds and shows", async () => {
    const heard: Array<boolean> = [];
    const face = createFace(document.body, { ...FILES, onSpeaking: (speaking) => void heard.push(speaking) });

    face.alt = "A cook";
    face.asleep = true;
    face.hold({ browInnerUp: 0.5 });
    await face.ready;

    expect([face.alt, face.asleep, face.speaking]).to.eql(["A cook", true, false]);
    expect(document.querySelector("img")).to.have.attribute("alt", "A cook");
    expect([stage.drawing.options?.asleep(), stage.drawing.options?.weights()]).to.eql([true, { browInnerUp: 0.5 }]);

    await face.say("https://example.com/hello.mp3", HEARD);
    await settled();
    expect([face.speaking, stage.drawing.options?.weights(), face.weights()]).to.eql([true, { jawOpen: 1 }, { jawOpen: 0.4 }]);

    face.stop();
    expect([face.speaking, heard]).to.eql([false, [true, false]]);
  });

  it("takes itself off the page, its link with it, and frees the head", async () => {
    const face = createFace(document.body, FILES);

    await face.ready;
    face.dispose();

    expect(document.body.childElementCount).to.equal(0);
    expect(stage.asked).to.eql(["dispose"]);
    expect(stage.loads[0]?.[2].aborted).to.equal(true);
  });
});

describe("createFace, of a face named by its account and its key", () => {
  /** The face, and where its files are on the site's CDN. */
  const named = { account: FOLDER, face: KEY };
  let at: { picture: string; head: string; };

  /**
   * Reads why a face is not shown.
   *
   * @param options - Which face.
   * @returns What its `ready` rejected with.
   */
  async function refusalOf(options: FaceOptions = named): Promise<unknown> {
    return await createFace(document.body, options).ready.then(() => undefined, (error: unknown) => error);
  }

  beforeEach(() => {
    at = stored(FACES_BASE);
  });

  it("holds the face's place, then shows the picture, asked for as another site's, and the head's canvas over it once drawn from that picture and the head's bytes, no address made for either", async () => {
    const face = createFace(document.body, { ...named, alt: "A sailor" });
    const frame = document.body.firstElementChild as HTMLElement;

    expect(["width", "height"].map((side) => frame.querySelector("svg")?.getAttribute(side))).to.eql(["900", "1200"]);
    expect(frame.querySelector("img, canvas")).to.equal(null);

    await face.ready;

    const picture = document.querySelector("img");
    const canvas = document.querySelector("canvas");

    expect(picture).to.have.attribute("alt", "A sailor");
    expect(canvas?.style.visibility).to.equal("visible");
    expect(picture).to.have.attribute("src", at.picture);
    expect(picture).to.have.attribute("crossorigin", "anonymous");
    expect(stage.loads[0]?.[0]).to.equal(canvas);
    expect(stage.loads[0]?.[1].painting).to.equal(picture);
    const { head } = stage.loads[0]?.[1] ?? {};

    expect(head).to.be.an.instanceOf(File).and.include({ name: at.head });
    expect(head instanceof Blob ? await head.text() : head).to.equal("head");
    expect(page.made).to.equal(0);
  });

  it("reads its files from the site's CDN, by a name of the site's own: the head with nobody's cookies, the picture as another site's", async () => {
    await createFace(document.body, named).ready;

    expect(page.requests.map(({ address }) => address)).to.eql([`https://cdn.addaface.com/accounts/${FOLDER}/${KEY}/head.glb`]);
    expect(page.requests.map(({ init }) => init?.credentials)).to.eql(["omit"]);
    expect(document.querySelector("img")).to.have.attribute("src", `https://cdn.addaface.com/accounts/${FOLDER}/${KEY}/picture.webp`);
    expect(document.querySelector("img")).to.have.attribute("crossorigin", "anonymous");
  });

  for (const [what, base, whole] of [
    ["a whole base written without its last slash", "http://localhost:4000/store", "http://localhost:4000/store/"],
    ["a whole base written with it", "http://localhost:4000/store/", "http://localhost:4000/store/"],
    ["a base relative to the page's site", "/faces", "http://localhost:3000/faces/"],
    ["a base relative to the page", "store", "http://localhost:3000/store/"],
  ] as const) {
    it(`reads its files from ${what}, and nothing from the site's CDN`, async () => {
      const there = stored(whole);

      await createFace(document.body, { ...named, base }).ready;

      expect(page.requests.map(({ address }) => address)).to.eql([there.head]);
      expect([...document.querySelectorAll("img")].map(({ src }) => src)).to.eql([there.picture]);
    });
  }

  it("reads its files from the site's CDN where the base is blank", async () => {
    await createFace(document.body, { ...named, base: "  " }).ready;

    expect(page.requests.map(({ address }) => address)).to.eql([at.head]);
    expect(document.querySelector("img")).to.have.attribute("src", at.picture);
  });

  for (const [tag, account] of [["with the link", FOLDER], ["without it", `${FOLDER}.${SECRET}`]] as const) {
    it(`asks for its picture and its head at once, as it nears the screen, and for nothing else, ${tag}`, async () => {
      const { watched, margins, scrolledTo } = page.belowTheScreen();
      const face = createFace(document.body, { account, face: KEY });

      await watchedBy(watched);
      expect(page.requests).to.eql([]);
      expect(document.querySelector("img")).to.equal(null);
      expect([watched, margins]).to.eql([[document.body.firstElementChild], ["300px"]]);

      scrolledTo();
      await face.ready;
      expect(page.requests.map(({ address }) => address)).to.eql([at.head]);
      expect(document.querySelector("img")).to.have.attribute("src", at.picture);

      scrolledTo();
      expect(page.requests).to.have.lengthOf(1);
    });
  }

  it("puts the link to the site under the face, over the picture and the head", async () => {
    await createFace(document.body, named).ready;

    const link = document.querySelector("a");

    expect(link).to.have.text(CREATED_WITH);
    expect(link).to.have.attribute("href", "https://addaface.com");
    expect(link).to.have.attribute("target", "_blank");
    expect(link).to.have.attribute("rel", "noopener");
    expect(getComputedStyle(link as Element).position).to.equal("absolute");
    expect(document.body.firstElementChild?.lastElementChild).to.equal(link);
  });

  it("puts the link there before the face's files are asked for, so no picture stands without it", async () => {
    const { watched } = page.belowTheScreen();

    createFace(document.body, named);
    await watchedBy(watched);

    expect([document.querySelectorAll("a").length, document.querySelectorAll("img").length]).to.eql([1, 0]);
  });

  for (const [what, account, links] of [
    ["shows no link for an account with the secret its folder is named by", `${FOLDER}.${SECRET}`, 0],
    ["shows the link, and the face all the same, for one with another's secret", `${FOLDER}.${newEmbedSecret()}`, 1],
    ["shows them for one with nothing after the dot", `${FOLDER}.`, 1],
    ["shows them for one with more after the secret", `${FOLDER}.${SECRET}.${SECRET}`, 1],
  ] as const) {
    it(what, async () => {
      await createFace(document.body, { account, face: KEY }).ready;

      expect([document.querySelectorAll("img").length, document.querySelectorAll("a").length]).to.eql([1, links]);
    });
  }

  it("shows the link, and the face all the same, where the browser cannot check the secret", async () => {
    Object.defineProperty(crypto, "subtle", { configurable: true, value: undefined });

    try {
      await createFace(document.body, { account: `${FOLDER}.${SECRET}`, face: KEY }).ready;
    } finally {
      Reflect.deleteProperty(crypto, "subtle");
    }

    expect([document.querySelectorAll("img").length, document.querySelectorAll("a").length]).to.eql([1, 1]);
  });

  for (const [what, fail, code] of [["the page is refused its files", () => undefined, "unreachable"], ["they are not there", () => new Response("no", { status: 404 }), "not_found"]] as const) {
    it(`shows nothing but the link where ${what}, and rejects \`ready\` with why`, async () => {
      for (const address of [at.picture, at.head]) {
        page.answer(address, () => {
          const response = fail();

          if (response === undefined) throw new TypeError("Failed to fetch");

          return response;
        });
      }

      expect(await refusalOf()).to.be.an.instanceOf(FaceRefused).and.include({ code });
      await settled();
      expect(document.querySelector("img, canvas")).to.equal(null);
      expect(document.querySelector("a")).to.have.text(CREATED_WITH);
      expect(document.querySelector("svg")).to.have.attribute("height", "1200");
      expect(stage.loads).to.eql([]);
      expect([...page.held]).to.eql([]);
    });
  }

  for (const [what, read, code] of [
    ["is not there", () => new Response("no", { status: 404 }), "not_found"],
    ["the page is refused", () => undefined, "unreachable"],
    ["is no picture", () => new Response("text"), "unreachable"],
  ] as const) {
    it(`takes away a face whose picture ${what}, told by a read of it once the browser shows none, and rejects \`ready\` with why`, async () => {
      page.hidePicture(at.picture);
      page.answer(at.picture, () => {
        const response = read();

        if (response === undefined) throw new TypeError("Failed to fetch");

        return response;
      });

      expect(await refusalOf()).to.be.an.instanceOf(FaceRefused).and.include({ code });
      await settled();
      expect(page.requests.map(({ address }) => address)).to.eql([at.head, at.picture]);
      expect(document.querySelector("img, canvas")).to.equal(null);
      expect(document.querySelector("a")).to.have.text(CREATED_WITH);
      expect(document.querySelector("svg")).to.have.attribute("height", "1200");
      expect(stage.asked).to.eql(["unload"]);
    });
  }

  for (const [account, links] of [[FOLDER, 1], [`${FOLDER}.${SECRET}`, 0]] as const) {
    it(`takes the picture away again where the head cannot be read, ${links === 1 ? "one link left" : "and nothing is left where the link is hidden"}`, async () => {
      page.answer(at.head, () => new Response("gone", { status: 404 }));
      expect(await refusalOf({ account, face: KEY })).to.include({ code: "not_found" });

      await settled();
      expect(document.querySelector("img, canvas")).to.equal(null);
      expect(document.querySelectorAll("a")).to.have.lengthOf(links);
      expect(stage.loads).to.eql([]);
      expect(page.requests.filter(({ init }) => init?.signal?.aborted !== true)).to.eql([]);
      expect([...page.held]).to.eql([]);
    });
  }

  it("refuses a face whose base is no address, asking for nothing, and leaves the link", async () => {
    expect(await refusalOf({ ...named, base: "http://" })).to.be.an.instanceOf(FaceRefused).and.include({ code: "unreachable" });
    await settled();
    expect(page.requests).to.eql([]);
    expect(document.querySelector("img, canvas")).to.equal(null);
    expect(document.querySelector("a")).to.have.text(CREATED_WITH);
  });

  it("stops every read of a face taken off the page before they are over", async () => {
    const never = new Promise<Response>(() => undefined);

    page.answer(at.head, async () => await never);

    const face = createFace(document.body, named);

    while (page.requests.length < 1) await settled();

    face.dispose();
    expect(page.requests.map(({ init }) => init?.signal?.aborted)).to.eql([true]);
  });

  it("takes an account and a key of anything a path holds, so a release reads those of a day after its own", async () => {
    for (const file of ["picture.webp", "head.glb"]) page.answer(`${FACES_BASE}accounts/Acme_1/face-2/${file}`, () => new Response(file));

    await createFace(document.body, { account: "Acme_1", face: "face-2" }).ready;
    expect(document.querySelectorAll("img")).to.have.lengthOf(1);
  });

  it("asks for nothing of a name that is no face's, and leaves the link", async () => {
    for (const [account, face] of [["", KEY], [FOLDER, ""], [`.${SECRET}`, KEY], ["..", KEY], [`${FOLDER}/${KEY}`, KEY], [FOLDER, `../${KEY}`], [FOLDER, "a.b"], [FOLDER, "a b"], [FOLDER, "a?b"], [FOLDER, "a%2Fb"]] as const) {
      expect(await refusalOf({ account, face }), `${account} ${face}`).to.be.an.instanceOf(FaceRefused).and.include({ code: "not_found" });
      expect(document.querySelectorAll("a"), `${account} ${face}`).to.have.lengthOf(1);
      document.body.replaceChildren();
    }

    expect(page.requests).to.eql([]);
  });

  it("refuses such a name before the screen is near, watching for nothing", async () => {
    const { watched, margins } = page.belowTheScreen();

    expect(await refusalOf({ account: FOLDER, face: "a/b" })).to.be.an.instanceOf(FaceRefused).and.include({ code: "not_found" });
    expect([watched, margins, page.requests]).to.eql([[], [], []]);
  });

  it("rejects `ready` with why the head cannot be drawn, and leaves the picture", async () => {
    vi.mocked(PortraitStage.load).mockRejectedValue(new Error("Could not load the head"));

    await expect(createFace(document.body, named).ready).rejects.toThrow("Could not load the head");
    expect(document.querySelector("img")).to.have.attribute("src");
    expect(document.querySelector("canvas")?.style.visibility).to.equal("hidden");
  });

  it("takes itself off the page and frees the head", async () => {
    const face = createFace(document.body, named);

    await face.ready;
    face.dispose();

    expect(document.body.childElementCount).to.equal(0);
    expect(stage.asked).to.eql(["dispose"]);
    expect(stage.loads[0]?.[2].aborted).to.equal(true);
    expect([...page.held]).to.eql([]);
  });

  it("holds nothing of a face gone before its files came", async () => {
    const face = createFace(document.body, named);

    face.dispose();

    await expect(face.ready).rejects.toThrow("aborted");
    await settled();
    expect([...page.held]).to.eql([]);
    expect(stage.loads).to.eql([]);
    expect(page.requests).to.eql([]);
  });

  it("holds nothing of a face gone while its head was read", async () => {
    const read = Promise.withResolvers<Response>();

    page.answer(at.head, async () => await read.promise);

    const face = createFace(document.body, named);

    while (page.requests.length < 1) await settled();

    face.dispose();
    read.resolve(new Response("late"));

    await expect(face.ready).rejects.toThrow("aborted");
    await settled();
    expect([...page.held]).to.eql([]);
    expect(stage.loads).to.eql([]);
  });
});
