import { FacesAhead } from "./faces-ahead.ts";
import type { MorphFace } from "./morph-face.ts";
import type { PortraitTrack } from "../player/track.ts";

/** What stands in for the server and the console: the files that are missing, those asked for, and the warnings. */
type Server = {
  missing: Set<string>;
  asked: Array<string>;
  warned: Array<unknown>;
};

/** A track short enough to be left as it is. */
const TRACK: PortraitTrack = { fps: 60, names: ["jawOpen"], frames: [[0.5]] };

/** Two faces that speak, and between them one that does not. */
const FACES: ReadonlyArray<MorphFace> = [
  { head: "/colin.glb", painting: "/colin.webp", alt: "Colin", clip: { audio: "/colin.wav", track: TRACK } },
  { head: "/ruth.glb", painting: "/ruth.webp", alt: "Ruth" },
  { head: "/dan.glb", painting: "/dan.webp", alt: "Dan", clip: { audio: "/dan.wav", track: TRACK } },
];

/** Lets every request under way be answered. */
async function answered(): Promise<void> {
  for (let task = 0; task < 40; task++) {
    await new Promise((resolve) => {
      setImmediate(resolve);
    });
  }
}

/**
 * Reads a file as it was fetched ahead.
 *
 * @param file - The file, as a stage is handed it.
 * @returns The address its bytes are named by, and the bytes, as the server's files say what they are.
 */
async function contentOf(file: Blob | HTMLImageElement | string): Promise<string> {
  if (!(file instanceof File)) throw new Error(`${String(file)} was not fetched ahead.`);

  return `${file.name}: ${await file.text()}`;
}

/**
 * Reads what stands at the address a line's sound was given.
 *
 * @param url - The address.
 * @returns The bytes, as the server's files say what they are.
 */
async function soundAt(url: string | undefined): Promise<string> {
  if (url === undefined || !url.startsWith("blob:")) throw new Error(`${url} was not fetched ahead.`);

  const { resolveObjectURL } = await import("node:buffer");

  return await resolveObjectURL(url)?.text() ?? "nothing";
}

/**
 * Stands in for the server and the console, until the globals and the mocks are restored: every file is there but the
 * missing ones, and a warning is written down instead of printed.
 *
 * @returns What is missing, what was asked for, and what was warned of.
 */
function stoodIn(): Server {
  const server: Server = { missing: new Set(), asked: [], warned: [] };

  vi.spyOn(console, "warn").mockImplementation((...told: ReadonlyArray<unknown>) => void server.warned.push(told[0]));
  vi.stubGlobal("fetch", async (input: RequestInfo | URL): Promise<Response> => {
    const url = input instanceof Request ? input.url : input.toString();

    server.asked.push(url);

    return await Promise.resolve(new Response(`the file ${url}`, { status: server.missing.has(url) ? 404 : 200 }));
  });

  return server;
}

