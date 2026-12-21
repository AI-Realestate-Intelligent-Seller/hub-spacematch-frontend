// Settings › App connections › GitHub (admins only, after Google Calendar). Each admin connects their own GitHub
// account, for Kohda and the Coding desk to work in their repositories (nothing uses it yet). Turning the switch on
// sends the admin to GitHub to approve the Hub; GitHub sends them back here (?app=github&github=connected). Switch
// off = disconnect. "View repositories" opens the list of what the connection reaches, under the row.
import { CheckCircle2, ExternalLink, Github, Loader2, Lock, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { githubApi, useGithubStatus } from "@/lib/githubApi";

const when = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

const RESULT: Record<string, [ok: boolean, text: string]> = {
  connected: [true, "GitHub connected."],
  cancelled: [false, "GitHub wasn't connected (you cancelled on GitHub's page)."],
  expired: [false, "That GitHub sign-in took too long. Turn the switch on again."],
  failed: [false, "GitHub didn't let the Hub in. Try again in a minute."],
  "not-configured": [false, "GitHub isn't set up on this Hub yet. Ask the developers."],
};

type Props = { register: (node: HTMLDivElement | null) => void; linkClass: string };

export function GithubConnectionRow({ register, linkClass }: Props) {
  const { data: status, error, reload } = useGithubStatus(true);
  const conn = status?.connection;
  const [busy, setBusy] = useState(false);
  const [showRepos, setShowRepos] = useState(false);
  const [params, setParams] = useSearchParams();
  const handled = useRef(false);

  // Back from GitHub: say how it went once and clean the URL (?app=github keeps the row in view).
  useEffect(() => {
    const result = params.get("github");
    if (!result || handled.current) return;
    handled.current = true;
    const [ok, text] = RESULT[result] ?? [false, "GitHub sign-in didn't finish."];
    if (ok) toast.success(text);
    else toast.error(text);
    const next = new URLSearchParams(params);
    next.delete("github");
    setParams(next, { replace: true });
  }, [params, setParams]);

  const on = Boolean(conn && !conn.needsReconnect);
  const loading = status === undefined && !error;

  async function connect() {
    setBusy(true);
    try {
      window.location.assign(await githubApi.connectUrl());
    } catch (err) {
      toast.error(apiErrorMessage(err));
      setBusy(false);
    }
  }

  async function disconnect() {
    if (!window.confirm("Disconnect your GitHub? The Hub loses access to your repositories. Other admins' connections and GitHub itself don't change.")) return;
    setBusy(true);
    try {
      await githubApi.disconnect();
      setShowRepos(false);
      toast.success("GitHub disconnected");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function toggle(value: boolean) {
    if (busy) return;
    if (value) void connect(); // reconnecting too: the switch turns green when they're back
    else void disconnect();
  }

  const description = !status
    ? error ? "Couldn't load your GitHub connection" : "Loading…"
    : !conn
      ? status.configured
        ? "Connect your GitHub account so Kohda and the Coding desk can work in your repositories"
        : "GitHub sign-in isn't set up on this Hub yet"
      : [conn.name ? `${conn.name} (@${conn.login})` : `@${conn.login}`, conn.needsReconnect ? "Needs reconnecting" : `since ${when(conn.connectedAt)}`].join(" · ");

  return (
    <div ref={register} className="py-3 scroll-mt-28" data-testid="app-connection-github">
      <div className="flex items-center gap-3">
        {conn?.avatarUrl
          ? <img src={conn.avatarUrl} alt="" className="size-9 shrink-0 rounded-full object-cover" />
          : <span className="grid size-9 shrink-0 place-items-center rounded-full bg-stone-900 text-white"><Github className="size-5" /></span>}
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">GitHub</div>
          <p className="break-words text-xs text-muted-foreground" data-testid="github-status">
            {on && <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-600" />}
            {description}
          </p>
          {conn?.lastError && (
            <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" />{conn.lastError}</p>
          )}
          {conn && conn.missingScopes.length > 0 && (
            <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />GitHub didn't grant {conn.missingScopes.join(", ")}.{" "}
              <button type="button" className={linkClass} onClick={() => void connect()}>Reconnect</button>
            </p>
          )}
          <div className="flex flex-wrap gap-x-4">
            {error && <button type="button" className={linkClass} onClick={() => void reload()}>Retry status</button>}
            {on && (
              <button type="button" className={linkClass} aria-expanded={showRepos} onClick={() => setShowRepos(v => !v)} data-testid="github-view-repos">
                {showRepos ? "Hide repositories" : "View repositories"}
              </button>
            )}
            {conn && <a href={conn.profileUrl} target="_blank" rel="noreferrer" className={linkClass}>Open GitHub<ExternalLink className="size-3" /></a>}
          </div>
        </div>
        {loading || busy ? <Loader2 aria-label={loading ? "Loading status" : "Working"} className="size-4 animate-spin" /> : (
          <Switch
            checked={on}
            disabled={Boolean(error) || (!conn && !status?.configured)}
            aria-label={on ? "Disconnect GitHub" : "Connect GitHub"}
            onCheckedChange={toggle}
            className="data-[state=checked]:bg-emerald-700"
            data-testid="github-switch"
          />
        )}
      </div>
      {on && showRepos && <GithubRepos linkClass={linkClass} />}
    </div>
  );
}

function GithubRepos({ linkClass }: { linkClass: string }) {
  const { data, error, reload } = useApiData("github:reach", githubApi.reach);
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.repositories ?? []).filter(r => !q || r.fullName.toLowerCase().includes(q));
  }, [data, query]);

  if (error) {
    return (
      <p className="mt-3 ml-12 text-xs text-amber-700">
        {apiErrorMessage(error)} <button type="button" className={linkClass} onClick={() => void reload()}>Retry</button>
      </p>
    );
  }
  if (!data) return <p className="mt-3 ml-12 flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />Asking GitHub…</p>;

  return (
    <div className="mt-3 ml-12 space-y-2 rounded-lg border p-3" data-testid="github-repos">
      <p className="text-xs text-muted-foreground">
        {data.repositories.length}{data.truncated ? "+" : ""} repositories
        {data.organizations.length > 0 && <> · organizations: {data.organizations.join(", ")}</>}
      </p>
      <p className="text-xs text-muted-foreground">
        An organization's repositories missing? Its owner must approve the Hub once: the organization's Settings on GitHub ›
        Third-party access › OAuth app policy.
      </p>
      <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Find a repository" aria-label="Find a repository" className="h-8" />
      <ul className="max-h-72 divide-y overflow-auto text-sm">
        {shown.map(r => (
          <li key={r.fullName} className="flex items-center gap-2 py-1.5">
            {r.private && <Lock aria-label="Private" className="size-3.5 shrink-0 text-muted-foreground" />}
            <a href={r.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate hover:underline">{r.fullName}</a>
            {r.archived && <span className="text-xs text-muted-foreground">archived</span>}
            <span className="text-xs text-muted-foreground">{r.access}</span>
          </li>
        ))}
        {shown.length === 0 && <li className="py-2 text-xs text-muted-foreground">No repositories match.</li>}
      </ul>
    </div>
  );
}
