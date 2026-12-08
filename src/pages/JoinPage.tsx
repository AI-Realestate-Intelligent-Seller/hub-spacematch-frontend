// /join/:token: the link in an invite or new-password email. The person chooses a password (typed
// twice), we sign them in, and they land on Home, where the "your details" step and the tour start
// (OnboardingFlow in AppLayout).
import { Check, Loader2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { SIGNED_IN_HOME, useSession } from "@/auth/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { authApi, authErrorMessage, invitesApi } from "@/lib/authApi";

type JoinLink = Awaited<ReturnType<typeof invitesApi.check>>;

const RULES = [
  { test: (p: string) => p.length >= 8, label: "At least 8 characters" },
  { test: (p: string) => /[A-Za-z]/.test(p) && /\d/.test(p), label: "Letters and at least one number" },
];

export function JoinPage() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const { refresh } = useSession();
  const [link, setLink] = useState<JoinLink | null>(null);
  const [linkError, setLinkError] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    invitesApi.check(token)
      .then(l => alive && setLink(l))
      .catch(e => alive && setLinkError(authErrorMessage(e, "This link isn't valid. Ask your SpaceMatch admin for a new one.")));
    return () => { alive = false; };
  }, [token]);

  const rulesOk = RULES.every(r => r.test(password));
  const matches = confirm.length > 0 && confirm === password;
  const invite = link?.purpose !== "reset";
  const first = link?.name?.trim().split(/\s+/)[0];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!rulesOk) return setError("Choose a password with at least 8 characters, including a number.");
    if (!matches) return setError("The two passwords don't match.");
    if (!link) return;
    setSaving(true);
    try {
      await invitesApi.accept(token, password);
      await authApi.signIn(link.email, password);
      await refresh();
      navigate(SIGNED_IN_HOME, { replace: true });
    } catch (err) {
      setError(authErrorMessage(err, "Couldn't save your password. Please try again."));
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-3 text-center">
          <div className="mx-auto mb-2 flex h-16 w-full max-w-[220px] items-center justify-center rounded-2xl bg-[#0A0A0A] px-6">
            <img src="/logo-white.png" alt="SpaceMatch" className="h-7" />
          </div>
          <h1 className="font-['Playfair_Display'] text-3xl font-bold tracking-tight">
            {link ? (invite ? `Welcome${first ? `, ${first}` : ""}` : "Choose a new password") : "Agent Hub"}
          </h1>
          {link && (
            <p className="text-[15px] text-muted-foreground">
              {invite ? "Choose a password to join the SpaceMatch Agent Hub." : "Choose a new password for the Agent Hub."}
            </p>
          )}
        </div>

        <Card variant="elevated">
          <CardContent className="pt-6">
            {!link && !linkError && (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground" role="status">
                <Loader2 className="size-4 animate-spin" /> Checking your link…
              </div>
            )}
            {linkError && (
              <div className="space-y-4 text-center" data-testid="join-link-error">
                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{linkError}</p>
                <Button asChild className="h-11 w-full"><Link to="/login">Go to sign in</Link></Button>
              </div>
            )}
            {link && (
              <form onSubmit={submit} className="space-y-4" data-testid="join-form">
                <div className="space-y-2">
                  <Label htmlFor="join-email">Email</Label>
                  <input id="join-email" value={link.email} readOnly className="h-11 w-full rounded-md border bg-muted/40 px-3 text-sm text-muted-foreground" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="join-password">{invite ? "Password" : "New password"}</Label>
                  <PasswordInput id="join-password" value={password} onChange={e => setPassword(e.target.value)}
                    minLength={8} maxLength={128} autoComplete="new-password" autoFocus className="h-11" required />
                  <ul className="space-y-1 pt-1">
                    {RULES.map(r => {
                      const ok = r.test(password);
                      return (
                        <li key={r.label} className={`flex items-center gap-1.5 text-xs ${ok ? "text-[#246540]" : "text-muted-foreground"}`}>
                          {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />} {r.label}
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="join-confirm">Confirm password</Label>
                  <PasswordInput id="join-confirm" value={confirm} onChange={e => setConfirm(e.target.value)}
                    maxLength={128} autoComplete="new-password" className="h-11" required
                    aria-invalid={confirm.length > 0 && !matches} />
                  {confirm.length > 0 && !matches && <p className="text-xs text-destructive">The passwords don't match yet.</p>}
                </div>
                {error && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
                <Button type="submit" className="h-11 w-full bg-[#9C7434] hover:bg-[#7f5e29]" disabled={saving || !rulesOk || !matches}>
                  {saving && <Loader2 className="size-4 animate-spin" />}
                  {saving ? "Setting up…" : invite ? "Join the Hub" : "Save password"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
