// Kohda, the Hub assistant (backend/src/modules/assistant).
import { ApiError, api } from "./api";
import { apiGet, apiSend, fromApi, notifyDataChanged } from "./apiData";
import { uploadInParts } from "./reelStudioApi";
import { transcriptionSession } from "./voiceFillApi";

/** files: the paperclip is available (Kohda with file storage). */
export type AssistantStatus = { enabled: boolean; voice: boolean; files?: boolean; name: string; dailyLimit: number; usedToday: number };
/** A file attached to a question: already uploaded through Reel Studio, so only its id is sent. */
export type ChatFile = { name: string; mimeType: string; id?: string; _id?: string };
/** Threads pass through fromApi, which renames every `id` to `_id`: read either. */
export const idOf = (x: { id?: string; _id?: string }) => x.id ?? x._id ?? "";
/** An image Kohda made or edited for the person (a chat upload of theirs). */
export type ChatImage = { id?: string; _id?: string; name: string; mimeType: string };
export type Attachment = ChatFile & { id: string; size?: number };
export type AssistantThreadSummary = { _id: string; title: string; updatedAt: number };
/** A button under a reply: reply sends value as the next question; open = a Hub page or https link; copy/text/email share it. */
export type ChatButton = { label: string; kind: "reply" | "open" | "copy" | "text" | "email"; value: string; subject?: string; to?: string };
export type ChatItem =
  | { role: "user"; text: string; at: number; files?: ChatFile[] }
  /** sources: the web pages the answer cites, when Kohda searched the web. sourcesSearched: it cited none (filtered
   *  search can't), so these are the pages it read and the top pages its searches found. */
  | { role: "assistant"; text: string; steps: string[]; at: number; buttons?: ChatButton[]; sources?: { title: string; url: string }[]; sourcesSearched?: boolean; references?: { n: number; title: string; url?: string }[]; images?: ChatImage[]; files?: ChatFile[]; coding?: CodingWatch[] };
/** A Coding desk plan or task Kohda started in this reply: the chat follows it live (CodingWatch.tsx). */
export type CodingWatch =
  | { kind: "plan"; session: string; file: string; title: string; repo?: string }
  | { kind: "task"; id?: string; _id?: string; number?: number; title: string };
/** An action Kohda proposed, waiting for Confirm / Cancel. */
export type PendingAction = { _id: string; label: string; summary: string; fields: [string, string][] };
/** What the mic listens for: a language code from their preferred languages (the backend checks it). */
export type ListenLanguage = string;
export type AssistantThread = { _id: string; title: string; messages: ChatItem[]; pending: PendingAction[] };

/** An answer while it's being written. */
export type LiveAnswer = { text: string; steps: string[] };

type StreamEvent =
  | { type: "start" } | { type: "text"; text: string } | { type: "steps"; steps: string[] } | { type: "done"; thread: unknown }
  | { type: "error"; status: number; error: { code: string; message: string; details?: unknown } };

/** POST a question or a Confirm and report the answer as it's written. Falls back to plain JSON if the server doesn't stream. */
async function streamed(path: string, body: unknown, onLive: (live: LiveAnswer) => void): Promise<AssistantThread> {
  return api<AssistantThread>(path, {
    method: "POST", body: body === undefined ? undefined : JSON.stringify(body), headers: { Accept: "text/event-stream, application/json" },
  }, async response => {
    if (!response.body || !response.headers.get("content-type")?.includes("text/event-stream")) return fromApi<AssistantThread>(await response.json());
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    const live: LiveAnswer = { text: "", steps: [] };
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      const events = buffer.split("\n\n");
      buffer = events.pop()!;
      let changed = false;
      for (const raw of events) {
        if (!raw.startsWith("data: ")) continue; // ": waiting" keeps the connection open
        const event = JSON.parse(raw.slice(6)) as StreamEvent;
        if (event.type === "done") return fromApi<AssistantThread>(event.thread);
        if (event.type === "error") throw new ApiError(event.status, event.error.code, event.error.message, event.error.details);
        if (event.type === "text") { live.text += event.text; changed = true; }
        if (event.type === "steps") { live.steps = event.steps; changed = true; }
      }
      if (changed) onLive({ ...live });
    }
    throw new ApiError(502, "cut_off", "The answer was cut off. Reopen the chat in a minute to see it.");
  });
}

