import { api } from "./api";
import { notifyDataChanged, useApiData } from "./apiData";

export type ReelClip = {
  id: string;
  name: string;
  link: string;
  size: number;
  mimeType: string;
  role?: string;
};
type Payment = {
  code: string;
  amount: number;
  kind: string;
  status: string;
  test?: boolean;
  sentAt?: number;
  note?: string;
};
export type Order = {
  _id: string;
  agentName: string;
  tierName: string;
  status: string;
  statusLabel: string;
  statusNote?: string;
  createdAt: number;
  queuedAt?: number;
  pickedUpAt?: number;
  stageAt?: number;
  stage?: string;
  free: boolean;
  testOrder: boolean;
  price: number;
  paid: number;
  notes?: string;
  question?: string;
  options: unknown;
  clips: { id: string; name: string; role?: string }[];
  openPayment: Payment | null;
  payments: Payment[];
  revisions: {
    n: number;
    at: number;
    note: string;
    paid: boolean;
    kind?: string;
  }[];
  freeRevisionsLeft: number;
  canEditCaptions: boolean;
  captionLines: { i: number; start: number; end: number; text: string }[];
  version: number;
  previewUrl?: string;
  outputs: { format: string; url: string; version: number; size?: number }[];
  queueAhead: number | null;
  sampleUrl: string | null;
  costUsd: number;
  costCredits: number;
  deliveryNote?: string;
  /** The delivered reel's effects in reel time, for the revision modal (null before the first cut). */
  editorEffects: EditorEffect[] | null;
  /** Reel time of each join between parts (index = transition "after"). */
  cutJoins: number[];
};
type StudioConfig = {
  isStaff: boolean;
  isAdmin: boolean;
  canConfirm: boolean;
  canTestPayments: boolean;
  toConfirm: number;
  zelleTo: string;
  myCell: string | null;
  agents: { name: string; email: string }[];
};
const query = (as?: string) => (as ? `?as=${encodeURIComponent(as)}` : "");
const prefix = "/reel-studio";
const get = <T>(path: string) => api<T>(prefix + path);
async function send<T>(path: string, data: unknown, notify = true) {
  const result = await api<T>(prefix + path, {
    method: "POST",
    body: JSON.stringify(data),
  });
  if (notify) notifyDataChanged();
  return result;
}
// ---------- Effects (catalog, agent picks, revision edits) ----------

export type Transition =
  | "fade"
  | "dissolve"
  | "fadeblack"
  | "fadewhite"
  | "wipeleft"
  | "wiperight"
  | "wipeup"
  | "wipedown"
  | "slideleft"
  | "slideright"
  | "slideup"
  | "slidedown"
  | "smoothleft"
  | "smoothright"
  | "circleopen"
  | "circleclose"
  | "zoomin"
  | "radial"
  | "hblur"
  | "pixelize"
  | "diagtl"
  | "diagbr"
  | "hlslice"
  | "hrslice"
  | "revealleft"
  | "revealright"
  | "revealup"
  | "revealdown"
  | "vdwind"
  | "hrwind"
  | "burn"
  | "fire"
  | "blinds"
  | "bloom"
  | "collage"
  | "exchange"
  | "pageturn"
  | "drops"
  | "glitch"
  | "glitchreveal"
  | "zoomout"
  | "spin"
  | "heart";
export type GraphicAnimation = "in-up" | "in-left" | "in-right" | "pop";
export type ZoomStrength = "subtle" | "medium" | "strong";
export type ZoomFocus = "center" | "top" | "bottom" | "left" | "right";
export type CardFont =
  | "sans"
  | "serif"
  | "mono"
  | "caps"
  | "elegant"
  | "montserrat"
  | "playfair"
  | "bebas"
  | "poppins"
  | "oswald";
export type CardStyle = {
  font?: CardFont;
  bg?: string;
  accent?: string;
  text?: string;
  position?: "top" | "middle" | "bottom";
  exit?: "fade" | "slide" | "pop" | "none";
};
export type Placement =
  | { at: "start" }
  | { at: "end" }
  | { at: "between" }
  | {
      at: "custom";
      clip: number;
      t: number;
      also?: { clip: number; t: number }[];
    }
  | { at: "ai" }
  | { at: "scene"; n: number };
export type EffectPick =
  | {
      kind: "transition";
      style: Transition;
      placement: Placement;
      sound?: string;
      duration?: number;
      mix?: Transition[];
      mixOrder?: "order" | "shuffle";
    }
  | {
      kind: "zoom";
      style: "push" | "punch";
      strength: ZoomStrength;
      placement: Placement;
      seconds?: number;
      focus?: ZoomFocus;
    }
  | {
      kind: "graphic";
      template: string;
      animation: GraphicAnimation;
      fields: Record<string, string>;
      placement: Placement;
      seconds?: number;
      sound?: string;
      style?: CardStyle;
    }
  | { kind: "sfx"; sound: string; placement: Placement; volume?: number }
  | {
      kind: "media";
      asset: string;
      placement: Placement;
      seconds?: number;
      fit?: "cover" | "contain";
      motion?: "kenburns" | "none";
      hint?: string;
    };
