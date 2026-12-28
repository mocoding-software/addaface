/** The site every face is made on, where the link leads. */
const SITE_ORIGIN = "https://addaface.com";

/** How it is drawn: a dark pill with light words, legible over any picture, with none of the page's own styles. */
const PILL: Partial<CSSStyleDeclaration> = {
  all: "initial",
  position: "absolute",
  bottom: "8px",
  left: "50%",
  transform: "translateX(-50%)",
  boxSizing: "border-box",
  maxWidth: "calc(100% - 8px)",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  padding: "5px 10px",
  borderRadius: "999px",
  background: "rgb(20 22 32 / 80%)",
  color: "#fff",
  font: "500 11px/14px system-ui, sans-serif",
  cursor: "pointer",
};

/**
 * Makes the link a face carries to the site it was made on.
 *
 * @returns The link, to stand at the foot of the positioned box it is put in.
 */
export function createdWithLink(): HTMLAnchorElement {
  const link = document.createElement("a");

  link.href = SITE_ORIGIN;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Created with addaface.com";
  Object.assign(link.style, PILL);

  return link;
}
