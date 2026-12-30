/** One request a page made: its address, and how it was made. */
export type PageRequest = {
  readonly address: string;
  readonly init: RequestInit | undefined;
};

/** A page's screen, which nothing is near until a visitor scrolls to it. */
export type PageScreen = {
  /** The elements watched for, in order. */
  readonly watched: Array<Element>;
  /** How far off the screen each watch reaches. */
  readonly margins: Array<string | undefined>;
  /** Has the visitor scroll to everything watched. */
  readonly scrolledTo: () => void;
};

/** What {@link openPage} hands a suite: what the browser is asked of a page, its sounds and its visitor. */
export type Page = {
  /** What the page asked of the network, in order. */
  readonly requests: Array<PageRequest>;
  /** Has an address answer; one nobody answers for fails, as a network that is down does. */
  readonly answer: (address: string, respond: () => Promise<Response> | Response) => void;
  /** Gives the page a screen, which nothing is near until `scrolledTo` says all of it is; without one, it all is. */
  readonly belowTheScreen: () => PageScreen;
  /** The addresses made for bytes and still held. */
  readonly held: Set<string>;
  /** How many addresses were made for bytes. */
  readonly made: number;
  /** Has a picture's address show nothing: an element asked for it is told of an error, where another is told it loaded. */
  readonly hidePicture: (address: string) => void;
  /** Has the browser refuse the next sounds, as it does outside a press; `false` lets them play again. */
  readonly refuseSound: (refused: boolean) => void;
  /** Has the visitor ask for less motion, or for none less. */
  readonly askLessMotion: (less: boolean) => void;
};

/** The visitor's motion setting, as a page's media query reads it. */
type Motion = Pick<MediaQueryList, "addEventListener" | "matches"> & {
  /** Sets it, and tells whoever listens. */
  readonly ask: (less: boolean) => void;
};

/** What stands for the browser while a test runs. */
type Browser = {
  readonly playing: WeakSet<HTMLMediaElement>;
  /** What each sound asked to play and not started yet is stopped by. */
  readonly starting: WeakMap<HTMLMediaElement, () => void>;
  readonly motion: Motion;
  readonly answers: Map<string, () => Promise<Response> | Response>;
  readonly requests: Array<PageRequest>;
  readonly held: Set<string>;
  readonly hidden: Set<string>;
  made: number;
  refusing: boolean;
};

/** The browser of the test that runs. */
const page: { browser: Browser; isInstalled: boolean; } = { browser: freshBrowser(), isInstalled: false };

/**
 * Opens another site's page for a test: jsdom's document, emptied, with the parts of a browser it lacks and a face
 * asks for — sounds that play and stop, pictures that load, addresses of bytes, the network, the screen, and the
 * visitor's motion setting.
 * A suite calls it in `beforeEach`, under `// @vitest-environment jsdom`.
 *
 * @returns What the browser is asked.
 */
export function openPage(): Page {
  const browser = freshBrowser();

  page.browser = browser;
  document.body.replaceChildren();
  Reflect.deleteProperty(globalThis, "IntersectionObserver");
  install();

  return {
    requests: browser.requests,
    held: browser.held,
    get made() {
      return browser.made;
    },
    answer: (address, respond) => void browser.answers.set(address, respond),
    hidePicture: (address) => void browser.hidden.add(address),
    belowTheScreen,
    refuseSound: (refused) => {
      browser.refusing = refused;
    },
    askLessMotion: (less) => browser.motion.ask(less),
  };
}

