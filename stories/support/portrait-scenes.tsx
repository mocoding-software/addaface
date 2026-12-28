import { type FC, useState } from "react";

import type { FaceWeights } from "../../src/player/face-weights.ts";
import { COLUMN, PortraitHost } from "./portrait-host.tsx";
import { BUTTON } from "./tag-page.tsx";

/** The faces the gallery holds, by the name on their button. */
export const FACES: Readonly<Record<string, FaceWeights>> = {
  jawOpen: { jawOpen: 1 },
  blink: { eyeBlinkLeft: 1, eyeBlinkRight: 1 },
  smile: { mouthSmileLeft: 1, mouthSmileRight: 1 },
  viseme_aa: { viseme_aa: 1 },
  viseme_O: { viseme_O: 1 },
  viseme_PP: { viseme_PP: 1 },
};

/**
 * The portrait and a button that puts it to sleep and wakes it: a sound of the page's own holds its jaw open all along.
 *
 * @returns The button and the portrait.
 */
export const SleepSwitch: FC = () => {
  const [asleep, setAsleep] = useState(false);

  return (
    <div style={COLUMN}>
      <button type="button" style={BUTTON} aria-pressed={asleep} onClick={() => setAsleep(!asleep)}>Asleep</button>
      <PortraitHost asleep={asleep} voiced />
    </div>
  );
};

/**
 * The portrait and a button per target, each held at its full weight while its button is pressed: what a head's targets
 * look like, one at a time.
 *
 * @returns The buttons and the portrait.
 */
export const TargetGallery: FC = () => {
  const [held, setHeld] = useState("");

  return (
    <div style={COLUMN}>
      <div role="group" aria-label="Held" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {Object.keys(FACES).map((name) => <button key={name} type="button" style={BUTTON} aria-pressed={held === name} onClick={() => setHeld(held === name ? "" : name)}>{name}</button>)}
      </div>
      <PortraitHost weights={FACES[held]} reducedMotion />
    </div>
  );
};
