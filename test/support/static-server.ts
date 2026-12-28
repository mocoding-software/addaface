import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, normalize } from "node:path";

/** A folder served on an origin of its own. */
export type StaticServer = {
  /** The origin, as `http://127.0.0.1:<port>`. */
  readonly origin: string;
  /** Every path asked of it, in order. */
  readonly asked: Array<string>;
  /** Stops it. */
  readonly close: () => Promise<void>;
};

/** What each kind of file is served as. */
const TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".bin": "application/octet-stream",
  ".glb": "model/gltf-binary",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
};

/**
 * Serves a folder to any origin, as a CDN does: what a page of another site reads its script and its files from.
 *
 * @param root - The folder.
 * @param pages - What is answered beside the folder's files, by path: a document, or a file of the path's own kind.
 * @returns The server, listening on a port of its own.
 */
export async function serveStatic(root: string, pages: Readonly<Record<string, string>> = {}): Promise<StaticServer> {
  const asked: Array<string> = [];
  const server: Server = createServer((request, response) => {
    const path = new URL(request.url ?? "/", "http://127.0.0.1").pathname;

    asked.push(path);
    void answer(root, pages, path).then(({ status, type, body }) => {
      response.writeHead(status, { "Content-Type": type, "Access-Control-Allow-Origin": "*" });
      response.end(body);
    });
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  return {
    origin: `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`,
    asked,
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => {
        server.close(resolve);
      });
    },
  };
}

async function answer(root: string, pages: Readonly<Record<string, string>>, path: string): Promise<{ status: number; type: string; body: Uint8Array | string; }> {
  const page = pages[path];

  if (page !== undefined) return { status: 200, type: TYPES[extname(path)] ?? TYPES[".html"] ?? "", body: page };

  try {
    return { status: 200, type: TYPES[extname(path)] ?? "application/octet-stream", body: await readFile(join(root, normalize(path))) };
  } catch {
    return { status: 404, type: "text/plain", body: "Not found" };
  }
}
