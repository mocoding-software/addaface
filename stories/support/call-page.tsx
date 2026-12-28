import { heardVoice } from "../../src/hearing.ts";
import { type FC, useRef } from "react";

import { BUTTON, headIn } from "./tag-page.tsx";

/** What a {@link CallPage} holds. */
export type CallPageProps = {
  /** The tag, as a page's author writes it. */
  tag: string;
  /** The sound the page plays itself, over and over, as a call's voice. */
  line: string;
  /** What the head is handed to follow: the element playing the sound, or a stream of it. */
  hands: "element" | "stream";
};

/** An element as a browser lets its sound be read. */
type Captured = HTMLAudioElement & { captureStream(): MediaStream; };

/**
 * A page of someone's own with a sound of its own: the tag, and a button that starts the sound in the page's element
 * and has the head follow it, heard as it plays.
 *
 * @param props - The tag, the sound and how it is handed over.
 * @returns The page.
 */
export const CallPage: FC<CallPageProps> = (props) => {
  const { tag, line, hands } = props;
  const page = useRef<HTMLDivElement>(null);
  const call = useRef<Captured>(null);
  const answer = async (): Promise<void> => {
    const sound = call.current as Captured;

    try {
      await sound.play();
      await headIn(page.current as HTMLElement).follow(hands === "element" ? sound : sound.captureStream(), heardVoice);
    } catch (error) {
      console.warn(error);
    }
  };

  return (
    <div ref={page} style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 12, font: "14px system-ui, sans-serif" }}>
      <div dangerouslySetInnerHTML={{ __html: tag }} />
      <audio ref={call} src={line} loop aria-label="The call" />
      <button type="button" style={BUTTON} onClick={() => void answer()}>Answer</button>
    </div>
  );
};
