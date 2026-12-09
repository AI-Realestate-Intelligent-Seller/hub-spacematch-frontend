// Agent Videos on Google Drive (backend/src/modules/drive). Videos go from the browser straight to Google
// (resumable upload session made by the backend), so big phone videos never pass through our servers.
import { apiGet, apiSend } from "./apiData";

export type DriveStatus = {
  configured: boolean;
  canManage: boolean;
  owner: { connected: boolean; googleEmail?: string; rootFolderUrl?: string };
  me: { connected: boolean; googleEmail?: string; folderUrl?: string };
  picker: { enabled: boolean };
  serviceAccount: boolean;
};
export type DriveVideo = { _id: string; name: string; mimeType: string; size?: number; createdAt?: number; webViewLink?: string; thumbnailLink?: string };

const asQ = (as?: string) => (as ? `?as=${encodeURIComponent(as)}` : "");

export const driveApi = {
  personalStatus: () => apiGet<{ configured: boolean; connected: boolean; googleEmail?: string }>("/drive/me"),
  status: (as?: string) => apiGet<DriveStatus>(`/drive/status${asQ(as)}`),
  videos: (as?: string) => apiGet<{ folderUrl: string; files: DriveVideo[] }>(`/drive/videos${asQ(as)}`),
  disconnect: (kind: "owner" | "agent") => apiSend<{ ok: boolean }>("POST", "/drive/disconnect", { kind }),
  importPicked: (fileIds: string[]) => apiSend<{ queued: number }>("POST", "/drive/import", { fileIds }),
  picker: () => apiGet<{ accessToken: string; apiKey: string; appId: string; clientId: string }>("/drive/picker"),
  /** Full-page link to Google's consent screen; comes back to `back` with ?drive=connected|cancelled|failed. */
  connectUrl: (kind: "owner" | "agent", back: string) => `/api/v1/drive/connect?kind=${kind}&back=${encodeURIComponent(back)}`,
};

/** Uploads one video into the agent's folder. `onProgress` gets 0–1. Resolves when Google has the whole file. */
export async function uploadVideo(file: File, opts: { note?: string; as?: string; onProgress?: (p: number) => void; signal?: AbortSignal } = {}) {
  const mimeType = file.type || (/\.mov$/i.test(file.name) ? "video/quicktime" : "video/mp4");
  const { uploadUrl } = await apiSend<{ uploadUrl: string; folderUrl: string }>(
    "POST",
    "/drive/upload",
    { name: file.name, size: file.size, mimeType, ...(opts.note ? { note: opts.note } : {}), ...(opts.as ? { as: opts.as } : {}) },
    false,
  );
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl);
    xhr.setRequestHeader("Content-Type", mimeType);
    xhr.upload.onprogress = e => e.lengthComputable && opts.onProgress?.(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(xhr.status === 403 ? "Google Drive refused the upload (the Drive may be full)." : `Upload failed (${xhr.status}).`)));
    xhr.onerror = () => reject(new Error("The upload was interrupted. Check your connection and try again."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    opts.signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

// ---------- Google Picker (agent's own Drive) ----------

type PickerDoc = { id: string; name: string; mimeType: string };
declare global {
  interface Window {
    gapi?: { load: (lib: string, cb: () => void) => void };
    google?: { picker: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
  }
}

let pickerLoaded: Promise<void> | null = null;
function loadPicker(): Promise<void> {
  pickerLoaded ??= new Promise((resolve, reject) => {
    const done = () => window.gapi!.load("picker", () => resolve());
    if (window.gapi) return done();
    const s = document.createElement("script");
    s.src = "https://apis.google.com/js/api.js";
    s.async = true;
    s.onload = done;
    s.onerror = () => {
      pickerLoaded = null;
      reject(new Error("Couldn't load Google's file picker."));
    };
    document.head.appendChild(s);
  });
  return pickerLoaded;
}

/** Opens Google's picker on the agent's own Drive (videos only, or any file with anyFile); resolves with the picked files (empty if closed). */
export async function pickFromMyDrive(opts: { anyFile?: boolean; title?: string } = {}): Promise<PickerDoc[]> {
  const [cfg] = await Promise.all([driveApi.picker(), loadPicker()]);
  const g = window.google!.picker;
  return new Promise(resolve => {
    const view = new g.DocsView(opts.anyFile ? g.ViewId.DOCS : g.ViewId.DOCS_VIDEOS).setIncludeFolders(true).setSelectFolderEnabled(false);
    const picker = new g.PickerBuilder()
      .addView(view)
      .enableFeature(g.Feature.MULTISELECT_ENABLED)
      .setOAuthToken(cfg.accessToken)
      .setDeveloperKey(cfg.apiKey)
      .setAppId(cfg.appId)
      .setTitle(opts.title ?? "Choose videos to add to your SpaceMatch folder")
      .setCallback((data: { action: string; docs?: PickerDoc[] }) => {
        if (data.action === g.Action.PICKED) resolve(data.docs ?? []);
        else if (data.action === g.Action.CANCEL) resolve([]);
      })
      .build();
    picker.setVisible(true);
  });
}
