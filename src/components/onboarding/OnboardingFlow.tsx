// First visit after joining (invite link or sign-up + email code):
//   1. "Your details" (name, cell, title, license, bio, photo): required once, can't be dismissed.
//   2. Connect Google Drive (optional): their Agent Videos folder is created when they connect.
//   3. Home: Kohda opens and welcomes them (lib/firstRun.ts). When their chat can't, the Hub tour (HubTour) runs instead.
// People already on the Hub were marked done by migration 0031, so they never see this.
import { Camera, Check, FolderPlus, Loader2, Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LanguagePicker } from "@/components/settings/LanguagePicker";
import { DEFAULT_LANGUAGES } from "@/lib/languages";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { SIGNED_IN_HOME, useSession } from "@/auth/session";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SIGNUP_AS_KEY, authErrorMessage, brokerLabel, useBrokers, usersApi } from "@/lib/authApi";
import { setFirstRun, useFirstRun } from "@/lib/firstRun";
import { headshotChanged } from "@/lib/myHeadshot";
import { driveApi } from "@/lib/driveApi";
import { HubTour } from "./HubTour";

type Step = "details" | "drive";

export function OnboardingFlow() {
  const { user, refresh } = useSession();
  const path = useLocation().pathname;
  const [params, setParams] = useSearchParams();
  const [step, setStep] = useState<Step | null>(null);

  // Back from Google's consent screen (connected from step 2).
  useEffect(() => {
    const drive = params.get("drive");
    if (!drive || path !== SIGNED_IN_HOME) return;
    if (drive === "connected") toast.success("Google Drive connected. Your Agent Videos folder is ready.");
    else if (drive === "failed") toast.error("Couldn't connect Google Drive. You can try again from Profile & settings.");
    params.delete("drive");
    setParams(params, { replace: true });
  }, [params, path, setParams]);

  useEffect(() => {
    if (user && !user.onboardedAt && step === null) setStep("details");
  }, [user, step]);

  const firstLook = !!user?.onboardedAt && !user.tourCompletedAt && !step && path === SIGNED_IN_HOME;
  const firstRun = useFirstRun();
  const userId = user?.id;
  useEffect(() => {
    if (firstLook && userId && firstRun === "idle") setFirstRun("welcome");
  }, [firstLook, userId, firstRun]);
  useEffect(() => (userId ? () => setFirstRun("idle") : undefined), [userId]);

  if (!user) return null;
  if (step) {
    return (
      <Dialog open>
        <DialogContent
          showCloseButton={false}
          onEscapeKeyDown={e => e.preventDefault()}
          onInteractOutside={e => e.preventDefault()}
          className="max-h-[92svh] overflow-y-auto border-0 p-0 sm:max-w-lg"
          data-testid="onboarding"
        >
          <div className="rounded-t-lg bg-[#0A0A0A] px-6 pb-5 pt-6 text-white">
            <div className="text-[11px] font-bold tracking-[0.25em] text-[#D9BC8C]">WELCOME TO SPACEMATCH</div>
            <DialogTitle className="mt-2 font-['Playfair_Display'] text-2xl font-bold">
              {step === "details" ? "Tell us about you" : "Connect Google Drive"}
            </DialogTitle>
            <DialogDescription className="mt-1 text-sm text-white/70">
              {step === "details"
                ? "This shows on your business card, CMAs, mailers and your Why SpaceMatch page."
                : "We'll make your own Agent Videos folder so the team can edit your reels."}
            </DialogDescription>
            <StepDots step={step} />
          </div>
          {step === "details" ? (
            <DetailsStep onDone={async () => {
              await refresh();
              const drive = await driveApi.personalStatus().catch(() => null);
              setStep(drive?.configured && !drive.connected ? "drive" : null);
            }} />
          ) : (
            <DriveStep onSkip={() => setStep(null)} />
          )}
        </DialogContent>
      </Dialog>
    );
  }
  // ?tour=1 on Home replays the tour any time (Kohda's "give me a walkthrough" opens /home?tour=1).
  if (path === SIGNED_IN_HOME && params.get("tour") === "1") {
    return <HubTour onDone={() => setParams(p => { p.delete("tour"); return p; }, { replace: true })} />;
  }
  return firstLook && firstRun === "tour" ? <HubTour /> : null;
}

function StepDots({ step }: { step: Step }) {
  return (
    <div className="mt-4 flex items-center gap-2 text-xs text-white/60">
      {(["details", "drive"] as const).map((s, i) => (
        <span key={s} className="flex items-center gap-2">
          <span className={`h-1.5 rounded-full ${s === step ? "w-8 bg-[#D9BC8C]" : "w-4 bg-white/25"}`} />
          {i === 0 && <span className="sr-only">Step {step === "details" ? 1 : 2} of 2</span>}
        </span>
      ))}
    </div>
  );
}

