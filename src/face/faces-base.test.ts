// @vitest-environment jsdom
import { baseOf, FACES_BASE } from "./faces-base.ts";

describe("baseOf", () => {
  it("is the site's CDN, by a name of the site's own, where a page names none", () => {
    expect(FACES_BASE).to.equal("https://cdn.addaface.com/");

    for (const none of [undefined, "", "  \n"]) expect(baseOf(none), JSON.stringify(none)).to.equal(FACES_BASE);
  });

  it("takes a whole base as it is, ending in a slash whether it was written with one or not", () => {
    for (const base of ["http://localhost:4000/store", "http://localhost:4000/store/", " http://localhost:4000/store\n"]) expect(baseOf(base), base).to.equal("http://localhost:4000/store/");

    expect(baseOf("https://files.example.com")).to.equal("https://files.example.com/");
  });

  it("reads a relative base against the page it is on", () => {
    const { origin } = new URL(document.baseURI);

    expect(baseOf("/faces")).to.equal(`${origin}/faces/`);
    expect(baseOf("store/")).to.equal(`${origin}/store/`);
  });

  it("reads a relative base against the base the page states for its addresses", () => {
    const stated = document.head.appendChild(document.createElement("base"));

    stated.href = "https://pages.example.com/app/";

    try {
      expect(baseOf("store")).to.equal("https://pages.example.com/app/store/");
      expect(baseOf("/store")).to.equal("https://pages.example.com/store/");
    } finally {
      stated.remove();
    }
  });
});
