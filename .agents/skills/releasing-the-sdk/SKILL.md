---
name: releasing-the-sdk
description: Release the addaface SDK — which version a change needs, what a version promises per entry, the tag that publishes, the Azure DevOps pipeline, npmjs, the jsDelivr and unpkg addresses and how long a range address is kept, what to do about a bad release. Use when asked to release, bump the version, change the pipeline or an address, or when a page still loads an old script.
---

# Releasing the SDK

A release is the package's version published to npmjs; jsDelivr and unpkg serve what npmjs holds. A person starts it
by pushing a tag. Never tag, push or publish unasked.

## Which version

| The change | Version |
|---|---|
| Removes or renames an export of `.`, `./element`, `./head`, `./head/element`, `./account`, `./react`, `./hearing`; an attribute, an event, an error `code`; changes what one does; changes the account key or a face's paths; drops a browser; raises the floor of `three`'s peer range | major |
| Adds an export, an attribute, an option; changes `./player/*` or `./morph/*` in any way | minor |
| Fixes behaviour to what was documented; a dependency's patch | patch |

A new major moves the docs' address (`@1` → `@2`) and leaves every page on the old one where it was: say so before
choosing it.

## Steps

1. `package.json`'s `version` raised, in the change it releases; `pnpm check` green.
2. The change merged to `main`.
3. A person pushes the tag `v<x.y.z>`, equal to the version.
4. Azure DevOps runs `azure-pipelines.yml` over the GitHub repository: every check, a step each — types, lint, the
   unit suites, the build, the built scripts, the stories, the coverage of both runs together —, then — the tag being the version
   — `npm publish` by the `Npm@1` task with the token of the service connection `public-npm`, then a request to
   jsDelivr to drop its copy of the range address.

## Addresses

| Address | Is | Changes |
|---|---|---|
| `https://cdn.jsdelivr.net/npm/addaface-sdk@1/dist/embed.js` | What the docs give | Within about a week of a release: jsDelivr and a browser each keep a range address for days; the purge shortens the first alone |
| `…/addaface-sdk@1.2.3/dist/embed.js` | One release, for a page that pins | Never |
| `…/addaface-sdk@1/dist/embed-light.js` | The same elements with no hearing in them, and three.js taken from the page's import map where it names it: for a page that hands every clip its track, or draws with three.js itself | As the first |
| `https://unpkg.com/addaface-sdk@1/dist/embed.js` | The same files, a second CDN | As unpkg resolves the range |
| `https://addaface.com/embed.js` | The site's one line importing the first | With it |

## Rules

- **A published version never changes**: the registry refuses it. A wrong release is followed by a patch; nothing is
  unpublished or turned back, and pages reach the patch within days, not minutes.
- **The script finds its chunks relative to itself and the faces at `https://cdn.addaface.com/`**: an address of the
  script may change with a CDN; the faces' base may not, since every release names it for good.
- **The licence is MIT and travels with every release**: `LICENSE` is in the package, and each built script opens
  with a line naming it and the code it bundles.

## Not verified

No run of the pipeline has passed yet, and none has published. It is definition 216 of the project `GitHub` of
`dev.azure.com/mocoding`, where the service connection `public-npm` is — the one the organisation's other packages
(`redux-automata`, `eslint-config-mocoding`) were published with, the last in 2022 — and is allowed to use that
connection at its first run. The connection's token cannot be read back and is not known to be alive: npmjs has since
retired tokens of its kind, so a new granular one of the npm account that owns the packages, valid 90 days at most,
may have to be pasted into the connection. The name `addaface-sdk` on npmjs was free on 2026-12-28 and is held by
nothing until the first release. Say so when asked whether a release works.
