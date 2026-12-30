---
name: verifying-changes
description: Prove a change to the addaface SDK by running its checks — pnpm check, what each run proves, one suite or one story, the coverage floor, the built-script check on another origin, reading a failure. Use when finishing any change here, when a check or the pipeline fails, or when a story is flaky.
---

# Verifying a change

Passing checks are the definition of done. Run `pnpm check` before saying a change works; say what failed, with the
output, if it does not.

| Command | Proves | Needs |
|---|---|---|
| `pnpm typecheck` | Every file of `src`, `test`, `stories`, `scripts` is typed | — |
| `pnpm lint` | oxlint's correctness and suspicious rules, no import cycle | — |
| `pnpm test` | `unit` and `stories` together, with one coverage of `src/`: 80% of lines, functions, branches, statements | Chromium (`pnpm exec playwright install chromium`) |
| `pnpm build` | `dist/`: the library module by module, `embed.js` and `embed-files/`, the declarations | — |
| `pnpm test:package` | What the build wrote: every export's file, the hosts the built files name, and `embed.js` loaded by a page of another origin — both tags drawn, the link shown and hidden, a missing face refused, a line said by a track heard in it, a sound in an element followed as it plays, every chunk from beside the script, a head and a face named by its account drawn and a line heard under a content security policy naming the script's origin and the files' alone, and `embed-light.js` refusing a line with no track and a stream with no hearer, loading nothing of the hearing, and drawing with the three.js a page's import map names — the one built against, and the oldest of the peer range — or its own where the page's is older | a build, Chromium |
| `pnpm check` | All of the above, in that order | — |
| `pnpm ci:unit`, `pnpm ci:stories`, `pnpm ci:coverage` | What the pipeline runs in the place of `pnpm test`, a step each: the two runs apart, each writing a report to `.vitest-reports/`, then the two merged into one coverage held to the floor and `test-report/junit.xml` | Chromium for the second |

## One at a time

```bash
pnpm exec vitest run --project unit src/player/track.test.ts          # one suite
pnpm exec vitest run --project unit -t "rests on the first"           # by a test's name
pnpm exec vitest run --project stories stories/talking-head.stories.tsx  # one file of stories
pnpm exec vitest --project unit src/morph                              # watch a folder
pnpm storybook                                                         # look at the stories, port 6016
pnpm example                                                           # the built script on a page; build first
```

## Reading a failure

- **A suite passes here and fails in the pipeline**: reproduce it before guessing, in a container as slow and as
  deaf as the pipeline's machine — two cores, no sound device:
  `docker run -d --name ci --cpus=2 -v "$PWD":/host:ro mcr.microsoft.com/playwright:v1.63.0-noble sleep infinity`,
  then copy the repository in without `node_modules`, `pnpm install --frozen-lockfile` and run the step.
- **A sound test waits forever there**: a clip of two seconds is over before its track is heard and a frame drawn.
  Have the clip loop, or hold it (`playbackRate = 0`), and wait for the mouth with `waitForFunction`, never for a
  fixed time. `test/support/static-server.ts` answers no byte ranges, so a sound served by it cannot be sought.
- **A story passes here and times out in the pipeline**: its machine draws in software on two cores, some seven times
  slower. Wait for what the story needs with `waitFor` and one of the stories' budgets (`HEAD_LOADS_MS`,
  `MOUTH_HEARD_MS`, `TURNS_MS`) — never for a count of frames or a fixed time — and read nothing right after a wait
  that another frame may have changed: `speaking` of a voice followed falls between two words.
- **`test/layers.test.ts` fails**: an import crosses a layer, a host is named outside `src/face/`, or `three` is
  imported statically. The fix is where the code lives, not the rule (root `AGENTS.md`, *The layers*).
- **The build fails with `MISSING_EXPORT … embed-light-three.ts`**: a stage imports a name of three.js the light
  script does not hand it. Add the name to `src/embed-light-three-own.ts` and to `src/embed-light-three.ts`.
- **Coverage is under the floor**: the report is `coverage/index.html`. A pure module gets a suite beside it; the
  stage, the engine, `hearing/head-audio.ts`, `morphing-stage.ts` and the React hooks are covered by stories alone;
  the `src/embed*.ts` modules are outside the coverage, proven by `test:package`.
- **`test:package` fails on a host**: a built file names a host of the site's outside the addaface layer.
- **`test:package` fails on a chunk's address**: something is addressed otherwise than relative to the module that
  loads it — a `new URL(…, import.meta.url)` is the way.
- **A story fails alone or only sometimes**: it waited for time instead of a state. Wait for `ready` or the handle's
  `status`; end a line by the sound element's `ended`, not by its length (skill `writing-tests-and-stories`).
- **Types fail in `dist/`-facing code only at build**: an export lacks an explicit type (`isolatedDeclarations`).

## What no check covers

Say so when a change touches one: Safari and Firefox (the stories run in Chromium alone); a phone's graphics card;
the pipeline itself and a publish, which only a tag in Azure DevOps runs; `https://cdn.addaface.com/` answering.
