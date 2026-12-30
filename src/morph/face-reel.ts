import type { PortraitAddresses } from "../player/portrait-files.ts";
import { eased } from "../player/pose-ease.ts";

/** How long a face is held, and how long it takes to become the next, in seconds: a morph of 0 is a cut. */
export type ReelPace = {
  /** How long it is held. */
  readonly hold: number;
  /** How long the morph takes. */
  readonly morph: number;
};

/** Where a reel's faces are shown: what a face is once opened is the stage's own. */
export type ReelStage<TFace> = {
  /** Readies a face, nothing of it shown yet. Rejects when it cannot be had. */
  readonly open: (files: PortraitAddresses, gone: AbortSignal) => Promise<TFace>;
  /** Shows the face on its way to an opened one, by the share of the way it has gone; at 1 it is that face. */
  readonly morph: (face: TFace, share: number) => void;
};

/** What a reel plays, and how. */
export type ReelOptions = {
  /** The faces, in turn and over again. */
  readonly faces: ReadonlyArray<PortraitAddresses>;
  /** Reads its pace as it is now. */
  readonly pace: () => ReelPace;
  /** Told the face shown, by its place, as the morph to it begins. */
  readonly onTurn: (index: number) => void;
  /** Aborted once the reel is over. */
  readonly gone: AbortSignal;
};

/**
 * Answers how far a face is on its way to the next.
 *
 * @param seconds - How long ago it settled.
 * @param pace - How long it is held and how long the morph takes.
 * @returns 0 while it is held, 1 once it is the next, slow to leave and slow to arrive between.
 */
export function morphShare(seconds: number, pace: ReelPace): number {
  const { hold, morph } = pace;

  if (seconds < hold) return 0;

  return morph <= 0 ? 1 : eased((seconds - hold) / morph);
}

/**
 * Plays faces one after another on one stage: each is held, then becomes the next. The next is opened as the last one
 * settles, so two are held at most; a face not there in time is waited for, and one that cannot be had is passed over.
 * It keeps no clock: it moves by the seconds it is handed, so a stage nobody sees neither turns nor loads.
 */
export class FaceReel<TFace> {
  protected readonly stage: ReelStage<TFace>;
  protected readonly options: ReelOptions;
  protected at: number = 0;
  protected over: boolean = false;
  protected seconds: number = 0;
  protected next: { readonly index: number; readonly face: TFace; } | undefined = undefined;

  /**
   * Starts at the first face, which the stage shows already, and opens the second.
   *
   * @param stage - Where the faces are shown.
   * @param options - The faces and the pace.
   */
  constructor(stage: ReelStage<TFace>, options: ReelOptions) {
    this.stage = stage;
    this.options = options;
    void this.prepare();
  }

  /**
   * Tells which face is shown, or is being morphed into.
   *
   * @returns Its place.
   */
  get index(): number {
    return this.at;
  }

  /**
   * Tells whether the face shown stands as itself.
   *
   * @returns Whether no morph is under way.
   */
  get settled(): boolean {
    return this.next?.index !== this.at;
  }

  /**
   * Tells whether the face shown is the last there will be.
   *
   * @returns Whether every other one was tried and none could be had.
   */
  get alone(): boolean {
    return this.over;
  }

  /**
   * Moves on.
   *
   * @param seconds - How long passed.
   */
  step(seconds: number): void {
    const { pace, onTurn } = this.options;

    this.seconds += seconds;

    if (this.next === undefined) {
      this.seconds = Math.min(this.seconds, pace().hold);

      return;
    }

    const { index, face } = this.next;
    const share = morphShare(this.seconds, pace());

    if (share === 0) return;

    this.stage.morph(face, share);

    if (index !== this.at) {
      this.at = index;
      onTurn(index);
    }

    if (share < 1) return;

    this.next = undefined;
    this.seconds = 0;
    void this.prepare();
  }

  protected async prepare(): Promise<void> {
    const { faces, gone } = this.options;

    for (let ahead = 1; ahead < faces.length && !gone.aborted; ahead++) {
      const index = (this.at + ahead) % faces.length;
      const face = await this.opened(faces[index]);

      if (face === undefined) continue;

      this.next = { index, face };

      return;
    }

    this.over = true;
  }

  protected async opened(files: PortraitAddresses): Promise<TFace | undefined> {
    const { gone } = this.options;

    try {
      return await this.stage.open(files, gone);
    } catch (error) {
      if (!gone.aborted) console.warn(`A face is passed over: ${files.head}`, error);

      return undefined;
    }
  }
}
