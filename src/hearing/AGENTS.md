# src/hearing

## Purpose

Hearing how a sound moves a mouth: for a clip with no recorded track, the visemes in its sound as frames a face
follows — a **track maker**, the strategy a page hands `say`, a clip or a head —; and for a sound the page plays
itself, the visemes in it as it plays — a **voice maker**, what it hands `follow`. It is the one folder that stands on
HeadAudio, an optional peer dependency. No other folder imports it: a page that needs neither never loads it.

## Layout

| Symbol | File | Holds |
|---|---|---|
| `trackFromSound` | `head-audio.ts` | A track from a clip's sound alone, by HeadAudio's classifier run over the decoded clip. |
| `heardVoice` | `heard-voice.ts` | A voice from a stream or an element as it plays, by HeadAudio's worklet node, in the page's one audio context. A `VoiceMaker`. |
| `connectLive` | `live-source.ts` | A stream, or what an element plays now and next, connected to a node that hears it. |
| `MODEL_URL` | `model.ts` | The model both hear by. |
| — | `headaudio.d.ts` | The parts of `@met4citizen/headaudio` read here, typed. |
| `heardTrack`, `MOST_ADDRESSES` | `heard-tracks.ts` | A sound heard once however often it is said on a page: by its file, or by its address, the 32 asked for last. A `TrackMaker`. |
| — | `track.ts`, `voice.ts` | The entries `./hearing/track` and `./hearing/voice`: a maker each, re-exported. |
| `visemeTrack`, `HeardViseme`, `VISEMES` | `viseme-track.ts` | The visemes heard, as frames: each held, raised and crossed as HeadAudio animates them. |

## Invariants

- **No folder imports this one**; of the entries, `src/hearing.ts` re-exports it, `track.ts` and `voice.ts` here a
  maker each, and `src/embed.ts` reaches it by `import()`, as the page's maker. **`track.ts` reaches no module that
  names the worklet**: a bundler ships a file named by `new URL` for every module it reads, used or not. `@met4citizen/headaudio` is imported here alone (`test/layers.test.ts`). The
  library is an optional peer: an app that imports `./hearing` installs it.
- **The entry is imported where there is no browser**, as every entry but the elements' is: HeadAudio's node, a class
  over `AudioWorkletNode`, is `import()`ed as a voice is heard, never as a module loads. `test/package.test.ts` has
  Node import the built entry.
- **`heardVoice` is a `VoiceMaker`** (`src/player/voice.ts`): its voice moves HeadAudio's weights on by the time since
  it was last read, so it needs no frame loop of its own, and answers none once every viseme is back at rest. `close`
  disconnects the sound and stops the node; the context stays, one for the page, its worklet registered once.
- **An element is connected by what it plays**: the stream it was given (`srcObject`), else one captured of it, read
  again each time it starts playing, so it is followed from before a call connects and through its next sound. A
  stream given is connected once; **a captured one is captured anew at every `playing`**: Chromium lets a capture fall
  silent, its track still live and no event sent, once the element seeks or loops. Where a
  browser captures none (Safari), the element is routed through the context and on to the speakers, once for good.
  Not verified: any of it outside Chromium.
- **The context is asked to run as a sound is followed**; a browser grants it after a press alone, and the mouth stays
  shut until it does. A call's remote stream sounds in Chrome's audio graph only while an element plays it too.
- **`heardTrack` is a `TrackMaker`** (`src/player/track.ts`): handed a sound's file or its address in full, it answers
  the track as the face is to follow it. A heard track is not taken to rest: its frames are visemes, at rest already.
- A hearing not over yet is shared, one that failed is heard again the next time, and a file is heard from its own
  bytes, no address made for it, so it is heard to its end whatever becomes of the address it is played from.
- **The model and the worklet are files of HeadAudio's package**, named by `new URL(…, import.meta.url)`: the build
  ships each beside the module that loads it — `dist/assets/` for the library, `dist/embed-files/` for `dist/embed.js`,
  whose hearing is files of its own with HeadAudio bundled in, fetched as the first clip with no track is said or the
  first sound followed. The worklet is HeadAudio's built `dist/headworklet.min.mjs`, whole in one file: its
  `modules/` are left to a consumer's bundler, which is why the build's externals name that folder alone.
- HeadAudio's `Processor`, the class its worklet runs, is run directly over the whole decoded clip — 22 ms for 5.6 s —:
  exact against the clip, no realtime `AudioContext`, no press needed before it. Its lag, 0.1 s, is taken out.
- The sound must be readable by the page: its own origin, or one that answers `Access-Control-Allow-Origin`.
- `viseme-track.ts` is pure and has its suite; `heard-voice.ts` and `live-source.ts` have suites over stand-ins for
  the node and the context, and with `head-audio.ts` are the stories' and the built script's, in a real browser.

## Design

- Hearing is a strategy composed in, not a part of the player: a face moved by a recorded track needs none of it. An
  app composes it by importing `./hearing`; a page by choosing `embed.js` over `embed-light.js`.
- Its visemes are coarser than a recorded track: one shape at a time, no jaw or brow of its own, no blink.
