// @vitest-environment jsdom
import { drawn, type Drawn, HEARD, settled } from "../../test/support/drawn.ts";
import { openPage, type Page } from "../../test/support/page-context.ts";
import { loadTrack } from "../player/load-track.ts";
import { PortraitStage } from "../player/portrait-stage.ts";
import type { PortraitTrack } from "../player/track.ts";
import { awaitHead, createHead } from "./create-head.ts";

vi.mock("../player/portrait-stage.ts", () => ({ PortraitStage: { load: vi.fn() } }));
vi.mock("../player/portrait-engine.ts", () => ({ PortraitEngine: vi.fn() }));
vi.mock("../player/load-track.ts", () => ({ loadTrack: vi.fn() }));

/** A head by its files' addresses. */
const FILES = { head: "https://cdn.example.com/head.glb", picture: "https://cdn.example.com/picture.webp" };

/** What a test reads: the page, and what was asked of the stage and the engine. */
let page: Page;
let stage: Drawn;

beforeEach(() => {
  page = openPage();
  stage = drawn();
});

describe("createHead", () => {
  it("shows the picture at once, asked for as another site's, the head's canvas over it once drawn from that one picture, and no link, nothing asked for but the two", async () => {
    const head = createHead(document.body, { ...FILES, alt: "A sailor" });
    const picture = document.querySelector("img");
    const canvas = document.querySelector("canvas");

    expect(picture).to.have.attribute("src", FILES.picture);
    expect(picture).to.have.attribute("alt", "A sailor");
    expect(picture).to.have.attribute("crossorigin", "anonymous");
    expect(canvas).to.have.attribute("aria-hidden", "true");
    expect(canvas?.style.visibility).to.equal("hidden");

    await head.ready;

    expect(canvas?.style.visibility).to.equal("visible");
    expect(stage.loads[0]?.[0]).to.equal(canvas);
    expect(stage.loads[0]?.[1]).to.eql({ head: FILES.head, painting: picture });
    expect(document.querySelector("a")).to.equal(null);
    expect(page.requests).to.eql([]);
  });

  it("goes after what is already in its container, which may be a shadow tree", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    const root = host.attachShadow({ mode: "open" });

    root.append(document.createElement("p"));
    await createHead(root, FILES).ready;

    expect([...root.children].map(({ localName }) => localName)).to.eql(["p", "div"]);
    expect([...root.lastElementChild?.children ?? []].map(({ localName }) => localName)).to.eql(["img", "canvas", "audio"]);
  });

  it("asks for the picture plainly when its host answers no other site, once", () => {
    createHead(document.body, FILES);

    const picture = document.querySelector("img");

    for (const _ of [1, 2]) picture?.dispatchEvent(new Event("error"));

    expect(picture).to.not.have.attribute("crossorigin");
    expect(picture).to.have.attribute("src", FILES.picture);
  });

  it("rejects `ready` with why the head cannot be drawn, and leaves the picture", async () => {
    vi.mocked(PortraitStage.load).mockRejectedValue(new Error("Could not load the head"));

    await expect(createHead(document.body, FILES).ready).rejects.toThrow("Could not load the head");
    expect(document.querySelector("img")).to.have.attribute("src", FILES.picture);
    expect(document.querySelector("canvas")?.style.visibility).to.equal("hidden");
  });

  it("rejects `ready` naming a picture no other site may read, frees the stage made meanwhile, and leaves the picture asked for plainly", async () => {
    page.hidePicture(FILES.picture);

    await expect(createHead(document.body, FILES).ready).rejects.toThrow(`Could not load ${FILES.picture}`);
    expect(document.querySelector("img")).to.have.attribute("src", FILES.picture);
    expect(document.querySelector("img")).to.not.have.attribute("crossorigin");
    expect(document.querySelector("canvas")?.style.visibility).to.equal("hidden");
    expect(stage.asked).to.eql(["unload"]);
  });

  it("speaks a clip: the engine is handed its weights and woken, and the page is told of the start and of the end", async () => {
    const heard: Array<boolean> = [];
    const head = createHead(document.body, { ...FILES, onSpeaking: (speaking) => void heard.push(speaking) });

    await head.ready;
    await head.say("https://example.com/hello.mp3", HEARD);

    expect(head.speaking).to.equal(true);
    expect(stage.drawing.options?.speaking()).to.equal(true);
    expect(stage.drawing.options?.weights()).to.eql({ jawOpen: 1 });
    expect(head.weights()).to.eql({ jawOpen: 0.4 });

    head.stop();

    expect(head.speaking).to.equal(false);
    expect(stage.drawing.options?.weights()).to.eql({});
    expect(heard).to.eql([true, false]);
    expect(stage.asked).to.include("wake");
  });

  it("makes a clip's track by the maker it was made with where `say` is handed none, and by the one handed where it is", async () => {
    const maker = vi.fn(async () => await Promise.resolve(HEARD));
    const head = createHead(document.body, { ...FILES, track: maker });

    await head.say("https://example.com/made.mp3");
    await settled();

    expect(maker).toHaveBeenCalledExactlyOnceWith("https://example.com/made.mp3");
    expect(head.speaking).to.equal(true);

    await head.say("https://example.com/own.mp3", HEARD);

    expect(maker).toHaveBeenCalledTimes(1);
  });

  it("refuses a clip with neither a track nor a maker, playing nothing, and says where one is had", async () => {
    const head = createHead(document.body, FILES);

    await expect(head.say("https://example.com/bare.mp3")).rejects.toThrow(/needs a track.*heardTrack.*embed-light\.js/u);
    expect(head.speaking).to.equal(false);
    expect(document.querySelector("audio")?.getAttribute("src")).to.equal(null);
  });

  it("says a clip before the head is drawn: the sound plays, the page is told, and the head follows it once it is there", async () => {
    const late = Promise.withResolvers<PortraitStage>();
    const heard: Array<boolean> = [];

    vi.mocked(PortraitStage.load).mockReturnValue(late.promise);

    const head = createHead(document.body, { ...FILES, onSpeaking: (speaking) => void heard.push(speaking) });

    await head.say("https://example.com/early.mp3", HEARD);
    await settled();

    expect([head.speaking, heard, head.weights(), stage.asked]).to.eql([true, [true], {}, []]);

    late.resolve({ targets: [] } as unknown as PortraitStage);
    await head.ready;

    expect(stage.drawing.options?.weights()).to.eql({ jawOpen: 1 });
  });

  it("rejects `say` for a sound the browser refuses, and tells the page of no speech", async () => {
    const heard: Array<boolean> = [];
    const head = createHead(document.body, { ...FILES, onSpeaking: (speaking) => void heard.push(speaking) });

    page.refuseSound(true);

    await expect(head.say("https://example.com/refused.mp3", HEARD)).rejects.toThrow("the visitor has not acted");
    await settled();
    expect([head.speaking, heard]).to.eql([false, []]);
  });

  it("holds an expression while it says nothing, drawn at once, and lets go of it", async () => {
    const head = createHead(document.body, FILES);

    head.hold({ browInnerUp: 0.5 });
    await head.ready;
    expect(stage.drawing.options?.weights()).to.eql({ browInnerUp: 0.5 });

    head.hold({});
    expect(stage.drawing.options?.weights()).to.eql({});
    expect(stage.asked).to.eql(["wake"]);
  });

  it("gives way to a clip for as long as it sounds, its mouth heard or not, and is back after it", async () => {
    const late = Promise.withResolvers<PortraitTrack>();
    const head = createHead(document.body, FILES);

    await head.ready;
    head.hold({ mouthSmileLeft: 1 });
    vi.mocked(loadTrack).mockReturnValue(late.promise);
    await head.say("https://example.com/held.mp3", HEARD);
    expect(stage.drawing.options?.weights()).to.eql({});

    late.resolve({ fps: 1, names: ["jawOpen"], frames: [[1], [1]] });
    await settled();
    expect(stage.drawing.options?.weights()).to.eql({ jawOpen: 1 });

    head.stop();
    expect(stage.drawing.options?.weights()).to.eql({ mouthSmileLeft: 1 });
  });

  it("follows a voice of the page's own while no clip sounds: frames go on in its silence, and the page is told as it starts and stops, frame by frame", async () => {
    const heard: Array<boolean> = [];
    const head = createHead(document.body, { ...FILES, onSpeaking: (speaking) => void heard.push(speaking) });
    let said: Record<string, number> | undefined = undefined;

    await head.ready;
    head.hold({ mouthSmileLeft: 1 });
    expect(stage.drawing.options?.listening?.()).to.equal(false);

    await head.follow(() => said);
    expect([head.speaking, stage.drawing.options?.listening?.(), stage.drawing.options?.weights()]).to.eql([false, true, { mouthSmileLeft: 1 }]);

    said = { viseme_aa: 0.6 };
    stage.drawing.options?.step?.(0.016);
    expect([head.speaking, stage.drawing.options?.speaking(), stage.drawing.options?.weights(), heard]).to.eql([true, true, { viseme_aa: 0.6 }, [true]]);

    said = undefined;
    stage.drawing.options?.step?.(0.016);
    expect([head.speaking, heard]).to.eql([false, [true, false]]);
    expect(stage.asked).to.eql(["wake", "wake"]);
  });

  it("gives a clip the face while it sounds, the voice followed again after, and lets go of the voice as it is stopped", async () => {
    const head = createHead(document.body, FILES);

    await head.ready;
    await head.follow(() => ({ viseme_O: 0.5 }));
    await head.say("https://example.com/over.mp3", HEARD);
    await settled();
    expect(stage.drawing.options?.weights()).to.eql({ jawOpen: 1 });

    document.querySelector("audio")?.pause();
    expect([head.speaking, stage.drawing.options?.weights()]).to.eql([true, { viseme_O: 0.5 }]);

    head.stop();
    expect([head.speaking, stage.drawing.options?.listening?.(), stage.drawing.options?.weights()]).to.eql([false, false, {}]);
  });

  it("follows a sound as it plays by the hearer it was made with, by the one handed before that, and refuses one with neither", async () => {
    const stream = { id: "call" } as unknown as MediaStream;
    const closed: Array<string> = [];
    const hearer = (name: string) => vi.fn(async () => await Promise.resolve({ voice: () => ({ viseme_E: 0.4 }), close: () => void closed.push(name) }));
    const [made, handed] = [hearer("made"), hearer("handed")];
    const head = createHead(document.body, { ...FILES, hearer: made });

    await head.follow(stream);
    expect(made).toHaveBeenCalledExactlyOnceWith(stream);
    expect(head.speaking).to.equal(true);

    await head.follow(stream, handed);
    expect([handed.mock.calls.length, made.mock.calls.length, closed]).to.eql([1, 1, ["made"]]);

    head.dispose();
    expect(closed).to.eql(["made", "handed"]);
    await expect(createHead(document.body, FILES).follow(stream)).rejects.toThrow(/needs a hearer.*heardVoice/u);
  });

  it("sleeps, and stands still for a visitor who asks for less motion, waking the engine for each", async () => {
    const head = createHead(document.body, FILES);

    await head.ready;
    expect([stage.drawing.options?.asleep(), stage.drawing.options?.still()]).to.eql([false, false]);

    head.asleep = true;
    page.askLessMotion(true);

    expect(head.asleep).to.equal(true);
    expect([stage.drawing.options?.asleep(), stage.drawing.options?.still()]).to.eql([true, true]);
    expect(stage.asked).to.eql(["wake", "wake"]);
  });

  it("answers no weight and says the picture's words before the head is there", () => {
    const head = createHead(document.body, FILES);

    head.alt = "A sailor";
    head.asleep = true;
    head.stop();

    expect(head.weights()).to.eql({});
    expect([head.alt, head.asleep, head.speaking]).to.eql(["A sailor", true, false]);
    expect(document.querySelector("img")).to.have.attribute("alt", "A sailor");
  });

  it("takes itself off the page and frees the head, deaf to the visitor's motion from then on", async () => {
    const head = createHead(document.body, FILES);

    await head.ready;
    head.dispose();
    page.askLessMotion(true);

    expect(document.body.childElementCount).to.equal(0);
    expect(stage.asked).to.eql(["dispose"]);
    expect(stage.loads[0]?.[2].aborted).to.equal(true);
    expect(head.weights()).to.eql({});
  });
});

