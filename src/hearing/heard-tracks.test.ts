// @vitest-environment jsdom
import { openPage, type Page } from "../../test/support/page-context.ts";
import { trackFromSound } from "./head-audio.ts";
import { heardTrack, MOST_ADDRESSES } from "./heard-tracks.ts";

vi.mock("./head-audio.ts", () => ({ trackFromSound: vi.fn() }));

describe("heardTrack", () => {
  let page: Page;
  let heard: Array<ArrayBuffer | string>;

  beforeEach(() => {
    page = openPage();
    heard = [];
    vi.mocked(trackFromSound).mockReset().mockImplementation(async (audio) => {
      heard.push(audio);

      return await Promise.resolve({ fps: heard.length, names: [], frames: [] });
    });
  });

  it("hears an address once", async () => {
    const first = await heardTrack("https://example.com/again.mp3");

    expect(await heardTrack("https://example.com/again.mp3")).to.equal(first);
    expect(heard).to.eql(["https://example.com/again.mp3"]);
  });

  it("hears a file once, from its own bytes with no address made for it, and its like anew", async () => {
    const file = new Blob(["RIFF"]);
    const first = await heardTrack(file);

    expect(await heardTrack(file)).to.equal(first);
    expect(heard.map((sound) => typeof sound === "string" ? sound : new TextDecoder().decode(sound))).to.eql(["RIFF"]);
    expect(page.made).to.equal(0);

    await heardTrack(new Blob(["RIFF"]));
    expect(heard).to.have.lengthOf(2);
  });

  for (const [kind, sound] of [["an address", "https://example.com/twice.mp3"], ["a file", new Blob(["RIFF"])]] as const) {
    it(`shares one hearing of ${kind} between two who ask before it is over`, async () => {
      const [one, other] = await Promise.all([heardTrack(sound), heardTrack(sound)]);

      expect(one).to.equal(other);
      expect(heard).to.have.lengthOf(1);
    });
  }

  for (const [kind, sound] of [["an address", "https://example.com/late.mp3"], ["a file", new Blob(["RIFF"])]] as const) {
    it(`hears ${kind} again that could not be heard, telling all who asked`, async () => {
      vi.mocked(trackFromSound).mockImplementation(async () => await Promise.reject(new Error("Could not load it")));

      const asked = await Promise.allSettled([heardTrack(sound), heardTrack(sound)]);

      expect(asked.map(({ status }) => status)).to.eql(["rejected", "rejected"]);

      vi.mocked(trackFromSound).mockReset().mockResolvedValue({ fps: 7, names: [], frames: [] });
      expect((await heardTrack(sound)).fps).to.equal(7);
    });
  }

  it("forgets a hearing that failed, and not a newer one of the same address", async () => {
    const late = Promise.withResolvers<never>();
    const address = "https://example.com/twice-asked.mp3";

    vi.mocked(trackFromSound).mockImplementation(async () => await late.promise);

    const first = heardTrack(address);

    vi.mocked(trackFromSound).mockImplementation(async (audio) => {
      heard.push(audio as string);

      return await Promise.resolve({ fps: 7, names: [], frames: [] });
    });

    for (let at = 0; at < MOST_ADDRESSES; at += 1) await heardTrack(`https://example.com/between-${String(at)}.mp3`);

    await heardTrack(address);
    late.reject(new Error("Could not load it"));
    await expect(first).rejects.toThrow("Could not load it");
    heard.length = 0;

    expect((await heardTrack(address)).fps).to.equal(7);
    expect(heard).to.eql([]);
  });

  it("keeps the addresses asked for last, and makes room for a new one by the one asked for longest ago", async () => {
    const address = (at: number): string => `https://example.com/kept-${String(at)}.mp3`;

    for (let at = 0; at < MOST_ADDRESSES; at += 1) void heardTrack(address(at));

    await heardTrack(address(0));
    await heardTrack(address(MOST_ADDRESSES));
    heard.length = 0;

    await heardTrack(address(0));
    await heardTrack(address(MOST_ADDRESSES));
    expect(heard).to.eql([]);

    await heardTrack(address(1));
    expect(heard).to.eql([address(1)]);
  });
});
