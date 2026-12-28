/** How far a face goes to each of its morph targets, 0 to 1 by the target's name; a name left out is at rest. */
export type FaceWeights = Readonly<Record<string, number>>;

/**
 * Lays one set of weights over another: a target both name goes as far as the two together, 1 at most.
 *
 * @param base - The weights underneath — what the speech asks.
 * @param over - The weights over them — what the idle motion adds.
 * @returns The weights together.
 */
export function layerWeights(base: FaceWeights, over: FaceWeights): FaceWeights {
  const names = new Set([
    ...Object.keys(base),
    ...Object.keys(over),
  ]);

  return Object.fromEntries([...names].map((name) => [name, Math.min(1, (base[name] ?? 0) + (over[name] ?? 0))]));
}
