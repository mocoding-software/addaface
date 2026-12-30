# src/morph

## Purpose

One head that becomes others: several heads cut by the same builder played into one another on one canvas — the
shape, the skin and the picture around it — each saying its own line. This folder is the stage that morphs, the reel
that says which face is shown, the recital that says whose line is said, and the fetching of the faces ahead. It makes
no element and no component.

## Layout

| Symbol | File | Holds |
|---|---|---|
| `MorphingStage`, `StagedFace` | `morphing-stage.ts` | A `PortraitStage` whose head, texture and picture become another's; opens a face without a long task. Imports `three`. |
| `FaceReel`, `morphShare`, `ReelPace` | `face-reel.ts` | Which face is shown and how far it is on its way to the next, by the seconds it is handed; when the next is opened. |
| `Recital`, `RecitalVoice`, `RecitalReel`, `PATIENCE_SECONDS` | `recital.ts` | Whose line is said, awaited or over, and when the next face is turned to: pure, moved by the seconds it is handed and the end of each line. |
| `FacesAhead` | `faces-ahead.ts` | The faces' files and lines, fetched one face after another once told to begin and kept as bytes, each line's sound under an address of its own and its track made ready. |
| `HeadShape`, `blendInto`, `paintedPoints`, `areAlike` | `head-shape.ts` | What tells one head from another as numbers, blended one by one, and where two pictures show the same points. |
| `warpBetween` | `painting-warp.ts` | How one picture bends into another around the points they share. |
| `MorphFace` | `morph-face.ts` | One face: its head, its picture, what the picture shows, its line. |

## Invariants

- **Two heads blend number by number because one builder cuts them from one template**: triangles, texture
  coordinates, joints' weights, `_STAGE` and every morph target are the same bytes in every file; vertices, normals,
  joints, placement, texture and picture are what differ. A head of other counts, or a picture of other proportions,
  is refused.
- **At 0 and at 1 a morph is a face as the plain stage shows it**: the bent picture lies flat at either end and the
  head stands where its own file puts it. Between, the picture's features stay under the head's: a plain crossfade
  shows two heads of hair and two necks beside the one face.
- **One canvas and one context, and two faces' pictures at most**, some 28 MB of textures each: the next is opened once
  the last has settled, and the one left is freed there. Faces are morphed into in the order they are opened.
- **A face is opened while another speaks, so nothing of it takes long**: its pictures go to the graphics card in bands
  of 256 rows, one a frame. The longest task is some 7 ms, reading the head's file.
- **The reel counts the seconds of the frames drawn**, so off screen and in a hidden tab it does not turn.
- **Nothing but the first face is fetched until a page asks**, `cycle` aside. `speak()` begins the rest, each face's
  files and line ahead of the next's, the first face's line first.
- **Nothing turns and nothing is heard until a page asks.** A recital says the line of the face shown, morphs the
  moment it ends, says the next as the morph settles, and rests on the first after the last. `stop()` rests on the
  face shown, a morph under way finished first. A next face not there yet is awaited, one that cannot be had is passed
  over, and after `PATIENCE_SECONDS` the recital rests where it is.
- **One sound element says every line, and the press starts it**: Safari lets an element sound that a press once
  started, and no other. A press whose line cannot begin yet starts and pauses it (`RecitalVoice.unlock`).
- **Unseen, a recital holds its line**, and goes on from that word once its canvas is seen again.
- A morphing head's idle motion does not wait for silence: it blinks and glances as it speaks.
- It imports `player/` and nothing else of the package.
- The pure modules have suites beside them; `morphing-stage.ts` is the stories', on real WebGL.

## Design

- A morph is computed on the processor, 2 ms a frame for 17,667 vertices, and written into the buffers three.js draws
  from: a vertex shader of its own would need every attribute twice, bound anew for each face.
- The textures cross by the square roots of their light, near to how the eye spaces them: mixed as light, a drawing on
  white paper covers a dark photograph a quarter of the way in.
- The faces ahead are kept as bytes rather than left to the browser's cache: a server may forbid the cache. A stage
  and a track maker are handed the bytes, named by their address; a line's sound alone is given an object URL, since
  an element plays from an address and may ask for its bytes again, Safari's above all — the one `blob:` a morphing
  portrait asks a page's policy for (`media-src`).
