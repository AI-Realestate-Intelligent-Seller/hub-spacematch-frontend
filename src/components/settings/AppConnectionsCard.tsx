import { ExternalLink, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { toast } from "sonner";
import { useCurrentUser } from "@/auth/session";
import { useApiData, apiErrorMessage } from "@/lib/apiData";
import { driveApi } from "@/lib/driveApi";
import { PROFILE_APPS, appSlug, profileAppPath, toolHref } from "@/lib/hub";
import { toolSetupApi, useToolSetup } from "@/lib/toolSetupApi";
import { useDriveConnectResult } from "@/components/hub/DriveCards";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { CalendarConnectionRow } from "./CalendarConnectionRow";
import { DotloopConnectionRow } from "./DotloopConnectionRow";
import { FubConnectionRow } from "./FubConnectionRow";
import { GithubConnectionRow } from "./GithubConnectionRow";
import { LobConnectionRow } from "./LobConnectionRow";
import { SlackConnectionRow } from "./SlackConnectionRow";

const driveName = "Google Drive";
const linkClass = "inline-flex items-center gap-1 text-sm font-medium text-[#795a25] underline";
const rowClass = "flex items-center gap-3 py-3 scroll-mt-28";

export function AppConnectionsCard() {
  const [params] = useSearchParams();
  const selected = params.get("app");
  const section = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<string, HTMLDivElement>());
  const user = useCurrentUser();
  const setup = useToolSetup();
  const drive = useApiData("drive:personal", driveApi.personalStatus);
  const [saving, setSaving] = useState<string | null>(null);
  useDriveConnectResult();

  useEffect(() => {
    if (!selected) return;
    (rows.current.get(selected) ?? section.current)?.scrollIntoView({ block: "start" });
  }, [selected]);

  async function toggle(tool: string, checked: boolean) {
    if (saving) return;
    if (tool === driveName && checked) {
      window.location.assign(driveApi.connectUrl("agent", profileAppPath(driveName)));
      return;
    }
    if (tool === driveName && !window.confirm("Disconnect your personal Google Drive from the Hub? Your files will stay in Google Drive.")) return;
    setSaving(tool);
    try {
      if (tool === driveName) {
        await driveApi.disconnect("agent");
        toast.success("Personal Google Drive disconnected");
      } else {
        await toolSetupApi.toggle(tool, checked);
      }
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setSaving(null);
    }
  }

  return (
    <Card ref={section} id="connections" className="scroll-mt-24" data-testid="app-connections">
      <CardHeader>
        <CardTitle>App connections</CardTitle>
      </CardHeader>
      <CardContent className="divide-y">
        {PROFILE_APPS.map(app => {
          const slug = appSlug(app.name);
          const register = (node: HTMLDivElement | null) => {
            if (node) rows.current.set(slug, node);
            else rows.current.delete(slug);
          };
          if (app.name === "Follow Up Boss") {
            return <FubConnectionRow key={slug} app={app} register={register} selected={selected === slug} linkClass={linkClass} />;
          }
          if (app.name === "dotloop") {
            return <DotloopConnectionRow key={slug} app={app} register={register} linkClass={linkClass} />;
          }
          const personalDrive = app.name === driveName;
          const checked = personalDrive ? Boolean(drive.data?.connected) : Boolean(setup.data?.includes(app.name));
          const source = personalDrive ? drive : setup;
          const loading = source.data === undefined && !source.error;
          const description = personalDrive
            ? drive.data?.googleEmail ?? (drive.data && !drive.data.configured ? "Google sign-in is unavailable" : "Connect your personal Google account")
            : app.note;
          return (
            <div key={slug} ref={register} className={rowClass} data-testid={`app-connection-${slug}`}>
              <img src={app.icon} alt="" className="size-9 shrink-0 object-contain" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">{app.name}</div>
                <p className="break-words text-xs text-muted-foreground">{description}</p>
                {source.error && <button type="button" className={linkClass} onClick={() => void source.reload()}>Retry status</button>}
                {(!personalDrive || checked) && <a href={toolHref(app)} target="_blank" rel="noreferrer" className={linkClass}>Open {personalDrive ? "My Drive" : app.name}<ExternalLink className="size-3" /></a>}
              </div>
              {loading || saving === app.name ? <Loader2 aria-label={loading ? "Loading status" : "Saving"} className="size-4 animate-spin" /> : (
                <Switch
                  checked={checked}
                  disabled={Boolean(saving || source.error || (personalDrive && !drive.data?.configured && !checked))}
                  aria-label={personalDrive ? "Connect personal Google Drive" : `Mark ${app.name} ready`}
                  onCheckedChange={value => void toggle(app.name, value)}
                  className="data-[state=checked]:bg-emerald-700"
                />
              )}
            </div>
          );
        })}
        <CalendarConnectionRow
          register={node => { if (node) rows.current.set("google-calendar", node); else rows.current.delete("google-calendar"); }}
          linkClass={linkClass}
        />
        <SlackConnectionRow
          register={node => { if (node) rows.current.set("slack", node); else rows.current.delete("slack"); }}
          linkClass={linkClass}
        />
        <LobConnectionRow
          register={node => { if (node) rows.current.set("lob", node); else rows.current.delete("lob"); }}
          selected={selected === "lob"}
          linkClass={linkClass}
        />
        {user?.role === "admin" && (
          <GithubConnectionRow
            register={node => { if (node) rows.current.set("github", node); else rows.current.delete("github"); }}
            linkClass={linkClass}
          />
        )}
      </CardContent>
    </Card>
  );
}
