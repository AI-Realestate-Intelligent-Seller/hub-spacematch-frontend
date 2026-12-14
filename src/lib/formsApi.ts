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

export const formsApi = {
  agents: () => api<{ items: { id: string; name: string }[] }>("/forms/agents"),
  share: (formId: string, input: { listingId?: string; agentId?: string }) => send<{ link: string; url: string }>(`/${enc(formId)}/share`, "POST", input),
  context: (formId: string, link: string) => api<{ address: string | null; agentName: string | null; answers?: Record<string, string> }>(`/forms/${enc(formId)}/context?link=${enc(link)}`),
  submit: async (formId: string, input: { submissionId: string; link?: string; agent?: string; answers: Record<string, string>; website?: string }) => {
    const result = await send<{ ok: true }>(`/${enc(formId)}/submissions`, "POST", input);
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
