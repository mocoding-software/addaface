# Third-party notices

What `addaface-sdk` ships of others' work, what it is built with, and the open formats it reads. Checked
against each package's own `LICENSE` and manifest at the pinned version; a new dependency is added here in the change
that adds it.

## Shipped in the package

| What | Version | Licence | Where it ends up |
|---|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) — © 2010-2026 three.js authors | 0.188.0 | MIT | A peer dependency of the library (0.160 or later), shipped in none of its modules; bundled into `dist/embed-files/portrait-stage-*.js` for `dist/embed.js` and into `dist/embed-files/embed-light-three-own-*.js` for `dist/embed-light.js`, which loads it where the page shares none |
| [HeadAudio](https://github.com/met4citizen/HeadAudio) — © 2025 Mika Suominen | 1.1.0 | MIT | An optional peer dependency, imported by `./hearing` alone (`modules/processor.mjs`, `modules/training.mjs`, `modules/headaudio.mjs`); bundled into `dist/embed-files/heard-tracks-*.js`, `heard-voice-*.js` and `model-*.js`, which `dist/embed.js` loads and `dist/embed-light.js` does not |
| HeadAudio's worklet `dist/headworklet.min.mjs` — part of the HeadAudio package | 1.1.0 | MIT | Copied as it is to `dist/assets/` and `dist/embed-files/`, registered by the hearing's module beside it as the first sound is followed |
| HeadAudio's viseme model `model-en-mixed.bin` — part of the HeadAudio package, trained by its author on HeadTTS voices reading the Harvard Sentences | 1.1.0 | MIT | Copied to `dist/assets/` and `dist/embed-files/`, loaded by the hearing's module beside it |

Both licences are the MIT License: permission is granted, free of charge, to use, copy, modify, merge, publish,
distribute, sublicense and sell copies of the software, provided the copyright notice and the permission notice are
included in all copies or substantial portions of it; the software is provided "as is", without warranty of any kind.
The full texts are in `node_modules/three/LICENSE` and `node_modules/@met4citizen/headaudio/LICENSE`, and every file of
the built scripts open with a line naming both.

`react` (MIT, © Meta Platforms, Inc.) is an optional peer dependency: the package imports it from `./react` alone and
ships none of it.

## In this repository only

| What | Licence | Note |
|---|---|---|
| `fixtures/cdn/**/head.glb` | The geometry derives from Google's [GNM head model v4](https://huggingface.co/google/gnm-v4), Apache-2.0 | Made by addaface.com's head builder from the pictures beside them; never shipped in the package |
| `fixtures/cdn/**/picture.webp`, `fixtures/lines/*.mp3` | addaface.com's own | Generated pictures and synthesized lines from the site's landing page; never shipped in the package |

## Built with

Development only, none of it shipped: TypeScript (Apache-2.0), Playwright (Apache-2.0), rolldown, vite, vitest,
Storybook, oxlint, jsdom, chai-dom, react-dom and the `@types/*` packages (all MIT); and three.js 0.160.0 (MIT),
installed as `three-oldest`, which `test/package.test.ts` draws a head with as the oldest the peer range takes.

## Open formats and conventions

| What | Whose | How it is used |
|---|---|---|
| [glTF 2.0](https://www.khronos.org/gltf/), binary (`.glb`) | The Khronos Group, royalty-free | The head's file, read by three.js's `GLTFLoader` |
| `KHR_materials_unlit`, `KHR_mesh_quantization`, `EXT_texture_webp` | Khronos and vendor extensions of glTF | What a head's file uses |
| The 52 ARKit blend shape names (`jawOpen`, `eyeBlinkLeft`, …) | Apple's naming, a de-facto convention | A head's morph targets, and a track's names |
| The 15 Oculus visemes (`viseme_aa`, `viseme_PP`, …) | Meta's naming, a de-facto convention | A head's morph targets; what HeadAudio hears in a sound |
| [Custom Elements](https://html.spec.whatwg.org/multipage/custom-elements.html) and Shadow DOM | WHATWG | `<talking-head>` and `<add-a-face>` |
| WebGL 2, Web Audio, Web Crypto (`SHA-256`), `IntersectionObserver` | W3C, Khronos | What the player asks of a browser |
