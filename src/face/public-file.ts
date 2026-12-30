/**
 * Why a face is not shown: `not_found` where there is no such face, `unreachable` where a file of its could not be
 * read. A browser tells a page no more of a read it refused than of a network that is down.
 */
export type FaceRefusal = "not_found" | "unreachable";

/** What the CDN answers for a file that is not there. */
const NOT_FOUND = 404;

/** A face that is not shown, and why. */
export class FaceRefused extends Error {
  /** Why, for a page's code to tell. */
  readonly code: FaceRefusal;

  /**
   * Makes the refusal.
   *
   * @param code - Why, for code.
   * @param message - Why, for a person.
   * @param options - What it came of, if anything was thrown.
   */
  constructor(code: FaceRefusal, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "FaceRefused";
    this.code = code;
  }
}

/**
 * Reads a file of a face's, as the browser keeps any other.
 *
 * @param address - The file's address, whole.
 * @param gone - Aborted once it is not wanted.
 * @returns Its bytes, named by the address.
 * @throws Rejects with a {@link FaceRefused}, or as `gone` says once it is aborted.
 */
export async function publicFile(address: string, gone: AbortSignal): Promise<File> {
  try {
    const answer = await fetch(address, { credentials: "omit", signal: gone });

    if (answer.status === NOT_FOUND) throw new FaceRefused("not_found", `There is no such face: ${address} is not there.`);
    if (!answer.ok) throw new FaceRefused("unreachable", `${address} answered ${String(answer.status)}.`);

    const bytes = await answer.blob();

    gone.throwIfAborted();

    return new File([bytes], address, { type: bytes.type });
  } catch (error) {
    gone.throwIfAborted();

    throw error instanceof FaceRefused ? error : new FaceRefused("unreachable", `This page could not read ${address}: the network failed, or the read was refused.`, { cause: error });
  }
}
