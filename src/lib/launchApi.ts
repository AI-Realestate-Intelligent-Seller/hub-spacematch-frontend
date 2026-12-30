// Launch desk: photos, facts and copy for a listing, the office's MLS sheet, and the desk (backend launch-desk module).
import { apiGet, apiSend, notifyDataChanged } from "./apiData";
import type { CoAgent, LaunchStep, ListingLinks } from "./listingsApi";

export type ListingCopy = { remarks?: string; tan?: string; caption?: string; draftedAt?: number; approvedAt?: number; approvedBy?: string };
export type MlsStatus = "Private" | "Active";
export type LaunchState = {
  mlsNumber?: string; mlsStatus?: MlsStatus; tanAt?: number; tanBy?: string; mediaLink?: string; facts: Record<string, string>; copy: ListingCopy;
  photoUrl?: string; steps: LaunchStep[]; status: string; liveDate?: string;
};
export type MediaFile = { _id: string; name: string; kind: "photo" | "video"; size: number; cover: boolean; url: string; createdAt: number };
export type SheetData = {
  onTeam: boolean;
  listing: LaunchState & { _id: string; address: string; price?: string; sellerName: string; agentName: string; agentEmail: string; coAgents: CoAgent[]; links: Pick<ListingLinks, "website" | "reel"> & { youtube?: string } };
  files: MediaFile[];
};
export type DeskTask = { key: "mls" | "active" | "tan"; label: string; ready: boolean; why?: string };
export type DeskRow = {
  _id: string; address: string; status: string; agentName: string; coAgentNames: string[]; photoUrl?: string; sellerName: string; mlsNumber?: string; mlsStatus?: MlsStatus; liveDate?: string; tanAt?: number;
  photos: number; videos: number; copyApproved: boolean; stepsDone: number; stepsTotal: number; tasks: DeskTask[];
};
export type StatusStep = { key: string; group: string; title: string; state: "done" | "now" | "next" | "problem" | "skip"; at?: number; day?: string; when: string; detail: string; links?: { label: string; url: string }[] };
export type LaunchTimeline = { _id: string; address: string; status: string; agentName: string; photoUrl?: string; onTeam: boolean; steps: StatusStep[] };
export type MlsRead = { facts: Record<string, string>; mlsNumber?: string; mlsStatus?: string; listPrice?: string };
export type MlsUpload = { name: string; type: string; data: string };

const at = (id: string, path: string) => `/listings/${encodeURIComponent(id)}/launch/${path}`;
const TYPE_BY_EXT: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", mp4: "video/mp4", mov: "video/quicktime", m4v: "video/x-m4v" };
export const MEDIA_ACCEPT = ".jpg,.jpeg,.png,.webp,.mp4,.mov,.m4v";

export const launchApi = {
  media: (id: string) => apiGet<{ files: MediaFile[]; maxFiles: number; maxBytes: number }>(at(id, "media")),
  /** One file: straight to storage, then saved on the listing. The caller refreshes the page when all are in. */
  async upload(id: string, file: File) {
    const contentType = TYPE_BY_EXT[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? file.type;
    const { key, uploadUrl } = await apiSend<{ key: string; uploadUrl: string }>("POST", at(id, "uploads"), { contentType, size: file.size }, false);
    const res = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: file });
    if (!res.ok) throw new Error("The upload didn't go through. Try it again.");
    await apiSend("POST", at(id, "media"), { key, name: file.name.slice(-160) }, false);
  },
  uploaded: notifyDataChanged,
  setCover: (id: string, mediaId: string) => apiSend("PUT", at(id, `media/${encodeURIComponent(mediaId)}/cover`)),
  removeMedia: (id: string, mediaId: string) => apiSend("DELETE", at(id, `media/${encodeURIComponent(mediaId)}`)),
  setLink: (id: string, url: string) => apiSend<LaunchState>("PUT", at(id, "link"), { url: url.trim() }),
  saveFacts: (id: string, facts: Record<string, string>, notify = true) => apiSend<LaunchState>("PUT", at(id, "facts"), { facts }, notify),
  saveCopy: (id: string, copy: { remarks: string; tan: string; caption: string }, notify = true) => apiSend<LaunchState>("PUT", at(id, "copy"), copy, notify),
  approveCopy: (id: string) => apiSend<LaunchState>("POST", at(id, "approve-copy")),
  draft: (id: string) => apiSend<LaunchState>("POST", at(id, "draft")),
  readMls: (id: string, text: string, files: MlsUpload[]) => apiSend<MlsRead>("POST", at(id, "read-mls"), { text, files }, false),
  sheet: (id: string) => apiGet<SheetData>(at(id, "sheet")),
  setMls: (id: string, mlsNumber: string, mlsStatus: MlsStatus) => apiSend<LaunchState>("PUT", at(id, "mls"), { mlsNumber, mlsStatus }),
  setTan: (id: string, done: boolean) => apiSend<LaunchState>("PUT", at(id, "tan"), { done }),
  status: (listingId?: string) => apiGet<{ office: boolean; listings: LaunchTimeline[] }>(`/launch-desk/status${listingId ? `?listing=${encodeURIComponent(listingId)}` : ""}`),
  desk: () => apiGet<{ rows: DeskRow[] }>("/launch-desk"),
};
