// @vitest-environment jsdom
import { openPage, type Page } from "../../test/support/page-context.ts";
import { FACES_BASE } from "./faces-base.ts";
import { FaceRefused, publicFile } from "./public-file.ts";

/** A file of a face's, by its whole address. */
const ADDRESS = `${FACES_BASE}accounts/a1/k1/head.glb`;

/**
 * Reads why a read failed.
 *
 * @param reading - The read.
 * @returns What it rejected with.
 */
async function refusalOf(reading: Promise<Blob>): Promise<unknown> {
  return await reading.then(() => undefined, (error: unknown) => error);
}

describe("publicFile", () => {
  let page: Page;
  let signal: AbortSignal;

  beforeEach(() => {
    page = openPage();
    ({ signal } = new AbortController());
  });

  it("reads a file at the address it is handed, whole, with nobody's cookies and as the browser keeps any other", async () => {
    page.answer(ADDRESS, () => new Response("glTF"));

    expect(await (await publicFile(ADDRESS, signal)).text()).to.equal("glTF");
    expect(page.requests).to.eql([{ address: ADDRESS, init: { credentials: "omit", signal } }]);
  });

  it("says a file that is not there apart from one that cannot be read", async () => {
    for (const [status, code] of [[404, "not_found"], [403, "unreachable"], [503, "unreachable"]] as const) {
      page.answer(ADDRESS, () => new Response("no", { status }));

      const refusal = await refusalOf(publicFile(ADDRESS, signal));

      expect(refusal, String(status)).to.be.an.instanceOf(FaceRefused).and.include({ code, name: "FaceRefused" });
      expect(String(refusal), String(status)).to.include(ADDRESS);
    }
  });

  it("tells the page's author, of a file no answer came for, both reasons a browser hides from them", async () => {
    const refusal = await refusalOf(publicFile(ADDRESS, signal));

    expect(refusal).to.be.an.instanceOf(FaceRefused).and.include({ code: "unreachable" });
    expect(String(refusal)).to.include("the network failed, or the read was refused");
    expect((refusal as FaceRefused).cause).to.be.an.instanceOf(TypeError);
  });

  it("rejects as the signal says once nobody wants the file", async () => {
    const reason = new Error("gone");

    expect(await refusalOf(publicFile(ADDRESS, AbortSignal.abort(reason)))).to.equal(reason);
  });
});