describe("FacesAhead", () => {
  let server: Server;

  beforeEach(() => {
    server = stoodIn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("fetches nothing unasked: the files it is asked for alone, and no line, until it is told to begin", async () => {
    const { asked } = server;

    const ahead = new FacesAhead(FACES, new AbortController().signal);

    await answered();
    expect(asked).to.eql([]);

    const { head } = await ahead.files(FACES[0]);

    await answered();
    expect(await contentOf(head)).to.equal("/colin.glb: the file /colin.glb");
    expect(asked).to.eql(["/colin.glb", "/colin.webp"]);
    expect([0, 1, 2].map((index) => ahead.heard(index))).to.eql([false, false, false]);
  });

  it("holds a later face's files, asked for early, until it has begun and the first face's line is there", async () => {
    const { asked } = server;

    const ahead = new FacesAhead(FACES, new AbortController().signal);
    const later = ahead.files(FACES[1]);

    await answered();
    expect(asked).to.eql([]);
    ahead.begin();
    expect(await contentOf((await later).head)).to.equal("/ruth.glb: the file /ruth.glb");
    expect(asked.slice(0, 5)).to.eql(["/colin.glb", "/colin.webp", "/colin.wav", "/ruth.glb", "/ruth.webp"]);
    await answered();
    expect(asked.filter((url) => url === "/ruth.glb")).to.have.length(1);
  });

  it("fetches the faces one after another once begun, the first's line ahead of the next face, and asks for nothing twice", async () => {
    const { asked } = server;

    const ahead = new FacesAhead(FACES, new AbortController().signal);

    await ahead.files(FACES[0]);
    ahead.begin();
    ahead.begin();
    await answered();
    expect(asked).to.eql(["/colin.glb", "/colin.webp", "/colin.wav", "/ruth.glb", "/ruth.webp", "/dan.glb", "/dan.webp", "/dan.wav"]);

    const { head, painting } = await ahead.files(FACES[1]);

    expect([await contentOf(head), await contentOf(painting)]).to.eql(["/ruth.glb: the file /ruth.glb", "/ruth.webp: the file /ruth.webp"]);
    expect(asked).to.have.length(8);
  });

  it("has a line ready with its track; one a face has not is as ready", async () => {
    const ahead = new FacesAhead(FACES, new AbortController().signal);

    expect([0, 1, 2].map((index) => ahead.heard(index))).to.eql([false, false, false]);
    ahead.begin();
    await answered();
    expect([0, 1, 2].map((index) => ahead.heard(index))).to.eql([true, true, true]);
    expect([0, 1, 2].map((index) => ahead.track(index))).to.eql([TRACK, undefined, TRACK]);
    expect([await soundAt(ahead.sound(2)), ahead.sound(1)]).to.eql(["the file /dan.wav", undefined]);
  });

  it("has a line's maker hear the sound's own bytes, named by its address, and takes its track as it is", async () => {
    const heard: Array<Blob | string> = [];
    const maker = async (sound: Blob | string): Promise<PortraitTrack> => {
      heard.push(sound);

      return await Promise.resolve(TRACK);
    };
    const ahead = new FacesAhead([{ head: "/eve.glb", painting: "/eve.webp", alt: "Eve", clip: { audio: "/eve.wav", track: maker } }], new AbortController().signal);

    ahead.begin();
    await answered();
    expect(await Promise.all(heard.map(contentOf))).to.eql(["/eve.wav: the file /eve.wav"]);
    expect(ahead.track(0)).to.equal(TRACK);
  });

  it("names a file that is missing, goes on with the other faces, and tries it again when asked", async () => {
    const { missing, asked } = server;

    missing.add("/colin.glb");

    const ahead = new FacesAhead(FACES, new AbortController().signal);
    const failure = await ahead.files(FACES[0]).then(() => "", String);

    expect(failure).to.equal("Error: Could not load /colin.glb");
    ahead.begin();
    await answered();
    expect(asked).to.include("/dan.glb");
    missing.clear();
    expect(await contentOf((await ahead.files(FACES[0])).head)).to.equal("/colin.glb: the file /colin.glb");
  });

  it("is as ready as it will be with a line that is missing, and says so", async () => {
    const { missing, warned } = server;

    missing.add("/colin.wav");

    const ahead = new FacesAhead(FACES, new AbortController().signal);

    ahead.begin();
    await answered();
    expect([ahead.heard(0), ahead.sound(0), ahead.track(0)]).to.eql([true, undefined, undefined]);
    expect(warned).to.eql(["The mouth stays shut on /colin.wav."]);
  });

  it("fetches no more once it is not wanted", async () => {
    const { asked, warned } = server;

    const gone = new AbortController();
    const ahead = new FacesAhead(FACES, gone.signal);

    await ahead.files(FACES[0]);
    ahead.begin();
    gone.abort();
    await answered();
    expect(asked).to.not.include("/dan.glb");
    expect(warned).to.eql([]);
  });

  it("lets go of the address a line's sound was given once it is not wanted", async () => {
    const gone = new AbortController();
    const ahead = new FacesAhead(FACES, gone.signal);

    ahead.begin();
    await answered();

    const sound = ahead.sound(2);

    expect(await soundAt(sound)).to.equal("the file /dan.wav");
    gone.abort();
    expect(await soundAt(sound)).to.equal("nothing");
  });

  it("fetches nothing for a later face asked for early, once it is not wanted", async () => {
    const { asked } = server;

    const gone = new AbortController();
    const later = new FacesAhead(FACES, gone.signal).files(FACES[1]);

    gone.abort();
    await expect(later).rejects.toBeInstanceOf(DOMException);
    expect(asked).to.eql([]);
  });
});
