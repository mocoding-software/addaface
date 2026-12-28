import { heardTrack } from "../../src/hearing.ts";
import { headPath, picturePath } from "../../src/account/public-paths.ts";
import type { MorphFace } from "../../src/morph/morph-face.ts";
import type { PortraitTrack } from "../../src/player/track.ts";

/** The faces the stories show, by their keys: two heads of one builder. */
export type FaceKey = "bear" | "otto";

/** Where the Storybook serves the faces' files, as the site's CDN does its own. */
export const BASE: string = "/fixtures/cdn/";

/** The fixtures' account: its public folder, and the secret the folder is named by. */
export const [FOLDER, SECRET] = ["UPt4C4A42vBOmuzR", "fixtures-secret-01"] as const;

/** What each picture shows. */
export const ALTS: Readonly<Record<FaceKey, string>> = {
  otto: "An ink drawing of a grey-haired man in a roll-neck sweater",
  bear: "A cartoon bear in a blue shirt",
};

/** Each face's line, a sound with no track beside it: its mouth is heard in it. */
export const LINES: Readonly<Record<FaceKey, string>> = { otto: "/fixtures/lines/otto.mp3", bear: "/fixtures/lines/bear.mp3" };

/** A moment of each line at which its mouth is open on a word, in seconds from its start. */
export const WORD_SECONDS: Readonly<Record<FaceKey, number>> = { otto: 0.8, bear: 1 };

/** A head that is not there, and a picture that is not either. */
export const MISSING = { head: `${BASE}missing/head.glb`, picture: `${BASE}missing/picture.webp` } as const;

/** How far a {@link JAW_TRACK} opens the jaw. */
export const JAW_OPEN = 0.8;

/**
 * A track a page hands over beside a sound, as a recorder writes one: the jaw open for three seconds, longer than
 * either line, and the fifth of a second of rest a recording ends with.
 */
export const JAW_TRACK: PortraitTrack = {
  fps: 60,
  names: ["jawOpen"],
  frames: [...Array.from({ length: 180 }, () => [JAW_OPEN]), ...Array.from({ length: 12 }, () => [0])],
};

/**
 * Answers where a face's two files are served.
 *
 * @param key - The face's key.
 * @returns Their addresses.
 */
export function filesOf(key: FaceKey): { readonly head: string; readonly picture: string } {
  return { head: `${BASE}${headPath(FOLDER, key)}`, picture: `${BASE}${picturePath(FOLDER, key)}` };
}

/**
 * Answers a face as a morphing portrait takes one.
 *
 * @param key - The face's key.
 * @param speaks - Whether it has its line to say.
 * @returns The face.
 */
export function morphFace(key: FaceKey, speaks: boolean = false): MorphFace {
  const { head, picture } = filesOf(key);

  return { head, painting: picture, alt: ALTS[key], ...(speaks ? { clip: { audio: LINES[key], track: heardTrack } } : {}) };
}

/** Otto, drawn, and the bear, rendered: the two faces the morphing stories show. */
export const CAST: readonly [MorphFace, MorphFace] = [morphFace("otto"), morphFace("bear")];

/** The two of them with a line each. */
export const SPEAKING_CAST: readonly [MorphFace, MorphFace] = [morphFace("otto", true), morphFace("bear", true)];
