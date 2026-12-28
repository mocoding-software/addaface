import { heardTrack } from "../../src/hearing.ts";
import { type FC, useState } from "react";

import type { MorphFace } from "../../src/morph/morph-face.ts";
import { MorphingPortrait, type MorphingPortraitHandle } from "../../src/react/morphing-portrait.tsx";
import { CAST, LINES } from "./fixtures.ts";
import { COLUMN, READINGS, speak } from "./portrait-host.tsx";
import { BUTTON } from "./tag-page.tsx";
import { useFace } from "./use-face.ts";

/** What a {@link MorphHost} takes: what the portrait is asked for. */
export type MorphHostProps = {
  /** The faces; Otto and the bear when not given. */
  faces?: ReadonlyArray<MorphFace>;
  /** Changes the faces by the clock. */
  cycle?: boolean;
  /** Whether Otto's line is the one clip said over and over under `cycle`. */
  speaks?: boolean;
  /** How many seconds a face is held. */
  hold?: number;
  /** How many seconds a morph takes. */
  morph?: number;
  /** Cuts from face to face. */
  reducedMotion?: boolean;
};

/**
 * A morphing portrait as a page drives it: where there is something to say, a button having it speak and stopping it,
 * and for a play to read, how far the portrait is — Status, whose `data-status` it is —, the faces it has shown, Faces,
 * whose `data-turns` lists them by their places, and Face, whose `data-face` is every weight.
 *
 * @param props - The faces, the clip and the pace.
 * @returns The portrait, its button and the readings.
 */
export const MorphHost: FC<MorphHostProps> = (props) => {
  const { faces = CAST, cycle, speaks = false, hold, morph, reducedMotion } = props;
  const [handle, setHandle] = useState<MorphingPortraitHandle | undefined>(undefined);
  const [turns, setTurns] = useState<ReadonlyArray<number>>([]);
  const face = useFace(handle);
  const { status = "loading", index = 0, speaking = false } = handle ?? {};
  const hasLine = speaks || faces.some(({ clip }) => clip !== undefined);

  if (index !== turns.at(-1)) setTurns([...turns, index]);

  return (
    <div style={COLUMN}>
      <div style={{ width: "100%" }}>
        <MorphingPortrait faces={faces} cycle={cycle} clip={speaks ? { audio: LINES.otto, track: heardTrack } : undefined} hold={hold} morph={morph} reducedMotion={reducedMotion} onHandle={setHandle} />
      </div>
      {!hasLine || handle === undefined ? null : <button type="button" style={BUTTON} onClick={() => (speaking ? handle.stop() : void speak(handle))}>{speaking ? "Stop" : "Say it"}</button>}
      <div style={READINGS}>
        <output aria-label="Status" data-status={status}>{status}</output>
        <output aria-label="Faces" data-turns={turns.join(" ")}>{`face ${String(index + 1)} of ${String(faces.length)}`}</output>
        <output aria-label="Face" data-face={JSON.stringify(face)} />
      </div>
    </div>
  );
};
