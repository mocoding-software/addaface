/** Where every account's public files are, under the public container and the CDN's base alike. */
export const ACCOUNTS: string = "accounts/";

/** What an account's folder or a face's key may be, in a path that holds it as it is. */
export const PATH_PART: RegExp = /^[\w-]+$/u;

/**
 * Where a face's picture is, under the public container and the CDN's base alike.
 *
 * @param folder - Its account's public folder.
 * @param key - The face's key.
 * @returns The path.
 */
export function picturePath(folder: string, key: string): string {
  return `${ACCOUNTS}${folder}/${key}/picture.webp`;
}

/**
 * Where a face's head is, the same way.
 *
 * @param folder - Its account's public folder.
 * @param key - The face's key.
 * @returns The path.
 */
export function headPath(folder: string, key: string): string {
  return `${ACCOUNTS}${folder}/${key}/head.glb`;
}
