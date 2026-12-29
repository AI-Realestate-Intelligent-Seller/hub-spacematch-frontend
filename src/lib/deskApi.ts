import { apiGet, apiSend } from "./apiData";
import type { Doc } from "../../convex/_generated/dataModel";
import type { Hours } from "../../convex/deskDefs";

export type DeskLead = Omit<Doc<"deskLeads">, "_creationTime" | "_id" | "createdBy" | "history"> & {
  _id: string;
  /** changes: what "Edited details" changed, field by field (backend desk.changes.ts). */
  history: { at: number; by: string; text: string; changes?: { field: string; from: string; to: string }[] }[];
};
type Profile = { hours: Hours; hoursSet: boolean; languages: string[]; areas: string; specialties: string[]; active: boolean };
type DeskAgent = Profile & { name: string; email: string; lastBookedAt: number; booked30: number };
type Board = { me: { name: string; email: string; isAdmin: boolean }; rows: DeskLead[]; agents: DeskAgent[] };
type LeadInput = Pick<DeskLead, "source" | "leadType" | "name" | "phone" | "email" | "language" | "rating" | "notes" | "rawText" | "details">;
type PublicAppointment = Pick<DeskLead, "name" | "phone" | "email" | "leadType" | "source" | "language" | "rating" | "details" | "notes" | "stage" | "agentName" | "apptStart" | "apptMinutes" | "apptKind" | "apptLocation" | "outcome" | "bookedByName">;
export type HomeCounts = { isDesk: boolean; pending: number; outcomeDue: number; next: { name: string; at: number } | null;
  desk: { toVet: number; rebook: number; waiting: number; followup: number } | null };
const enc = encodeURIComponent;
const post = (path: string, data: unknown) => apiSend<{ ok: true }>("POST", path, data);
const lead = (id: string) => `/desk/leads/${enc(id)}`;
const appt = (id: string) => `/desk/appointments/${enc(id)}`;
const publicAppt = (token: string) => `/public/appointments/${enc(token)}`;

export const deskApi = {
  board: () => apiGet<Board>("/desk/board"),
  homeCounts: () => apiGet<HomeCounts>("/desk/home-counts"),
  appointments: () => apiGet<{ isAgent: boolean; isDesk: boolean; profile: Profile; rows: DeskLead[] }>("/desk/appointments"),
  saveMyProfile: (data: { hours: Hours; languages: string[]; areas: string }) => apiSend("PUT", "/desk/profile", data),
  saveAgentProfile: ({ email, ...data }: { email: string; hours: Hours; languages: string[]; areas: string; active: boolean }) =>
    apiSend("PUT", `/desk/agents/${enc(email)}`, data),
  create: (data: LeadInput) => apiSend<{ _id: string }>("POST", "/desk/leads", data).then(row => row._id),
  update: ({ id, ...data }: LeadInput & { id: string }) => apiSend("PATCH", lead(id), data),
  book: ({ id, ...data }: { id: string; agentEmail: string; apptStart: number; apptMinutes: number; apptKind: string; apptLocation?: string }) =>
    post(`${lead(id)}/book`, data),
  close: ({ id, reason }: { id: string; reason: string }) => post(`${lead(id)}/state`, { action: "close", reason }),
  reopen: ({ id }: { id: string }) => post(`${lead(id)}/state`, { action: "reopen" }),
  cancelBooking: ({ id, reason }: { id: string; reason?: string }) => post(`${lead(id)}/state`, { action: "cancel", reason }),
  remove: ({ id }: { id: string }) => post(`${lead(id)}/state`, { action: "remove" }),
  staffOutcome: ({ id, ...data }: { id: string; outcome: string; note?: string }) => post(`${lead(id)}/outcome`, data),
  respond: ({ id, ...data }: { id: string; action: "accept" | "decline"; reason?: string }) => post(`${appt(id)}/respond`, data),
  myOutcome: ({ id, ...data }: { id: string; outcome: string; note?: string }) => post(`${appt(id)}/outcome`, data),
  byToken: (token: string) => apiGet<PublicAppointment>(publicAppt(token)),
  respondByToken: ({ token, ...data }: { token: string; action: "accept" | "decline"; reason?: string }) => post(`${publicAppt(token)}/respond`, data),
  outcomeByToken: ({ token, ...data }: { token: string; outcome: string }) => post(`${publicAppt(token)}/outcome`, data),
};
