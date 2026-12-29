# The addaface SDK

**Status: released, 1.0.0 on npmjs.** Not implemented, marked where it is stated: the site's side.

## Summary

addaface.com makes a talking head from a picture: the picture, and a `.glb` head cut from it. This repository is the
code that **plays** one on a page, and nothing that makes one. It builds one npm package, `addaface-sdk`,
public on npmjs, and through it one script, `embed.js`, which any page loads from a public npm CDN. The site's own
pages are consumers of the package like any other.

It is three layers, each built on the one before: a **generic head** that knows a picture's address and a head's and
nothing of addaface; **`<add-a-face>`**, which turns an account and a face's key into those two addresses and carries
the site's link; and an optional **React** binding.

Why it is open: the script runs on customers' pages, so what it does is theirs to read, pin and audit; and what is
sold is the making of a face, not the playing of it.

## Decisions

The owner's: the licence is **MIT**; the package is **`addaface-sdk`**, unscoped; it is published to npmjs and read
from jsDelivr and unpkg; the faces' host is `cdn.addaface.com`; pipelines run on Azure DevOps alone.

- **MIT asks for no link.** "Created with addaface.com" is kept by the site's terms alone, for the faces made there:
  the generic head shows any face's two files with no link, from the same script, and a fork may drop it.

Calls made by the author, each open to correction: the generic element's name, `<talking-head>`; `embed.js` defines
both elements; both React components are here; the docs give the jsDelivr address rather than the site's; a track maker is a
function, `heardTrack` the one offered, and `embed.js` the script that composes it in; a voice is followed by one
method, `follow`, whatever it is handed, and no vendor's SDK is imported; `three`'s peer range starts at 0.160, the
oldest revision the built script is tested with; the repository builds with no bux; the pipeline's file is in this repository; `./player/*` and `./morph/*` are outside the
version's promise; the fixtures are two of the site's own landing-page faces.

## The layers

| Layer | On a page | In code | Knows | Does not know |
|---|---|---|---|---|
| The generic head | `<talking-head picture="…" head="…">` | `createHead` of `./head` | Two addresses, what it is given to say, sleep, reduced motion | An account, a key, a host, a link, a plan |
| addaface | `<add-a-face account="F" face="<key>">` | `createFace` of `.` | The account key, where a face's files are on `cdn.addaface.com`, the link, when to read a face | How a head is drawn |
| React | — | `LivingPortrait`, `MorphingPortrait` of `./react` | A renderer: the picture in the server's markup, the handle as state | An account or a link |

- **A layer imports the ones above it in this table and never one below**, and all three stand on two folders that
  are no layer of their own: `player`, a head drawn over its picture and moved, and `morph`, one head become another.
  The generic head names no host: what it shows is what it is handed. `test/layers.test.ts` holds the rule.
- The React components are built on `player` and `morph`, not on the generic head: a component's elements are the
  renderer's, in the server's markup, which an imperative head's cannot be.
- `<add-a-face>` composes a generic head inside its own shadow tree and adds three things: the two addresses worked
  out from `account` and `face`, the link under the face unless the account is proven, and the wait until the face
  nears the screen.
- Goals: one source for the player; a tag that works from a public CDN with no call to the site; releases that never
  change under a page. Non-goals: making a head, recording a clip, synthesizing speech, counting views. Anti-goal: a
  script that needs the site up to show a face.

## The package

One package. No entry but `./react` imports a renderer, and no module reads a browser API as it loads.

| Entry | Holds | Runs in | Promise |
|---|---|---|---|
| `./head` | `createHead`, `Head`, `HeadOptions`, `PortraitTrack`, `TrackMaker`, `TrackSource`, `Voice`, `VoiceSource`, `VoiceMaker`, `FaceWeights` | browser; imported safely on a server | the version's |
| `./head/element` | The `TalkingHead` class, and `<talking-head>` defined once as it loads | browser | the version's |
| `.` | `createFace`, `Face`, `FaceOptions`, `FaceRefused` | browser; imported safely on a server | the version's |
| `./element` | The `AddAFace` class, and `<add-a-face>` defined once as it loads | browser | the version's |
| `./account` | `newEmbedSecret`, `folderOf`, `tagAccount`, `readTagAccount`, `picturePath`, `headPath` | browser and Node | the version's |
| `./react` | `LivingPortrait`, `MorphingPortrait` and their handles | browser, and a server's render | the version's |
| `./hearing` | `heardTrack`, `trackFromSound`: a track heard in a sound; `heardVoice`: a voice heard in one as it plays | browser; imported safely on a server | the version's |
| `./hearing/track` | `heardTrack`, `trackFromSound`, alone: a build that follows no voice ships no worklet | browser; imported safely on a server | the version's |
| `./hearing/voice` | `heardVoice`, alone | browser; imported safely on a server | the version's |
| `./player/*` | A module each: `portrait-stage`, `portrait-engine`, `idle-motion`, `track`, `load-track`, … | browser; the pure modules anywhere | none |
| `./morph/*` | A module each: `morphing-stage`, `face-reel`, `recital`, `faces-ahead`, `head-shape`, `painting-warp` | browser; the pure modules anywhere | none |

