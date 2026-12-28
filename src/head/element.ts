import { TalkingHead } from "./talking-head.ts";

export { SPEAKING_CHANGE } from "./head-element.ts";
export { TalkingHead } from "./talking-head.ts";

if (customElements.get("talking-head") === undefined) customElements.define("talking-head", TalkingHead);
