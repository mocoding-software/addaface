/** How far off the screen a face is readied, so it is there by the time a visitor has scrolled to it. */
const MARGIN = "300px";

/**
 * Waits until an element is on the screen or close to it; not at all in a browser that cannot tell.
 *
 * @param element - The element, on a page.
 * @param gone - Aborted once nobody waits.
 * @throws Rejects as `gone` says once it is aborted.
 */
export async function nearViewport(element: Element, gone: AbortSignal): Promise<void> {
  if (!("IntersectionObserver" in globalThis)) return;

  await new Promise<void>((resolve, reject) => {
    const observer = new IntersectionObserver((seen) => {
      if (!seen.some(({ isIntersecting }) => isIntersecting)) return;

      observer.disconnect();
      resolve();
    }, { rootMargin: MARGIN });

    gone.addEventListener("abort", () => {
      observer.disconnect();
      reject(gone.reason as Error);
    }, { once: true });
    observer.observe(element);
  });
}
