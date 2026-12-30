# addaface SDK

[![npm](https://img.shields.io/npm/v/addaface-sdk.svg)](https://www.npmjs.com/package/addaface-sdk)
[![Build Status](https://dev.azure.com/mocoding/GitHub/_apis/build/status/mocoding-software.addaface?branchName=main)](https://dev.azure.com/mocoding/GitHub/_build/latest?definitionId=216&branchName=main)
[![Coverage](https://img.shields.io/azure-devops/coverage/mocoding/GitHub/216/main.svg)](https://dev.azure.com/mocoding/GitHub/_build/latest?definitionId=216&branchName=main)
[![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue.svg)](LICENSE)

A picture that speaks. `addaface-sdk` plays a talking 3D head laid exactly over the picture it was made
from: at rest it is the picture, blinking and glancing; given a sound, its mouth moves with it. The heads are made on
[addaface.com](https://addaface.com); this package is everything that plays one, and nothing that makes one.

## On a page

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/addaface-sdk@1/dist/embed.js"></script>

<add-a-face
  account="HZ1kEpowtyQ4qs2r"
  face="9f2c6e1b7a4d40c8b35e0d7f1a682c94"
  alt="A lighthouse keeper with a grey beard"
  style="width: 320px"
></add-a-face>

<button id="say">Say hello</button>

<script type="module">
  const face = document.querySelector("add-a-face");

  document.querySelector("#say").addEventListener("click", () => face.say("/hello.mp3"));
</script>
```

The script defines two elements:

| Element | Shows | Names |
|---|---|---|
| `<add-a-face account face>` | A face made on addaface.com, the link "Created with addaface.com" under it unless the account is proven (`account="folder.secret"`) | An account and a face's key; the files come from `https://cdn.addaface.com/`, or from `base` |
| `<talking-head picture head>` | Any picture and the head cut from it | The two files' addresses, on any host; no link |

Both have `ready`, `say(audio, track?)`, `follow(voice, hearer?)`, `stop()`, `hold(weights)`, `weights()`, `speaking`,
the `speakingchange` event, and the attributes `alt` and `asleep`. Call `say()` inside a click: a browser refuses sound
outside one.

A face is moved by a **track** — the frames recorded beside a sound, or what a track maker makes of it — or follows a
**voice**: a sound the page plays itself. Two scripts:

| Script | `say(audio)` with no track | `follow(stream or element)` | three.js | For |
|---|---|---|---|---|
| `dist/embed.js` | Hears the track in the sound (HeadAudio, loaded then) | Hears it as it plays | Its own | A page with sounds and no tracks |
| `dist/embed-light.js` | Rejects: hand every clip its own track | Rejects: follow a function, or hand a hearer | The page's, where its import map names `three` and `three/addons/`; else its own | A page with a track for every clip, or one that draws with three.js already |

### A voice the page plays itself

`follow` takes what a voice SDK hands a page — a call's `MediaStream`, the `<audio>` element playing it — or a function
answering the weights for each frame, and moves the mouth with it; the sound stays the page's.

```js
// OpenAI Realtime over WebRTC: the model's voice is a remote track
connection.ontrack = ({ streams }) => { speaker.srcObject = streams[0]; face.follow(speaker); };
// OpenAI Agents SDK: hand its transport an element of yours, and the face the same one
new OpenAIRealtimeWebRTC({ audioElement: speaker }); face.follow(speaker);
// ElevenLabs agents hand out no stream, only how loud the agent is: a jaw by loudness
face.follow(() => (conversation.getOutputVolume() > 0.02 ? { jawOpen: Math.min(1, conversation.getOutputVolume() * 2) } : undefined));
// ElevenLabs text to speech is a sound: say it
face.say(await speech.arrayBuffer());
```

`face.stop()` lets the voice go. In Chrome a call's stream sounds in a page's audio graph only while an element plays
it too, so hand `follow` the element.

### Under a content security policy

A head needs `script-src` for the script's origin, `connect-src` for the head's (and the sound's and the script's,
where `embed.js` hears a track), `img-src` for the picture's and `media-src` for the sound's — for an `<add-a-face>`
named by its account, `https://cdn.addaface.com` under `connect-src` and `img-src`. No `blob:`, no `data:`, no
`style-src`, but for a sound handed as bytes (`media-src blob:`) and a three.js before 0.176 (`img-src data:`).

## From npm

```bash
pnpm add addaface-sdk
```

```ts
import { createFace } from "addaface-sdk";        // a face made on addaface.com
import { createHead } from "addaface-sdk/head";   // any picture and its head
import "addaface-sdk/element";                    // defines <add-a-face>
import "addaface-sdk/head/element";               // defines <talking-head>
import { LivingPortrait, MorphingPortrait } from "addaface-sdk/react";  // React 18 or later, your own
import { folderOf, picturePath } from "addaface-sdk/account";          // a server's: the key, the paths
import { heardTrack } from "addaface-sdk/hearing/track";               // a track heard in a sound; pnpm add @met4citizen/headaudio

import { heardVoice } from "addaface-sdk/hearing/voice";               // a voice heard in a stream or an element as it plays

createHead(container, { picture, head, track: heardTrack, hearer: heardVoice });   // from npm nothing hears unless composed in
```

`three` is a peer dependency (0.160 or later; built and tested against 0.188): an app that draws with three.js shares
its copy, and a package manager installs one for an app that does not. It loads in a chunk of its own as the first
head is drawn, so it is not in a page's first script. The full usage
guide — every attribute, the track format, React props, the traps — is
[`.agents/skills/using-the-sdk/SKILL.md`](.agents/skills/using-the-sdk/SKILL.md).

## What it is built on

Open formats and two libraries, with their licences in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md):

- **glTF 2.0** (`.glb`) for the head, read by **[three.js](https://threejs.org)** (MIT), drawn with WebGL 2.
- **ARKit's 52 blend shapes** and **Oculus's 15 visemes** as the head's morph targets and a track's names.
- **[HeadAudio](https://github.com/met4citizen/HeadAudio)** (MIT) and its model, an optional peer dependency behind
  `./hearing`, to hear the visemes in a sound that comes with no track, whole or as it plays.
- **Custom Elements** and Shadow DOM for the two tags.

## Working on it

```bash
pnpm install
pnpm exec playwright install chromium   # once
pnpm check                              # types, lint, every suite with coverage, build, the built script
pnpm storybook                          # the stories, port 6016
pnpm build && pnpm example              # the three tags over the built script
```

- [AGENTS.md](AGENTS.md) — the layout, the layers and the rules; a guide beside each folder of `src/`.
- [docs/design/sdk-design.md](docs/design/sdk-design.md) — why it is shaped this way.
- [.agents/skills/](.agents/skills/) — how to use it, change it, test it and release it.

The pipeline is Azure DevOps' ([azure-pipelines.yml](azure-pipelines.yml)); a tag `v<x.y.z>` publishes that version to
npmjs, where jsDelivr and unpkg read it.

## Licence

[MIT](LICENSE). What it ships of others' work is in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
