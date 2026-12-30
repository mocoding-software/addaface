# src/head

## Purpose

The generic head: a picture and the head built from it, by their two addresses, on a page of any site — as a function
(`createHead`) and as an element (`<talking-head>`). It names no host, shows no link and knows no account: what it shows
is what it is handed. The addaface layer and the built script stand on it.

## Layout

| Symbol | File | Holds |
|---|---|---|
| `createHead`, `awaitHead`, `Head`, `HeadFiles`, `HeadOptions`, `HeadSetting`, `AwaitedHead` | `create-head.ts` | The head on a page: the picture, the canvas over it, its sound; one whose addresses are on their way has its place held. |
| `HeadSound`, `ClipSound` | `head-sound.ts` | A clip said: its sound element, and the track its mouth follows — the caller's, or the one its maker makes of the sound. |
| `HeadVoice` | `head-voice.ts` | A voice followed: a function of the page's, or what a hearer hears in a stream or an element as it plays. It plays and stops no sound. |
| `HeadElement`, `SPEAKING_CHANGE`, `SETTING_ATTRIBUTES` | `head-element.ts` | What both elements are: a head in a shadow tree, made and freed with the element, its surface on the element. |
| `TalkingHead` | `talking-head.ts` | `<talking-head head picture alt asleep>`. |
| — | `element.ts` | The entry `./head/element`: defines `<talking-head>` once as it loads. |

## Invariants

- **It imports `player/` and nothing else of the package**, and names no host.
- **The picture shows at once and the head follows**: the stage and the engine are `import()`ed as the head is made,
  so a page's first chunk holds no three.js. A head that cannot be drawn leaves the picture; `ready` rejects.
- **The picture is asked for once, as another site's (`crossorigin="anonymous"`), and its one element is the stage's
  painting**: no second read, no address made. A host that answers no other site gets a plain second ask, and the
  picture shows alone: `ready` rejects naming it, the stage made meanwhile freed.
- **A head whose files are awaited (`awaitHead`) holds its place** by a drawing of nothing, 900 by 1200, shows the
  picture as its address arrives, and takes away what it showed if either rejects — its place still held, so what a
  layer above put under it stays where it stood. Its head arrives as an address or as bytes, handed on as they are.
  A picture the browser does not show takes the head away too: `ready` rejects with what the layer above says of it
  (`AwaitedHead.unseen`), asked only then, since an element tells a page nothing of why.
- **A clip always has a track**: the one `say` is handed — the clip's own, or a `TrackMaker`, which is handed the
  sound, its file or its address in full — else the maker the head was made with (`HeadSetting.track`), which for an
  element is the page's (`HeadElement.track`, read as `say` is called). With neither it is refused with a `TypeError`,
  nothing played. This folder imports no maker: `src/embed.ts` sets the hearing as the page's, `src/embed-light.ts`
  sets none.
- **A voice is followed the same way**: `follow` is handed a function, read as each frame is drawn, or a stream or
  an element and a `VoiceMaker` — the one handed, else the head's (`HeadSetting.hearer`), which for an element is the
  page's (`HeadElement.hearer`). A sound with no hearer is refused with a `TypeError`, the voice before still followed.
  This folder imports no hearer: `src/embed.ts` sets the hearing's.
- **A clip has the face while it sounds, then the voice, then what is held.** A hearing is closed as another voice
  takes its place, as `stop()` lets it go, and as the head is disposed — also one that is there only after.
- **While a voice is followed the engine draws on through its silence** (`listening`): nothing announces a voice's
  first sound, so under reduced motion too a frame reads it. `speaking` is true while a clip plays or the voice
  answers weights, and the page is told of a voice's turns as frames are drawn: none while asleep or off screen.
- **A sound stopped, or replaced, before it starts is what was asked of it**: `say` settles, and rejects for a browser
  that refuses it alone. `say` works before the head is drawn: the sound plays, the mouth follows once it can.
- **What is held is shown while nothing is said**; a clip moves the head instead for as long as it sounds.
- **An element's attributes that name the head, changed one after another, are one change**: a microtask later the
  element makes one head. An element only moved in the document keeps the head it had.
- **No member of an element carries the name of an attribute it follows**: Preact and React 19 set a property where
  the element has one by a prop's name, and the attribute is then never set. Both elements' suites render one so.
- `hold()` and `follow()` are the element's: a head not there yet takes what is held and followed once it is, and so
  does the next one; a head that cannot follow says so in the console and is shown all the same.
- Everything a head holds — the stage, the engine, the sound element, the frame — is freed by `dispose()`.
- `create-head.ts` and `head-sound.ts` read `document` and `window` as they are called, never as they load.

## Design

- The element's shadow tree holds the head, so a page's styles do not reach it and its styles do not leak.
- `awaitHead` is exported for the layer above, not from an entry: the generic surface is two addresses.
- The stage is handed the picture's element rather than its address: read again, the picture is a second request
  wherever the browser's cache does not answer it, and a layer that holds its bytes would have to make an address.
