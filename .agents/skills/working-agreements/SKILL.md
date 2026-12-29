---
name: working-agreements
description: The rules every change in the addaface SDK follows — read the folder's AGENTS.md first, the layer rule, relative imports with extensions, entries as the only re-exports, doc comments, what a version promises, a dependency's licence, never commit or publish unasked. Invoke before changing code, config, a guide or a skill in this repository, and when a check rejects a change and the reason is unclear.
---

# Working agreements

## Before the first edit

- Read the `AGENTS.md` of the folder you change (`src/<folder>/AGENTS.md`) and the root one. Its `## Invariants` are
  rules, each there because breaking it once cost something.
- Find the layer you are in (root `AGENTS.md`, *The layers*). If the change needs an import the layer may not make,
  the change is in the wrong folder: move the code, do not widen the rule.

## Do

- **Import relatively, with the extension**: `import { weightsAt } from "../player/track.ts"`. Only the entry modules
  (`src/index.ts`, `element.ts`, `head.ts`, `head/element.ts`, `account.ts`, `react.ts`, `hearing.ts`,
  `hearing/track.ts`, `hearing/voice.ts`) re-export.
- **Reach `three` by `import()`**, from the function that first needs it — never statically from a module an entry
  loads. A stage that imports a new name of three.js adds it to `src/embed-light-three-own.ts` and
  `src/embed-light-three.ts`, which hand the light script the page's three.js or its own.
- **Never import `src/hearing/` or HeadAudio from another folder.** A clip is always handed its track; hearing one is
  a strategy a page passes in (`TrackMaker`), as hearing a voice in a stream is (`VoiceMaker`), and HeadAudio an
  optional peer only `./hearing` and its two parts reach. Import no voice vendor's SDK: a page hands `follow` what its SDK gives it.
- **Read `document`, `window`, `customElements` inside a function**, never at a module's top level; the two `element`
  entries are the exception.
- **Document every export**: a doc comment of at most five lines, present tense, saying what it is for; `@param`,
  `@returns`, `@throws` on functions. No comment inside a function body, no file header, no history.
- **Type every export explicitly**: the declarations are emitted file by file (`isolatedDeclarations`).
- **Keep a change's guide with it**: a new invariant goes in the folder's `AGENTS.md`; a change a consumer sees goes
  in the skill `using-the-sdk` and in `README.md`; a change to an entry, an address or a layer goes in
  `docs/design/sdk-design.md`, in the present tense, the rejected way under *Alternatives considered*.
- **Prove it by running** `pnpm check` (skill `verifying-changes`), not by reading the diff.

## A change to what a version promises

`.`, `./element`, `./head`, `./head/element`, `./account`, `./react`, `./hearing`, `./hearing/track`, `./hearing/voice`
and both tags' attributes are promised: removing
or renaming an export, an attribute, an event or an error `code`, or changing what one does, is a major version. Adding
one is a minor. `./player/*` and `./morph/*` may change in a minor. The account key and a face's paths (`src/account`)
are a contract with every tag ever pasted: do not change them.

## A new dependency

- It needs a reason `three` does not cover, and a dependency is every consumer's install: what only some pages need
  is an optional peer behind an entry of its own, as HeadAudio is behind `./hearing`; what an app may hold already is
  a peer by a range, as `three` is. The built script's size is every page's.
- Its licence must permit shipping it in a public package: MIT, Apache-2.0, BSD, ISC. Read its `LICENSE` and manifest
  at the version you pin, pin it exactly, and add its row to `THIRD-PARTY-NOTICES.md` in the same change. If the build
  bundles it, add its name to the banner in `scripts/build.ts`.
- A model, a font, a picture or a sound has a licence too, often another than the code beside it.

## Never, unless the person asks

- `git commit`, `git push`, a tag, `npm publish`: a release is a tag a person pushes.
- A face, a head or a voice of another product's in `fixtures/`.
- A host of the site's outside `src/face/`.
- Changing the package's licence or its name: MIT and `addaface-sdk` are its owner's decisions.
