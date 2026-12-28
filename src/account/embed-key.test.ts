import { createHash } from "node:crypto";

import { folderOf, newEmbedSecret, readTagAccount, tagAccount } from "./embed-key.ts";

/** A secret, and the folder it names. */
const SECRET = "nVq3T-xw_0aBcD9e";
const FOLDER = createHash("sha256").update(SECRET).digest().subarray(0, 12).toString("base64url");

/** What the secret and the folder look like: 12 bytes, safe in a path and in a tag. */
const SHAPE = /^[\w-]{16}$/u;

/**
 * Reads a tag's `account` in a browser that lacks something.
 *
 * @param subtle - What stands for `crypto.subtle`.
 * @param value - The value.
 * @returns What it reads as.
 */
async function readWith(subtle: unknown, value: string): ReturnType<typeof readTagAccount> {
  Object.defineProperty(crypto, "subtle", { configurable: true, value: subtle });

  try {
    return await readTagAccount(value);
  } finally {
    Reflect.deleteProperty(crypto, "subtle");
  }
}

describe("newEmbedSecret", () => {
  it("makes a secret of 96 bits, safe in a tag, never one twice", () => {
    const secrets = Array.from({ length: 100 }, newEmbedSecret);

    expect(secrets.filter((secret) => !SHAPE.test(secret))).to.eql([]);
    expect(new Set(secrets).size).to.equal(100);
  });
});

describe("folderOf", () => {
  it("names a folder by the first 12 bytes of the secret's SHA-256, the same each time", async () => {
    expect([await folderOf(SECRET), await folderOf(SECRET)]).to.eql([FOLDER, FOLDER]);
    expect(FOLDER).to.match(SHAPE).and.not.equal(SECRET);
  });
});

describe("the account a tag names", () => {
  it("is read back as it was written: proven with the secret beside the folder, and not without", async () => {
    for (const secret of [SECRET, ...Array.from({ length: 50 }, newEmbedSecret)]) {
      const folder = await folderOf(secret);

      expect([await tagAccount(secret, false), await tagAccount(secret, true)]).to.eql([folder, `${folder}.${secret}`]);
      expect(await readTagAccount(await tagAccount(secret, false))).to.eql({ folder, proven: false });
      expect(await readTagAccount(await tagAccount(secret, true))).to.eql({ folder, proven: true });
    }
  });

  it("is proven by no other secret, its own cut short or added to among them, and its folder is read all the same", async () => {
    for (const proof of ["", newEmbedSecret(), FOLDER, SECRET.slice(1), `${SECRET}.`, `${SECRET}A`, ` ${SECRET}`, SECRET.toLowerCase()]) expect(await readTagAccount(`${FOLDER}.${proof}`), proof).to.eql({ folder: FOLDER, proven: false });
  });

  it("is read as far as a malformed value goes, and never proven", async () => {
    for (const [value, folder] of [["", ""], [".", ""], [`.${SECRET}`, ""], [SECRET, SECRET], [`${SECRET}.${FOLDER}`, SECRET], ["a/b", "a/b"]] as const) expect(await readTagAccount(value), value).to.eql({ folder, proven: false });
  });

  it("is not proven where the browser hashes nothing, as on a page served over plain HTTP, or fails to", async () => {
    for (const subtle of [undefined, { digest: async () => await Promise.reject(new Error("no")) }]) expect(await readWith(subtle, `${FOLDER}.${SECRET}`)).to.eql({ folder: FOLDER, proven: false });

    expect(await readTagAccount(`${FOLDER}.${SECRET}`)).to.eql({ folder: FOLDER, proven: true });
  });
});
