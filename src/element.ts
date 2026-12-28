import { AddAFace } from "./face/add-a-face.ts";

export { AddAFace } from "./face/add-a-face.ts";
export { SPEAKING_CHANGE } from "./head/head-element.ts";

if (customElements.get("add-a-face") === undefined) customElements.define("add-a-face", AddAFace);
