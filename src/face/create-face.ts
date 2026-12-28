import { readTagAccount } from "../account/embed-key.ts";
import { headPath, PATH_PART, picturePath } from "../account/public-paths.ts";
import { awaitHead, createHead, type Head, type HeadFiles, type HeadSetting } from "../head/create-head.ts";
import { createdWithLink } from "./created-with-link.ts";
import { baseOf } from "./faces-base.ts";
import { nearViewport } from "./near-viewport.ts";
import { FaceRefused, publicFile } from "./public-file.ts";

/** A face by the addresses of its two files. */
export type FaceAddresses = HeadFiles;

/** A face by its account and its key. */
export type NamedFace = {
  /** The account, as the console shows it: its public folder, and, a dot between, the secret that hides the link. */
  readonly account: string;
  /** The face's key. */
  readonly face: string;
  /** What the face's files are under, in the place of the site's: a local store, a test's. */
  readonly base?: string;
};

/** Which face it is: by its account and its key, or by its files' addresses. */
export type FaceSource = FaceAddresses | NamedFace;

/** Which face it is, and who hears of its speech. */
export type FaceOptions = FaceSource & HeadSetting;

/**
 * A face on a page: a head, and the link under it. `ready` of one named by its key rejects with a `FaceRefused` whose
 * `code` says why, when a file of it cannot be read; nothing of the face stands there then but the link, where it shows.
 */
export type Face = Head;

/**
 * Puts a face on a page, as wide as its container: a head, and under it the link to the site it was made on. One named
 * by its account and key has its place held at once, is read as it nears the screen, and shows no link if its account
 * is proven; one named by its files' addresses is read at once and always shows it.
 *
 * @param container - Where it goes, after what is already there.
 * @param options - Which face.
 * @returns The face.
 */
export function createFace(container: Element | ShadowRoot, options: FaceOptions): Face {
  const frame = document.createElement("div");

  frame.style.position = "relative";
  container.append(frame);

  return "face" in options ? namedFace(frame, options) : addressedFace(frame, options);
}

function addressedFace(frame: HTMLElement, options: FaceAddresses & HeadSetting): Face {
  const head = createHead(frame, options);

  frame.append(createdWithLink());

  return framed(head, frame, () => undefined);
}

function namedFace(frame: HTMLElement, options: HeadSetting & NamedFace): Face {
  const { account, face, base, ...setting } = options;
  const gone = new AbortController();
  const held: Array<string> = [];
  const folder = located(frame, { account, face }, gone.signal);
  const file = async (path: (folder: string, key: string) => string): Promise<string> => {
    const bytes = await publicFile(`${storeOf(base)}${path(await folder, face)}`, gone.signal);

    gone.signal.throwIfAborted();

    const address = URL.createObjectURL(bytes);

    held.push(address);

    return address;
  };
  const head = awaitHead(frame, { ...setting, head: file(headPath), picture: file(picturePath) });

  const free = (): void => {
    gone.abort();

    for (const address of held.splice(0)) URL.revokeObjectURL(address);
  };

  void head.ready.catch((error: unknown) => {
    if (error instanceof FaceRefused) free();
  });

  return framed(head, frame, free);
}

/**
 * Reads the base a named face's files are under, as the tag says it.
 *
 * @param base - The tag's own, if it names one.
 * @returns The base, whole, ending in `/`.
 * @throws A `FaceRefused` for a base that is no address.
 */
function storeOf(base: string | undefined): string {
  try {
    return baseOf(base);
  } catch (error) {
    throw new FaceRefused("unreachable", `The base "${String(base)}" is no address a face's files can be under.`, { cause: error });
  }
}

/**
 * Finds the folder of a named face's files and waits until the face is wanted: the link put under it unless its
 * account is proven, its names held to what a path takes, and the screen near.
 *
 * @param frame - The face's frame.
 * @param named - The account and the key, as the tag has them.
 * @param gone - Aborted once the face is off the page.
 * @returns The account's public folder.
 * @throws Rejects with a `FaceRefused` for a name no path holds, and as `gone` says.
 */
async function located(frame: HTMLElement, named: Pick<NamedFace, "account" | "face">, gone: AbortSignal): Promise<string> {
  const { folder, proven } = await readTagAccount(named.account);

  gone.throwIfAborted();

  if (!proven) frame.append(createdWithLink());
  if (![folder, named.face].every((part) => PATH_PART.test(part))) throw new FaceRefused("not_found", `There is no face "${named.face}" of an account "${folder}": copy both from the tag the console shows.`);

  await nearViewport(frame, gone);

  return folder;
}

/**
 * Answers a head as the face its frame holds: the same surface, and a `dispose` that takes the frame with it.
 *
 * @param head - The head.
 * @param frame - The frame it and its link are in.
 * @param free - Lets go of what the face held beside its head.
 * @returns The face.
 */
function framed(head: Head, frame: HTMLElement, free: () => void): Face {
  return {
    ready: head.ready,
    get speaking() {
      return head.speaking;
    },
    get alt() {
      return head.alt;
    },
    set alt(alt: string) {
      head.alt = alt;
    },
    get asleep() {
      return head.asleep;
    },
    set asleep(asleep: boolean) {
      head.asleep = asleep;
    },
    say: async (audio, track) => await head.say(audio, track),
    follow: async (voice, hearer) => await head.follow(voice, hearer),
    stop: () => head.stop(),
    hold: (weights) => head.hold(weights),
    weights: () => head.weights(),
    dispose: () => {
      free();
      head.dispose();
      frame.remove();
    },
  };
}
