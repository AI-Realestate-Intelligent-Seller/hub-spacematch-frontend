// Save a video to the device (Michael 2026-11-12: "on apple phones it does not show download").
// iPhone's built-in player has no Download item, and a plain link just plays the file. So:
//   phones  → fetch the file, then the share sheet ("Save Video" on iPhone, save to device on Android)
//   desktop → a normal file download
// iPhone only opens the share sheet straight from a tap. A slow download uses that tap up, so the
// caller keeps the file and asks for one more tap ("needs-tap"); that second tap always works.
import { useCallback, useEffect, useRef, useState } from "react";

export type SaveResult = "shared" | "downloaded" | "cancelled" | "needs-tap";
export type SaveState = "idle" | "loading" | "paused" | "ready" | "saved";

const isPhone = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

export const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const videoFileName = (...parts: (string | undefined)[]) =>
  `${parts.filter(Boolean).join(" - ").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90) || "video"}.mp4`;

export type VideoTransfer = { chunks: BlobPart[]; received: number; total?: number };

export async function fetchVideoFile(
  url: string, name: string, onProgress?: (pct: number) => void,
  transfer: VideoTransfer = { chunks: [], received: 0 },
  signal?: AbortSignal,
): Promise<File> {
  const offset = transfer.received;
  const idle = new AbortController();
  const activeSignal = signal ? AbortSignal.any([signal, idle.signal]) : idle.signal;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const resetTimeout = () => {
    clearTimeout(timer);
    timer = setTimeout(() => idle.abort(new Error("Video download stalled.")), 25_000);
  };
  resetTimeout();
  try {
    const res = await fetch(url, { signal: activeSignal, headers: offset ? { Range: `bytes=${offset}-` } : undefined });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const length = Number(res.headers.get("content-length")) || undefined;
    const range = res.headers.get("content-range");
    const partial = res.status === 206;
    if (partial) {
      const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(range ?? "");
      if (match) {
        if (Number(match[1]) !== offset || Number(match[2]) < offset || (transfer.total && Number(match[3]) !== transfer.total)) {
          await res.body?.cancel();
          throw new Error("Video download returned an unexpected byte range.");
        }
        transfer.total = Number(match[3]);
      } else if (!transfer.total || length !== transfer.total - offset) {
        await res.body?.cancel();
        throw new Error("Video download could not verify the remaining bytes.");
      }
    } else if (length) {
      if (transfer.total && transfer.total !== length) {
        await res.body?.cancel();
        throw new Error("The video size changed during download.");
      }
      transfer.total = length;
    }

    // Some storage endpoints ignore Range. Reuse the prefix already held in memory
    // and skip those bytes in the full response before appending any new data.
    let skip = partial ? 0 : offset;
    const append = (bytes: Uint8Array<ArrayBuffer>) => {
      const skipped = Math.min(skip, bytes.byteLength);
      skip -= skipped;
      const chunk = bytes.subarray(skipped);
      if (!chunk.byteLength) return;
      if (transfer.total && transfer.received + chunk.byteLength > transfer.total) throw new Error("Video download exceeded its expected size.");
      transfer.chunks.push(chunk);
      transfer.received += chunk.byteLength;
      if (transfer.total) onProgress?.(Math.min(99, Math.floor(transfer.received / transfer.total * 100)));
    };

    if (res.body) {
      const reader = res.body.getReader();
      try {
        for (;;) {
          resetTimeout();
          const { done, value } = await reader.read();
          if (done) break;
          append(value);
        }
      } catch (error) {
        await reader.cancel().catch(() => {});
        throw error;
      } finally {
        reader.releaseLock();
      }
    } else {
      append(new Uint8Array(await res.arrayBuffer()));
    }
    if (skip || (transfer.total && transfer.received !== transfer.total)) throw new Error("Video download ended before all bytes arrived.");
    return new File(transfer.chunks, name, { type: "video/mp4" });
  } finally {
    clearTimeout(timer);
  }
}

function downloadFile(file: File) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

/** `lastTry`: this call came straight from a tap, so if the share sheet still refuses, download instead. */
export async function saveVideoFile(file: File, title: string, lastTry = false): Promise<SaveResult> {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (isPhone() && typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title });
      return "shared";
    } catch (e) {
      const n = (e as Error).name;
      if (n === "AbortError") return "cancelled";
      if (n === "NotAllowedError" && !lastTry) return "needs-tap";
    }
  }
  downloadFile(file);
  return "downloaded";
}

/** One button, two possible taps: Download (fetch, then save) and, only if the phone asks, "Tap to save". */
export function useSaveVideo(url: string | null | undefined, fileName: string, title: string, assetId = url, size?: number) {
  const [state, setState] = useState<SaveState>("idle");
  const [pct, setPct] = useState(0);
  const currentUrl = useRef(url);
  currentUrl.current = url;
  const active = useRef<{ controller: AbortController; transfer: VideoTransfer; file?: File; running: boolean; reset?: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => {
    const job = { controller: new AbortController(), transfer: { chunks: [], received: 0, total: size }, running: false } as NonNullable<typeof active.current>;
    active.current = job;
    setState("idle");
    setPct(0);
    return () => {
      job.controller.abort();
      clearTimeout(job.reset);
      if (active.current === job) active.current = null;
    };
  }, [assetId, size]);

  const run = useCallback(async () => {
    const job = active.current;
    if (!currentUrl.current || !job || job.running) return;
    job.running = true;
    clearTimeout(job.reset);
    const live = () => active.current === job && !job.controller.signal.aborted;
    try {
      const alreadyFetched = !!job.file;
      if (!job.file) {
        setState("loading");
        for (let attempt = 0; ; attempt++) {
          try {
            const file = await fetchVideoFile(currentUrl.current!, fileName, percent => {
              if (live()) setPct(previous => Math.max(previous, percent));
            }, job.transfer, job.controller.signal);
            job.file = file;
            job.transfer.chunks = [];
            break;
          } catch (error) {
            if (!live() || attempt >= 2) throw error;
            await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)));
            if (!live()) return;
          }
        }
      }
      if (!live()) return;
      const result = await saveVideoFile(job.file, title, alreadyFetched);
      if (!live()) return;
      setPct(0);
      if (result === "needs-tap") setState("ready");
      else if (result === "cancelled") setState("idle");
      else {
        setState("saved");
        job.reset = setTimeout(() => { if (live()) setState("idle"); }, 4000);
      }
    } catch (error) {
      if (!live()) return;
      setState("paused");
      throw error;
    } finally {
      job.running = false;
    }
  }, [fileName, title]);

  return { state, pct, run };
}
