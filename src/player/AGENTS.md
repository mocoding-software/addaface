# src/player

## Purpose

A head over its picture: the picture on the page, and exactly over its painted face a 3D head cut from it, so at rest
the picture is the picture and only the face moves. This folder loads the head's `.glb`, lays it over the picture,
moves it by a clip's track — its recorded frames, or what a track maker makes of its sound — and by an idle
motion of blinks, glances and a slow sway, and puts it to sleep when asked. It makes no element, plays no sound and
knows nothing of a page: the layers above do.

## Layout

| Symbol | File | Holds |
|---|---|---|
| `PortraitFiles`, `PortraitAddresses` | `portrait-files.ts` | The two files a portrait is made of: each by its address or as what the page holds of it; both by their addresses. |
| `PortraitStage`, `loadedHead`, `loadedBitmap`, `nameOf` | `portrait-stage.ts` | The three.js scene: the picture behind, the head at its painted pose, the skin fading into the picture; loaded a task a step; a head's file and a painting loaded from an address or from bytes. Imports `three`. |
| `PortraitEngine`, `PortraitEngineOptions`, `DrawnStage` | `portrait-engine.ts` | The frame loop, stopped off screen, in a hidden tab, asleep and when nothing moves; the canvas drawn at a new size once it stands still; `face()` answers the frame last drawn. |
| `FacePose`, `IdleState`, `stepIdle`, `idlePose`, `IDLE_START`, `STILL` | `idle-motion.ts` | The idle motion as a step from one state to the next, its randomness handed in. |
| `easedPose`, `EASE_SECONDS` | `pose-ease.ts` | A face on its way from one pose to another: into sleep and out of it. |
| `FaceWeights`, `layerWeights` | `face-weights.ts` | Weights by morph target, and the idle motion's laid over the speech's. |
| `PortraitTrack`, `restCalibrated`, `weightsAt`, `TrackMaker`, `TrackSource`, `NO_TRACK` | `track.ts` | A clip's frames, their resting pose taken out, read at a time in seconds; what makes a track from a sound, as a type. |
| `Voice`, `LiveSound`, `VoiceSource`, `HeardVoice`, `VoiceMaker`, `NO_HEARER` | `voice.ts` | A sound the page plays itself as a face follows it: a function answering the weights, and what makes one of a stream or an element, as types. |
| `PortraitClip`, `loadTrack`, `fetched` | `load-track.ts` | What a page hands over, and the track it moves by: its own, its JSON's, or its maker's. |

## Invariants

- **The head's file is the contract**: glTF 2.0 binary, its scene's `extras.livingPortrait` (`version` 1) placing it —
  pixel = scale · (R · p)_xy + translation, y up from the bottom edge —, 52 ARKit and 15 viseme morph targets, a
  `_STAGE` vertex attribute for the skin's opacity. A change to what is read of it is a change for every head made.
- **At rest the picture is the picture.** The camera is orthographic in the picture's own pixels and the head stands
  where its file puts it. A perspective camera, or a pose of the player's own, breaks it.
- **Draw order**: the picture (`renderOrder` −1, no depth written), the eyes, teeth and tongue (1, opaque), the skin's
  depth without its colour (2), the skin last (3, blended). Skin drawn before the teeth blends with the picture under
  them; without its depth drawn first the skin blends over skin behind it — a nostril's wing showed the dark lining of
  the nose as black specks. The two passes wear one shader: another's rounding would let the skin fail its own depth.
- **The skin's opacity is its `_stage` attribute, less where it turns away sideways.** The fade is bounded to sideways
  normals: skin turning up or down is the lips' inside, and fading it bares the teeth.
- **A clip always has a track**: its recorded frames, their JSON's URL, or a `TrackMaker` — a function from the sound
  to a track, the strategy a page hands over where it has none recorded (`src/hearing` is one). Nothing here makes a
  track unasked: a clip with none is refused with `NO_TRACK`, which says where one is made.
- **A voice is a function read as each frame is drawn**, answering the weights and none in silence; what hears one in
  a stream or an element is a `VoiceMaker`, a strategy handed in as a `TrackMaker` is. An engine told it is
  `listening` draws on while nothing speaks, since a voice's first sound is announced by nothing.
- **A recorded track goes through `restCalibrated`; a maker's does not.** A recorded track's frames rest on a jaw
  about a fifth open; the mean of the last 12 frames is that rest, so a recording ends in 0.2 s of silence.
- Weights add up, speech and idle, 1 at most; a name the head lacks is ignored.
- **A face that speaks neither begins a blink nor looks aside**: its eyes hold the painted gaze; a blink comes a second
  after at the soonest, a glance 0.8 s. At rest a blink comes every 5 to 10 s, the first 3 s in.
- **Asleep, the face is the picture and nothing is drawn**: it eases there from the frame it was in, over 0.2 s, and
  out again as it wakes. Under reduced motion it falls asleep and wakes at once; off the screen it sleeps at once.
- **A new size is drawn once it has stood for 150 ms**, the page scaling the canvas until then.
- **No step of a stage's making shares a task with another** — the files parsed, the context made, each texture handed
  to the graphics card, the shaders compiled, the first frame —, so a page's own motion goes on between them.
- **A stage makes no address for a file.** It is handed each by its address or as what the page holds of it already —
  a head's bytes; a painting's bytes, or the element the page shows it in, loaded as another site's — and reads bytes
  as bytes: a `blob:` address is read back by `fetch` or by an `<img>`, which a page whose policy names what it may
  connect to and show refuses. Bytes a `File` holds are named by it in what is said of them.
- **A picture a head's file holds is decoded from the file's bytes too**: both stages load a head by `loadedHead`,
  which has three.js's parser hand `createImageBitmap` the bytes. three.js's own way fetches a `blob:` address — the
  skin then drawn unpainted under such a policy, nothing thrown. Where three.js loads no bitmaps (Safari before 17)
  its own way stands, an `<img>`.
- **The three ways to a painting draw the same picture**: three.js's texture of an address, the page's element as it
  is, and a bitmap of bytes decoded with its first row at the bottom, its colours as stored.
- **Every texture is sampled at the card's most anisotropy**: a lip's edge turns away as the mouth opens, and a plain
  mipmap there blurs the dark mouth line into a thin outline.
- **A clip's sound element is its one clock**: a frame shows the track at `currentTime`. No timer counts beside it.
- **No module but the two stages names a stage's type**: the engine takes a `DrawnStage`, what it asks of one, and a
  portrait's files are a type of their own, so the declarations of every promised entry name nothing of three.js and
  an app in TypeScript needs no `@types/three`. `./player/portrait-stage` and `./morph/morphing-stage` do.
- `three` is `import()`ed by the layers above, never statically; no module here reads a browser API as it loads. The
  stage's chunk is some 155 kB gzipped.
- Everything the stage holds — geometries, materials, textures, skeletons, the WebGL context — is freed by `dispose()`;
  a lost context does not come back, so a new head gets a new canvas.
- Under reduced motion there is no idle motion and no frame between two changes; the mouth still speaks.
- Pure modules have suites beside them; the stage and the engine are the stories', on real WebGL. A suite stubbing
  three.js tests the stub.

## Design

- An orthographic stage in pixel space rather than a scene with a lens: the head was fitted to the picture under that
  projection, so any other moves its features off the painted ones.
- The picture drawn twice, as an `<img>` and as the stage's backdrop: the `<img>` is there before and without WebGL,
  the backdrop is what the skin's edge blends with inside the canvas.
- A track maker is a function, not a class or a registry: the page that has the sound says how its track is made, and
  the player depends on no way of making one.
