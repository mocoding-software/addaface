import { useEffect, useState } from "react";

import type { FaceWeights } from "../../src/player/face-weights.ts";

/**
 * Reads what a portrait's face shows, frame after frame.
 *
 * @param handle - The portrait's handle; none until it hands one over.
 * @returns The face's weights.
 */
export function useFace(handle: { readonly face: () => FaceWeights } | undefined): FaceWeights {
  const [face, setFace] = useState<FaceWeights>({});

  useEffect(() => {
    let request = 0;

    const read = (): void => {
      setFace(handle?.face() ?? {});
      request = requestAnimationFrame(read);
    };

    read();

    return () => cancelAnimationFrame(request);
  }, [handle]);

  return face;
}