- **The version's promise covers the first nine entries and both tags' attributes.** `./player/*` and `./morph/*` are
  what the layers are built on, exported as they are, a module a path, so one that imports three.js is reached by
  `import()` as the package itself reaches it: a minor release may change them, so a consumer of either pins an exact
  version.
- Only an entry module re-exports; every other import is relative and names its file.
- `react` is an optional peer dependency, read by `./react` alone; a page that never imports that entry needs none.
- **A clip always has a track, and how one is made is a strategy composed in.** `say(audio, track?)` and a
  component's `clip.track` take recorded frames or a `TrackMaker` — a function from the sound to a track. A head is
  made with a maker for the clips handed none (`track` of its options), and a page's elements have one on their class
  (`HeadElement.track`). The player depends on no way of making a track; a clip with neither is refused, nothing played.
- **A face follows a sound the page plays itself by the same composition.** `follow(voice, hearer?)` takes a `Voice`
  — a function read as each frame is drawn, answering the weights, none in silence — or the sound as it plays, a
  `MediaStream` or a media element, which a `VoiceMaker` makes a voice of: the one handed, else the head's (`hearer` of
  its options), else the page's (`HeadElement.hearer`). The sound stays the page's; a clip takes the face while it
  sounds; `stop()` lets the voice go. A stream or an element with no hearer is refused. It is what every voice SDK can
  be handed to: a call's remote stream, the element playing it, a loudness or visemes of the page's own.
- **HeadAudio is an optional peer dependency behind `./hearing`**, whose `heardTrack` and `heardVoice` are the maker
  and the hearer the package offers: the visemes heard in a sound, whole by its classifier run over the decoded clip,
  or as it plays by its worklet in one audio context of the page. No other entry imports it, so an app with recorded
  tracks neither installs nor bundles it.
- **No vendor's SDK is imported.** OpenAI's realtime voice is a remote WebRTC track and its agents SDK takes the
  element that plays it; ElevenLabs' agents answer their loudness; neither comes with mouth shapes. Each is a line of
  a page's own over `follow`, written in the usage guide.
- The classes that extend `HTMLElement` are in the two `element` entries, so every other entry is imported by an app
  rendered on a server.
- The package ships ES modules, one a source module, with their declarations, and no dependency. **`three` is a peer
  dependency**, 0.160 or later: an app that draws with three.js shares its one copy, and a package manager installs one
  for an app that does not. The package is built and its stories played against 0.188; `test/package.test.ts` draws a
  head with 0.160.
- `three` is reached by `import()` alone, from the moment a head is drawn, so a page's first chunk holds none of it.
- Every file the package loads as it runs — the hearing's model and its worklet among them — is in the package and addressed relative
  to the module loading it.
- It also ships two scripts, each whole in itself, and `dist/embed-files/`: the chunks and assets either loads by
  itself, named by content — so the two share what is the same — and addressed relative to the script, each file
  opening with a line that names the code it bundles.
  - **`dist/embed.js`**: both elements, with the hearing composed in as the page's maker and its hearer — HeadAudio
    bundled into files of its own, fetched with its model as the first clip handed no track is said, and with its
    worklet as the first stream or element is followed — and three.js bundled into its stage. What a page with sounds
    and no tracks loads, and what the docs give.
  - **`dist/embed-light.js`**: the same elements with nothing of the hearing: `say` takes each clip's own track, and
    `follow` a function or a hearer of the page's. Its stage reads three.js **from the page's import map** — `three`
    and `three/addons/loaders/GLTFLoader.js`, the names three.js documents — as the first head is drawn, and from a
    file of the script's own where the map names neither, either cannot be loaded, or the page's is older than r160.
    three.js leaves nothing on `window` but its revision, so an import map is the one way a script finds a page's copy.
- The package is under the MIT licence: `LICENSE` ships in it, and every built script opens with a line naming it.

## A face on a page

- **`<talking-head picture head alt>`** shows the picture at once and the head over it once loaded. Its surface is the
  embed's as it stands in the site's repository the day it is cut — `ready`, `speaking`, `alt`, `asleep`,
  `say(audio, track?)`, `stop()`, `hold()`, `weights()`, `dispose()`, `onSpeaking` and the element's `speakingchange`
  event —, and `follow(voice, hearer?)`. From `embed.js` it behaves as the embed did, a clip with no track heard, and
  a stream or an element followed is heard as it plays; from `embed-light.js` and from the library, a clip with no
  track and a sound with no hearer are refused unless one was composed in.
