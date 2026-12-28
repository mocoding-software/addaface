import { createHead, type Head, type HeadFiles, type HeadSetting } from "./create-head.ts";
import { HeadElement, SETTING_ATTRIBUTES } from "./head-element.ts";

/** The attributes naming the head: the addresses of its two files. */
const NAMES: ReadonlyArray<string> = ["head", "picture"];

/**
 * `<talking-head picture="…" head="…" alt="…">`: a head on any page, by its two files' addresses. It shows the picture
 * at once and the head over it once loaded; the page has it speak with `say`. `asleep` stands it still. It names no
 * host and shows no link: what it shows is what it is handed.
 */
export class TalkingHead extends HeadElement<HeadFiles> {
  /** The attributes the element follows. */
  static readonly observedAttributes: ReadonlyArray<string> = [...NAMES, ...SETTING_ATTRIBUTES];

  protected named(): HeadFiles | undefined {
    const [head = null, picture = null] = NAMES.map((name) => this.getAttribute(name));

    return head === null || picture === null ? undefined : { head, picture };
  }

  protected mount(source: HeadFiles, setting: HeadSetting): Head {
    return createHead(this.root, { ...source, ...setting });
  }
}
