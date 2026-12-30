---
name: using-the-sdk
description: Put a talking head on a page with addaface-sdk — the script tag and <add-a-face account face>, the generic <talking-head picture head>, createFace and createHead from a bundler, the React LivingPortrait and MorphingPortrait, say(audio, track) inside a press, a recorded track or heardTrack from the hearing entry, hold(), asleep, the base attribute, FaceRefused codes, the head's .glb format. Use when writing a page, an example, a story or docs that show a face, when a face stays still, silent or does not show, or when choosing which entry to import.
---

# Using the SDK

> **This skill is the usage guide.** To build on the package, do not read `src/`; if a detail is missing here, say so —
> the fix is this skill. To **change** the package, read the `AGENTS.md` of the folder you change first.

A face is two files: a picture (`picture.webp`, 3:4) and the head cut from it (`head.glb`). At rest it is the picture,
blinking and glancing now and then; asked to speak, it plays a sound and moves by a **track**: the clip's recorded
frames, or one a **track maker** makes of the sound. It also follows a **voice**: a sound the page plays itself — a
call's stream, the element playing it — or a function answering the weights. `embed.js` comes with a maker and a hearer
— it hears the track in a sound, and a voice in one as it plays —, `embed-light.js` and the npm entries come with
neither until you hand one over.

## Which entry

| You have | Use | Import |
|---|---|---|
| A page, no build | The script and a tag | `<script type="module" src="https://cdn.jsdelivr.net/npm/addaface-sdk@1/dist/embed.js">` |
| A page, no build, a recorded track for every clip | The lighter script, with no hearing in it | `…/dist/embed-light.js` in its place |
| A face made on addaface.com | `<add-a-face account face>`, or `createFace` | `addaface-sdk/element`, `addaface-sdk` |
| Two files of your own, any host | `<talking-head picture head>`, or `createHead` | `addaface-sdk/head/element`, `addaface-sdk/head` |
| A React app | `LivingPortrait`, `MorphingPortrait` | `addaface-sdk/react` |
| A page, no build, that draws with three.js itself | The lighter script: it takes three.js from the page's import map | `…/dist/embed-light.js` |
| A sound with no recorded track, from a bundler | `heardTrack`, handed to `say`, a clip or a head | `addaface-sdk/hearing/track` (install `@met4citizen/headaudio`) |
| A voice SDK's stream or element, from a bundler | `heardVoice`, handed to `follow` or a head | `addaface-sdk/hearing/voice` |
| A server that makes tags or stores faces | The account key and the paths | `addaface-sdk/account` |

`addaface-sdk`, `/head`, `/account`, `/react` and `/hearing` are safe to import where there is no browser; the two
`/element` entries define a custom element as they load, so import them in the browser only. `./player/*` and
`./morph/*` are the modules underneath, outside the version's promise: pin an exact version to use one.

## On a page

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/addaface-sdk@1/dist/embed.js"></script>

<!-- a face made on addaface.com: copy the tag from the console -->
<add-a-face account="HZ1kEpowtyQ4qs2r" face="9f2c6e1b7a4d40c8b35e0d7f1a682c94" alt="A lighthouse keeper" style="width: 320px"></add-a-face>

<!-- any picture and its head -->
<talking-head picture="/faces/keeper/picture.webp" head="/faces/keeper/head.glb" alt="A lighthouse keeper" style="width: 320px"></talking-head>
```

| Attribute | On | What it is |
|---|---|---|
| `account`, `face` | `<add-a-face>` | The account as the console shows it and the face's key. `account="folder.secret"` hides the link "Created with addaface.com". |
| `base` | `<add-a-face>` | Where the face's files are, in the place of `https://cdn.addaface.com/`: a local store, a test's. Whole or relative to the page. |
| `picture`, `head` | both | The two files' addresses. On `<add-a-face>` the link always shows; on `<talking-head>` there is none. |
| `alt` | both | What the picture shows, for a reader who does not see it. |
| `asleep` | both | Stands it still as the picture; nothing is drawn. Remove it to wake. |