describe("awaitHead", () => {
  /**
   * Awaits a head whose addresses the test hands over when it will.
   *
   * @returns The head, and each address on its way.
   */
  function awaited(): { head: ReturnType<typeof awaitHead>; headAt: PromiseWithResolvers<Blob | string>; pictureAt: PromiseWithResolvers<string>; heard: Array<boolean>; } {
    const headAt = Promise.withResolvers<Blob | string>();
    const pictureAt = Promise.withResolvers<string>();
    const heard: Array<boolean> = [];

    return { head: awaitHead(document.body, { head: headAt.promise, picture: pictureAt.promise, alt: "A sailor", onSpeaking: (speaking) => void heard.push(speaking) }), headAt, pictureAt, heard };
  }

  it("holds the head's place by a drawing of a picture's size, nothing of it shown or read", async () => {
    awaited();
    await settled();

    const place = document.querySelector("svg");

    expect(["width", "height", "aria-hidden"].map((name) => place?.getAttribute(name))).to.eql(["900", "1200", "true"]);
    expect(place?.parentElement?.style.position).to.equal("relative");
    expect(document.querySelector("img, canvas")).to.equal(null);
    expect(stage.loads).to.eql([]);
  });

  it("shows the picture as its address arrives, asked for as another site's, over the held place, and the head once its own is there, drawn from that one picture", async () => {
    const { head, headAt, pictureAt } = awaited();

    pictureAt.resolve(FILES.picture);
    await settled();

    const picture = document.querySelector("img");
    const canvas = document.querySelector("canvas");

    expect(picture).to.have.attribute("src", FILES.picture);
    expect(picture).to.have.attribute("alt", "A sailor");
    expect(picture).to.have.attribute("crossorigin", "anonymous");
    expect([picture?.style.position, canvas?.style.visibility]).to.eql(["absolute", "hidden"]);
    expect(document.querySelectorAll("svg")).to.have.lengthOf(1);
    expect(stage.loads).to.eql([]);

    headAt.resolve(FILES.head);
    await head.ready;

    expect(canvas?.style.visibility).to.equal("visible");
    expect(stage.loads[0]?.[0]).to.equal(canvas);
    expect(stage.loads[0]?.[1]).to.eql({ head: FILES.head, painting: picture });
  });

  it("hands the stage a head's bytes as they arrive, no address made for them", async () => {
    const { head, headAt, pictureAt } = awaited();
    const bytes = new Blob(["glTF"]);

    pictureAt.resolve(FILES.picture);
    headAt.resolve(bytes);
    await head.ready;

    expect(stage.loads[0]?.[1].head).to.equal(bytes);
    expect(page.made).to.equal(0);
  });

  for (const [what, unseen, why] of [
    ["an error naming it where its layer says nothing of it", undefined, `Could not load ${FILES.picture}`],
    ["what its layer answers of it", async (address: string) => await Promise.resolve(new Error(`No picture at ${address}`)), `No picture at ${FILES.picture}`],
    ["what its layer rejects with", async () => await Promise.reject(new Error("No such face")), "No such face"],
  ] as const) {
    it(`takes away a head whose picture the browser does not show, its place still held and its stage freed, and rejects \`ready\` with ${what}`, async () => {
      page.hidePicture(FILES.picture);

      const head = awaitHead(document.body, { head: Promise.resolve(FILES.head), picture: Promise.resolve(FILES.picture), ...unseen === undefined ? {} : { unseen } });

      await expect(head.ready).rejects.toThrow(why);
      expect(document.querySelector("img, canvas")).to.equal(null);
      expect(document.querySelectorAll("svg")).to.have.lengthOf(1);
      expect(stage.asked).to.eql(["unload"]);
      expect(stage.loads[0]?.[2].aborted).to.equal(true);
    });
  }

  it("shows nothing of a head whose address arrives first, until the picture's does", async () => {
    const { head, headAt, pictureAt } = awaited();

    headAt.resolve(FILES.head);
    await settled();
    expect(document.querySelector("img, canvas")).to.equal(null);

    pictureAt.resolve(FILES.picture);
    await head.ready;
    expect(document.querySelector("canvas")?.style.visibility).to.equal("visible");
  });

  for (const [what, failing] of [["the head's address cannot be had, the picture taken away again", "headAt"], ["the picture's cannot", "pictureAt"]] as const) {
    it(`rejects \`ready\` as the address did where ${what}, its place still held and nothing read`, async () => {
      const made = awaited();
      const why = new Error("No such face");

      if (failing === "headAt") made.pictureAt.resolve(FILES.picture);

      await settled();
      made[failing].reject(why);

      await expect(made.head.ready).rejects.toBe(why);
      expect(document.querySelector("img, canvas")).to.equal(null);
      expect(document.querySelectorAll("svg")).to.have.lengthOf(1);
      expect(stage.loads).to.eql([]);
    });
  }

  it("shows no picture whose address arrives after the head's could not be had", async () => {
    const { head, headAt, pictureAt } = awaited();

    headAt.reject(new Error("No such face"));
    await expect(head.ready).rejects.toThrow("No such face");

    pictureAt.resolve(FILES.picture);
    await settled();
    expect(document.querySelector("img, canvas")).to.equal(null);
  });

  it("rejects `ready` with why the head cannot be drawn, and leaves the picture", async () => {
    const { head, headAt, pictureAt } = awaited();

    vi.mocked(PortraitStage.load).mockRejectedValue(new Error("Could not load the head"));
    headAt.resolve(FILES.head);
    pictureAt.resolve(FILES.picture);

    await expect(head.ready).rejects.toThrow("Could not load the head");
    expect(document.querySelector("img")).to.have.attribute("src", FILES.picture);
    expect(document.querySelector("canvas")?.style.visibility).to.equal("hidden");
  });

  it("holds what it is told to before its addresses are there, drawn once the head is", async () => {
    const { head, headAt, pictureAt } = awaited();

    head.hold({ browInnerUp: 0.5 });
    head.asleep = true;
    headAt.resolve(FILES.head);
    pictureAt.resolve(FILES.picture);
    await head.ready;

    expect(stage.drawing.options?.weights()).to.eql({ browInnerUp: 0.5 });
    expect(stage.drawing.options?.asleep()).to.equal(true);
    expect(stage.asked).to.eql([]);
  });

  it("says a clip before the head is drawn, and has the head follow it once it is", async () => {
    const { head, headAt, pictureAt, heard } = awaited();

    await head.say("https://example.com/awaited.mp3", HEARD);
    await settled();
    expect([head.speaking, heard, head.weights()]).to.eql([true, [true], {}]);

    headAt.resolve(FILES.head);
    pictureAt.resolve(FILES.picture);
    await head.ready;
    expect(stage.drawing.options?.weights()).to.eql({ jawOpen: 1 });

    head.stop();
    expect(heard).to.eql([true, false]);
  });

  it("takes itself off the page and frees the head", async () => {
    const { head, headAt, pictureAt } = awaited();

    headAt.resolve(FILES.head);
    pictureAt.resolve(FILES.picture);
    await head.ready;
    head.dispose();

    expect(document.body.childElementCount).to.equal(0);
    expect(stage.asked).to.eql(["dispose"]);
    expect(stage.loads[0]?.[2].aborted).to.equal(true);
  });

  it("shows and reads nothing of a head gone before its addresses came, and rejects `ready` as stopped", async () => {
    const { head, headAt, pictureAt } = awaited();

    head.dispose();
    headAt.resolve(FILES.head);
    pictureAt.resolve(FILES.picture);

    await expect(head.ready).rejects.toThrow("aborted");
    expect(document.body.childElementCount).to.equal(0);
    expect(stage.loads).to.eql([]);
  });
});