export type FieldDef = {
  key: string;
  label: string;
  maxLength: number;
  source?: "agentName" | "agentPhone" | "listingPrice" | "listingAddress";
  optional?: boolean;
};
export type GraphicTemplate = {
  id: string;
  name: string;
  description: string;
  fields: FieldDef[];
  animations: GraphicAnimation[];
  seconds: number;
  sound?: string;
  sample: Record<string, string>;
  sampleHtml: string;
  exampleHtml: string;
};
export type ReelCatalog = {
  graphics: GraphicTemplate[];
  transitions: { group: string; items: { type: Transition; name: string }[] }[];
  zooms: {
    styles: ("push" | "punch")[];
    strengths: Record<ZoomStrength, number>;
  };
  sounds: Record<string, string>;
  animations: GraphicAnimation[];
  fonts: { id: CardFont; name: string }[];
  fontFaces: { family: string; weight: string; url: string }[];
  kitCss: string;
  previews: {
    transitions: Record<string, string>;
    frame: string;
    soundBase: string;
  };
};
type Spot = {
  clip: number;
  start: number;
  end: number;
  source?: "pick" | "ai";
};
export type EditorEffect = {
  id: string;
  kind: "transition" | "zoom" | "graphic" | "sfx";
  label: string;
  outStart: number;
  outEnd: number;
  editable: boolean;
  item: Partial<Spot> & {
    after?: number;
    type?: Transition;
    duration?: number;
    template?: string;
    animation?: GraphicAnimation;
    fields?: Record<string, string>;
    style?: "push" | "punch";
    scale?: number;
    at?: number;
    sound?: string;
    label?: string;
  };
};
/** What the revision modal submits: template graphics are rebuilt on the server; AI graphics are referenced by `ref`. */
export type EditedEffects = {
  transitions?: { after: number; type: Transition; duration?: number }[];
  graphics?: ({
    ref?: number;
    template?: string;
    animation?: GraphicAnimation;
    fields?: Record<string, string>;
  } & When)[];
  zooms?: ({
    style: "push" | "punch";
    strength?: ZoomStrength;
    scale?: number;
  } & When)[];
  sfx?: { sound: string; clip?: number; at?: number; outStart?: number }[];
};
type When = {
  clip?: number;
  start?: number;
  end?: number;
  outStart?: number;
  outEnd?: number;
};
/** A card's real markup (the renderer's own template code), for previews. */
export const cardHtml = (
  template: string,
  fields: Record<string, string>,
  animation: GraphicAnimation,
  style?: CardStyle,
) =>
  get<{ html: string }>(
    `/catalog/graphic?${new URLSearchParams({ template, animation, fields: JSON.stringify(fields), ...(style ? { style: JSON.stringify(style) } : {}) })}`,
  ).then(r => r.html);

export const useReelCatalog = (enabled = true) =>
  useApiData(enabled ? "reel-studio:catalog" : null, () => get<ReelCatalog>("/catalog"));

export const useReelConfig = (enabled = true) =>
  useApiData(enabled ? "reel-studio:config" : null, () => get<StudioConfig>("/config"));
export type ReelConfigResult = ReturnType<typeof useReelConfig>;
export const useReels = (as?: string) =>
  useApiData(
    `reel-studio:orders:${as ?? ""}`,
    () => get<Order[]>(`/orders${query(as)}`),
    {
      pollMs: 5000,
      pollWhen: orders =>
        !!orders?.some(order =>
          ["payment_sent", "queued", "editing"].includes(order.status),
        ),
    },
  );
type LedgerRow = {
  _id: string;
  agentName: string;
  tierName: string;
  createdAt: number;
  free: boolean;
  testOrder: boolean;
  paid: number;
  costCredits: number;
  costUsd: number;
  revisionCount: number;
};
type QueueRow = LedgerRow & {
  version: number;
  title: string | null;
  status: string;
  statusLabel: string;
  payments: Payment[];
};
export const useReelQueue = () =>
  useApiData(
    "reel-studio:queue",
    () =>
      get<{
        orders: QueueRow[];
        isStaff: boolean;
        canConfirm: boolean;
        canTestPayments: boolean;
      }>("/queue"),
    { pollMs: 5000 },
  );
export const useReelLedger = () =>
  useApiData("reel-studio:ledger", () =>
    get<{
      orders: LedgerRow[];
      isStaff: boolean;
      totals: { revenue: number; owedToConfirm: number; cost: number };
    }>("/ledger"),
  );
export const useReelFree = (as?: string, enabled = true) =>
  useApiData(enabled ? `reel-studio:free:${as ?? ""}` : null, () =>
    get<{ left: number; total: number }>(`/free${query(as)}`),
  );