Both elements are blocks as wide as the page makes them (`style="width: 320px"`); the height is the picture's.

| Member | What it does |
|---|---|
| `ready` | A promise: settles once the head is drawn. Rejects when it cannot be; for a named face that cannot be read, with a `FaceRefused` whose `code` is `not_found` or `unreachable`. |
| `say(audio, track?)` | Says a clip — a URL, a `Blob` or an `ArrayBuffer` — in the place of the one before, moved by `track`: recorded frames, or a track maker. With none handed, the head's or the page's maker makes it — `embed.js` hears it —; with no maker either it rejects with a `TypeError`, nothing played. Settles once the sound starts. |
| `follow(voice, hearer?)` | Follows a sound the page plays itself, in the place of the one followed before: a `MediaStream`, an `<audio>` or `<video>` element, or a function `() => weights \| undefined` read each frame. A stream or an element is heard by `hearer`, else the head's or the page's — `embed.js` hears it —; with none it rejects with a `TypeError`. A clip moves the head instead while it sounds. On an element what is followed is kept for a head not there yet. |
| `stop()` | Ends the clip, and lets go of the voice followed. |
| `hold(weights)` | Holds an expression while nothing is said: `{ mouthSmileLeft: 0.6, mouthSmileRight: 0.6 }`; `{}` lets it go. |
| `speaking`, `speakingchange` | Whether it speaks — a clip plays, or the voice followed sounds now —, and the event after each change. |
| `weights()` | The weights last drawn, by blend shape and viseme. |

```js
const face = document.querySelector("add-a-face");

face.ready.catch(({ code, message }) => console.warn(code, message));
document.querySelector("#say").addEventListener("click", async () => {
  try {
    await face.say("/hello.mp3");          // embed.js: the track is heard in the sound
    // await face.say("/hello.mp3", track); // embed-light.js: the clip's own track, every time
  } catch (error) {
    console.warn("The browser refused the sound", error);
  }
});
```

| Script | `say(audio)` with no track | `follow(stream or element)` | Loads |
|---|---|---|---|
| `embed.js` | Hears one in the sound | Hears it as it plays | 5 kB gzipped; three.js (some 155 kB) as the first head is drawn; the hearing as it is first needed: 6 kB and a 14 kB model for a clip, 2 kB and a 13 kB worklet more for a voice |
| `embed-light.js` | Rejects: hand each clip its track | Rejects: follow a function, or hand a hearer | 5 kB; three.js from the page's import map, else its own 155 kB; no hearing, ever |

A page with a maker or a hearer of its own sets it on the element's class, for every such element:
`customElements.get("add-a-face").track = (sound) => fetchedTrackOf(sound)`, and `.hearer` likewise.

### The page's own three.js

`embed-light.js` asks the page's import map for `three` and `three/addons/loaders/GLTFLoader.js` as the first head is
drawn, and draws with them; a page that names neither, or a three.js older than r160, gets the script's own copy:

```html
<script type="importmap">
  { "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js",
                 "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/" } }
</script>
<script type="module" src="https://cdn.jsdelivr.net/npm/addaface-sdk@1/dist/embed-light.js"></script>
```

The import map comes before every module script. A three.js bundled inside a page's own script cannot be found — it
leaves nothing on `window` but its revision —: such a page has a bundler, and from npm the copy is shared by itself.
The package is built and tested against r188, and tested against r160; another revision is the page's to try.

- **Call `say()` inside a press**, with nothing awaited before it: a browser refuses sound outside one, and `say`
  rejects with its `NotAllowedError`.
- **A clip always has a track.** The second argument of `say` is the clip's recorded track, or a track maker — any
  `(sound) => Promise<PortraitTrack>`, `heardTrack` being the one this package offers. Left out, the head's or the
  page's maker makes it; with none, `say` rejects.
- **A sound heard must be readable by the page**: its own origin, or one that answers `Access-Control-Allow-Origin`.
  One that plays but cannot be fetched leaves the mouth shut.
