import { Copy, Loader2, Mail, MessageSquare, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { apiErrorMessage } from "@/lib/apiData";
import { type LinkResult, teamApi, useLogins } from "@/lib/teamApi";

const ago = (t: number | null) => {
  if (!t) return "Never signed in";
  const d = Math.floor((Date.now() - t) / 864e5);
  return d <= 0 ? "Signed in today" : d === 1 ? "Signed in yesterday" : `Signed in ${d} days ago`;
};
const errMsg = apiErrorMessage;

// Admins + ops: email an agent a link to choose their Hub password (an invite if they have no login yet,
// else a new-password link). If the email can't go out, the link is shown to text instead.
export function AgentLoginsPage() {
  const { data: rows, error } = useLogins();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [shown, setShown] = useState<({ email: string; name: string; created: boolean } & LinkResult) | null>(null);

  if (error instanceof ApiError && error.status === 403) return <div className="py-16 text-center text-stone-600">Agent logins are for admins and ops.</div>;
  if (error && !rows) return <div className="py-16 text-center text-stone-600">{errMsg(error)}</div>;
  if (!rows) return <div className="py-16 text-center text-stone-500">Loading…</div>;

  const list = rows.filter(r => `${r.name} ${r.email}`.toLowerCase().includes(q.toLowerCase()));
  const go = async (email: string, name: string) => {
    setBusy(email);
    try {
      const r = await teamApi.resetLogin(email);
      setShown({ ...r, name });
      if (r.emailSent) toast.success(r.created ? `Invite emailed to ${r.email}` : `New-password link emailed to ${r.email}`);
      else toast.error("The email didn't go out. Text them the link instead.");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  };
  const msg = shown?.link
    ? `Hi ${shown.name.split(" ")[0]}, open this link to choose your SpaceMatch Agent Hub password: ${shown.link}`
    : "";
  const missing = rows.filter(r => !r.hasLogin).length;

  return (
    <div className="space-y-5" data-testid="logins-page">
      <div>
        <h1 className="font-['Playfair_Display'] text-3xl font-bold">Agent logins</h1>
        <p className="mt-1 text-[15px] text-stone-600">
          Agent forgot their password or never set one? Tap <b>Send link</b>: we email them a link to choose a new password. They can also tap Forgot password on the sign-in page.
          {missing ? ` ${missing} ${missing === 1 ? "person has" : "people have"} no login yet.` : ""}
        </p>
        <p className="mt-1 text-[14px] text-stone-500">New agent? Add them on <a href="/team" className="font-semibold text-[#9C7434] underline">Team roster</a>: that emails them an invite too.</p>
      </div>

      {shown && (
        <div className="rounded-2xl bg-[#0A0A0A] p-4 text-white" data-testid="link-sent">
          <div className="text-[16px] font-semibold">
            {shown.emailSent
              ? `${shown.created ? "Invite" : "New-password link"} emailed to ${shown.name}`
              : `The email to ${shown.name} didn't go out${shown.emailError ? ` (${shown.emailError})` : ""}`}
          </div>
          <p className="mt-1 text-sm text-white/70">
            {shown.emailSent ? `Sent to ${shown.email}. The link works once and their current password keeps working until they set a new one.` : "Text them this link instead. It works once."}
          </p>
          {shown.link && <div className="mt-2 break-all font-mono text-sm text-[#D9BC8C]">{shown.link}</div>}
          <div className="mt-3 flex flex-wrap gap-2">
            {shown.link && (<>
            <button type="button" onClick={() => navigator.clipboard.writeText(msg).then(() => toast.success("Copied"))} className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold">
              <Copy className="size-4" /> Copy text message
            </button>
            <a href={`sms:?&body=${encodeURIComponent(msg)}`} className="inline-flex items-center gap-1.5 rounded-lg bg-[#9C7434] px-3 py-2 text-sm font-semibold">
              <MessageSquare className="size-4" /> Text it
            </a>
            </>)}
            <button type="button" onClick={() => setShown(null)} className="ml-auto rounded-lg px-3 py-2 text-sm text-white/60">Done</button>
          </div>
        </div>
      )}

      <label className="flex items-center gap-2 rounded-xl bg-white px-3 ring-1 ring-[#ebe5da]">
        <Search className="size-4 text-stone-400" />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find an agent" className="h-11 flex-1 bg-transparent outline-none" />
      </label>

      <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-[#ebe5da]">
        {list.map(r => (
          <li key={r.email} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[16px] font-semibold">{r.name}</div>
              <div className="truncate text-sm text-stone-500">{r.email}</div>
              <div className="text-sm">{r.hasLogin ? <span className="text-stone-500">{ago(r.lastSignIn)}</span> : <span className="font-semibold text-red-700">No login yet</span>}</div>
            </div>
            <button
              type="button"
              disabled={busy === r.email}
              onClick={() => go(r.email, r.name.replace(" (guest)", ""))}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold ${r.hasLogin ? "bg-[#F7F5F1]" : "bg-[#0A0A0A] text-white"}`}
              data-testid={`reset-${r.email}`}
            >
              {busy === r.email ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />}
              {r.hasLogin ? "Send link" : "Send invite"}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
