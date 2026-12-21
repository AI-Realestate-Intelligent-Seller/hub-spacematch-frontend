import { useCurrentUser, useSession } from "@/auth/session";
import { authApi, authErrorMessage } from "@/lib/authApi";
import { ChevronRight, Loader2, Moon, Palette, Sun, User } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useTheme } from "@/contexts/ThemeContext";
import { AppConnectionsCard } from "@/components/settings/AppConnectionsCard";
import { ConnectorsCard } from "@/components/settings/ConnectorsCard";
import { NotificationsCard } from "@/components/settings/NotificationsCard";
import { InstallCard } from "@/components/hub/InstallCard";
import { ProfileCard } from "@/components/settings/ProfileCard";
import { BrokerageCard } from "@/components/settings/BrokerageCard";
import { MyVoiceCard } from "@/components/settings/MyVoiceCard";
import { TeamManagementCard } from "@/components/settings/TeamManagementCard";
import { StripeCard } from "@/components/hub/StripeCard";
import { toast } from "sonner";
import { DriveOwnerCard } from "@/components/hub/DriveCards";
import { useMyHeadshot } from "@/lib/myHeadshot";

export function SettingsPage() {
  const user = useCurrentUser(); // new backend session
  const headshot = useMyHeadshot(user?._id);
  const { theme, toggleTheme, switchable } = useTheme();
  const { signOut } = useSession();
  const [deleteReason, setDeleteReason] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  // "/settings#notifications" (from the Home search): scroll to that card once it has loaded, and flash it.
  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      const el = document.getElementById(id);
      if (!el?.firstElementChild && ++tries < 25) return;
      window.clearInterval(timer);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.classList.add("settings-flash");
      window.setTimeout(() => el.classList.remove("settings-flash"), 1600);
    }, 120);
    return () => window.clearInterval(timer);
  }, [location.hash, location.key]);
  const emailPasswordAvailable = true; // email + password is the new backend's sign-in

  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [passwordStep, setPasswordStep] = useState<"request" | "verify">(
    "request",
  );

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await authApi.requestPasswordReset(user?.email || "");
      setPasswordStep("verify");
    } catch (err) {
      setError(authErrorMessage(err, "Could not send reset code. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = user?.email || "";
    const newPassword = String(formData.get("newPassword") ?? "");

    try {
      await authApi.resetPassword(email, String(formData.get("code") ?? ""), newPassword);
      // Resetting signs out every device; sign this one back in with the new password.
      await authApi.signIn(email, newPassword);
      setSuccess("Password changed successfully!");
      setTimeout(() => {
        setChangePasswordOpen(false);
        setPasswordStep("request");
        setSuccess("");
      }, 1500);
    } catch (err) {
      setError(authErrorMessage(err, "Invalid code or password. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setLoading(true);
    setError("");

    try {
      await authApi.requestDeletion(deleteReason);
      toast.success("Request sent. Your access is closed and an admin will finish deleting your account.");
      await signOut();
      navigate("/");
    } catch (e) {
      setError(authErrorMessage(e, "Could not send your request. Please try again."));
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-2xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
          Settings
        </h1>
        <p className="text-muted-foreground mt-1">Your profile, account and connected tools</p>
      </div>

      <Card className="overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent" />
        <CardContent className="-mt-10 pb-6">
          <div className="flex items-end gap-4">
            <Avatar className="size-16 border-4 border-background shadow-lg">
              {headshot.url && <AvatarImage src={headshot.url} alt="Your headshot" onError={headshot.failed} />}
              <AvatarFallback className="text-xl bg-primary text-primary-foreground">
                {user?.name?.charAt(0).toUpperCase() || (
                  <User className="size-6" />
                )}
              </AvatarFallback>
            </Avatar>
            <div className="pb-1">
              <p className="font-semibold">{user?.name || "User"}</p>
              <p className="text-sm text-muted-foreground">{user?.email}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div id="profile" className="settings-section"><ProfileCard /></div>

      <div id="brokerage" className="settings-section"><BrokerageCard /></div>

      <AppConnectionsCard />

      <div id="notifications" className="settings-section"><NotificationsCard /></div>

      <Card id="install" className="settings-section">
        <CardHeader><CardTitle>Hub on your phone</CardTitle></CardHeader>
        <CardContent><InstallCard dismissible={false} /></CardContent>
      </Card>

      <div id="voice" className="settings-section"><MyVoiceCard /></div>

      {user?.role === "admin" && <div id="team" className="settings-section"><TeamManagementCard /></div>}
      {user?.role === "admin" && <div id="drive" className="settings-section"><DriveOwnerCard /></div>}
      {user?.role === "admin" && <div className="settings-section"><ConnectorsCard /></div>}

      <div id="payments" className="settings-section"><StripeCard /></div>


      <Card id="appearance" className="settings-section">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="size-4 text-muted-foreground" />
            Appearance
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {switchable ? (
            <div className="flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50">
              <div className="flex items-center gap-4">
                <div className="size-10 rounded-full bg-secondary flex items-center justify-center">
                  {theme === "light" ? (
                    <Moon className="size-5 text-foreground" />
                  ) : (
                    <Sun className="size-5 text-foreground" />
                  )}
                </div>
                <div>
                  <Label htmlFor="dark-mode" className="font-medium">
                    Dark mode
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Toggle description goes here
                  </p>
                </div>
              </div>
              <Switch
                id="dark-mode"
                checked={theme === "dark"}
                onCheckedChange={toggleTheme}
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground px-4 py-2">
              Theme follows your system preference
            </p>
          )}
        </CardContent>
      </Card>

      <Card id="account" className="settings-section">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="size-4 text-muted-foreground" />
            Account
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1">
          {emailPasswordAvailable && (
            <button
              onClick={() => setChangePasswordOpen(true)}
              className="w-full flex items-center justify-between rounded-lg border p-4 transition-colors hover:bg-muted/50 text-left"
            >
              <div>
                <p className="font-medium text-sm">Change password</p>
                <p className="text-sm text-muted-foreground">
                  Update your password
                </p>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>
          )}
          {user?.role !== "admin" && <button
            onClick={() => setDeleteAccountOpen(true)}
            className="w-full flex items-center justify-between rounded-lg border border-destructive/20 p-4 transition-colors hover:bg-destructive/5 text-left"
          >
            <div>
              <p className="font-medium text-sm text-destructive">
                Delete account
              </p>
              <p className="text-sm text-muted-foreground">
                Ask to delete your account
              </p>
            </div>
            <ChevronRight className="size-4 text-destructive" />
          </button>}
        </CardContent>
      </Card>

      {emailPasswordAvailable && (
        <Dialog open={changePasswordOpen} onOpenChange={setChangePasswordOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Change Password</DialogTitle>
              <DialogDescription>
                {passwordStep === "request"
                  ? "We'll send a verification code to your email."
                  : "Enter the code from your email and your new password."}
              </DialogDescription>
            </DialogHeader>

            {passwordStep === "request" ? (
              <form onSubmit={handleRequestPasswordReset}>
                <div className="py-4">
                  <p className="text-sm text-muted-foreground">
                    A reset code will be sent to:{" "}
                    <span className="font-medium text-foreground">
                      {user?.email}
                    </span>
                  </p>
                </div>
                {error && (
                  <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2 mb-4">
                    {error}
                  </p>
                )}
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setChangePasswordOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading && <Loader2 className="size-4 animate-spin" />}
                    Send Code
                  </Button>
                </DialogFooter>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="code">Verification Code</Label>
                  <Input
                    id="code"
                    name="code"
                    type="text"
                    placeholder="Enter code from email"
                    autoComplete="one-time-code"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newPassword">New Password</Label>
                  <Input
                    id="newPassword"
                    name="newPassword"
                    type="password"
                    placeholder="••••••••"
                    minLength={8}
                    autoComplete="new-password"
                    required
                  />
                </div>
                {error && (
                  <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}
                {success && (
                  <p className="text-sm text-success bg-success/10 rounded-lg px-3 py-2">
                    {success}
                  </p>
                )}
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setPasswordStep("request");
                      setError("");
                    }}
                  >
                    Back
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading && <Loader2 className="size-4 animate-spin" />}
                    Change Password
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={deleteAccountOpen} onOpenChange={setDeleteAccountOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              You'll be signed out and won't be able to sign in again. A SpaceMatch admin then deletes your
              account for good (or restores it if you change your mind; just ask them).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="delete-reason">Why are you leaving? (optional)</Label>
            <textarea id="delete-reason" value={deleteReason} onChange={e => setDeleteReason(e.target.value)} maxLength={500}
              className="min-h-[80px] w-full rounded-lg border border-input bg-background p-3 text-sm" />
          </div>
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteAccountOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteAccount}
              disabled={loading}
            >
              {loading && <Loader2 className="size-4 animate-spin" />}
              Delete my account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
