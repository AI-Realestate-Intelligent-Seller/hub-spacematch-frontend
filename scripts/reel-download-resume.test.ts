import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchVideoFile, type VideoTransfer } from "../src/lib/saveVideo";

const data = new TextEncoder().encode("abcdefghij");

for (const responseMode of ["range", "range without exposed headers", "full file"] as const) {
  test(`continues an interrupted video download with a ${responseMode} response`, async () => {
    const originalFetch = globalThis.fetch;
    const transfer: VideoTransfer = { chunks: [], received: 0, total: data.byteLength };
    const progress: number[] = [];
    const track = (percent: number) => progress.push(percent);
    try {
      globalThis.fetch = async () => {
        let sent = false;
        return new Response(new ReadableStream<Uint8Array>({
          pull(controller) {
            if (!sent) {
              sent = true;
              controller.enqueue(data.slice(0, 5));
            } else controller.error(new Error("Connection interrupted"));
          },
        }), { headers: { "Content-Length": "10" } });
      };
      await assert.rejects(fetchVideoFile("https://example.test/first", "reel.mp4", track, transfer), /Connection interrupted/);
      assert.equal(transfer.received, 5);
      globalThis.fetch = async (_input, init) => {
        assert.equal(new Headers(init?.headers).get("Range"), "bytes=5-");
        if (responseMode === "full file") return new Response(data, { headers: { "Content-Length": "10" } });
        const headers = new Headers({ "Content-Length": "5" });
        if (responseMode === "range") headers.set("Content-Range", "bytes 5-9/10");
        return new Response(data.slice(5), { status: 206, headers });
      };
      const file = await fetchVideoFile("https://example.test/refreshed", "reel.mp4", track, transfer);
      assert.equal(await file.text(), "abcdefghij");
      assert.deepEqual(progress, [50, 99]);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
}
