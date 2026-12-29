// @vitest-environment jsdom
import { headMaker, type MadeHead, pasted, rendered } from "../../test/support/made-heads.ts";
import { openPage } from "../../test/support/page-context.ts";
import { createHead, type HeadOptions } from "./create-head.ts";
import { SPEAKING_CHANGE, TalkingHead } from "./element.ts";
import { HeadElement } from "./head-element.ts";

vi.mock("./create-head.ts", () => ({ createHead: vi.fn() }));

/** The element as a page pastes it. */
const SNIPPET = "<talking-head head=\"head.glb\" picture=\"picture.webp\" alt=\"A sailor\"></talking-head>";

describe("<talking-head>", () => {
  let made: Array<MadeHead<HeadOptions>>;

  /**
   * Pastes the element into the page.
   *
   * @param markup - The markup holding it.
   * @returns The element.
   */
  const paste = (markup: string): TalkingHead => pasted<TalkingHead>(markup, "talking-head");

  beforeEach(() => {
    openPage();
    made = [];
    vi.mocked(createHead).mockReset().mockImplementation(headMaker(made));
  });

  it("is defined as the module loads, a block of the page unless hidden, following its names, its words and its sleep", () => {
    const element = paste(SNIPPET);

    expect(customElements.get("talking-head")).to.equal(TalkingHead);
    expect(TalkingHead.observedAttributes).to.have.members(["head", "picture", "alt", "asleep"]);
    expect([...element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? []].map(({ cssText }) => cssText.replaceAll(/\s+/gu, " "))).to.eql([":host { display: block; }", ":host([hidden]) { display: none; }"]);
  });

  it("shows the head its attributes name, in a tree of its own", async () => {
    const element = paste(SNIPPET);

    await element.ready;

    expect(made).to.have.lengthOf(1);
    expect(made[0]?.container).to.equal(element.shadowRoot);
    expect(made[0]?.options).to.include({ head: "head.glb", picture: "picture.webp", alt: "A sailor" });
  });

  it("shows the head a renderer names, which sets a property where the element has one by a prop's name", async () => {
    const element = rendered<TalkingHead>("talking-head", { head: "head.glb", picture: "picture.webp", alt: "A sailor", asleep: "" });

    expect(TalkingHead.observedAttributes.filter((name) => name in element)).to.eql([]);
    expect(made).to.have.lengthOf(1);
    expect(made[0]?.options).to.include({ head: "head.glb", picture: "picture.webp", alt: "A sailor" });
    expect(made[0]?.head.asleep).to.equal(true);

    await element.ready;
  });

  it("waits for both files, `ready` with it", async () => {
    const element = paste("<talking-head></talking-head>");
    const { ready } = element;

    element.setAttribute("head", "head.glb");
    await Promise.resolve();
    expect(made).to.have.lengthOf(0);

    element.setAttribute("picture", "picture.webp");
    await ready;
    expect(made).to.have.lengthOf(1);
  });

  it("is `ready` once it is on a page, named whole before it was", async () => {
    const element = document.createElement("talking-head") as TalkingHead;

    element.setAttribute("head", "head.glb");
    element.setAttribute("picture", "picture.webp");

    const { ready } = element;

    await Promise.resolve();
    expect(made).to.have.lengthOf(0);

    document.body.append(element);
    await ready;
    expect(made).to.have.lengthOf(1);
    expect(element.ready).to.equal(made[0]?.head.ready);
  });

  it("rejects the `ready` asked for before there was a head as the head's own does", async () => {
    vi.mocked(createHead).mockImplementation(headMaker(made, async () => await Promise.reject(new Error("Could not load the head"))));

    const element = document.createElement("talking-head") as TalkingHead;
    const { ready } = element;

    element.setAttribute("head", "head.glb");
    element.setAttribute("picture", "picture.webp");
    document.body.append(element);

    await expect(ready).rejects.toThrow("Could not load the head");
    await expect(element.ready).rejects.toThrow("Could not load the head");
  });

  it("takes two files changed together for one head, freeing the one before", async () => {
    const element = paste(SNIPPET);

    element.setAttribute("head", "other.glb");
    element.setAttribute("picture", "other.webp");
    await Promise.resolve();

    expect(made.map(({ asked }) => asked)).to.eql([["dispose"], []]);
    expect(made[1]?.options).to.include({ head: "other.glb", picture: "other.webp" });
  });

  it("takes the same files again for no new head, and frees the head once a file is named no longer", async () => {
    const element = paste(SNIPPET);

    element.setAttribute("head", "head.glb");
    await Promise.resolve();
    expect(made.map(({ asked }) => asked)).to.eql([[]]);

    element.removeAttribute("picture");
    await Promise.resolve();
    expect(made.map(({ asked }) => asked)).to.eql([["dispose"]]);
    await expect(element.say("hello.mp3", { fps: 1, names: [], frames: [] })).rejects.toThrow("nothing to speak with");
  });

  it("keeps the head for new words and for sleep", () => {
    const element = paste(SNIPPET);

    element.setAttribute("alt", "A cook");
    element.setAttribute("asleep", "");
    expect(made.map(({ head }) => [head.alt, head.asleep])).to.eql([["A cook", true]]);

    element.removeAttribute("alt");
    element.removeAttribute("asleep");
    expect(made.map(({ head }) => [head.alt, head.asleep])).to.eql([["", false]]);
  });

  it("is asleep from the start when it is pasted so, and takes its words and its sleep before it has a head", async () => {
    paste("<talking-head head=\"head.glb\" picture=\"picture.webp\" asleep></talking-head>");

    expect(made[0]?.head.asleep).to.equal(true);

    const element = paste("<talking-head alt=\"A cook\" asleep></talking-head>");

    element.setAttribute("alt", "A sailor");
    element.setAttribute("head", "head.glb");
    element.setAttribute("picture", "picture.webp");
    await Promise.resolve();

    expect([made[1]?.options.alt, made[1]?.head.asleep]).to.eql(["A sailor", true]);
  });

  it("keeps the head through a move, and frees it once off the page", async () => {
    const element = paste(`${SNIPPET}<section></section>`);

    document.querySelector("section")?.append(element);
    await Promise.resolve();
    expect(made.map(({ asked }) => asked)).to.eql([[]]);

    element.remove();
    await Promise.resolve();
    expect(made.map(({ asked }) => asked)).to.eql([["dispose"]]);
  });

  it("hands the sound to its head, and answers what the head says", async () => {
    const element = paste(SNIPPET);
    const track = { fps: 60, names: [], frames: [] };

    await element.say("hello.mp3", track);
    element.stop();

    expect(made[0]?.asked).to.eql([["say", "hello.mp3", track], "stop"]);
    expect([element.speaking, element.weights()]).to.eql([false, { jawOpen: 0.2 }]);
  });

  it("hands its head the page's maker where `say` is handed no track, its own class's before every element's, and none where there is none", async () => {
    const element = paste(SNIPPET);
    const maker = vi.fn(async () => await Promise.resolve({ fps: 60, names: [], frames: [] }));

    const own = vi.fn(async () => await Promise.resolve({ fps: 30, names: [], frames: [] }));

    await element.say("bare.mp3");
    HeadElement.track = maker;

    try {
      await element.say("made.mp3");
      await element.say("own.mp3", { fps: 1, names: [], frames: [] });
      TalkingHead.track = own;
      await element.say("class.mp3");
    } finally {
      HeadElement.track = undefined;
      Reflect.deleteProperty(TalkingHead, "track");
    }

    expect(made[0]?.asked).to.eql([["say", "bare.mp3", undefined], ["say", "made.mp3", maker], ["say", "own.mp3", { fps: 1, names: [], frames: [] }], ["say", "class.mp3", own]]);
  });

  it("has its head follow a voice, a sound as it plays by the page's hearer where it is handed none, and refuses a sound with no hearer", async () => {
    const element = paste(SNIPPET);
    const voice = (): undefined => undefined;
    const stream = { id: "call" } as unknown as MediaStream;
    const hearer = vi.fn(async () => await Promise.resolve({ voice, close: () => undefined }));
    const own = vi.fn(async () => await Promise.resolve({ voice, close: () => undefined }));

    await element.follow(voice);
    await expect(element.follow(stream)).rejects.toThrow(/needs a hearer.*heardVoice/u);
    HeadElement.hearer = hearer;

    try {
      await element.follow(stream);
      await element.follow(stream, own);
    } finally {
      HeadElement.hearer = undefined;
    }

    expect(made[0]?.asked).to.eql([["follow", voice, undefined], ["follow", stream, hearer], ["follow", stream, own]]);
  });

  it("keeps what it follows for a head not there yet, and for the next one by other files, until it is stopped", async () => {
    const element = paste("<talking-head></talking-head>");
    const voice = (): undefined => undefined;

    await element.follow(voice);
    element.setAttribute("head", "head.glb");
    element.setAttribute("picture", "picture.webp");
    await Promise.resolve();
    element.setAttribute("head", "other.glb");
    await Promise.resolve();
    element.stop();
    element.setAttribute("head", "third.glb");
    await Promise.resolve();

    expect(made.map(({ asked }) => asked)).to.eql([[["follow", voice, undefined], "dispose"], [["follow", voice, undefined], "stop", "dispose"], []]);
  });

  it("says in the console that a new head cannot follow what the element follows, and shows the head all the same", async () => {
    const said = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const element = paste("<talking-head></talking-head>");

    vi.mocked(createHead).mockImplementation((container, options) => ({ ...headMaker(made)(container, options), follow: async () => await Promise.reject(new Error("No sound in it")) }));
    await element.follow(() => undefined);
    element.setAttribute("head", "head.glb");
    element.setAttribute("picture", "picture.webp");
    await element.ready;
    await Promise.resolve();

    expect(said).toHaveBeenCalledExactlyOnceWith("<talking-head> cannot follow this voice.", expect.any(Error));
    said.mockRestore();
  });

  it("has its head hold what it is told to, as it was told", () => {
    const element = paste(SNIPPET);
    const smile = { mouthSmileLeft: 0.6 };

    element.hold(smile);
    smile.mouthSmileLeft = 1;
    element.hold({});

    expect(made[0]?.held).to.eql([{}, { mouthSmileLeft: 0.6 }, {}]);
  });

  it("keeps what it holds for a head not there yet, and for the next one by other files", async () => {
    const element = paste("<talking-head></talking-head>");

    element.hold({ jawOpen: 1 });
    element.setAttribute("head", "head.glb");
    element.setAttribute("picture", "picture.webp");
    await Promise.resolve();
    element.setAttribute("head", "other.glb");
    await Promise.resolve();

    expect(made.map(({ held }) => held)).to.eql([[{ jawOpen: 1 }], [{ jawOpen: 1 }]]);
  });

  it("tells the page as its head starts and stops speaking", () => {
    const heard: Array<string> = [];

    paste(SNIPPET).addEventListener(SPEAKING_CHANGE, ({ type }) => void heard.push(type));
    made[0]?.options.onSpeaking?.(true);

    expect(heard).to.eql(["speakingchange"]);
  });

  it("has nothing to say with no head: `say` rejects, the rest answers as at rest", async () => {
    const element = paste("<talking-head></talking-head>");

    element.stop();
    expect([element.speaking, element.weights()]).to.eql([false, {}]);
    await expect(element.say("hello.mp3", { fps: 1, names: [], frames: [] })).rejects.toThrow("<talking-head> has nothing to speak with");
  });
});