- **So must the two files of a `<talking-head>`**: the head is drawn from the picture, which a host that answers no
  other site lets a page show but not read — the picture then stands alone and `ready` rejects.
- **Follow a stream or an element after a press**: a browser runs no audio graph before one, and the mouth stays shut
  until it does. The sound must be readable by the page, as a clip's; the mouth is some 0.1 s behind it.
- **In Chrome hand `follow` the element, not the stream**, for a call's voice: a remote stream sounds in a page's audio
  graph only while an element plays it too. An element is followed through whatever it plays next.
- A face named by `account` and `face` is read as it nears the screen; one by `picture` and `head` at once.
- A named face that is not there shows nothing but the link, where it shows; its place stays held.

## From a bundler

```ts
import { createFace, FaceRefused } from "addaface-sdk";
import { createHead } from "addaface-sdk/head";

const face = createFace(container, { account: "HZ1kEpowtyQ4qs2r", face: "9f2c…", alt: "A lighthouse keeper" });
const head = createHead(container, { picture: "/keeper/picture.webp", head: "/keeper/head.glb", track: heardTrack, onSpeaking: (speaking) => {} });

await face.ready;      // rejects with a FaceRefused for a face that cannot be read
face.asleep = true;    // and face.alt, face.speaking, say, stop, hold, weights as on the elements
face.dispose();        // takes it off the page and frees the head
```

Each goes after what its container already holds, as wide as the container. `three` is a peer dependency, 0.160 or
later: an app that draws with three.js shares its copy, and npm and pnpm install one for an app that does not (yarn
classic: add it yourself). It loads in a chunk of its own as the head is first drawn (some 155 kB gzipped): import
nothing of `./player/*` statically to keep it so.

## The track

Two ways to have one, and `say` takes either; from a bundler nothing hears unless you compose it in:

```ts
import { heardTrack } from "addaface-sdk/hearing/track";   // pnpm add @met4citizen/headaudio

const face = createFace(container, { account, face: key, track: heardTrack });  // composed in: say(audio) hears

await face.say("/hello.mp3");                                   // by the head's maker
await face.say("/hello.mp3", heardTrack);                       // or handed at the call
await face.say(audio, await heardTrack(audio));                 // or made ahead of the press
```

A heard track is the visemes in the sound: one shape at a time, no brow, no blink. HeadAudio is an optional peer
dependency — an app that never imports `./hearing` neither installs nor bundles it. `./hearing` holds both makers;
import each from its own entry, `./hearing/track` and `./hearing/voice`: a bundler ships HeadAudio's worklet, 13 kB,
for every module it reads that names it, used or not, and only the voice's does. A track maker of one's own is any
`(sound: Blob | string) => Promise<PortraitTrack>`: a server that answers the track, a cache.

## A voice the page plays

`follow` moves the mouth with a sound the page plays itself — what a voice SDK hands over —, and `stop` lets it go:

```ts
import { heardVoice } from "addaface-sdk/hearing/voice";   // pnpm add @met4citizen/headaudio

const face = createFace(container, { account, face: key, hearer: heardVoice });  // composed in: follow(stream) hears

await face.follow(speaker);                 // an <audio> element: whatever it plays, now and next
await face.follow(stream, heardVoice);      // a MediaStream, the hearer handed at the call
await face.follow(() => weightsNow());      // a function: no hearer needed, read each frame, undefined in silence
```

| The page uses | Hand `follow` |
|---|---|
| OpenAI Realtime over WebRTC | The element the remote track plays in: `pc.ontrack = ({ streams }) => { speaker.srcObject = streams[0]; face.follow(speaker); }` |
| OpenAI Agents SDK (`OpenAIRealtimeWebRTC`) | The element given to it as `audioElement` |
| ElevenLabs agents (`@elevenlabs/client`) | A function over its loudness — it hands out no stream —: `() => (c.getOutputVolume() > 0.02 ? { jawOpen: Math.min(1, c.getOutputVolume() * 2) } : undefined)` |
| ElevenLabs or any text to speech | Nothing: it is a sound, `say(bytes)` |
| Visemes of your own, per frame | A function answering them: `() => ({ viseme_aa: 0.6 })` |

