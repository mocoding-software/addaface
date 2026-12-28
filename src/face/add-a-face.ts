import type { Head, HeadSetting } from "../head/create-head.ts";
import { HeadElement, SETTING_ATTRIBUTES } from "../head/head-element.ts";
import { createFace, type FaceSource } from "./create-face.ts";

/** The attributes naming the face: its account and its key, with the base they are under, or its two files' addresses. */
const NAMES: ReadonlyArray<string> = ["account", "face", "base", "head", "picture"];

/**
 * `<add-a-face account="…" face="…" alt="…">`: a face made on addaface.com, on any page. As it nears the screen it
 * shows the picture, and the head over it once loaded; the page has it speak with `say`. `asleep` stands it still, and
 * `base` reads its files from another place than the site's. A tag that names the files' addresses instead, by `head`
 * and `picture`, shows the face at once. The link to the site stands under it unless its `account` is proven.
 */
export class AddAFace extends HeadElement<FaceSource> {
  /** The attributes the element follows. */
  static readonly observedAttributes: ReadonlyArray<string> = [...NAMES, ...SETTING_ATTRIBUTES];

  protected named(): FaceSource | undefined {
    const [account = null, face = null, base = null, head = null, picture = null] = NAMES.map((name) => this.getAttribute(name));

    if (account !== null && face !== null) return { account: account.trim(), face: face.trim(), ...(base === null ? {} : { base }) };

    return head === null || picture === null ? undefined : { head, picture };
  }

  protected mount(source: FaceSource, setting: HeadSetting): Head {
    return createFace(this.root, { ...source, ...setting });
  }
}
