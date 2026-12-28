// @vitest-environment jsdom
import { openPage, type Page } from "../../test/support/page-context.ts";
import { nearViewport } from "./near-viewport.ts";

/**
 * Says whether a wait is over a task from now.
 *
 * @param waiting - The wait.
 * @returns `near` once it is over, `waiting` while it is not.
 */
async function settledAs(waiting: Promise<void>): Promise<unknown> {
  return await Promise.race([waiting.then(() => "near"), new Promise((resolve) => void setImmediate(resolve, "waiting"))]);
}

describe("nearViewport", () => {
  let page: Page;
  let gone: AbortController;

  beforeEach(() => {
    page = openPage();
    gone = new AbortController();
  });

  it("waits for the element to come within a margin of the screen, and watches it no longer", async () => {
    const { watched, margins, scrolledTo } = page.belowTheScreen();
    const waiting = nearViewport(document.body, gone.signal);

    expect(await settledAs(waiting)).to.equal("waiting");
    expect(watched).to.eql([document.body]);
    expect(margins).to.eql(["300px"]);

    scrolledTo();

    expect(await settledAs(waiting)).to.equal("near");
    expect(watched).to.eql([]);
  });

  it("stops watching once nobody waits, rejecting as the signal says", async () => {
    const { watched } = page.belowTheScreen();
    const waiting = nearViewport(document.body, gone.signal);

    gone.abort(new Error("gone"));

    await expect(waiting).rejects.toThrow("gone");
    expect(watched).to.eql([]);
  });

  it("waits for nothing in a browser that cannot tell", async () => {
    expect(await settledAs(nearViewport(document.body, gone.signal))).to.equal("near");
  });
});