A hearer of one's own is any `(sound: MediaStream | HTMLMediaElement) => Promise<{ voice, close }>`. A voice heard is
visemes alone, as a heard track is. In React, `voice` takes the function: `(await heardVoice(stream)).voice`.

A recorded track moves the whole face:

```ts
await face.say(audio, {
  fps: 60,
  names: ["jawOpen", "viseme_aa", "eyeBlinkLeft"],   // ARKit blend shapes and Oculus visemes
  frames: [[0, 0, 0], [0.12, 0.35, 0], [0.21, 0.6, 0] /* … one array a frame, to the sound's end */],
});
```

A recorded track is taken to rest on the mean of its last 12 frames: end the recording in 0.2 s of silence.

## In React

```tsx
import { LivingPortrait, type LivingPortraitHandle } from "addaface-sdk/react";

const [portrait, setPortrait] = useState<LivingPortraitHandle | undefined>(undefined);

<LivingPortrait head={head} painting={picture} alt="A lighthouse keeper" clip={{ audio: "/hello.mp3", track: heardTrack }} onHandle={setPortrait} className="keeper" />
<button type="button" onClick={() => void portrait?.speak().catch(() => undefined)}>Say hello</button>
```

| Prop | What it is |
|---|---|
| `head`, `painting`, `alt` | The two files' URLs, and what the picture shows. |
| `clip` | What it says once asked: `{ audio, track }`, `track` the recorded object, its JSON's URL, or a track maker such as `heardTrack`. |
| `weights` | What the face holds while it does not speak. |
| `voice` | A sound the page plays itself: a function answering what it asks of the face now, none while silent. |
| `asleep`, `reducedMotion` | Stand it still; no idle motion (read from `prefers-reduced-motion` when not given). |
| `onHandle` | The handle whenever it changes: `status` (`loading`, `ready`, `failed`), `failure`, `targets`, `speaking`, `speak()`, `stop()`, `face()`. Pass a state setter. |
| `className` | The page's own class, for its width and its place: the box it is on carries no style of the package's, which ships no stylesheet. The painting and its canvas are in a frame within. |

- The picture is in the server's markup; the head loads after mount. Call `speak()` inside a press, and `try` it.
- A press that picks the line it speaks sets the line and speaks from the layout effect of that render: the portrait
  holds the last line until it renders.
- `MorphingPortrait` takes `faces` — `{ head, painting, alt, clip? }` each, a `clip` with its `track` as above, cut by the same builder, pictures of the
  same proportions — and, asked to `speak()`, has each say its line and become the next; `cycle` changes them by the
  clock instead. Its handle adds `index`, the face shown.
- `react` is an optional peer dependency (18 or later): install it yourself.

## Several on a page

Each head is a WebGL context and tens of megabytes of textures: keep three awake at most, hand the others `asleep`, and
show a face that has not had the floor as a plain `<img>`.

## A page with a content security policy

A head needs four directives, and no `blob:`, `data:` or `style-src` among them — `<talking-head>`, `<add-a-face>`,
`createHead`, `createFace` and `LivingPortrait` alike:

| Directive | Names |
|---|---|
| `script-src` | The script's origin |
| `connect-src` | The head's origin (`https://cdn.addaface.com` for a face named by its account); the sound's and the script's, where `embed.js` hears a track |
| `img-src` | The picture's origin (the same, for a named face) |
| `media-src` | The sound's origin |

Two things ask for more: a sound handed to `say` as bytes, and the lines a `MorphingPortrait` fetches ahead, play from
an address of the page's own making, so `media-src blob:`; and a three.js before 0.176 — a page's own, or an app's —
asks the browser for WebP by a `data:` picture, so `img-src data:`. Without the first the line is silent; without the
second the head is drawn with its skin unpainted.

## A head's file

A `.glb` (glTF 2.0) whose scene's `extras.livingPortrait` (`version` 1) places it over its picture, with 52 ARKit and
15 Oculus viseme morph targets. addaface.com makes them; this package makes none.
