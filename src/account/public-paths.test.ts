import { headPath, picturePath } from "./public-paths.ts";

describe("the public files' paths", () => {
  it("put a face's two files in the folder its key names, in its account's", () => {
    expect([picturePath("a1", "k1"), headPath("a1", "k1")]).to.eql(["accounts/a1/k1/picture.webp", "accounts/a1/k1/head.glb"]);
  });
});
