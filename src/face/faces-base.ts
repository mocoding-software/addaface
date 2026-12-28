/** Where every face's files are: the one host of the site's this package names, besides the link's. */
export const FACES_BASE: string = "https://cdn.addaface.com/";

/**
 * Reads the base a face's files are under: the site's, or the one a page names in its place — a local store, a test's.
 *
 * @param base - The page's own, whole or relative to the page; the site's when not given.
 * @returns The base, whole, ending in `/`.
 */
export function baseOf(base?: string): string {
  if (base === undefined || base.trim() === "") return FACES_BASE;

  const { href } = new URL(base.trim(), document.baseURI);

  return href.endsWith("/") ? href : `${href}/`;
}
