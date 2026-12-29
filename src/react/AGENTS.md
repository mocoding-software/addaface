# src/react

## Purpose

The React binding: `LivingPortrait`, a painting that speaks, and `MorphingPortrait`, one head that becomes others, each
with the hook that drives it. A component renders the painting in the server's markup, loads the stage after mount and
hands its page a handle. It knows no account and shows no link; it draws no button.

## Layout

| Symbol | File | Holds |
|---|---|---|
| `LivingPortrait`, `LivingPortraitProps` | `living-portrait.tsx` | The painting, the canvas over it and the clip's `<audio>`. |
| `useLivingPortrait`, `LivingPortraitHandle`, `LivingPortraitStatus`, `UseLivingPortraitOptions` | `use-living-portrait.ts` | The hook: the stage loaded in a mount effect, the clip's track readied, the handle a page drives. |
| `MorphingPortrait`, `MorphingPortraitProps`, `MorphingPortraitHandle` | `morphing-portrait.tsx` | The first painting, one canvas over it and one `<audio>`. |
| `useMorphingPortrait`, `filesOf` | `use-morphing-portrait.ts` | The engine over a morphing stage and a reel, moved on by the lines the faces say or, under `cycle`, the clock. |
| `FRAME`, `PICTURE`, `CANVAS`, `HIDDEN` | `layout.ts` | The components' layout as inline styles. |

## Invariants

- **`react` is the consumer's**: an optional peer dependency, imported here and in `src/react.ts` alone.
- **It imports `player/` and `morph/` and nothing else of the package**: not the generic head, which makes its own
  elements, where a component's are the renderer's.
- **The painting is in the server's markup**, so nothing flashes; the stage is `import()`ed from an effect, so a page's
  first chunk holds no three.js. A head that fails leaves the painting, `status` `failed`.
- **Layout is inline** (`layout.ts`), on what is within the portrait's own box: the package ships no stylesheet, and
  an inline style beats a class. The box itself carries the page's `className` and no style, so a class sets its
  width and its place; the painting's frame, which the canvas is laid over, is the one element in it.
- **A new head gets a new `<canvas>`** (its `key` is the files): a WebGL context given up does not come back.
- **`speak()` is called inside a press**; one sound element says every line of a morphing portrait, so that press is
  the only one a browser asks for, Safari included.
- The hooks read refs and keep manual memoization on purpose; the linter's React Compiler rules are off for them
  (`.oxlintrc.json`).
- The components are proven by the stories (`stories/living-portrait.stories.tsx`, `morphing-portrait.stories.tsx`) on
  real WebGL, and by the suites here for their server markup.

## Design

- The hooks are built on the player, not on `createHead`: a component's elements are in the renderer's tree and in the
  server's markup, which an imperative head cannot be.
