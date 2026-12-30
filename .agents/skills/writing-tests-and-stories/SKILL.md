---
name: writing-tests-and-stories
description: Write a suite or a story for the addaface SDK — which run a test belongs to (Node, jsdom, a story on real WebGL), the page double and the stage mocks in test/support, the stories' helpers and what keeps a play reliable, the fixtures and what may be added to them, the coverage floor. Use when adding or changing any *.test.ts or *.stories.tsx here, when a story is flaky, when coverage falls, or when a test needs a face, a sound or a network.
---

# Writing suites and stories

## Where a test goes

| What it proves | Where | Runs in |
|---|---|---|
| A pure module: a track, the idle motion, the reel, the recital, the key, a path | `src/<folder>/<module>.test.ts`, beside its source | Node |
| What is put on a page, asked of the network, played, freed: `createHead`, `createFace`, the elements, a sound | Beside its source, its first line `// @vitest-environment jsdom` | jsdom, the stage and the engine mocked |
| What a component renders on a server | `src/react/*.test.tsx`, `renderToStaticMarkup` | Node |
| Anything drawn or heard: the stage, the engine, the hearing of a sound, a morph, the hooks | A story's `play`, `stories/*.stories.tsx` | Headless Chromium, real WebGL |
| The layer rule; the built package and `embed.js` on another origin | `test/layers.test.ts`; `test/package.test.ts` (after a build) | Node; Node driving Chromium |

A suite that stubs three.js tests the stub: what is drawn is proven by a story.

## Suites

- `describe`, `it`, `expect`, `beforeEach`, `vi` are globals: never import them. chai's style (`expect(x).to.eql(y)`)
  and chai-dom's (`to.have.attribute`, `to.have.text`) both work.
- A test's name is a sentence about behaviour — "shows the link before the face's files are asked for" —, not a
  method's name. Keep a ported test's name.
- State is made in `beforeEach` or by a function a test calls; nothing is shared between tests.
- **A page**: `openPage()` of `test/support/page-context.ts`, in `beforeEach`. It is jsdom with what a face asks of a
  browser: `answer(address, respond)` scripts the network — an address nobody answers for fails as a network that is
  down —, `requests` is what was asked, `held` the object URLs still held and `made` how many were made, a picture's element
  is told it loaded unless `hidePicture(address)` has the browser show none, `belowTheScreen()` gives the page a screen
  nothing is near until `scrolledTo()`, `refuseSound(true)` has the browser refuse sound as it does outside a press,
  `askLessMotion(true)` is the visitor's setting.
- **The stage and the engine** are mocked by relative path at the top of the suite, and read through `drawn()` of
  `test/support/drawn.ts` — what was loaded, what was asked of the engine, the options it was handed; `settled()`
  lets every promise under way settle:

  ```ts
  vi.mock("../player/portrait-stage.ts", () => ({ PortraitStage: { load: vi.fn() } }));
  vi.mock("../player/portrait-engine.ts", () => ({ PortraitEngine: vi.fn() }));
  vi.mock("../player/load-track.ts", () => ({ loadTrack: vi.fn() }));
  ```

- **A track** is handed to `say` and to a clip, or made by a maker the head was made with: a suite hands a short one
  (`HEARD` of `drawn.ts`) or a `vi.fn<TrackMaker>()`; a story hands `heardTrack` of `src/hearing.ts`, or `JAW_TRACK`.
  The stories import the sources, where nothing hears by itself: only the built `embed.js` does.
- **An element's suite** mocks the function that makes its head (`headMaker` of `test/support/made-heads.ts`) and
  reads what it was handed; `pasted(markup, name)` puts a tag on the page.

## Stories

A story is a page someone looks at (`pnpm storybook`, port 6016) and its `play` is a test (`pnpm test:stories`), on
`@storybook/react-vite` with `storybook/test`. One file a surface: `talking-head`, `add-a-face`, `living-portrait`,
`morphing-portrait`. The helpers are in `stories/support/`:

| Helper | File | For |
|---|---|---|
| `BASE`, `FOLDER`, `SECRET`, `filesOf`, `LINES`, `CAST`, `JAW_TRACK` | `fixtures.ts` | The fixtures' addresses, the account, a hand-made track |
| `TagPage`, `headIn`, `partsOf`, `expectAlive`, `sayAt` | `tag-page.tsx` | A tag on a page with its buttons; what its shadow tree holds |
| `PortraitHost`, `MorphHost`, `speak` | `portrait-host.tsx`, `morph-host.tsx` | A component with its buttons and its readings |
| `pressKeys`, `pressButton`, `holdSound`, `endLine`, `expectStatus`, `expectMoved`, `drawsDuring`, `preferReducedMotion`, `watchingNetwork`, `askedFor` | `plays.ts` | What a `play` does and reads |

What keeps a play reliable:

- **Wait for a state, never for time**: `await head.ready`, `expectStatus(root, "ready")`, `waitFor(() => …)`.
- **Press with a real key** (`pressKeys`, `pressButton`): a sound starts inside a press alone.
- **Hold the sound and end it yourself**: `holdSound(sound, 0)` sets its rate so the clock stands where the play puts
  it, and `endLine(root)` fires `ended`. A play that waits for a clip's length is slow and flaky.
- **Keep a morph and a hold under half a second** in a play.
- The stories run one file after another (`fileParallelism: false`): four heads drawn in software at once time out.

## Fixtures

`fixtures/cdn/accounts/UPt4C4A42vBOmuzR/{otto,bear}/{picture.webp,head.glb}` and `fixtures/lines/{otto,bear}.mp3`: two
faces of addaface.com's own landing page, cut by one head builder, laid out as the faces' CDN lays an account out. The
account's secret is `fixtures-secret-01`; its folder is the first 12 bytes of its SHA-256.

- Stories read them at `/fixtures/…` (`.storybook/main.ts` serves the folder); `test/package.test.ts` serves them on
  an origin of their own.
- **Add a face only if it is the site's own to publish**: no character of another product's, no real person, no voice
  of a person. A head is some 2.3 MB: two are enough for every morph.
- Fixtures are never in the package (`files` of `package.json`).

## Coverage

One coverage for both runs, of `src/` without the suites: 80% of lines, functions, branches and statements, or
`pnpm test` fails. New code comes with the suite or the story that proves it, in the same change.
