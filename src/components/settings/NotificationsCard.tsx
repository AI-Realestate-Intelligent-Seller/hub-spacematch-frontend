// Settings → Notifications: turn them on for this phone/computer, send a test, pick which kinds to get,
// and see (or remove) the other devices that get them.
import { Bell, BellRing, Loader2, Smartphone, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { apiErrorMessage } from "@/lib/apiData";
import { needsHomeScreen, notificationsApi, useNotificationSettings, useThisDevicePush } from "@/lib/pushApi";

const when = (t: number) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function NotificationsCard() {
  const settings = useNotificationSettings();
  const device = useThisDevicePush(settings?.vapidKey);
  const [saving, setSaving] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  async function toggleDevice(value: boolean) {
    try {
      if (value) {
        await device.enable();
        toast.success("Notifications on for this device");
      } else {
        await device.disable();
        toast.success("Notifications off for this device");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : apiErrorMessage(err));
    }
  }

  async function toggleCategory(id: string, on: boolean) {
    setSaving(id);
    try {
      await notificationsApi.setCategory(id, on);
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setSaving(null);
    }
  }

  async function test() {
    setTesting(true);
    try {
      const r = await notificationsApi.test();
      toast.success(r.sent ? `Test sent to ${r.sent} device${r.sent === 1 ? "" : "s"}. It should pop up in a few seconds.` : "No device took the test. Turn notifications off and on again.");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    } finally {
      setTesting(false);
    }
  }

  async function removeDevice(id: string) {
    try {
      await notificationsApi.removeDevice({ id });
      toast.success("Device removed");
    } catch (err) {
      toast.error(apiErrorMessage(err));
    }
  }

  const loading = settings === undefined;
  const iosHint = needsHomeScreen();

  return (
    <Card id="notifications" className="scroll-mt-24" data-testid="notifications-card">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bell className="size-4" /> Notifications
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <Loader2 className="size-4 animate-spin" aria-label="Loading" />
        ) : !settings.configured ? (
          <p className="text-sm text-muted-foreground">Notifications aren't set up on this Hub yet. Ask the developers.</p>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <Smartphone className="size-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold">This device</div>
                <p className="text-xs text-muted-foreground">
                  {!device.supported
                    ? iosHint
                      ? "On iPhone: Share → Add to Home Screen, open the Hub from that icon, then turn this on."
                      : "This browser can't show notifications."
                    : device.on
                      ? "On: new leads, CMAs and the rest pop up here even when the Hub is closed."
                      : "Off: turn on to get alerts here."}
                </p>
              </div>
              {device.on === null && device.supported ? (
                <Loader2 className="size-4 animate-spin" aria-label="Checking" />
              ) : (
                <Switch
                  checked={!!device.on}
                  disabled={!device.supported || device.busy}
                  onCheckedChange={v => void toggleDevice(v)}
                  aria-label="Notifications on this device"
                  className="data-[state=checked]:bg-emerald-700"
                  data-testid="push-device-switch"
                />
              )}
            </div>
            {device.supported && iosHint && (
              <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">On iPhone, notifications only work after you add the Hub to your Home Screen (Share → Add to Home Screen) and open it from the icon.</p>
            )}

            {settings.devices.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold">Your devices</div>
                  <Button size="sm" variant="outline" onClick={() => void test()} disabled={testing} data-testid="push-test">
                    {testing ? <Loader2 className="size-4 animate-spin" /> : <BellRing className="size-4" />} Send a test
                  </Button>
                </div>
                {settings.devices.map(d => (
                  <div key={d._id} className="flex items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">{d.device ?? "Browser"}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{d.lastSentAt ? `last alert ${when(d.lastSentAt)}` : `added ${when(d.createdAt)}`}</span>
                    <button type="button" onClick={() => void removeDevice(d._id)} className="shrink-0 rounded p-1 text-muted-foreground hover:text-destructive" aria-label={`Remove ${d.device ?? "device"}`}>
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-1 border-t pt-3">
              <div className="text-sm font-semibold">What to notify me about</div>
              {settings.categories.map(c => (
                <div key={c.id} className="flex items-center gap-3 py-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm">{c.label}</div>
                    <p className="text-xs text-muted-foreground">{c.description}</p>
                  </div>
                  {saving === c.id ? (
                    <Loader2 className="size-4 animate-spin" aria-label="Saving" />
                  ) : (
                    <Switch checked={c.on} onCheckedChange={v => void toggleCategory(c.id, v)} aria-label={c.label} data-testid={`push-cat-${c.id}`} />
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