- **`<add-a-face account="F" face="<key>">`** has the same surface, and reads its face as it nears the screen.
  `account="F.S"` hides the link: `F` is the first 12 bytes of the SHA-256 of the account's secret `S`, and the link is
  hidden if and only if hashing what follows the dot gives what precedes it.
- `<add-a-face head picture>`, two whole addresses, shows a face at once with the link always under it: what a tag
  pasted before this package says.
- A face is two files and nothing else: `accounts/F/<key>/picture.webp` and `accounts/F/<key>/head.glb` under
  `https://cdn.addaface.com/`, the one host of the site's the SDK names besides the link's. A `base` attribute, and the
  same option of `createFace`, puts another in its place: a local store, a test's. That name is the site's own by DNS,
  so a release that names it for good survives a change of CDN.
- `ready` of an `<add-a-face>` rejects with a `FaceRefused` whose `code` is `not_found` or `unreachable`, and nothing
  of the face stands there but the link, where it shows.
- **The head is a public format**: a `.glb` whose scene's `extras.livingPortrait` (`version` 1) places it over the
  picture, with 52 ARKit and 15 viseme morph targets and a `_STAGE` attribute for the skin's opacity. A head of another
  version is refused, the picture left standing.
- **The link is not held by code.** A visitor's browser checks the rule; the generic head, a fork, or the two files
  read from the network go round it. This was so before the split, by a fork alone.

## Releases and addresses

| Address | What it is | Changes |
|---|---|---|
| `cdn.jsdelivr.net/npm/addaface-sdk@1/dist/embed.js` | What the docs give: the latest release of major 1 | Within about a week of a release: the CDN and a browser each keep a range address for days |
| `…/addaface-sdk@1/dist/embed-light.js` | The same elements with no hearing, and the page's three.js where it shares one: for a page with a track for every clip, or one that draws with three.js | As the first |
| `…/addaface-sdk@1.2.3/dist/embed.js` | One release, for a page that pins, with an integrity hash if it wants | Never |
| `unpkg.com/addaface-sdk@1/dist/embed.js` | The same files from a second CDN | As unpkg resolves the range |
| `addaface.com/embed.js` | One line importing the first address | With it |

- **Not implemented: `addaface.com/embed.js` as that one line**, the site's side below. The other addresses answer.
- The version is `package.json`'s. A published version never changes: the registry refuses it.
- A release that is wrong is followed by a patch; a range address is never turned back to an earlier one.
- **A tag pasted before this package keeps working**: `addaface.com/embed.js` stays an address, and a tag naming `head`
  and `picture` shows as it did.
- cdnjs is not an address at launch: it lists a library by request, on a popularity it has yet to have.

## Build, checks and the pipeline

The tools are the site repository's own, at its pins, with no build system over them: pnpm, TypeScript 7, rolldown,
vite, vitest, oxlint. A reader outside the organisation builds it with `pnpm install` and `pnpm build`.

| Step | Tool | Makes or proves |
|---|---|---|
| Types | TypeScript | The declarations; every module typed |
| Lint and format | oxlint | The house rules that travel: no barrel files, a layer importing none below it |
| Library build | rolldown, modules preserved | `dist/*.js` beside the declarations |
| Embed build | rolldown, bundled | `dist/embed.js`, `dist/embed-files/` |
| Pure suites | vitest, Node | Tracks, idle motion, the reel, the recital, the key, the paths |
| Page suites | vitest, jsdom | Both elements, `createHead` and `createFace` on a page of another site; the React components rendered on a server |
| Stories | Storybook's stories played by vitest's browser mode, headless Chromium | The stage, the engine, the hearing and the morph on real WebGL, through both elements and both components; a stub of three.js proves the stub |
| Built script | `test/package.test.ts`: the built `embed.js` and `embed-light.js` on pages of another origin | Every file it loads is beside it; `cdn.addaface.com` is the one host it names besides the link's, and the generic head names none; a sound followed is heard; the light script draws with the page's three.js — 0.188, and 0.160 — and with its own where the page has none or an older one |

The pure and page suites and the stories are one run with one coverage, held to 80% of `src/`.

The suites' heads, pictures and clips are two of the faces of the site's own landing page — a generated ink drawing
and a generated cartoon, with their synthesized lines — in `fixtures/`, laid out as the faces' CDN lays an account out:
none is a character of another product's, and none shows a real person. They are never in the package.

