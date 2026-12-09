// Kohda, the Hub assistant (backend/src/modules/assistant).
import { api } from "./api";
import { apiGet, apiSend } from "./apiData";
import { transcriptionSession } from "./voiceFillApi";

/** files: the paperclip is available (Kohda with file storage). */
export type AssistantStatus = { enabled: boolean; voice: boolean; files?: boolean; name: string; dailyLimit: number; usedToday: number };
/** A file attached to a question: already uploaded through Reel Studio, so only its id is sent. */
export type ChatFile = { name: string; mimeType: string };
export type Attachment = ChatFile & { id: string; size?: number };
export type AssistantThreadSummary = { _id: string; title: string; updatedAt: number };
export type ChatItem =
  | { role: "user"; text: string; at: number; files?: ChatFile[] }
  | { role: "assistant"; text: string; steps: string[]; at: number };
/** An action Kohda proposed, waiting for Confirm / Cancel. */
export type PendingAction = { _id: string; label: string; summary: string; fields: [string, string][] };
export type AssistantThread = { _id: string; title: string; messages: ChatItem[]; pending: PendingAction[] };

export const assistantApi = {
  status: () => apiGet<AssistantStatus>("/assistant/status"),
  threads: () => apiGet<AssistantThreadSummary[]>("/assistant/threads"),
  thread: (id: string) => apiGet<AssistantThread>(`/assistant/threads/${encodeURIComponent(id)}`),
  // notify=false: asking changes nothing other pages show.
  ask: (text: string, threadId?: string, attachments: Attachment[] = []) =>
    apiSend<AssistantThread>("POST", "/assistant/ask", { text, ...(threadId ? { threadId } : {}), ...(attachments.length ? { attachments } : {}) }, false),
  /** Runs the waiting actions (as you), then Kohda reports back. */
  confirm: (threadId: string) => apiSend<AssistantThread>("POST", `/assistant/threads/${encodeURIComponent(threadId)}/confirm`, undefined, true),
  cancel: (threadId: string) => apiSend<AssistantThread>("POST", `/assistant/threads/${encodeURIComponent(threadId)}/cancel`, undefined, false),
  /** Single-use live-transcription socket for the mic button. */
  listen: () => transcriptionSession("/assistant/listen"),
  /** An answer read aloud (MP3). */
  speak: (text: string) => api<Blob>("/assistant/speak", { method: "POST", body: JSON.stringify({ text }) }, r => r.blob()),
  remove: (id: string) => apiSend<{ deleted: boolean }>("DELETE", `/assistant/threads/${encodeURIComponent(id)}`, undefined, false),
};
