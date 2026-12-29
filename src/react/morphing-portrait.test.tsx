// @vitest-environment jsdom
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { MorphFace } from "../morph/morph-face.ts";
import { MorphingPortrait } from "./morphing-portrait.tsx";

/** A track short enough to be left as it is. */
const TRACK = { fps: 60, names: ["jawOpen"], frames: [[0.5]] };

const FACES: ReadonlyArray<MorphFace> = [
  { head: "/colin.glb", painting: "/colin.webp", alt: "Colin Marsh" },
  { head: "/ruth.glb", painting: "/ruth.webp", alt: "Ruth Hollins", clip: { audio: "/ruth.mp3", track: TRACK } },
];

/**
 * Renders a node the way the server does and loads the markup as the document's body.
 *
 * @param node - What to render.
 */
function served(node: ReactNode): void {
  document.body.innerHTML = renderToStaticMarkup(node);
}

describe("MorphingPortrait on the server", () => {
  beforeEach(() => {
    served(<MorphingPortrait faces={FACES} clip={{ audio: "/line.mp3", track: TRACK }} className="w-90" />);
  });

  it("is the first painting alone, the canvas over it not shown yet", () => {
    const paintings = [...document.querySelectorAll("img")];

    expect(paintings.map((painting) => [painting.getAttribute("src"), painting.getAttribute("alt")])).to.eql([["/colin.webp", "Colin Marsh"]]);
    expect(document.querySelector("canvas")?.style.visibility).to.equal("hidden");
    expect(paintings[0]?.parentElement?.style.position).to.equal("relative");
    expect([paintings[0]?.parentElement?.parentElement?.className, paintings[0]?.parentElement?.parentElement?.getAttribute("style")]).to.eql(["w-90", null]);
  });

  it("holds a line for one sound element to say once, silent until asked, though the first face has none", () => {
    expect([...document.querySelectorAll("audio")].map((sound) => sound.getAttribute("src"))).to.eql(["/ruth.mp3"]);
    expect(["loop", "autoplay"].map((name) => document.querySelector("audio")?.hasAttribute(name))).to.eql([false, false]);
  });

  it("has the browser fetch no line before it is asked to speak", () => {
    expect(document.querySelector("audio")).to.have.attribute("preload", "none");
  });
});

describe("MorphingPortrait by the clock", () => {
  beforeEach(() => {
    served(<MorphingPortrait faces={FACES} cycle clip={{ audio: "/line.mp3", track: TRACK }} />);
  });

  it("holds its one clip silent and looped", () => {
    expect(document.querySelector("audio")).to.have.attribute("src", "/line.mp3");
    expect(["loop", "autoplay"].map((name) => document.querySelector("audio")?.hasAttribute(name))).to.eql([true, false]);
    expect(document.querySelector("audio")).to.have.attribute("preload", "auto");
  });
});

describe("MorphingPortrait with no faces", () => {
  beforeEach(() => {
    served(<MorphingPortrait faces={[]} />);
  });

  it("is an empty frame", () => {
    expect(document.querySelector("canvas")?.style.visibility).to.equal("hidden");
    expect(document.querySelector("audio")).to.equal(null);
  });
});
