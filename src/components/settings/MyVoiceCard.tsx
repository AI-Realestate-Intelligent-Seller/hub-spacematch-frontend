import { Loader2, Mic, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useSession } from "@/auth/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { apiErrorMessage } from "@/lib/apiData";
import { createMyVoice, removeMyVoice, uploadReelClip, useMyVoice } from "@/lib/reelStudioApi";

const MAX_BYTES = 200 * 1024 * 1024;

// Settings → My voice: the agent records themselves once, and Reel Studio can re-voice reels in their own voice.
export function MyVoiceCard() {
  const { user } = useSession();
  const { data, error } = useMyVoice();
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState(user?.name ?? "");
  const [consent, setConsent] = useState(false);
  const [sent, setSent] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  if (!user || (!data && !error)) return null;
  if (data && !data.available) return null; // ElevenLabs isn't configured on this server
  const voice = data?.voice;
  const fish = (voice?.provider ?? data?.provider) === "fish";

  const create = async () => {
    if (!file) return toast.error("Choose a recording first.");
    if (file.size > MAX_BYTES) return toast.error("Use a recording under 200 MB (1–3 minutes is plenty).");
    if (!consent) return toast.error("Tick the consent box first.");
    setBusy(true);
    try {
      setSent(0);
      const clip = await uploadReelClip(file, undefined, bytes => setSent(Math.round((bytes / file.size) * 100)));
      await createMyVoice({ assetId: clip.id, name: name.trim() || user.name || "My voice", consent: true });
      toast.success("Creating your voice. This takes about a minute.");
      setFile(null);
      setConsent(false);
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy(false);
      setSent(null);
    }
  };

  const remove = async () => {
    if (!window.confirm("Remove your voice? Reels already made keep their audio.")) return;
    try {
      await removeMyVoice();
      toast.success("Your voice was removed.");
    } catch (e) {
      toast.error(apiErrorMessage(e));
    }
  };

  return (
    <Card data-testid="my-voice-card">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Mic className="size-4 text-muted-foreground" />
          My voice
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Record yourself once, and Reel Studio can say a reel's words in your own voice. Pick <b>My voice</b> under Voice when you order.
          {fish && " Your voice re-records the reel sentence by sentence, so the words match closely; lip movement is close but not exact."}
        </p>

        {voice?.status === "ready" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3" data-testid="my-voice-ready">
            <div>
              <p className="font-medium">{voice.name}</p>
              <p className="text-sm text-emerald-700">Ready to use in Reel Studio</p>
            </div>
            <Button variant="ghost" size="sm" onClick={remove}><Trash2 className="mr-1 size-4" /> Remove</Button>
          </div>
        )}
        {voice?.status === "cloning" && (
          <p className="flex items-center gap-2 rounded-lg border p-3 text-sm" data-testid="my-voice-cloning">
            <Loader2 className="size-4 animate-spin" /> Creating your voice from the recording. This takes about a minute.
          </p>
        )}
        {voice?.status === "failed" && (
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert" data-testid="my-voice-failed">{voice.error ?? "The voice couldn't be created."}</p>
        )}

        {voice?.status !== "cloning" && (
          <div className="space-y-3">
            <p className="text-sm font-medium">{voice?.status === "ready" ? "Record again to replace it" : "Set it up"}</p>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Record {fish ? "30–60 seconds" : "1–3 minutes"} of yourself talking naturally, in a quiet room, with no music. A phone voice memo or a selfie video works.</li>
              <li>Upload it here, confirm it's your voice, and tap Create.</li>
            </ol>
            <div className="space-y-1.5">
              <Label htmlFor="my-voice-file">Recording (audio or video)</Label>
              <Input id="my-voice-file" type="file" accept="audio/*,video/*" onChange={e => setFile(e.target.files?.[0] ?? null)} disabled={busy} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="my-voice-name">Voice name</Label>
              <Input id="my-voice-name" value={name} onChange={e => setName(e.target.value)} maxLength={60} disabled={busy} />
            </div>
            <label className="flex items-start gap-2 text-sm">
              <Checkbox checked={consent} onCheckedChange={v => setConsent(v === true)} disabled={busy} className="mt-0.5" aria-label="Consent" />
              <span>This recording is my own voice. I agree to SpaceMatch creating an AI copy of it, used only for my own reels, and I can remove it at any time.</span>
            </label>
            {sent !== null && <Progress value={sent} aria-label="Upload progress" />}
            <Button onClick={create} disabled={busy || !file || !consent}>
              {busy ? <><Loader2 className="mr-1 size-4 animate-spin" /> Uploading…</> : voice?.status === "ready" ? "Replace my voice" : "Create my voice"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