export const useReelAssets = (as?: string, enabled = true) =>
  useApiData(enabled ? `reel-studio:assets:${as ?? ""}` : null, () =>
    get<ReelClip[]>(`/assets${query(as)}`),
  );
/** Uploaded photos/clips (kind "media") or audio files ("audio"), newest first. */
export const useReelUploads = (
  kind: "media" | "audio" | "image",
  as?: string,
  enabled = true,
) =>
  useApiData(enabled ? `reel-studio:uploads:${kind}:${as ?? ""}` : null, () =>
    get<ReelClip[]>(
      `/assets?kind=${kind}${as ? `&as=${encodeURIComponent(as)}` : ""}`,
    ),
  );
export type MusicTrack = {
  id: string;
  title: string;
  mood: string;
  url: string;
};
export const useMusicTracks = (enabled = true) =>
  useApiData(enabled ? "reel-studio:music" : null, () => get<MusicTrack[]>("/music"));
export type Soundtrack =
  | { source: "library"; track: string; volume: number }
  | { source: "upload"; asset: string; volume: number };

export const useReelDrive = (as?: string, enabled = true) =>
  useApiData(enabled ? `reel-studio:drive:${as ?? ""}` : null, () =>
    get<{ email: string; checkedAt: number; files: ReelClip[] }>(
      `/drive${query(as)}`,
    ),
  );
export const placeReel = (data: unknown) => send<string>("/orders", data);

/** "My voice": the agent's cloned voice for Reel Studio's voice changer. */
export type MyVoice = {
  available: boolean;
  /** fish = free, the reel is dubbed from its words; elevenlabs = the original recording is re-voiced. */
  provider: "fish" | "elevenlabs" | null;
  voice: {
    status: "cloning" | "ready" | "failed";
    name: string;
    error?: string;
    updatedAt: number;
    ready: boolean;
    provider: "fish" | "elevenlabs";
  } | null;
};
export const useMyVoice = (as?: string, enabled = true) =>
  useApiData(
    enabled ? `reel-studio:my-voice:${as ?? ""}` : null,
    () => get<MyVoice>(`/my-voice${query(as)}`),
    {
      pollMs: 4000,
      pollWhen: d => d?.voice?.status === "cloning",
    },
  );
export const createMyVoice = (body: {
  assetId: string;
  name: string;
  consent: true;
  as?: string;
}) => send<MyVoice>("/my-voice", body);
export async function removeMyVoice(as?: string) {
  const result = await api<{ ok: true }>(`${prefix}/my-voice${query(as)}`, {
    method: "DELETE",
  });
  notifyDataChanged();
  return result;
}
export const reelAction =
  (action: string) =>
  ({ id, ...body }: { id: string } & Record<string, unknown>) =>
    send<{ ok: boolean; needsPayment: boolean }>(
      `/orders/${encodeURIComponent(id)}/actions`,
      { ...body, action },
    );

function putPart(url: string, body: Blob, progress: (bytes: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = event => progress(event.loaded);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Upload failed (${xhr.status}).`));
    xhr.onerror = () => reject(new Error("Could not reach storage."));
    xhr.ontimeout = () => reject(new Error("Upload timed out."));
    xhr.timeout = 115_000;
    xhr.send(body);
  });
}

/** PUTs a file to its signed part URLs, three parts at a time, retrying each part up to 3 times. */
export async function uploadInParts(file: Blob, urls: string[], chunkSize: number, progress: (bytes: number) => void = () => {}) {
  let index = 0;
  let failure: unknown;
  const loaded = urls.map(() => 0);
  async function worker() {
    while (index < urls.length && !failure) {
      const part = index++;
      const blob = file.slice(part * chunkSize, (part + 1) * chunkSize);
      for (let attempt = 1; ; attempt++) {
        try {
          await putPart(urls[part]!, blob, bytes => {
            loaded[part] = bytes;
            progress(loaded.reduce((total, n) => total + n, 0));
          });
          loaded[part] = blob.size;
          break;
        } catch (error) {
          loaded[part] = 0;
          if (attempt === 3) {
            failure = error;
            return;
          }
          if (failure) return;
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
        }
      }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  if (failure) throw failure;
}

export async function uploadReelClip(
  file: File,
  as?: string,
  progress: (bytes: number) => void = () => {},
) {
  const { id, urls, chunkSize } = await send<{
    id: string;
    urls: string[];
    chunkSize: number;
  }>(
    "/assets",
    {
      // Audio is accepted for "My voice" recordings; anything else is treated as a video clip.
      as,
      name: file.name,
      mimeType: /^(video|audio)\/|^image\/(jpeg|png|webp)$/.test(file.type)
        ? file.type
        : "video/mp4",
      size: file.size,
    },
    false,
  );
  await uploadInParts(file, urls, chunkSize, progress);
  return send<ReelClip>(`/assets/${encodeURIComponent(id)}/complete`, { as });
}
