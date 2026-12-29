import { ArrowLeft, Loader2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { useSession } from "@/auth/session";
import { ApiError } from "@/lib/api";
import { ALLOWED_EMAIL_DOMAIN, SIGNUP_AS_KEY, authApi, authErrorMessage, domainsLabel, isAllowedSignupEmail, useLoginDomains } from "@/lib/authApi";
import { CodeHeader, CodeInput, resendLabel, useCodeTimer } from "./SignIn";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { Input } from "./ui/input";
import { PasswordInput } from "./ui/password-input";
import { Label } from "./ui/label";

// Sign-up against the new backend: create account → 6-digit email code → signed in → "your details"
// step and the Hub tour (components/onboarding/OnboardingFlow.tsx).
// Only emails at the domains admins allow (Settings › Login domains) can sign up; the backend enforces it too.
type Step = "signUp" | { email: string; password: string };

export function SignUp() {
  const { refresh } = useSession();
  const domains = useLoginDomains();
  const [step, setStep] = useState<Step>("signUp");
  const [joinAs, setJoinAs] = useState<"agent" | "broker">(() => (sessionStorage.getItem(SIGNUP_AS_KEY) as "broker" | null) ?? "agent");
  const [error, setError] = useState("");
  const [existing, setExisting] = useState<string | null>(null); // this email already has an account
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const timer = useCodeTimer();

  if (step === "signUp") {
    return (
      <Card variant="elevated">
        <CardContent className="pt-6">
          <form
            onSubmit={async e => {
              e.preventDefault();
              setError("");
              setExisting(null);
              const form = new FormData(e.currentTarget);
              const name = String(form.get("name") ?? "");
              const email = String(form.get("email") ?? "").trim().toLowerCase();
              const password = String(form.get("password") ?? "");
              if (password !== String(form.get("confirm") ?? "")) {
                setError("The two passwords don't match.");
                return;
              }
              if (!isAllowedSignupEmail(email, domains)) {
                setError(`Only ${domainsLabel(domains)} email addresses can sign up.`);
                return;
              }
              setLoading(true);
              try {
                await authApi.signUp(name, email, password);
                sessionStorage.setItem(SIGNUP_AS_KEY, joinAs); // applied on the "your details" step
                timer.restart(); // code just sent: start the 10-minute countdown
                setStep({ email, password });
              } catch (err) {
                if (err instanceof ApiError && err.code?.startsWith("USER_ALREADY_EXISTS")) setExisting(email);
                else setError(authErrorMessage(err, "Could not create account. Please try again."));
              } finally {
                setLoading(false);
              }
            }}
            className="space-y-4"
          >
            <fieldset className="space-y-2" data-testid="signup-join-as">
              <legend className="text-sm font-medium">I'm joining as</legend>
              <div className="grid grid-cols-2 gap-2">
                {(["agent", "broker"] as const).map(t => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={joinAs === t}
                    onClick={() => setJoinAs(t)}
                    className={`rounded-lg border px-3 py-2 text-left text-sm transition ${joinAs === t ? "border-primary bg-primary/5 font-semibold" : "border-input hover:bg-muted"}`}
                  >
                    {t === "agent" ? "Agent" : "Broker"}
                    <span className="block text-xs font-normal text-muted-foreground">{t === "agent" ? "I list and sell" : "I manage agents"}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" type="text" placeholder="Your name" autoComplete="name" className="h-11" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" placeholder={`you@${domains?.[0] ?? ALLOWED_EMAIL_DOMAIN}`} autoComplete="email" className="h-11" required />
              <p className="text-xs text-muted-foreground">Use an email at {domainsLabel(domains)}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <PasswordInput id="password" name="password" placeholder="••••••••" minLength={8} maxLength={128} autoComplete="new-password" className="h-11" required />
              <p className="text-xs text-muted-foreground">At least 8 characters</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm">Confirm password</Label>
              <PasswordInput id="confirm" name="confirm" placeholder="••••••••" minLength={8} maxLength={128} autoComplete="new-password" className="h-11" required />
            </div>
            {error && <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{error}</p>}
            {existing && (
              <div role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="account-exists">
                An account with {existing} already exists.{" "}
                <Link to="/login" state={{ email: existing }} className="font-semibold underline underline-offset-2">
                  Continue to login
                </Link>
              </div>
            )}
            <Button type="submit" className="w-full h-11" disabled={loading}>
              {loading && <Loader2 className="size-4 animate-spin" />}
              {loading ? "Creating account..." : "Create Account"}
            </Button>
          </form>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="elevated">
      <CardContent className="pt-6">
        <CodeHeader title="Check your email" email={step.email} timer={timer} />
        <form
          onSubmit={async e => {
            e.preventDefault();
            setError("");
            setLoading(true);
            const code = String(new FormData(e.currentTarget).get("code") ?? "");
            try {
              await authApi.verifyEmail(step.email, code);
              await authApi.signIn(step.email, step.password);
              await refresh(); // PublicOnlyRoute then moves the user on
            } catch (err) {
              setError(authErrorMessage(err, "Invalid or expired code. Please try again."));
            } finally {
              setLoading(false);
            }
          }}
          className="space-y-4"
        >
          <CodeInput label="Verification Code" />
          {info && <p className="text-sm text-muted-foreground">{info}</p>}
          {error && <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">{error}</p>}
          <Button type="submit" className="w-full h-11" disabled={loading || timer.expired}>
            {loading && <Loader2 className="size-4 animate-spin" />}
            {loading ? "Verifying..." : "Verify Email"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            disabled={resending || loading || !timer.expired}
            onClick={async () => {
              setError("");
              setInfo("");
              setResending(true);
              try {
                await authApi.sendCode(step.email, "email-verification");
                setInfo("A new code is on its way.");
                timer.restart();
              } catch (err) {
                setError(authErrorMessage(err));
              } finally {
                setResending(false);
              }
            }}
          >
            {resending && <Loader2 className="size-4 animate-spin" />}
            {resendLabel(timer, resending)}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => setStep("signUp")}>
            <ArrowLeft className="size-4" />
            Back to sign up
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
