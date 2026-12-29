// @vitest-environment jsdom
import { headMaker, type MadeHead, pasted, rendered } from "../../test/support/made-heads.ts";
import { openPage } from "../../test/support/page-context.ts";
import { AddAFace } from "../element.ts";
import { createFace, type FaceOptions } from "./create-face.ts";

vi.mock("./create-face.ts", () => ({ createFace: vi.fn() }));

/** The account of two faces, and their keys. */
const ACCOUNT = "HZ1kEpowtyQ4qs2r.Zq3xV7_tLw9KpR2m";
const [FACE, OTHER] = ["9f2c6e1b7a4d40c8b35e0d7f1a682c94", "0a1b2c3d4e5f60718293a4b5c6d7e8f9"] as const;

/** The element as a page pastes it. */
const SNIPPET = `<add-a-face account="${ACCOUNT}" face="${FACE}" alt="A sailor"></add-a-face>`;

/** The element naming its files by their whole addresses. */
const ADDRESSED_SNIPPET = "<add-a-face head=\"https://cdn.test/addaface/faces/k1/head.glb\" picture=\"https://cdn.test/addaface/faces/k1/picture.webp\" alt=\"A sailor\"></add-a-face>";

describe("<add-a-face>", () => {
  let made: Array<MadeHead<FaceOptions>>;

  /**
   * Pastes the element into the page.
   *
   * @param markup - The markup holding it.
   * @returns The element.
   */
  const paste = (markup: string): AddAFace => pasted<AddAFace>(markup, "add-a-face");

  beforeEach(() => {
    openPage();
    made = [];
    vi.mocked(createFace).mockReset().mockImplementation(headMaker(made));
  });

  it("is defined as the module loads, following every name of a face, its words and its sleep", () => {
    expect(customElements.get("add-a-face")).to.equal(AddAFace);
    expect(AddAFace.observedAttributes).to.have.members(["account", "face", "base", "head", "picture", "alt", "asleep"]);
  });

  it("shows the face a renderer names, which sets a property where the element has one by a prop's name", async () => {
    const element = rendered<AddAFace>("add-a-face", { head: "https://cdn.test/head.glb", picture: "https://cdn.test/picture.webp", alt: "A sailor" });

    expect(AddAFace.observedAttributes.filter((name) => name in element)).to.eql([]);
    expect(made).to.have.lengthOf(1);
    expect(made[0]?.options).to.include({ head: "https://cdn.test/head.glb", picture: "https://cdn.test/picture.webp", alt: "A sailor" });

    await element.ready;
  });

  it("shows the face its account and its key name, in a tree of its own, from the site's own files", async () => {
    const element = paste(SNIPPET);

    await element.ready;

    expect(made).to.have.lengthOf(1);
    expect(made[0]?.container).to.equal(element.shadowRoot);
    expect(made[0]?.options).to.include({ account: ACCOUNT, face: FACE, alt: "A sailor" }).and.not.have.property("base");
  });

  it("reads past the space and the line breaks an editor left around a name", async () => {
    paste(`<add-a-face account=" ${ACCOUNT}\n" face="\n  ${FACE} "></add-a-face>`);
    await Promise.resolve();

    expect(made[0]?.options).to.include({ account: ACCOUNT, face: FACE });
  });

  it("shows a face named by its two addresses by them, as they are, and by its account and its key once it has both", async () => {
    const element = paste(ADDRESSED_SNIPPET);

    await element.ready;
    expect(made[0]?.options).to.include({ head: "https://cdn.test/addaface/faces/k1/head.glb", picture: "https://cdn.test/addaface/faces/k1/picture.webp", alt: "A sailor" }).and.not.have.property("face");

    element.setAttribute("face", FACE);
    await Promise.resolve();
    expect(made).to.have.lengthOf(1);

    element.setAttribute("account", ACCOUNT);
    await Promise.resolve();
    expect(made[1]?.options).to.include({ account: ACCOUNT, face: FACE }).and.not.have.property("head");

    element.setAttribute("head", "other.glb");
    await Promise.resolve();
    expect(made).to.have.lengthOf(2);
  });

  for (const [first, second] of [["account", "face"], ["head", "picture"]] as const) {
    it(`waits for both \`${first}\` and \`${second}\`, \`ready\` with it`, async () => {
      const element = paste("<add-a-face></add-a-face>");
      const { ready } = element;

      element.setAttribute(first, "one");
      await Promise.resolve();
      expect(made).to.have.lengthOf(0);

      element.setAttribute(second, "two");
      await ready;
      expect(made).to.have.lengthOf(1);
    });
  }

  it("takes a new key for another face, freeing the one before, and the same one again for none", async () => {
    const element = paste(SNIPPET);

    element.setAttribute("face", FACE);
    await Promise.resolve();
    expect(made).to.have.lengthOf(1);

    element.setAttribute("face", OTHER);
    await Promise.resolve();

    expect(made).to.have.lengthOf(2);
    expect(made[0]?.asked).to.eql(["dispose"]);
    expect(made[1]?.options).to.include({ face: OTHER });
  });

  it("reads a named face's files from the base it states, handed on as written", async () => {
    paste(`<add-a-face account="${ACCOUNT}" face="${FACE}" base="/store"></add-a-face>`);

    expect(made[0]?.options).to.include({ account: ACCOUNT, face: FACE, base: "/store" });
  });

  it("takes a new base for the face read anew, and one taken away for the site's own", async () => {
    const element = paste(SNIPPET);

    element.setAttribute("base", "http://localhost:4000/store");
    await Promise.resolve();
    expect(made.map(({ asked }) => asked)).to.eql([["dispose"], []]);
    expect(made[1]?.options).to.include({ base: "http://localhost:4000/store" });

    element.removeAttribute("base");
    await Promise.resolve();
    expect(made.map(({ asked }) => asked)).to.eql([["dispose"], ["dispose"], []]);
    expect(made[2]?.options).to.not.have.property("base");
  });

  it("names no base of a face named by its files' addresses", async () => {
    const element = paste(ADDRESSED_SNIPPET);

    element.setAttribute("base", "/store");
    await Promise.resolve();

    expect(made).to.have.lengthOf(1);
    expect(made[0]?.options).to.not.have.property("base");
  });

  it("takes two files changed together for one face", async () => {
    const element = paste(ADDRESSED_SNIPPET);

    element.setAttribute("head", "other.glb");
    element.setAttribute("picture", "other.webp");
    await Promise.resolve();

    expect(made.map(({ asked }) => asked)).to.eql([["dispose"], []]);
    expect(made[1]?.options).to.include({ head: "other.glb", picture: "other.webp" });
  });

  it("keeps the face for new words and for sleep, and frees it once off the page", async () => {
    const element = paste(SNIPPET);

    element.setAttribute("alt", "A cook");
    element.setAttribute("asleep", "");
    expect(made.map(({ head }) => [head.alt, head.asleep])).to.eql([["A cook", true]]);

    element.remove();
    await Promise.resolve();
    expect(made.map(({ asked }) => asked)).to.eql([["dispose"]]);
  });

  it("tells the page as its face starts and stops speaking", () => {
    const heard: Array<string> = [];

    paste(SNIPPET).addEventListener("speakingchange", ({ type }) => void heard.push(type));
    made[0]?.options.onSpeaking?.(true);

    expect(heard).to.eql(["speakingchange"]);
  });

  it("has nothing to say with no face: `say` rejects, the rest answers as at rest", async () => {
    const element = paste("<add-a-face></add-a-face>");

    element.stop();
    expect([element.speaking, element.weights()]).to.eql([false, {}]);
    await expect(element.say("hello.mp3", { fps: 1, names: [], frames: [] })).rejects.toThrow("<add-a-face> has nothing to speak with");
  });
});
