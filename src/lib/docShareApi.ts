// Send to client (/presentations): branded decks and guides as one /d/<token> link with open tracking.
import { api } from "./api";
import { apiSend } from "./apiData";

export type SendKind = "pre" | "appt" | "full" | "buyer" | "seller";
export type SentItem = { token: string; path: string; clientName: string; channel: string; titles: string[]; createdAt: string; opens: number; firstOpenedAt: string | null; lastOpenedAt: string | null };
export type PublicDocs = { clientFirst: string; agentName: string; agentPhone: string | null; agentEmail: string; sentAt: string; docs: { kind: SendKind; title: string; url: string }[] };

const enc = encodeURIComponent;

export const docShareApi = {
  /** Uploads the PDFs to storage, then makes the link. */
  async send(input: { agent: { name: string; email: string; phone?: string | null }; clientName: string; channel: "text" | "email" | "copy"; docs: { kind: SendKind; fileName: string; pdf: Uint8Array }[] }) {
    const { items } = await apiSend<{ items: { key: string; uploadUrl: string }[] }>("POST", "/doc-shares/uploads", { count: input.docs.length }, false);
    await Promise.all(input.docs.map(async (d, i) => {
      const res = await fetch(items[i]!.uploadUrl, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: new Blob([d.pdf as BlobPart], { type: "application/pdf" }) });
      if (!res.ok) throw new Error("The upload didn't go through");
    }));
    return apiSend<{ token: string; path: string }>("POST", "/doc-shares", {
      agent: input.agent,
      clientName: input.clientName,
      channel: input.channel,
      docs: input.docs.map((d, i) => ({ kind: d.kind, fileName: d.fileName, key: items[i]!.key })),
    });
  },
  mine: (agentEmail?: string) => api<{ items: SentItem[] }>(`/doc-shares/mine${agentEmail ? `?agentEmail=${enc(agentEmail)}` : ""}`),
  publicView: (token: string) => api<PublicDocs>(`/public/docs/${enc(token)}`),
  opened: (token: string) => api<{ ok: true }>(`/public/docs/${enc(token)}/open`, { method: "POST" }),
};