function DetailsStep({ onDone }: { onDone: () => Promise<void> }) {
  const { user } = useSession();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    title: user?.title ?? "",
    licenseNo: user?.licenseNo ?? "",
    bio: user?.bio ?? "",
    brokerId: user?.brokerId ?? "",
    brokerageName: user?.brokerageName ?? "",
    brokeragePhone: user?.brokeragePhone ?? "",
  });
  // Self sign-up chose "joining as" on the sign-up form; invited people keep the role they were invited with.
  const signupAs = typeof window !== "undefined" ? (sessionStorage.getItem(SIGNUP_AS_KEY) as "agent" | "broker" | null) : null;
  const canChooseType = !!signupAs && (user?.role === "agent" || user?.role === "broker");
  const [accountType, setAccountType] = useState<"agent" | "broker">(signupAs ?? (user?.role === "broker" ? "broker" : "agent"));
  const isBroker = canChooseType ? accountType === "broker" : user?.role === "broker";
  const placed = user?.brokerStatus === "active"; // invited by (or for) a broker: already under them
  const brokers = useBrokers(!isBroker && !placed).data;
  const [languages, setLanguages] = useState<string[]>(user?.preferredLanguages?.length ? user.preferredLanguages : DEFAULT_LANGUAGES);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm(f => ({ ...f, [k]: e.target.value }));

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.name.trim().split(/\s+/).length < 2) return setError("Add your first and last name.");
    if (form.phone.replace(/\D/g, "").length < 10) return setError("Add your cell number (10 digits).");
    if (form.licenseNo.trim().length < 3) return setError("Add your license number.");
    setSaving(true);
    try {
      if (photo) headshotChanged((await usersApi.uploadCmaHeadshot(photo)).url);
      await usersApi.completeOnboarding({
        name: form.name, phone: form.phone, title: form.title || null, licenseNo: form.licenseNo.trim(), bio: form.bio || null,
        ...(canChooseType ? { accountType } : {}),
        ...(!isBroker && !placed && form.brokerId ? { brokerId: form.brokerId } : {}),
        brokerageName: form.brokerageName.trim() || null,
        brokeragePhone: form.brokeragePhone.trim() || null,
        preferredLanguages: languages,
      });
      sessionStorage.removeItem(SIGNUP_AS_KEY);
      navigate(SIGNED_IN_HOME, { replace: true });
      await onDone();
    } catch (err) {
      setError(authErrorMessage(err, "Couldn't save your details. Please try again."));
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 px-6 pb-6 pt-5">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="group relative size-16 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9C7434] focus-visible:ring-offset-2"
          aria-label={preview ? "Change your headshot" : "Add a headshot"}
          title={preview ? "Change photo" : "Add photo"}
        >
          <span className="flex size-full items-center justify-center overflow-hidden rounded-full bg-[#F4ECDE] text-[#9C7434] ring-2 ring-[#D9BC8C] transition group-hover:ring-[#9C7434]">
            {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <Camera className="size-6" />}
          </span>
          <span className="absolute -bottom-0.5 -right-0.5 flex size-6 items-center justify-center rounded-full bg-[#9C7434] text-white shadow ring-2 ring-background transition group-hover:scale-110">
            <Pencil className="size-3" aria-hidden />
          </span>
        </button>
        <div className="text-sm">
          <div className="font-semibold">Headshot <span className="font-normal text-muted-foreground">(optional)</span></div>
          <button type="button" onClick={() => fileRef.current?.click()} className="font-medium text-[#9C7434] underline-offset-2 hover:underline">
            {preview ? "Change photo" : "Add photo"}
          </button>
          <div className="text-muted-foreground">JPEG, PNG or WebP, up to 3 MB.</div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={e => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 3 * 1024 * 1024) return setError("Choose a photo up to 3 MB.");
            setError("");
            setPhoto(f);
            setPreview(URL.createObjectURL(f));
          }}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ob-name">Full name</Label>
          <Input id="ob-name" value={form.name} onChange={set("name")} autoComplete="name" maxLength={120} required className="h-11" />
        </div>
        {canChooseType && (
          <fieldset className="space-y-1.5 sm:col-span-2" data-testid="onboarding-account-type">
            <legend className="text-sm font-medium">I'm joining as</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["agent", "broker"] as const).map(t => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={accountType === t}
                  onClick={() => setAccountType(t)}
                  className={`rounded-lg border px-3 py-2 text-left text-sm ${accountType === t ? "border-[#9C7434] bg-[#F4ECDE] font-semibold" : "border-input hover:bg-muted"}`}
                >
                  {t === "agent" ? "An agent" : "A broker"}
                  <span className="block text-xs font-normal text-muted-foreground">{t === "agent" ? "I list and sell" : "I manage a team of agents"}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="ob-phone">Personal cell phone</Label>
          <Input id="ob-phone" value={form.phone} onChange={set("phone")} type="tel" autoComplete="tel" maxLength={40} placeholder="(312) 555-0123" required className="h-11" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="ob-title">Title <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Input id="ob-title" value={form.title} onChange={set("title")} maxLength={120} placeholder="Real Estate Broker" className="h-11" />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ob-lic">License number</Label>
          <Input id="ob-lic" value={form.licenseNo} onChange={set("licenseNo")} maxLength={60} minLength={3} required placeholder="e.g. 475.123456" className="h-11" />
        </div>
        <div className="space-y-3 rounded-xl border border-dashed border-[#D9BC8C] p-3 sm:col-span-2" data-testid="onboarding-brokerage">
          <div className="text-sm font-semibold">
            Brokerage <span className="font-normal text-muted-foreground">(optional)</span>
          </div>
          {isBroker ? (
            <p className="text-xs text-muted-foreground">Agents pick your brokerage when they join. You approve them from your Brokerage dashboard.</p>
          ) : placed ? (
            <p className="text-sm">You're joining <b>{user?.brokerageName || "your broker's brokerage"}</b>.</p>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="ob-broker">Your broker</Label>
              <select id="ob-broker" value={form.brokerId} onChange={set("brokerId")} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Not listed / independent</option>
                {brokers?.map(b => (
                  <option key={b.id} value={b.id}>{brokerLabel(b)}</option>
                ))}
              </select>
              {form.brokerId && <p className="text-xs text-muted-foreground">Your broker approves the request from their dashboard.</p>}
            </div>
          )}
          {!placed && !(form.brokerId && !isBroker) && (
            <div className="space-y-1.5">
              <Label htmlFor="ob-brokerage-name">Brokerage name</Label>
              <Input id="ob-brokerage-name" value={form.brokerageName} onChange={set("brokerageName")} maxLength={160} placeholder="SpaceMatch Realty" className="h-11" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="ob-brokerage-phone">Brokerage office phone</Label>
            <Input id="ob-brokerage-phone" value={form.brokeragePhone} onChange={set("brokeragePhone")} type="tel" maxLength={40} placeholder="(312) 555-0100" className="h-11" />
          </div>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ob-languages">Preferred languages</Label>
          <LanguagePicker id="ob-languages" value={languages} onChange={setLanguages} />
          <p className="text-xs text-muted-foreground">Kohda, your Hub assistant, talks with you in these. Change them any time in Settings.</p>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="ob-bio">Short bio <span className="font-normal text-muted-foreground">(optional)</span></Label>
          <Textarea id="ob-bio" value={form.bio} onChange={set("bio")} maxLength={1500} rows={3} placeholder="A few lines about you and the neighborhoods you work." />
        </div>
      </div>
      {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
      <Button type="submit" disabled={saving} className="h-11 w-full bg-[#9C7434] text-white hover:bg-[#7f5e29]">
        {saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
        {saving ? "Saving…" : "Save and continue"}
      </Button>
    </form>
  );
}

function DriveStep({ onSkip }: { onSkip: () => void }) {
  return (
    <div className="space-y-4 px-6 pb-6 pt-5">
      <div className="flex gap-3 rounded-xl bg-[#F7F5F1] p-4 text-sm">
        <FolderPlus className="mt-0.5 size-5 shrink-0 text-[#9C7434]" />
        <p>
          Sign in with Google and we'll create <b>your Agent Videos folder</b> in the SpaceMatch Drive and share it with you.
          Drop your clips there and the team turns them into reels.
        </p>
      </div>
      <Button asChild className="h-11 w-full bg-[#9C7434] text-white hover:bg-[#7f5e29]">
        <a href={driveApi.connectUrl("agent", SIGNED_IN_HOME)} data-testid="onboarding-connect-drive">Connect Google Drive</a>
      </Button>
      <Button type="button" variant="ghost" className="h-11 w-full" onClick={onSkip}>
        Skip for now
      </Button>
      <p className="text-center text-xs text-muted-foreground">You can connect later from Profile & settings.</p>
    </div>
  );
}
