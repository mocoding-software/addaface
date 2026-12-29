import { type FC, useEffect, useRef } from "react";

import { type LivingPortraitHandle, useLivingPortrait, type UseLivingPortraitOptions } from "./use-living-portrait.ts";
import { CANVAS, FRAME, HIDDEN, PICTURE } from "./layout.ts";

/** What a {@link LivingPortrait} takes: its files, what it says, and how it is shown. */
export type LivingPortraitProps = UseLivingPortraitOptions & {
  /** What the painting shows, for a reader who does not see it. */
  readonly alt: string;
  /** Receives the portrait's handle whenever it changes: a page speaks the clip through it. */
  readonly onHandle?: (handle: LivingPortraitHandle) => void;
  /** The class of the portrait's own box, which carries no style of the component's: its width, its place. */
  readonly className?: string;
};

/**
 * A painting that speaks: a head cut from it, drawn exactly over the painted face, blinks and glances at rest, moves
 * with a clip once the page asks for it and stands still while it is asleep. The painting itself is on the page from
 * the server's render on, so nothing flashes while the head loads, and a head that fails to load leaves the painting.
 * Its props are JSON and callbacks.
 *
 * @param props - The head, the painting, the clip and the callbacks.
 * @returns The portrait.
 */
export const LivingPortrait: FC<LivingPortraitProps> = (props) => {
  const { alt, onHandle, className, ...portrait } = props;
  const { head, painting, clip } = portrait;
  const canvas = useRef<HTMLCanvasElement>(null);
  const sound = useRef<HTMLAudioElement>(null);
  const { handle, onSound } = useLivingPortrait({ canvas, sound }, portrait);

  useEffect(() => {
    onHandle?.(handle);
  }, [handle, onHandle]);

  return (
    <div className={className}>
      <div style={FRAME}>
        <img src={painting} alt={alt} style={PICTURE} />
        <canvas key={`${head} ${painting}`} ref={canvas} aria-hidden="true" style={handle.status === "ready" ? CANVAS : HIDDEN} />
        {clip === undefined ? null : <audio key={clip.audio} ref={sound} src={clip.audio} preload="auto" onPlay={onSound} onPause={onSound} onEnded={onSound} />}
      </div>
    </div>
  );
};
