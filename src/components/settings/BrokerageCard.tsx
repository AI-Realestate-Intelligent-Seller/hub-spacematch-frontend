import { Building2, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useSession } from "@/auth/session";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authErrorMessage, brokerLabel, useBrokers, usersApi } from "@/lib/authApi";

// Settings › Brokerage. Agents: pick their broker (the broker approves), leave, and keep the office number.
// Brokers: their brokerage's name and office number (shown to agents who pick them) + link to the dashboard.
export function BrokerageCard() {
  const { user, refresh } = useSession();
  const isBroker = user?.role === "broker";
  const brokers = useBrokers(user?.role === "agent").data;
  const [pick, setPick] = useState(user?.brokerId ?? "");
  const [name, setName] = useState(user?.brokerageName ?? "");
  const [phone, setPhone] = useState(user?.brokeragePhone ?? "");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setPick(user?.brokerId ?? "");
    setName(user?.brokerageName ?? "");
    setPhone(user?.brokeragePhone ?? "");
  }, [user]);

  if (!user || (user.role !== "agent" && !isBroker)) return null;
  const current = brokers?.find(b => b.id === user.brokerId);
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      await refresh();
      toast.success(done);
    } catch (e) {
      toast.error(authErrorMessage(e, "Couldn't save."));
    } finally {
      setBusy(false);
    }
  };
  const detailsDirty = name !== (user.brokerageName ?? "") || phone !== (user.brokeragePhone ?? "");

  return (
    <Card data-testid="brokerage-card">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Building2 className="size-4 text-muted-foreground" />
          Brokerage
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isBroker ? (
          <p className="text-sm text-muted-foreground">
            Agents choose your brokerage when they join or in their settings; you approve them on your{" "}
            <Link to="/broker" className="font-medium text-foreground underline-offset-2 hover:underline">Brokerage dashboard</Link>.
          </p>
        ) : (
          <div className="space-y-1.5">
            <Label htmlFor="my-broker">Your broker</Label>
            <div className="flex flex-wrap gap-2">
              <select id="my-broker" value={pick} onChange={e => setPick(e.target.value)} className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-sm">
                <option value="">None / independent</option>
                {brokers?.map(b => <option key={b.id} value={b.id}>{brokerLabel(b)}</option>)}
              </select>
              <Button
                size="sm"
                className="h-9"
                disabled={busy || pick === (user.brokerId ?? "")}
                onClick={() => run(() => usersApi.chooseBroker(pick || null), pick ? "Request sent. Your broker approves it from their dashboard." : "You left the brokerage.")}
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                {pick ? "Send request" : "Leave"}
              </Button>
            </div>
            {user.brokerId && (
              <p className="text-xs text-muted-foreground">
                {user.brokerStatus === "pending" ? "Waiting for " : "You're with "}
                <b>{current ? brokerLabel(current) : "your broker"}</b>
                {user.brokerStatus === "pending" ? " to approve your request." : ". They can see your listings and leads and help manage your listings."}
              </p>
            )}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="brokerage-name">Brokerage name</Label>
            <Input id="brokerage-name" value={name} onChange={e => setName(e.target.value)} maxLength={160} className="h-9" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="brokerage-phone">Brokerage office phone</Label>
            <Input id="brokerage-phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} maxLength={40} className="h-9" />
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !detailsDirty}
          onClick={() => run(() => usersApi.updateMe({ brokerageName: name.trim() || null, brokeragePhone: phone.trim() || null }), "Brokerage details saved.")}
        >
          Save brokerage details
        </Button>
      </CardContent>
    </Card>
  );
}