export const assistantApi = {
  status: () => apiGet<AssistantStatus>("/assistant/status"),
  threads: () => apiGet<AssistantThreadSummary[]>("/assistant/threads"),
  thread: (id: string) => apiGet<AssistantThread>(`/assistant/threads/${encodeURIComponent(id)}`),
  // notify=false: asking changes nothing other pages show.
  ask: (text: string, threadId: string | undefined, attachments: Attachment[], onLive: (live: LiveAnswer) => void) =>
    streamed("/assistant/ask", { text, ...(threadId ? { threadId } : {}), ...(attachments.length ? { attachments } : {}) }, onLive),
  /** Runs the waiting actions (as you), then Kohda reports back. */
  confirm: async (threadId: string, onLive: (live: LiveAnswer) => void) => {
    const thread = await streamed(`/assistant/threads/${encodeURIComponent(threadId)}/confirm`, undefined, onLive);
    notifyDataChanged();
    return thread;
  },
  cancel: (threadId: string) => apiSend<AssistantThread>("POST", `/assistant/threads/${encodeURIComponent(threadId)}/cancel`, undefined, false),
  /** Single-use live-transcription socket for the mic button. */
  listen: (language?: ListenLanguage) => transcriptionSession("/assistant/listen", { language }),
  /** An answer read aloud (MP3). */
  /** An attached or Kohda-made image of the person's, for the chat to show (an object URL; revoke it when done). */
  imageUrl: async (uploadId: string) => URL.createObjectURL(await api<Blob>(`/assistant/uploads/${encodeURIComponent(uploadId.replace(/^up:/, ""))}/content`, {}, r => r.blob())),
  /** Any upload of the person's (audio Kohda made, a sandbox file), as an object URL of its own type (revoke it when done). */
  fileUrl: async (uploadId: string, mimeType: string) => {
    const blob = await api<Blob>(`/assistant/uploads/${encodeURIComponent(uploadId.replace(/^up:/, ""))}/download`, {}, r => r.blob());
    return URL.createObjectURL(new Blob([blob], { type: mimeType }));
  },
  speak: (text: string) => api<Blob>("/assistant/speak", { method: "POST", body: JSON.stringify({ text }) }, r => r.blob()),
  /** Files picked from the person's own Google Drive: copied into chat storage by the server; same ids as uploads. */
  fromDrive: (fileIds: string[]) => api<{ items: Attachment[] }>("/assistant/uploads/from-drive", { method: "POST", body: JSON.stringify({ fileIds }) }).then(r => r.items),
  /** A file for the chat (any kind): straight to storage in parts, then its id ("up:…") goes with the question. */
  upload: async (file: File, progress: (bytes: number) => void = () => {}): Promise<Attachment> => {
    const mimeType = /^[\w.+-]+\/[\w.+-]+$/.test(file.type) ? file.type : "application/octet-stream";
    const { id, urls, chunkSize } = await api<{ id: string; urls: string[]; chunkSize: number }>("/assistant/uploads", {
      method: "POST", body: JSON.stringify({ name: file.name, size: file.size, mimeType }),
    });
    await uploadInParts(file, urls, chunkSize, progress);
    return api<Attachment>(`/assistant/uploads/${encodeURIComponent(id)}/complete`, { method: "POST" });
  },
  remove: (id: string) => apiSend<{ deleted: boolean }>("DELETE", `/assistant/threads/${encodeURIComponent(id)}`, undefined, false),
};
