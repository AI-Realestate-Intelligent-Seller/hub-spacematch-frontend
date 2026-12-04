import { api } from "./api";
import { useApiData } from "./apiData";

export type BrollClip = {
  cid: string;
  cat: string;
  title: string;
  desc: string;
  use: string;
  dur: number;
  green: boolean;
  agent: string | null;
  isNew: boolean;
  file: string;
  /** The MP4 is in storage (playable, downloadable, usable in Reel Studio). */
  available: boolean;
  /** Signed poster image, or null before the import made one. */
  thumb: string | null;
};

type BrollCatalog = {
  clips: BrollClip[];
  categories: { key: string; label: string }[];
  driveUrl: string;
  available: number;
  /** The agent whose name bar / end card are listed (the signed-in user, or `as`). */
  name: string;
  /** "making" while the reel worker builds this agent's name bar / end card from their profile. */
  personal: "making" | "ready";
};

type BrollPreview = { url: string; size: number };

export const useBrollCatalog = (enabled = true, as?: string) =>
  useApiData(enabled ? `reel-studio:broll:${as ?? ""}` : null, () =>
    api<BrollCatalog>(`/reel-studio/broll${as ? `?as=${encodeURIComponent(as)}` : ""}`));

export const useBrollPreview = (id: string | null) =>
  useApiData(id ? `reel-studio:broll:${id}` : null, () =>
    api<BrollPreview>(`/reel-studio/broll/${encodeURIComponent(id ?? "")}`));
