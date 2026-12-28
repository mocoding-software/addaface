# src/face

## Purpose

The addaface layer: a face made on addaface.com, on a page of any site, as a function (`createFace`) and an element
(`<add-a-face>`). It turns an account and a face's key into two addresses under the faces' base, reads them, hands them
to the generic head, and puts the link to the site under it. It draws nothing itself.

## Layout

| Symbol | File | Holds |
|---|---|---|
| `createFace`, `Face`, `FaceOptions`, `FaceSource`, `NamedFace`, `FaceAddresses` | `create-face.ts` | The face: a frame, a head inside it, the link under it; a named face located, awaited and read. |
| `AddAFace` | `add-a-face.ts` | `<add-a-face account face base \| head picture>`. |
| `FACES_BASE`, `baseOf` | `faces-base.ts` | `https://cdn.addaface.com/`, and the base a page names in its place. |
| `publicFile`, `FaceRefused`, `FaceRefusal` | `public-file.ts` | A file of a face's read, or why the face is not shown. |
| `nearViewport` | `near-viewport.ts` | The wait until an element is on the screen or 300px from it. |
| `createdWithLink` | `created-with-link.ts` | The link "Created with addaface.com", a pill legible over any picture. |

## Invariants

- **This is the one folder that names a host of the site's**: `https://cdn.addaface.com/` (`faces-base.ts`) and
  `https://addaface.com` (the link). `test/layers.test.ts` and `test/package.test.ts` hold it.
- **A named face is two files and nothing else**: `<base>accounts/<F>/<key>/picture.webp` and `…/head.glb`, asked for
  at once as the face nears the screen, with nobody's cookies. No settings file, no call to the site.
- **Its place is held at once and the link stands before either file is asked for**, so no picture is seen without it.
  The link is left out if and only if the tag's `account` proves the account (`src/account`).
- **Names are held to what a path takes before any request**: an account's folder or a key with a slash or a dot in it
  is refused as `not_found`, nothing asked.
- **`ready` rejects with a `FaceRefused`** whose `code` is `not_found` (a 404) or `unreachable` (anything else: a
  browser tells a page no more of a read it refused than of a network that is down). What was shown of the face is
  taken away; the link stays where it stands.
- **`base` replaces the site's base** — a local store, a test's: whole or relative to the page, with or without its
  closing slash.
- **A face named by `head` and `picture` is read at once and always shows the link**: what a tag pasted before this
  package says, and it keeps working.
- The bytes of a named face are given addresses on the page (`URL.createObjectURL`), each let go as the face is
  disposed of.
- **The link is not held by code.** The generic head shows the same two files without it. Known, and accepted: a proof
  once given stays valid after its plan lapses; anyone can rebuild a tag; over plain HTTP the link always shows; views
  are not counted.

## Design

- The script reads its files with `fetch` and gives them addresses, where an `<img>` would do for the picture: the
  head's stage reads the picture too, and a refusal is told by its status.
- The base is named in code, not found relative to the script: the script is served by a public npm CDN, the faces by
  the site's own.
