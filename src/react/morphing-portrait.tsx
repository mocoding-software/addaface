import { type FC, useEffect, useRef } from "react";

import type { FaceWeights } from "../player/face-weights.ts";
import type { MorphFace } from "../morph/morph-face.ts";
import type { PortraitClip } from "../player/load-track.ts";
import type { LivingPortraitStatus } from "./use-living-portrait.ts";
import { filesOf, useMorphingPortrait } from "./use-morphing-portrait.ts";
import { CANVAS, FRAME, HIDDEN, PICTURE } from "./layout.ts";

/** A morphing portrait as its page drives it. */
export type MorphingPortraitHandle = {
  /** How far its first head is: the others follow once it is asked to speak, or, under `cycle`, as their turns come. */
  readonly status: LivingPortraitStatus;
  /** Which of the faces is shown, or is being morphed into. */
  readonly index: number;
  /** Whether the faces are saying their lines, from the press to the last one's end; under `cycle`, the clip. */
  readonly speaking: boolean;
  /**
   * Has the face shown say its line, become the next, which says its own, and so on through the last, which becomes the
   * first again and rests; under `cycle`, speaks the clip over and over. Call it inside a press. Rejects when the
   * browser refuses, or it is stopped before it starts.
   */
  readonly speak: () => Promise<void>;
  /** Falls silent at once and rests on the face shown. */
  readonly stop: () => void;
  /** Reads the weights the face shows now, the idle motion's among them. */
  readonly face: () => FaceWeights;
};

/** What a {@link MorphingPortrait} takes: its faces, what they say, and their pace. */
export type MorphingPortraitProps = {
  /** The faces, in turn, each with its own line; the first is in the server's markup. */
  readonly faces: ReadonlyArray<MorphFace>;
  /** Changes the faces by the clock, over and over, whatever is said; each stays until it has spoken when not given. */
  readonly cycle?: boolean;
  /** Under `cycle`, the one line said over and over while the faces change; their own lines are not said. */
  readonly clip?: PortraitClip;
  /** How many seconds a face stays under `cycle`, or one with nothing to say; 3.5 when not given. */
  readonly hold?: number;
  /** How many seconds a morph takes; 1.2 when not given. */
  readonly morph?: number;
  /** Cuts from face to face and stills the idle motion; read from `prefers-reduced-motion` when not given. */
  readonly reducedMotion?: boolean;
  /** The class of the portrait's own box, which carries no style of the component's: its width, its place. */
  readonly className?: string;
  /** Receives the portrait's handle whenever it changes: a page has it speak through it. */
  readonly onHandle?: (handle: MorphingPortraitHandle) => void;
};

/**
 * One talking head that becomes other faces: it rests on the first, alive, until it is asked to speak; then each face
 * says its line and morphs — its shape, its skin and the painting around it — into the next. Under `cycle` the faces
 * change by the clock instead. The first painting is on the page from the server's render on and its head follows; the
 * other faces and every line are fetched once it is asked to speak, none before. Its props are JSON and callbacks.
 *
 * @param props - The faces, what they say, the pace and the callbacks.
 * @returns The portrait.
 */
export const MorphingPortrait: FC<MorphingPortraitProps> = (props) => {
  const { faces, cycle = false, clip, hold = 3.5, morph = 1.2, reducedMotion, className, onHandle } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const sound = useRef<HTMLAudioElement>(null);
  const { handle, audio, onSound, onEnded } = useMorphingPortrait({ canvas, sound }, { faces, cycle, clip, hold, morph, reducedMotion });

  useEffect(() => {
    onHandle?.(handle);
  }, [handle, onHandle]);

  return (
    <div className={className}>
      <div style={FRAME}>
        <img src={faces[0]?.painting} alt={faces[handle.index]?.alt ?? ""} style={PICTURE} />
        <canvas key={`${cycle} ${filesOf(faces)}`} ref={canvas} aria-hidden="true" style={handle.status === "ready" ? CANVAS : HIDDEN} />
        {audio === undefined ? null : <audio key={cycle ? audio : "lines"} ref={sound} src={audio} preload={cycle ? "auto" : "none"} loop={cycle} onPlay={onSound} onPause={onSound} onEnded={onEnded} />}
      </div>
    </div>
  );
};
