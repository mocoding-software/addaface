import { fetched, loadTrack } from "../player/load-track.ts";
import type { MorphFace } from "./morph-face.ts";
import type { PortraitAddresses, PortraitFiles } from "../player/portrait-files.ts";
import type { PortraitTrack } from "../player/track.ts";

/** A line as it was fetched: the sound under an address of its own, and how the mouth moves, where that is known. */
type FetchedLine = {
  readonly audio?: string;
  readonly track?: PortraitTrack;
};

/**
 * Fetches faces ahead of their turn, one after another, from the moment it is told to begin: a face's files and its
 * line, whose track is made ready too. Until then it fetches the first face's files, once asked for them, and nothing
 * else: another face's are held until the first face's line is there, the one a press waits for. What it fetched is
 * kept as bytes, a line's sound under an address of its own for the element that plays it, so a face is opened and a
 * line begun with no request, however the server has them cached.
 */
export class FacesAhead {
  protected readonly faces: ReadonlyArray<MorphFace>;
  protected readonly gone: AbortSignal;
  protected readonly opened: Map<string, Promise<PortraitFiles>> = new Map();
  protected readonly lines: Map<number, FetchedLine> = new Map();
  protected begun: boolean = false;
  protected released: boolean = false;
  protected release: () => void = () => undefined;
  protected readonly releasing: Promise<void> = new Promise((resolve) => {
    this.release = resolve;
  });

  /**
   * Fetches nothing yet.
   *
   * @param faces - The faces, in turn.
   * @param gone - Aborted once they are not wanted: what was fetched is let go of.
   */
  constructor(faces: ReadonlyArray<MorphFace>, gone: AbortSignal) {
    this.faces = faces;
    this.gone = gone;
    gone.addEventListener("abort", this.release);
  }

  /** Begins fetching every face and its line, in turn from the first; once begun, it goes on to the last. */
  begin(): void {
    if (this.begun) return;

    this.begun = true;
    void this.fetchAll();
  }

  /**
   * Answers a face's files as they were fetched; one that failed before is tried again. The first face's are fetched
   * as they are asked for, another's once it has begun and the first face's line is there.
   *
   * @param files - The files' addresses.
   * @returns The same files, as bytes named by their addresses.
   * @throws Rejects naming the file that cannot be loaded.
   */
  async files(files: PortraitAddresses): Promise<PortraitFiles> {
    if (!this.released && files.head !== this.faces[0]?.head) {
      await this.releasing;
      this.gone.throwIfAborted();
    }

    const opening = this.opened.get(files.head) ?? this.open(files);

    this.opened.set(files.head, opening);

    try {
      return await opening;
    } catch (error) {
      this.opened.delete(files.head);

      throw error;
    }
  }

  /**
   * Answers whether all there is to have of a face's line is there.
   *
   * @param index - The face's place.
   * @returns Whether it is; so it is for a face with no line, and for one whose track could not be had.
   */
  heard(index: number): boolean {
    return this.lines.has(index);
  }

  /**
   * Answers a face's sound as it was fetched.
   *
   * @param index - The face's place.
   * @returns Its address; none before it is there.
   */
  sound(index: number): string | undefined {
    return this.lines.get(index)?.audio;
  }

  /**
   * Answers how a face's mouth moves with its line.
   *
   * @param index - The face's place.
   * @returns The track; none before it is there.
   */
  track(index: number): PortraitTrack | undefined {
    return this.lines.get(index)?.track;
  }

  protected async fetchAll(): Promise<void> {
    for (const [index, face] of this.faces.entries()) {
      if (this.gone.aborted) return;

      await Promise.allSettled([this.files(face), this.listen(index, face)]);
      this.released = true;
      this.release();
    }
  }

  protected async open(files: PortraitAddresses): Promise<PortraitFiles> {
    const [head, painting] = await Promise.all([this.kept(files.head), this.kept(files.painting)]);

    return { head, painting };
  }

  protected async listen(index: number, face: MorphFace): Promise<void> {
    const { clip } = face;

    if (clip === undefined) {
      this.lines.set(index, {});

      return;
    }

    const line: { audio?: string; track?: PortraitTrack; } = {};

    try {
      const file = await this.kept(clip.audio);

      line.audio = this.addressed(file);
      line.track = await (typeof clip.track === "function" ? clip.track(file) : loadTrack(clip));
    } catch (error) {
      if (!this.gone.aborted) console.warn(`The mouth stays shut on ${clip.audio}.`, error);
    }

    this.lines.set(index, line);
  }

  protected async kept(url: string): Promise<File> {
    const response = await fetched(url, this.gone);
    const file = await response.blob();

    this.gone.throwIfAborted();

    return new File([file], url, { type: file.type });
  }

  protected addressed(file: Blob): string {
    const address = URL.createObjectURL(file);

    this.gone.addEventListener("abort", () => URL.revokeObjectURL(address));

    return address;
  }
}
