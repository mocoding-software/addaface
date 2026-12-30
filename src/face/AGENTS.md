# src/face

## Purpose

The addaface layer: a face made on addaface.com, on a page of any site, as a function (`createFace`) and an element
(`<add-a-face>`). It turns an account and a face's key into two addresses under the faces' base, reads them, hands them
to the generic head, and puts the link to the site under it. It draws nothing itself.

## Layout

| Symbol | File | Holds |
|---|---|---|
| `createFace`, `Face`, `FaceOptions`, `FaceSource`, `NamedFace`, `FaceAddresses` | `create-face.ts` | The face: a frame, a head inside it, the link under it; a named face located, awaited, its head read. |
| `AddAFace` | `add-a-face.ts` | `<add-a-face account face base \| head picture>`. |
| `FACES_BASE`, `baseOf` | `faces-base.ts` | `https://cdn.addaface.com/`, and the base a page names in its place. |
| `publicFile`, `FaceRefused`, `FaceRefusal` | `public-file.ts` | A file of a face's read, its bytes named by its address, or why the face is not shown. |
| `nearViewport` | `near-viewport.ts` | The wait until an element is on the screen or 300px from it. |
| `createdWithLink` | `created-with-link.ts` | The link "Created with addaface.com", a pill legible over any picture. |

## Invariants

- **This is the one folder that names a host of the site's**: `https://cdn.addaface.com/` (`faces-base.ts`) and
  `https://addaface.com` (the link). `test/layers.test.ts` and `test/package.test.ts` hold it.
- **A named face is two files and nothing else**: `<base>accounts/<F>/<key>/picture.webp` and `…/head.glb`, asked for
  at once as the face nears the screen, once each: the head by `fetch`, with nobody's cookies, its bytes handed to the
  head as they are; the picture by the head's own `<img>`, as another site's. No settings file, no call to the site.
- **No address is made for a file** (`URL.createObjectURL`): a page whose policy names the faces' base under
  `connect-src` and `img-src` shows a named face, with no `blob:` beside it.
- **Its place is held at once and the link stands before either file is asked for**, so no picture is seen without it.
  The link is left out if and only if the tag's `account` proves the account (`src/account`).
- **Names are held to what a path takes before any request**: an account's folder or a key with a slash or a dot in it
  is refused as `not_found`, nothing asked.
- **`ready` rejects with a `FaceRefused`** whose `code` is `not_found` (a 404) or `unreachable` (anything else: a
  browser tells a page no more of a read it refused than of a network that is down). What was shown of the face is
  taken away; the link stays where it stands. The head's read says which; a picture the browser does not show is read
  then, for its status alone, and one that answers and is no picture is `unreachable`.
- **`base` replaces the site's base** — a local store, a test's: whole or relative to the page, with or without its
  closing slash.
- **A face named by `head` and `picture` is read at once and always shows the link**: what a tag pasted before this
  package says, and it keeps working.
- **The link is not held by code.** The generic head shows the same two files without it. Known, and accepted: a proof
  once given stays valid after its plan lapses; anyone can rebuild a tag; over plain HTTP the link always shows; views
  are not counted.

## Design

- The head is read with `fetch` and the picture by an `<img>`: a refusal is told by a status, which the head's read
  gives for a face that is not there, and the stage draws from the picture's element, so a second read of the picture
  would buy only the status of the rare face whose picture alone is missing — asked for then.
- The base is named in code, not found relative to the script: the script is served by a public npm CDN, the faces by
  the site's own.
