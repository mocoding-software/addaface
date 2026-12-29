// @vitest-environment jsdom
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LivingPortrait } from "./living-portrait.tsx";

/** A track short enough to be left as it is. */
const TRACK = { fps: 60, names: ["jawOpen"], frames: [[0.5]] };

/**
 * Renders a node the way the server does and loads the markup as the document's body.
 *
 * @param node - What to render.
 */
function served(node: ReactNode): void {
  document.body.innerHTML = renderToStaticMarkup(node);
}

describe("LivingPortrait on the server", () => {
  beforeEach(() => {
    served(<LivingPortrait head="/colin.glb" painting="/colin.webp" alt="Colin Marsh" clip={{ audio: "/colin.mp3", track: TRACK }} className="w-90" />);
  });

  it("is the painting, the canvas over it not shown yet and the clip silent", () => {
    const painting = document.querySelector("img");

    expect(painting?.getAttribute("src")).to.equal("/colin.webp");
    expect(painting?.getAttribute("alt")).to.equal("Colin Marsh");
    expect(document.querySelector("canvas")?.style.visibility).to.equal("hidden");
    expect(painting?.parentElement?.style.position).to.equal("relative");
  });

  it("leaves its own box to the page's class, with no style of its own on it: the painting's frame is within", () => {
    const box = document.querySelector("img")?.parentElement?.parentElement;

    expect([box?.className, box?.getAttribute("style")]).to.eql(["w-90", null]);
  });
});