/** Puts the doubles in the browser's place, once a suite: each reads the browser of the test that runs. */
function install(): void {
  if (page.isInstalled) return;

  page.isInstalled = true;
  window.matchMedia = () => page.browser.motion as unknown as MediaQueryList;
  URL.createObjectURL = () => {
    const { browser } = page;

    browser.made += 1;

    const address = `blob:page/${String(browser.made)}`;

    browser.held.add(address);

    return address;
  };
  URL.revokeObjectURL = (address) => void page.browser.held.delete(address);
  Object.assign(globalThis, { fetch: asked });
  Object.defineProperty(window.HTMLImageElement.prototype, "src", {
    get(this: HTMLImageElement) {
      return this.getAttribute("src") ?? "";
    },
    set(this: HTMLImageElement, address: string) {
      this.setAttribute("src", address);
      queueMicrotask(() => this.dispatchEvent(new Event(page.browser.hidden.has(address) ? "error" : "load")));
    },
  });
  Object.defineProperties(window.HTMLMediaElement.prototype, {
    paused: {
      get(this: HTMLMediaElement) {
        return !page.browser.playing.has(this);
      },
    },
    play: { value: played },
    pause: {
      value(this: HTMLMediaElement) {
        page.browser.starting.get(this)?.();

        if (page.browser.playing.delete(this)) this.dispatchEvent(new Event("pause"));
      },
    },
  });
}

/**
 * The page's network, in the suite's hands.
 *
 * @param address - What is asked for.
 * @param init - How.
 * @returns What the suite answers for the address.
 * @throws Rejects as a network that is down does, for an address nobody answers for.
 */
async function asked(address: string, init?: RequestInit): Promise<Response> {
  const { answers, requests } = page.browser;

  requests.push({ address, init });

  const respond = answers.get(address);

  await Promise.resolve();

  if (respond === undefined) throw new TypeError("Failed to fetch");

  return await respond();
}

/**
 * Starts a sound a task later, as a browser does: unless it is stopped meanwhile, or the browser refuses it.
 *
 * @param this - The sound's element.
 * @throws Rejects with an `AbortError` for a sound paused before it starts, a `NotAllowedError` for one refused.
 */
async function played(this: HTMLMediaElement): Promise<void> {
  const { browser } = page;
  const start = Promise.withResolvers<void>();

  browser.starting.set(this, () => start.reject(new DOMException("The play() request was interrupted by a call to pause().", "AbortError")));
  queueMicrotask(start.resolve);
  await start.promise;

  if (browser.refusing) throw new DOMException("play() failed: the visitor has not acted", "NotAllowedError");

  browser.starting.delete(this);
  browser.playing.add(this);
  this.dispatchEvent(new Event("play"));
}

/**
 * Puts everything on the page below the screen, as a browser's observer tells it.
 *
 * @returns What is watched and how far off, and how a visitor scrolls to all of it.
 */
function belowTheScreen(): PageScreen {
  const watched: Array<Element> = [];
  const margins: Array<string | undefined> = [];
  const told = new Set<(isIntersecting: boolean) => void>();

  Object.assign(globalThis, {
    IntersectionObserver: function observer(onSeen: IntersectionObserverCallback, options?: IntersectionObserverInit): Pick<IntersectionObserver, "disconnect" | "observe"> {
      const tell = (isIntersecting: boolean): void => onSeen([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver);

      margins.push(options?.rootMargin);

      return {
        observe: (element) => {
          watched.push(element);
          told.add(tell);
          tell(false);
        },
        disconnect: () => {
          watched.splice(0);
          told.delete(tell);
        },
      };
    },
  });

  return {
    watched,
    margins,
    scrolledTo: () => {
      for (const tell of told) tell(true);
    },
  };
}

/**
 * A motion setting nobody has asked anything of: none less.
 *
 * @returns The setting.
 */
function freshMotion(): Motion {
  const listeners = new Set<EventListenerOrEventListenerObject>();
  const motion = {
    matches: false,
    addEventListener: (_type: string, listener: EventListenerOrEventListenerObject, options?: AddEventListenerOptions | boolean) => {
      listeners.add(listener);

      if (typeof options === "object") options.signal?.addEventListener("abort", () => void listeners.delete(listener), { once: true });
    },
    ask: (less: boolean) => {
      motion.matches = less;

      for (const listener of listeners) {
        if (typeof listener === "function") listener(new Event("change"));
        else listener.handleEvent(new Event("change"));
      }
    },
  };

  return motion;
}

/**
 * A browser nobody has asked anything of.
 *
 * @returns The browser.
 */
function freshBrowser(): Browser {
  return { playing: new WeakSet(), starting: new WeakMap(), motion: freshMotion(), answers: new Map(), requests: [], held: new Set(), hidden: new Set(), made: 0, refusing: false };
}
