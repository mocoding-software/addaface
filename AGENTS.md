# addaface SDK — Agent Guide

`addaface-sdk`: the code that **plays** a talking head made on addaface.com — a picture, and a `.glb` head
cut from it — on any page. One package, public on npmjs, and through it one script, `dist/embed.js`, which pages load
from jsDelivr or unpkg. It makes no head, records no clip and synthesizes no speech.

## Where guidance lives

| The task is | Read | 
|---|---|
| **Using** the package — a page, an app, an example | The skill `using-the-sdk`. It states the tags, the imports and the traps; do not read `src/` for it. |
| **Changing** a folder under `src/` | The `AGENTS.md` beside it, before the first edit: `## Purpose`, `## Layout`, `## Invariants`, `## Design`. |
| Any change at all | The skill `working-agreements`, then `verifying-changes` before saying it is done. |
| A suite, a story, a fixture | The skill `writing-tests-and-stories`. |
| A version, the pipeline, what a release may change | The skill `releasing-the-sdk`. |
| Why it is shaped this way | `docs/design/sdk-design.md`: the layers, the entries, the addresses, the rejected alternatives. |

Skills are in `.agents/skills/<name>/SKILL.md`; `.claude/skills` links there. A change to what a consumer sees updates
`using-the-sdk` and `README.md` in the same change; a change to a folder's rules updates its `AGENTS.md`.

## Layout

```
LICENSE                 MIT
package.json            the manifest: the entries (exports), the peer three, the optional peers react and HeadAudio,
                        the scripts
src/<entry>.ts          the entries a version promises: index (.), element, head, head/element.ts, account, react,
                        hearing, hearing/track.ts, hearing/voice.ts; embed.ts is what dist/embed.js is built from, embed-light.ts dist/embed-light.js,
                        whose build has its stages import three.js from embed-light-three.ts: the page's by its import
                        map, else embed-light-three-own.ts. The only modules that re-export.
src/player/             the head over its picture: stage, engine, idle motion, tracks                    (AGENTS.md)
src/hearing/            a track heard in a sound, a voice in one as it plays, on HeadAudio, an optional
                        peer: strategies handed in                                                       (AGENTS.md)
src/morph/              one head that becomes others: morphing stage, reel, recital, faces fetched ahead (AGENTS.md)
src/head/               the generic head: createHead, <talking-head>; no host, no link                   (AGENTS.md)
src/face/               addaface: createFace, <add-a-face>, the faces' base, the link                    (AGENTS.md)
src/account/            the account key and a face's paths, for a server and a browser alike             (AGENTS.md)
src/react/              LivingPortrait, MorphingPortrait and their hooks                                 (AGENTS.md)
test/                   layers.test.ts (the layer rule), package.test.ts (the built files, embed.js on another origin),
                        support/ (the page double, the static server)
stories/                Storybook stories; their plays are the browser suites, on real WebGL
fixtures/               two faces as a CDN lays them out, and their lines: the site's own, never shipped
example/index.html      the three tags over the built script; `pnpm example` serves it
scripts/build.ts        the build: the library module by module, embed.js bundled, the declarations
azure-pipelines.yml     Azure DevOps' pipeline over this GitHub repository: the checks, a step each, and a tag's
                        release
docs/design/            sdk-design.md
```

## The layers

`player` < `morph` < `head` < `face`; `account` beside them; `react` over `player` and `morph`; `hearing` over `player`,
imported by nothing. A folder imports only
the ones before it in its row, and `test/layers.test.ts` fails a change that breaks this:

| Folder | May import | Knows |
|---|---|---|
| `account/` | nothing | The account key, a face's two paths |
| `player/` | `player/` | How a head is drawn over a picture and moved |
| `hearing/` | `hearing/`, `player/` | How a track is heard in a sound, and a voice in one as it plays; HeadAudio |
| `morph/` | `morph/`, `player/` | How one head becomes another |
| `head/` | `head/`, `player/` | Two addresses and what to say; no account, host, link or plan |
| `face/` | `face/`, `head/`, `account/`, `player/` | The account key, `https://cdn.addaface.com/`, the link, when to read a face |
| `react/` | `react/`, `morph/`, `player/` | A renderer; no account, no link |

