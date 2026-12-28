import { heardTrack } from "../../src/hearing.ts";
import { type CSSProperties, type FC, useState } from "react";

import type { FaceWeights } from "../../src/player/face-weights.ts";
import type { PortraitClip } from "../../src/player/load-track.ts";
import { LivingPortrait } from "../../src/react/living-portrait.tsx";
import type { LivingPortraitHandle, PortraitVoice } from "../../src/react/use-living-portrait.ts";
import { ALTS, filesOf, JAW_TRACK, LINES } from "./fixtures.ts";
import { BUTTON } from "./tag-page.tsx";
import { useFace } from "./use-face.ts";

/** What a {@link PortraitHost} takes: what the portrait is asked for. */
export type PortraitHostProps = {
  /** Whether it has Otto's line to say; no button without one. */
  speaks?: boolean;
  /** Hands over a track beside the line, the jaw open throughout; the mouth is heard in the sound when not given. */
  tracked?: boolean;
  /** A head to show instead of his own. */
  head?: string;
  /** What the face holds while it does not speak. */
  weights?: FaceWeights;
  /** Stills the idle motion. */
  reducedMotion?: boolean;
  /** Has a sound of the page's own hold the jaw open, as a voice the portrait does not play itself. */
  voiced?: boolean;
  /** Puts the portrait to sleep. */
  asleep?: boolean;
};

/** What {@link HostPanel} takes: the portrait's handle, and whether it has something to say. */
type HostPanelProps = {
  handle: LivingPortraitHandle;
  speaks: boolean;
};

/** A column as wide as a face is shown on a page. */
export const COLUMN: CSSProperties = { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12, width: 320, font: "14px system-ui, sans-serif" };

/** A line of readings, small. */
export const READINGS: CSSProperties = { display: "flex", gap: 12, minHeight: 16, font: "12px ui-monospace, monospace", whiteSpace: "nowrap" };

/** The line with nothing recorded beside it, and with a track. */
const CLIPS: Readonly<Record<"heard" | "tracked", PortraitClip>> = { heard: { audio: LINES.otto, track: heardTrack }, tracked: { audio: LINES.otto, track: JAW_TRACK } };

/**
 * A sound of the page's own that never ends.
 *
 * @returns An open jaw.
 */
const OPEN_JAW: PortraitVoice = () => ({ jawOpen: 0.6 });

/**
 * Otto's portrait as a page drives it: under the picture a button that has it say its line and stops it, and what the
 * face shows now, for a play to read — Status (`data-status`), how many targets it answers to, and Face, whose
 * `data-face` is every weight.
 *
 * @param props - The clip, the head and the motion.
 * @returns The portrait, its button and the readings.
 */
export const PortraitHost: FC<PortraitHostProps> = (props) => {
  const { speaks = false, tracked = false, head, weights, reducedMotion, voiced = false, asleep } = props;
  const [handle, setHandle] = useState<LivingPortraitHandle | undefined>(undefined);
  const files = filesOf("otto");

  return (
    <div style={COLUMN}>
      <div style={{ width: "100%" }}>
        <LivingPortrait
          head={head ?? files.head}
          painting={files.picture}
          alt={ALTS.otto}
          clip={speaks ? CLIPS[tracked ? "tracked" : "heard"] : undefined}
          weights={weights}
          reducedMotion={reducedMotion}
          voice={voiced ? OPEN_JAW : undefined}
          asleep={asleep}
          onHandle={setHandle}
        />
      </div>
      {handle === undefined ? null : <HostPanel handle={handle} speaks={speaks} />}
    </div>
  );
};

/**
 * The button and the readings, once the portrait has handed over its handle.
 *
 * @param props - The handle, and whether there is a line.
 * @returns The panel.
 */
const HostPanel: FC<HostPanelProps> = (props) => {
  const { handle, speaks } = props;
  const face = useFace(handle);
  const shown = Object.entries(face).filter(([, weight]) => weight > 0.05).toSorted(([, left], [, right]) => right - left).slice(0, 3);

  return (
    <>
      {speaks ? <button type="button" style={BUTTON} onClick={() => (handle.speaking ? handle.stop() : void speak(handle))}>{handle.speaking ? "Stop" : "Say it"}</button> : null}
      <div style={READINGS}>
        <output aria-label="Status" data-status={handle.status}>{handle.failure === "" ? handle.status : handle.failure}</output>
        <output aria-label="Targets" data-count={handle.targets.length}>{`${String(handle.targets.length)} targets`}</output>
      </div>
      <output aria-label="Face" data-face={JSON.stringify(face)} style={READINGS}>{shown.map(([name, weight]) => `${name} ${weight.toFixed(2)}`).join(" · ")}</output>
    </>
  );
};

/**
 * Has a portrait speak, a refusal said in the console.
 *
 * @param handle - The portrait's handle, a morphing one's too.
 */
export async function speak(handle: { readonly speak: () => Promise<void> }): Promise<void> {
  try {
    await handle.speak();
  } catch (error) {
    console.warn(error);
  }
}
