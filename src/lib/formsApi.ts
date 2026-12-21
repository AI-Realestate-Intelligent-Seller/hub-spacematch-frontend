import { api } from "./api";
import { notifyDataChanged } from "./apiData";

export type FormSubmissionStatus = "new" | "contacted" | "done";
export interface FormSubmission {
  _id: string;
  _creationTime: number;
  formId: string;
  formTitle: string;
  listingId: string | null;
  agentEmail: string | null;
  agentName: string | null;
  contactName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  propertyAddress: string | null;
  answers: Record<string, string>;
  isLead: boolean;
  escalatedAt?: string | number | null; // lead not contacted within 1 hour → escalated
  status: FormSubmissionStatus;
  notes: string | null;
  /** Set on Lofty leads (synced into the Inbox for staff); their status comes from New Leads. */
  lofty?: { id: string; handled: string | null; tone: "red" | "amber" | "green" | "gray" };
}

const send = <T>(path: string, method: string, body: unknown) => api<T>(`/forms${path}`, { method, body: JSON.stringify(body) });
const enc = encodeURIComponent;

export type BuyerMode = "Residential" | "Commercial";
export type BuyField = { id: string; label: string; options: string[]; single: boolean };
export const formsApi = {
  cashPages: () => api<{ items: { name: string; mine: boolean; path: string }[]; staff: boolean }>("/forms/cash-pages"),
  agents: () => api<{ items: { id: string; name: string }[] }>("/forms/agents"),
  share: (formId: string, input: { listingId?: string; agentId?: string }) => send<{ link: string; url: string }>(`/${enc(formId)}/share`, "POST", input),
  context: (formId: string, link: string) => api<{ address: string | null; agentName: string | null; answers?: Record<string, string> }>(`/forms/${enc(formId)}/context?link=${enc(link)}`),
  /** Open house sign-in: the event behind the host's QR / kiosk key. */
  cashContext: (agent: string) =>
    api<{ agentName: string; rosterEmail?: string; buyBoxes: Record<BuyerMode, BuyField[]> }>(`/forms/cash-buyer/context?agent=${enc(agent)}`),
  signinContext: (key: string) =>
    api<{ address: string | null; agentName: string | null; answers?: Record<string, string>; openHouse?: { date: string; start: string; end: string } }>(`/forms/open-house-signin/context?oh=${enc(key)}`),
  submit: async (formId: string, input: { submissionId: string; link?: string; agent?: string; answers: Record<string, string>; website?: string; oh?: string; via?: "qr" | "kiosk" }) => {
    const result = await send<{ ok: true; code?: string; firstName?: string | null; address?: string }>(`/${enc(formId)}/submissions`, "POST", input);
    notifyDataChanged();
    return result;
  },
  inbox: (scope: "all" | "mine" = "all", status?: FormSubmissionStatus | "all") =>
    api<{ rows: FormSubmission[]; counts?: Record<FormSubmissionStatus | "all", number>; me: { isAdmin: boolean; isOps: boolean } }>(
      `/forms/inbox?scope=${scope}${status ? `&status=${status}` : ""}`,
    ),
  response: (id: string) => api<FormSubmission>(`/forms/inbox/${enc(id)}`),
  counts: () => api<{ newCount: number; newLeads: FormSubmission[] }>("/forms/counts"),
  setStatus: async (id: string, status: FormSubmissionStatus, notes: string) => {
    await send(`/inbox/${enc(id)}`, "PATCH", { status, notes });
    notifyDataChanged();
  },
  assign: async (id: string, agentId: string) => {
    await send(`/inbox/${enc(id)}/agent`, "PUT", { agentId });
    notifyDataChanged();
  },
};