## Rules that hold everywhere

- **`three` is a peer dependency, reached by `import()` alone**, from the moment a head is drawn. Only
  `player/portrait-stage.ts` and `morph/morphing-stage.ts` import it statically, and nothing imports those two
  statically; `src/embed-light-three-own.ts`, the light script's own copy, re-exports the names they use. Its range's
  floor is `OLDEST_REVISION` of `src/embed-light-three.ts`, and `test/package.test.ts` draws a head with that revision.
- **A clip always has a track, and how one is made is composed in**: `say` and a clip take recorded frames or a
  `TrackMaker`, and a head or a page may be made with a maker for the clips handed none (`HeadSetting.track`,
  `HeadElement.track`). HeadAudio is an optional peer dependency that `src/hearing/` alone imports; only the entries
  `./hearing`, `./hearing/track` and `./hearing/voice` and `src/embed.ts` reach that folder, the last by `import()`.
- **A voice is followed the same way**: `follow` takes a function answering the weights, or a stream or an element
  and a `VoiceMaker` that hears it (`HeadSetting.hearer`, `HeadElement.hearer`). No vendor's SDK is imported.
- **Two scripts**: `dist/embed.js` makes the hearing the page's maker and hearer, loaded as the first clip with no
  track is said or sound followed, and bundles three.js; `dist/embed-light.js` is the same elements with no hearing,
  and takes three.js from the page's import map where it names it, else from a file of its own.
- **No module reads a browser API as it loads**, but the two `element` entries, whose classes extend `HTMLElement`:
  every other entry is imported by an app rendered on a server.
- **`https://cdn.addaface.com/` and `https://addaface.com` are named in `src/face/` alone**; the built script names no
  other host of the site's. `test/package.test.ts` reads the built files for it.
- **Imports are relative and carry their extension** (`./track.ts`); only an entry module re-exports.
- **A stage imports of three.js only names `src/embed-light-three-own.ts` re-exports and `src/embed-light-three.ts`
  exports again**: the light script's build fails on one that is missing.
- **Every export has a doc comment**, at most five lines of prose, present tense; no comment inside a function body.
- **The version's promise** covers `.`, `./element`, `./head`, `./head/element`, `./account`, `./react`, `./hearing`,
  `./hearing/track`, `./hearing/voice` and both tags' attributes. `./player/*` and `./morph/*` are exported as they are and may change in a minor release.
- **The link "Created with addaface.com" is not held by code, nor by the licence**: the generic head shows any face
  without it, and MIT asks for no link. The site's terms hold it, for the faces made there.
- **The package is `addaface-sdk`, unscoped, under the MIT licence** (`LICENSE`): both the owner's decisions.
- **Never commit, push, tag or publish unless the person asks.** A release is a tag a person pushes.

## Commands

```bash
pnpm install                 # once; `pnpm exec playwright install chromium` if the browser is not there
pnpm check                   # THE verification: types, lint, every suite with coverage, build, the built script
pnpm typecheck               # tsc over src, test, stories, scripts
pnpm lint                    # oxlint
pnpm test                    # vitest: `unit` (Node and jsdom) and `stories` (headless Chromium), one coverage, 80% floor
pnpm test:unit               # the suites beside their sources; one file: pnpm exec vitest run --project unit <path>
pnpm test:stories            # every story's play on real WebGL; one file: pnpm exec vitest run --project stories <path>
pnpm build                   # dist/: the library, embed.js, embed-light.js and embed-files/, the declarations
pnpm test:package            # after a build: the exports, the hosts named, embed.js on a page of another origin
pnpm ci:unit && pnpm ci:stories && pnpm ci:coverage   # the pipeline's steps in the place of `pnpm test`: the two runs
                             # apart, then their reports merged into one coverage and test-report/junit.xml
pnpm storybook               # the stories to look at, port 6016
pnpm example                 # example/index.html over the built script, on a port it prints
```
