/** An account as the `account` of a tag names it. */
export type TagAccount = {
  /** The account's public folder. */
  readonly folder: string;
  /** Whether the tag shows the secret the folder is named by: the link under the face is hidden for that alone. */
  readonly proven: boolean;
};

/** How many random bytes an account's secret holds. */
const SECRET_BYTES = 12;

/** How many bytes of the secret's digest name the folder. */
const FOLDER_BYTES = 12;

/** What stands between the folder and the secret; neither holds it. */
const DOT = ".";

/**
 * Makes an account's secret, which nobody guesses: what its public folder is named by, and what hides the link.
 *
 * @returns 16 characters of base64url.
 */
export function newEmbedSecret(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(SECRET_BYTES)));
}

/**
 * Names the public folder of the account a secret is of. The folder tells nothing of the secret.
 *
 * @param secret - The secret.
 * @returns 16 characters of base64url: the first bytes of the secret's SHA-256.
 * @throws Rejects on a page served over plain HTTP, whose browser hashes nothing.
 */
export async function folderOf(secret: string): Promise<string> {
  return base64Url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)), 0, FOLDER_BYTES));
}

/**
 * Writes the `account` of an account's tags.
 *
 * @param secret - The account's secret.
 * @param isLinkHidden - Whether the tags are to hide the link: the secret then follows the folder, a dot between.
 * @returns The value.
 */
export async function tagAccount(secret: string, isLinkHidden: boolean): Promise<string> {
  const folder = await folderOf(secret);

  return isLinkHidden ? `${folder}${DOT}${secret}` : folder;
}

/**
 * Reads the `account` of a tag. Whatever follows the dot proves nothing unless the folder is named by it, and a proof
 * that cannot be checked is none: the folder is read all the same.
 *
 * @param value - The value, as the tag has it.
 * @returns The account.
 */
export async function readTagAccount(value: string): Promise<TagAccount> {
  const dot = value.indexOf(DOT);

  if (dot < 0) return { folder: value, proven: false };

  const folder = value.slice(0, dot);

  return { folder, proven: await isNamedBy(folder, value.slice(dot + 1)) };
}

async function isNamedBy(folder: string, secret: string): Promise<boolean> {
  try {
    return await folderOf(secret) === folder;
  } catch {
    return false;
  }
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_");
}
