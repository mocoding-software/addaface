# src/account

## Purpose

The account key and where a face's files are, stated once for the site's server and for a browser alike. It makes a
secret, names the folder a secret is of, writes and reads the `account` of a tag, and writes a face's two paths. It
fetches nothing and names no host.

## Layout

| Symbol | File | Holds |
|---|---|---|
| `newEmbedSecret`, `folderOf`, `tagAccount`, `readTagAccount`, `TagAccount` | `embed-key.ts` | The secret made, the folder it names, the `account` of a tag written and read. |
| `picturePath`, `headPath`, `ACCOUNTS`, `PATH_PART` | `public-paths.ts` | A face's two paths under a base, and what a folder or a key may be in one. |

## Invariants

- **The key**: an account's secret `S` is 12 random bytes in base64url, 16 characters; its public folder `F` is the
  first 12 bytes of the SHA-256 of `S`, written the same way. A tag names the account as `F`, or as `F.S`, which proves
  it: if and only if hashing what follows the dot gives what precedes it.
- A proof that cannot be checked — a browser with no `crypto.subtle`, a page over plain HTTP — is none: the folder is
  read all the same.
- The digest is the platform's own (`crypto.subtle`, in Node and in a browser); no other is shipped.
- A face is `accounts/<F>/<key>/picture.webp` and `accounts/<F>/<key>/head.glb`. No path holds an id of a row, a user's
  id, an address, a plan or the secret.
- A folder and a key are any words a path holds — letters, digits, `-` and `_` (`PATH_PART`): a release outlives the
  site's own way of making them.
- **These rules are a contract with every release ever published and with the site's stored files.** Changing how a
  folder is named, or a path, strands every face made before; it is a major version and a migration of the site's.
- Nothing here imports another folder: the site's server imports this entry in Node.

## Design

- The key is a secret and its digest, not a signature: a signature would hold the plan and a date and be some hundred
  characters in every tag, for a rule a page can go round either way.
- The `account` is one value, not two attributes: it is copied whole, and what hides the link is deleted by eye.
