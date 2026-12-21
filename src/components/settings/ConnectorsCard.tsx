// Settings › Connectors (admins only): each admin's own connections, for Kohda and the Coding desk to work with.
// GitHub: Connect sends the admin to GitHub to approve the Hub with their own account (every repository it can
// reach), GitHub sends them back here (?github=connected#connectors). Admins never see each other's connections.
// Nothing in the Hub uses the connection yet.
import { CheckCircle2, ExternalLink, Github, Loader2, Lock, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { githubApi, useGithubStatus } from "@/lib/githubApi";

const linkClass = "inline-flex items-center gap-1 text-sm font-medium text-[#795a25] underline";
const when = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

const RESULT: Record<string, [ok: boolean, text: string]> = {
  connected: [true, "GitHub connected."],
  cancelled: [false, "GitHub wasn't connected (you cancelled on GitHub's page)."],
  expired: [false, "That GitHub sign-in took too long. Press Connect again."],
  failed: [false, "GitHub didn't let the Hub in. Try again in a minute."],
  "not-configured": [false, "GitHub isn't set up on this Hub yet. Ask the developers."],
};

export function ConnectorsCard() {
  return (
    <Card id="connectors" className="scroll-mt-24" data-testid="connectors">
      <CardHeader>
        <CardTitle>Connectors</CardTitle>
        <p className="text-sm text-muted-foreground">Your own accounts, for Kohda and the Coding desk. Each admin connects their own; no one else sees yours.</p>
      </CardHeader>
      <CardContent className="divide-y">
        <GithubConnector />
      </CardContent>
    </Card>
  );
}

function GithubConnector() {
  const { data: status, error, reload } = useGithubStatus(true);
  const conn = status?.connection;
  const [busy, setBusy] = useState(false);
  const [showRepos, setShowRepos] = useState(false);
  const [params, setParams] = useSearchParams();
  const handled = useRef(false);

  // Back from GitHub: say how it went once, clean the URL, show the section.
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
    document.getElementById("connectors")?.scrollIntoView({ block: "start" });
  }, [params, setParams]);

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

  const loading = status === undefined && !error;
  const description = !status
    ? error ? "Couldn't load the GitHub connection." : "Loading…"
    : !conn
      ? status.configured
        ? "Connect your GitHub account to give the Hub access to every repository you can reach."
        : "GitHub sign-in isn't set up on this Hub yet (GITHUB_OAUTH_CLIENT_ID and GITHUB_OAUTH_CLIENT_SECRET)."
      : [conn.name ? `${conn.name} (@${conn.login})` : `@${conn.login}`, conn.needsReconnect ? "Needs reconnecting" : "Connected",
        `since ${when(conn.connectedAt)}`].join(" · ");

  return (
    <div className="py-3" data-testid="connector-github">
      <div className="flex items-center gap-3">
        {conn?.avatarUrl
          ? <img src={conn.avatarUrl} alt="" className="size-9 shrink-0 rounded-full" />
          : <span className="grid size-9 shrink-0 place-items-center rounded-full bg-stone-900 text-white"><Github className="size-5" /></span>}
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">GitHub</div>
          <p className="break-words text-xs text-muted-foreground" data-testid="github-status">
            {conn && !conn.needsReconnect && <CheckCircle2 className="mr-1 inline size-3.5 text-emerald-600" />}
            {description}
          </p>
          {conn?.lastError && (
            <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" />{conn.lastError}</p>
          )}
          {conn && conn.missingScopes.length > 0 && (
            <p className="mt-1 flex items-start gap-1.5 text-xs text-amber-700">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />GitHub didn't grant {conn.missingScopes.join(", ")}. Reconnect to fix it.
            </p>
          )}
          <div className="flex flex-wrap gap-x-4">
            {error && <button type="button" className={linkClass} onClick={() => void reload()}>Retry</button>}
            {conn && <a href={conn.profileUrl} target="_blank" rel="noreferrer" className={linkClass}>Open on GitHub<ExternalLink className="size-3" /></a>}
            {conn && !conn.needsReconnect && (
              <button type="button" className={linkClass} onClick={() => setShowRepos(v => !v)} data-testid="github-show-repos">
                {showRepos ? "Hide repositories" : "Show repositories"}
              </button>
            )}
            {conn && <button type="button" className={`${linkClass} text-destructive`} disabled={busy} onClick={() => void disconnect()}>Disconnect</button>}
          </div>
        </div>
        {loading || busy ? <Loader2 aria-label={loading ? "Loading status" : "Working"} className="size-4 animate-spin" /> : (
          (!conn || conn.needsReconnect || conn.missingScopes.length > 0) && (
            <Button size="sm" disabled={!status?.configured} onClick={() => void connect()} data-testid="github-connect">
              {conn ? "Reconnect" : "Connect"}
            </Button>
          )
        )}
      </div>
      {conn && showRepos && <GithubRepos />}
    </div>
  );
}

function GithubRepos() {
  const { data, error, reload } = useApiData("github:reach", githubApi.reach);
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.repositories ?? []).filter(r => !q || r.fullName.toLowerCase().includes(q));
  }, [data, query]);

  if (error) {
    return (
      <p className="mt-3 text-xs text-amber-700">
        {apiErrorMessage(error)} <button type="button" className={linkClass} onClick={() => void reload()}>Retry</button>
      </p>
    );
  }
  if (!data) return <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="size-3.5 animate-spin" />Asking GitHub…</p>;

  return (
    <div className="mt-3 space-y-2 rounded-lg border p-3" data-testid="github-repos">
      <p className="text-xs text-muted-foreground">
        {data.repositories.length}{data.truncated ? "+" : ""} repositories
        {data.organizations.length > 0 && <> · organizations: {data.organizations.join(", ")}</>}
      </p>
      <p className="text-xs text-muted-foreground">
        An organization's repositories missing? Its owner must approve the Hub once: GitHub › the organization's Settings ›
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