Azure DevOps runs the pipeline, from `azure-pipelines.yml` here, over this repository on GitHub. A pull request runs
every step. A tag `v<x.y.z>` equal to the package's version runs them, publishes to npmjs by the `Npm@1` task with the
credential of a service connection of the pipeline's project — so no secret is a variable of the pipeline's or a file
here — and asks jsDelivr to drop its copy of the range addresses. GitHub runs nothing. The pipeline is the one the
badges of `README.md` link; each check is a step of its own, the quick ones first and the stories last, the two test
runs' reports merged into one coverage held to the floor. Its machine draws in software on two cores, some seven times
slower than a laptop, which the stories' waits allow for.

## The site's side

**Not implemented.** The site still holds its own copy of the player and its embed.

- The site depends on the package at an exact version: its pages render `./react`, its server reads `./account`, and
  it keeps no player code of its own.
- Its `/embed.js` is the one line above. Locally and in its end-to-end run it serves the package's own `dist/embed.js`
  and hands every face the local store as `base`.
- `cdn.addaface.com` answers the faces' files to any origin. The name answers, asked on 2026-12-28; not verified:
  that a face's two files are under `accounts/` there.
- A change to the player reaches the site as a release here, then a version raised there.

## Alternatives considered

- **One element that knows the account.** `<add-a-face>` alone, the key, the host and the link inside the player, as
  the embed is today. It has less to name and document. The player then cannot be used, tested or reasoned about
  without the site's rules, and the one host named sits in the module that draws.
- **The generic head as a package of its own.** A second name on npmjs, the addaface layer depending on it. Two
  releases for every change that crosses the layers, and nobody yet uses the head alone; an entry becomes a package
  later without changing an import's meaning.
- **React as the site's own wrappers, outside this repository.** A smaller public surface. The site would keep player
  code that every other consumer lacks, and a React app outside would write the same wrapper again.
- **A track heard unasked, in the library.** `say(audio)` alone hears the visemes in the sound, HeadAudio a
  dependency of the package: what the embed did. Every consumer then installs a library, and every build carries a
  chunk and a model, that an app with recorded tracks never uses, and the player depends on one way of making a track.
- **One script, and the hearing a second one a page imports `heardTrack` from.** The script carries nothing unused.
  Neither OpenAI's realtime voice nor ElevenLabs' speech comes with mouth shapes, so nearly every page hears: a tag
  that speaks only after a second import is the wrong default, and `embed-light.js` serves the page that does not.
- **`./hearing` as the one entry of both makers.** One import to name. A bundler ships a file named by
  `new URL(…, import.meta.url)` for every module it reads, before it drops the ones unused: a build that hears tracks
  alone then carries HeadAudio's worklet, 13 kB no page loads. `./hearing/track` and `./hearing/voice` are a maker
  each, and `./hearing` stays, both together.
- **`three` as a dependency, pinned.** One version, the one tested. An app that draws with another three.js then
  bundles two, some 155 kB gzipped each, and the three.js warning of two copies on a page.
- **The light script finds three.js on `window`.** Nothing to find: three.js ships modules alone and sets
  `window.__THREE__` to its revision, a string. A page whose three.js is inside its own bundle has a bundler, and the
  library shares the copy there.
- **Three.js handed to the stage as an argument.** No build step of the light script's own. Every stage module would
  take the library as a value, its types apart from its names, for one script's sake; the build aliases two specifiers
  instead and the sources stay as a bundler reads them.
- **`embed.js` reads the page's three.js too.** One script fewer to explain. A page that pastes the default script
  then draws with whatever revision its import map names, untested: sharing is for the page that asks for it.
- **An entry a vendor: `./openai`, `./elevenlabs`.** A line less on a page. Each would follow an SDK the package does
  not own through its releases, for three lines over `follow`; the usage guide holds those lines instead.
- **A source-available licence that requires the link.** The link would be held by more than the site's terms. The
  owner chose MIT: a script on customers' pages is adopted where it can be used without reading a licence.
- **The package under the `@mocoding` scope.** The publisher is in the name. The unscoped name is the product's, and
  is what a page's script address and an import read as.
- **The site's repository stays the source, this one a mirror.** No release between a fix and the site. A mirror takes
  no pull request and needs a tool that rewrites every import on the way out, so the public repository would not be
  the code that is worked on.
- **The script on the site's own CDN, beside the faces.** The script finds the faces relative to itself and no host is
  named. The owner's decision is a public npm CDN: a page's script is then served by a party both sides can check
  against the registry.
- **The package on the organisation's private feed alone.** Nothing to hold on npmjs. jsDelivr and unpkg serve only
  what npmjs holds, so there would be no script.
- **bux as the build.** The site's repository uses it. It is on a private feed, so nobody outside could build the
  repository, and one package with two outputs has no graph to manage.
- **A settings file or a call to the site per face.** It would let a plan's lapse hide a face. It makes the site's
  uptime every customer page's, for a rule a forked script goes round.
