import type { LiveSound } from "../player/voice.ts";

/** An element as some browsers let its sound be read: a stream of what it plays. */
type CapturedElement = HTMLMediaElement & {
  readonly captureStream?: () => MediaStream;
  readonly mozCaptureStream?: () => MediaStream;
};

/** The elements whose sound goes through a context, each once: a browser makes one source an element, for good. */
const routed = new WeakMap<HTMLMediaElement, MediaElementAudioSourceNode>();

/**
 * Connects a sound as it plays to a node that hears it. A stream is connected as it is. An element is connected by
 * what it plays — the stream it was given, else one captured of it — and again each time it starts playing; where a
 * browser captures none, its sound is routed through the context, and on to the speakers.
 *
 * @param context - The context the node is in.
 * @param sound - The stream, or the element.
 * @param hearer - The node.
 * @returns What disconnects it.
 * @throws As the browser does for a stream with no sound in it.
 */
export function connectLive(context: AudioContext, sound: LiveSound, hearer: AudioNode): () => void {
  if (isStream(sound)) return connected(context.createMediaStreamSource(sound), hearer);

  const canCapture = isStream(sound.srcObject) || captureOf(sound) !== undefined;

  return canCapture ? connectPlayed(context, sound, hearer) : connected(routedSource(context, sound), hearer);
}

/**
 * Connects what an element plays, and what it plays next: read as it is connected and each time it starts playing. A
 * stream it was given is connected once for all its plays; a stream captured of it is captured anew each time, since
 * a browser lets one fall silent, with no word of it, once the element seeks, loops or is given another file.
 *
 * @param context - The context the node is in.
 * @param element - The element.
 * @param hearer - The node.
 * @returns What disconnects it, and stops following the element.
 */
function connectPlayed(context: AudioContext, element: HTMLMediaElement, hearer: AudioNode): () => void {
  let played: unknown = undefined;
  let disconnect: (() => void) | undefined = undefined;

  const follow = (): void => {
    const given = isStream(element.srcObject) ? element.srcObject : undefined;
    const stream = given ?? captureOf(element)?.call(element);

    if ((given !== undefined && given === played) || stream === undefined || stream.getAudioTracks().length === 0) return;

    disconnect?.();
    played = given;
    disconnect = connected(context.createMediaStreamSource(stream), hearer);
  };

  element.addEventListener("playing", follow);
  follow();

  return () => {
    element.removeEventListener("playing", follow);
    disconnect?.();
  };
}

function routedSource(context: AudioContext, element: HTMLMediaElement): MediaElementAudioSourceNode {
  const source = routed.get(element) ?? context.createMediaElementSource(element);

  if (!routed.has(element)) source.connect(context.destination);

  routed.set(element, source);

  return source;
}

function connected(source: AudioNode, hearer: AudioNode): () => void {
  source.connect(hearer);

  return () => source.disconnect(hearer);
}

function captureOf(element: CapturedElement): (() => MediaStream) | undefined {
  return element.captureStream ?? element.mozCaptureStream;
}

function isStream(sound: unknown): sound is MediaStream {
  return typeof sound === "object" && sound !== null && "getAudioTracks" in sound;
}
