import type { Head, HeadSetting } from "../../src/head/create-head.ts";

/** A head an element made: what it was made with, what the element asked of it, and had it hold, in order. */
export type MadeHead<TOptions extends HeadSetting> = {
  readonly container: Element | ShadowRoot;
  readonly options: TOptions;
  readonly head: Head;
  readonly asked: Array<unknown>;
  readonly held: Array<unknown>;
};

/**
 * Makes what stands in for `createHead` or `createFace` under an element: a head that draws nothing and notes what it
 * is asked.
 *
 * @param made - Where each head made is noted, in order.
 * @param ready - What each head's `ready` is; settled when not given.
 * @returns The stand-in.
 */
export function headMaker<TOptions extends HeadSetting>(made: Array<MadeHead<TOptions>>, ready: () => Promise<void> = async () => await Promise.resolve()): (container: Element | ShadowRoot, options: TOptions) => Head {
  return (container, options) => {
    const asked: Array<unknown> = [];
    const held: Array<unknown> = [];
    const head: Head = {
      ready: ready(),
      speaking: false,
      alt: options.alt ?? "",
      asleep: false,
      say: async (...said) => void await Promise.resolve(asked.push(["say", ...said])),
      follow: async (...followed) => void await Promise.resolve(asked.push(["follow", ...followed])),
      stop: () => void asked.push("stop"),
      hold: (weights) => void held.push(weights),
      weights: () => ({ jawOpen: 0.2 }),
      dispose: () => void asked.push("dispose"),
    };

    made.push({ container, options, head, asked, held });

    return head;
  };
}

/**
 * Pastes markup into the page, as a page's author does.
 *
 * @param markup - The markup.
 * @param name - The element to answer.
 * @returns The first such element of it.
 */
export function pasted<TElement extends HTMLElement>(markup: string, name: string): TElement {
  document.body.innerHTML = markup;

  return document.querySelector(name) as TElement;
}

/**
 * Puts an element on the page as Preact and React 19 do: a property is set where the element has one by a prop's
 * name, the attribute where it has none.
 *
 * @param name - The element.
 * @param props - What it is rendered with, by name.
 * @returns The element, on the page.
 */
export function rendered<TElement extends HTMLElement>(name: string, props: Readonly<Record<string, string>>): TElement {
  const element = document.createElement(name) as TElement;

  for (const [prop, value] of Object.entries(props)) {
    if (prop in element) Reflect.set(element, prop, value);
    else element.setAttribute(prop, value);
  }

  document.body.replaceChildren(element);

  return element;
}
