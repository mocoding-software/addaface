import { loadTrack } from "../../src/player/load-track.ts";
import { PortraitEngine, type PortraitEngineOptions } from "../../src/player/portrait-engine.ts";
import { PortraitStage } from "../../src/player/portrait-stage.ts";
import type { PortraitTrack } from "../../src/player/track.ts";

/** What was asked of the stage, of the engine, and what the engine was handed. */
export type Drawn = {
  /** Every load of a stage: its canvas, its files and what stops it. */
  readonly loads: Array<Parameters<typeof PortraitStage.load>>;
  /** What the engine was asked, in order: `wake` and `dispose`; and `unload`, a stage freed that no engine was made of. */
  readonly asked: Array<string>;
  /** What the engine made last was handed. */
  readonly drawing: { options?: PortraitEngineOptions; };
};

/** What every sound is heard as: a jaw wide open. */
export const HEARD: PortraitTrack = { fps: 1, names: ["jawOpen"], frames: [[1], [1]] };

/**
 * Stands the stage, the engine and the hearing in, for a suite that mocks `portrait-stage.ts`, `portrait-engine.ts` and
 * `load-track.ts` with `vi.mock`, each export a `vi.fn()`. A suite calls it in `beforeEach`.
 *
 * @returns What each was asked, for the test to read.
 */
export function drawn(): Drawn {
  const loads: Array<Parameters<typeof PortraitStage.load>> = [];
  const asked: Array<string> = [];
  const drawing: { options?: PortraitEngineOptions; } = {};

  vi.mocked(PortraitStage.load).mockReset().mockImplementation(async (...loading) => {
    loads.push(loading);

    return await Promise.resolve({ targets: [], dispose: () => void asked.push("unload") } as unknown as PortraitStage);
  });
  vi.mocked(PortraitEngine).mockReset().mockImplementation(function engine(this: object, ...[, , options]: ConstructorParameters<typeof PortraitEngine>) {
    drawing.options = options;
    Object.assign(this, { wake: () => void asked.push("wake"), dispose: () => void asked.push("dispose"), face: () => ({ jawOpen: 0.4 }) });
  } as unknown as typeof PortraitEngine);
  vi.mocked(loadTrack).mockReset().mockResolvedValue(HEARD);

  return { loads, asked, drawing };
}

/**
 * Waits for what the page started and no test holds a promise of: a hearing, a read, a microtask queue.
 */
export async function settled(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
