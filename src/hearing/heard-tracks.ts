import type { PortraitTrack } from "../player/track.ts";
import { trackFromSound } from "./head-audio.ts";

/** How many sounds are kept by their addresses. */
export const MOST_ADDRESSES = 32;

/** What was heard in the files said on this page, for as long as the page holds each. */
const byFile = new WeakMap<Blob, Promise<PortraitTrack>>();

/** What was heard at the addresses said on this page, the one asked for longest ago first. */
const byAddress = new Map<string, Promise<PortraitTrack>>();

/**
 * Hears how a sound moves a mouth, once however often it is said on the page, a hearing not over yet shared: by its
 * file, or by its address in full, the {@link MOST_ADDRESSES} asked for last. One that could not be heard is heard
 * again the next time.
 *
 * @param sound - The sound's file, or its address.
 * @returns Its track.
 * @throws Rejects when the sound cannot be had.
 */
export async function heardTrack(sound: Blob | string): Promise<PortraitTrack> {
  const hearing = kept(sound) ?? hear(sound);

  if (typeof sound === "string") keepLast(sound, hearing);
  else byFile.set(sound, hearing);

  try {
    return await hearing;
  } catch (error) {
    if (kept(sound) === hearing) forget(sound);

    throw error;
  }
}

function kept(sound: Blob | string): Promise<PortraitTrack> | undefined {
  return typeof sound === "string" ? byAddress.get(sound) : byFile.get(sound);
}

function forget(sound: Blob | string): void {
  if (typeof sound === "string") byAddress.delete(sound);
  else byFile.delete(sound);
}

function keepLast(address: string, hearing: Promise<PortraitTrack>): void {
  byAddress.delete(address);
  byAddress.set(address, hearing);

  const [oldest] = byAddress.keys();

  if (oldest !== undefined && byAddress.size > MOST_ADDRESSES) byAddress.delete(oldest);
}

/**
 * Hears a sound. A file is read from an address of the hearing's own, so it is heard to its end whatever becomes of the
 * one it is played from.
 *
 * @param sound - The sound's file, or its address.
 * @returns Its track.
 * @throws Rejects when the sound cannot be had.
 */
async function hear(sound: Blob | string): Promise<PortraitTrack> {
  const address = typeof sound === "string" ? sound : URL.createObjectURL(sound);

  try {
    return await trackFromSound(address);
  } finally {
    if (typeof sound !== "string") URL.revokeObjectURL(address);
  }
}
