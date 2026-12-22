import {
  Check,
  DollarSign,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader2,
  Pencil,
  Play,
  Plus,
  X,
} from "lucide-react";
import { useState } from "react";
import { LoadError } from "@/components/hub/FormState";
import { ReportDownloadButton, ReportPreviewDialog, StatusPill } from "@/components/cma/shared";
import { apiErrorMessage, notifyDataChanged, useApiData } from "@/lib/apiData";
import { cmaBuilderApi, dateTime, type ListingCmaRequest } from "@/lib/cmaBuilderApi";
import { cmaApi, cmaErrorMessage } from "@/lib/cmaApi";
import { Link } from "react-router";
import { formatAddress } from "../../convex/address";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

const STATUS: Record<string, { label: string; cls: string }> = {
  submitted: { label: "Queued", cls: "bg-stone-200 text-stone-800" },
  building: { label: "Building", cls: "bg-amber-100 text-amber-900" },
  needs_info: { label: "Needs info", cls: "bg-orange-100 text-orange-900" },
  approval: { label: "Waiting for approval", cls: "bg-violet-100 text-violet-900" },
  ready: { label: "Ready", cls: "bg-emerald-100 text-emerald-900" },
  revision: { label: "Updating", cls: "bg-sky-100 text-sky-900" },
  failed: { label: "Problem", cls: "bg-red-100 text-red-900" },
};

const money = (n?: number, lease?: "residential" | "commercial") =>
  n === undefined
    ? ""
    : n.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: lease === "commercial" ? 2 : 0,
      }) +
      (lease === "commercial"
        ? "/SF/yr"
        : lease === "residential"
          ? "/mo"
          : "");

type PriceTarget = {
  id: string;
  // Lease CMAs price rent: residential $/mo, commercial $/SF/yr.
  lease?: "residential" | "commercial";
  address: string;
  listPrice?: number;
  recommended?: number;
  low?: number;
  high?: number;
};

const parseMoney = (s: string) => {
  const t = s
    .trim()
    .toLowerCase()
    .replace(/[$,\s]/g, "");
  const m = t.match(/^(\d+(?:\.\d+)?)([km]?)$/);
  if (!m) return Number.NaN;
  const mult = m[2] === "m" ? 1_000_000 : m[2] === "k" ? 1_000 : 1;
  return Math.round(Number(m[1]) * mult * 100) / 100;
};

function ListPriceDialog({
  target,
  onClose,
}: {
  target: PriceTarget | null;
  onClose: () => void;
}) {
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const L = target?.lease;
  const n = L ? parseMoney(price) : Math.round(parseMoney(price));
  const valid = Number.isFinite(n) && n >= (L ? 1 : 10000);
  const word = L ? "asking rent" : "list price";
  const outside =
    valid &&
    target?.low !== undefined &&
    target?.high !== undefined &&
    (n < target.low || n > target.high);

  const save = async () => {
    if (!target || !valid) return;
    setSaving(true);
    try {
      await cmaApi.setListPrice(target.id, n, note.trim().slice(0, 500) || undefined);
      toast.success(
        `${L ? "Asking rent" : "List price"} saved. The PDF and workbook are being updated.`,
      );
      setPrice("");
      setNote("");
      onClose();
    } catch (e) {
      toast.error(cmaErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={!!target} onOpenChange={o => !o && onClose()}>
      <DialogContent data-testid="list-price-dialog">
        <DialogHeader>
          <DialogTitle>Change the {word}</DialogTitle>
          <DialogDescription>
            {target?.address}. The PDF and comps workbook are rebuilt at
            your {word}. The {L ? "rent" : "value"} range stays as built.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg bg-muted px-3 py-2">
              <div className="text-xs text-muted-foreground">
                {L ? "Rent range" : "Value range"}
              </div>
              <div className="font-medium">
                {money(target?.low, L)}–{money(target?.high, L)}
              </div>
            </div>
            <div className="rounded-lg bg-muted px-3 py-2">
              <div className="text-xs text-muted-foreground">
                Suggested {L ? "rent" : "list"}
              </div>
              <div className="font-medium">
                {money(target?.recommended ?? target?.listPrice, L)}
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new-list-price">
              New {word}
              {L === "commercial" ? " ($/SF/yr)" : L ? " ($/mo)" : ""}
            </Label>
            <Input
              id="new-list-price"
              data-testid="new-list-price"
              inputMode="numeric"
              placeholder={
                L === "commercial"
                  ? "e.g. 28.50"
                  : L
                    ? "e.g. 2,450"
                    : "e.g. 499,900"
              }
              value={price}
              onChange={e => setPrice(e.target.value)}
              className="bg-white"
              autoFocus
            />
            {valid && (
              <p className="text-xs text-muted-foreground">
                {money(n, L)}
                {outside && (
                  <span className="text-amber-700">
                    {" "}
                    · outside the value range. That's fine if it's your call,
                    but the report will show it.
                  </span>
                )}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="list-price-note">Why (optional)</Label>
            <Textarea
              id="list-price-note"
              placeholder="e.g. seller wants to test the market at 499; new roof not in comps"
              value={note}
              onChange={e => setNote(e.target.value)}
              className="bg-white"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={save}
            disabled={!valid || saving}
            data-testid="save-list-price"
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            Update CMA
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const lz = (r: { reportType?: string; kind?: string }) =>
  r.reportType === "lease"
    ? r.kind === "commercial"
      ? ("commercial" as const)
      : ("residential" as const)
    : undefined;

/** Admins, when the monthly limits are on: let a CMA over the limit go ahead, or decline it. */
function ApprovalButtons({ decide }: { decide: (approve: boolean) => Promise<unknown> }) {
  const [busy, setBusy] = useState<boolean | null>(null);
  const run = async (approve: boolean) => {
    setBusy(approve);
    try {
      await decide(approve);
      if (approve) toast.success("Approved. It's in the queue.");
      else toast("Declined");
      notifyDataChanged();
    } catch (e) {
      toast.error(apiErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      <Button size="sm" data-testid="approve-cma" disabled={busy !== null} onClick={() => void run(true)}>
        {busy === true ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Approve
      </Button>
      <Button size="sm" variant="outline" data-testid="decline-cma" disabled={busy !== null} onClick={() => void run(false)}>
        {busy === false ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />} Decline
      </Button>
    </>
  );
}

function ListingRequestCard({ request, canDecide }: { request: ListingCmaRequest; canDecide: boolean }) {
  const [preview, setPreview] = useState(false);
  const canView = ["published", "superseded", "ready_for_review", "draft"].includes(request.status);
  return (
    <Card data-testid="request-row">
      <CardContent className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{request.address}</span>
            <StatusPill status={request.status} />
          </div>
          <p className="text-sm text-muted-foreground">
            {request.requestedByName} · submitted {dateTime(request.createdAt)} · version {request.version}
          </p>
          <p className="text-sm text-muted-foreground">Comparable source · {request.providerLabel}</p>
          {request.status === "approval" && request.progressNote && <p className="text-sm text-muted-foreground">{request.progressNote}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 sm:max-w-[16rem] sm:justify-end">
          {canDecide && request.status === "approval" && <ApprovalButtons decide={approve => cmaBuilderApi.decideApproval(request.id, approve)} />}
          {canView && <>
            <ReportDownloadButton load={(format, download) => cmaBuilderApi.pdf(request.id, format, download)} format="pdf" />
            <ReportDownloadButton load={(format, download) => cmaBuilderApi.pdf(request.id, format, download)} format="pptx" />
          </>}
          {canView && (
            <Button size="sm" variant="outline" onClick={() => setPreview(true)}>
              <FileText className="size-4" /> View report
            </Button>
          )}
          <Button size="sm" variant="ghost" asChild>
            <Link to={`/listings/${request.listingId}/cma`}>Open CMA Builder</Link>
          </Button>
        </div>
      </CardContent>
      {canView && <ReportPreviewDialog open={preview} onOpenChange={setPreview} load={() => cmaBuilderApi.pdf(request.id)} title={`CMA report · version ${request.version}`} description="Uses the same report layout and included content as the downloaded seller PDF." />}
    </Card>
  );
}

/** CMAs other agents shared with me (view only). Hidden when there are none. */
function SharedWithMe() {
  const { data } = useApiData("cma:shared", cmaBuilderApi.sharedWithMe, { pollMs: 60_000 });
  if (!data?.items.length) return null;
  return (
    <section className="space-y-3" aria-labelledby="shared-h" data-testid="shared-with-me">
      <div>
        <h2 id="shared-h" className="flex items-center gap-2 text-xl font-bold"><Eye className="size-5 text-primary" /> Shared with me</h2>
        <p className="text-sm text-muted-foreground">CMAs other agents let you view. View only.</p>
      </div>
      {data.items.map(item => (
        <Card key={item.listingId} data-testid="shared-row">
          <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{item.address}</span>
                {item.status && <StatusPill status={item.status} />}
              </div>
              <p className="text-sm text-muted-foreground">
                {item.agentName}'s listing · shared by {item.sharedByName} on {dateTime(item.sharedAt)}
                {item.estimatedValue != null && <> · value <strong className="text-foreground">${Math.round(item.estimatedValue).toLocaleString("en-US")}</strong></>}
              </p>
              {!item.ready && <p className="text-sm text-muted-foreground">Still being built. You can open it once it's ready for review.</p>}
            </div>
            <Button size="sm" variant={item.ready ? "default" : "outline"} asChild>
              <Link to={`/requests/shared/${item.listingId}`}><Eye className="size-4" /> View CMA</Link>
            </Button>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}

export function RequestsPage() {
  const { data: rows, error, reload } = useApiData("cma:list", () => cmaApi.list(), { pollMs: 60_000 });
  const builder = useApiData("cma:builder-requests", cmaBuilderApi.requests, { pollMs: 5000 });
  // A request moved to the CMA Builder shows as its builder card (when listed there), not twice.
  const inBuilder = new Set((builder.data ?? []).map(b => b.id));
  const entries = [
    ...(rows ?? []).filter(row => !row.builderReportId || !inBuilder.has(row.builderReportId)).map(row => ({ kind: "legacy" as const, row, at: row._creationTime })),
    ...(builder.data ?? []).map(row => ({ kind: "builder" as const, row, at: Date.parse(row.createdAt) })),
  ].sort((a, b) => b.at - a.at);
  const quota = useApiData("cma:quota", () => cmaApi.quota(), { pollMs: 120_000 }).data;
  // Approve / Decline only while the monthly limits are on (Admin › Listings › CMA limits).
  const canDecide = !!quota?.isAdmin && quota.limitsOn;
  // Admins: CMAs waiting for approval first (the approval email links here).
  if (canDecide) entries.sort((a, b) => Number(b.row.status === "approval") - Number(a.row.status === "approval"));
  const loading = (rows === undefined && !error) || (builder.data === undefined && !builder.error);
  const me = useApiData("cma:me", () => cmaApi.me()).data;
  const [priceTarget, setPriceTarget] = useState<PriceTarget | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  // Older requests still waiting in the queue (nothing picks them up now except the CMA Builder move).
  const queued = (rows ?? []).filter(r => !r.builderReportId && (r.status === "submitted" || r.status === "revision"));
  const startOne = async (id: string) => {
    setStarting(id);
    try {
      const res = await cmaApi.start(id);
      if (res.listingId && res.status === "building") toast.success("Started in the CMA Builder. Collecting comparables now.");
      else toast.error(res.statusNote ?? "The CMA couldn't start. Check the request's details.");
      notifyDataChanged();
      await Promise.all([reload(), builder.reload()]);
    } catch (err) {
      toast.error(cmaErrorMessage(err));
    } finally {
      setStarting(null);
    }
  };
  const startQueued = async () => {
    setStarting("all");
    try {
      const res = await cmaApi.dispatch(5);
      toast.success(`${res.moved} started in the CMA Builder${res.needsInfo ? `, ${res.needsInfo} need details` : ""}.`);
      notifyDataChanged();
      await Promise.all([reload(), builder.reload()]);
    } catch (err) {
      toast.error(cmaErrorMessage(err));
    } finally {
      setStarting(null);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {me?.isAdmin ? "All agents" : "Your requests"}
          </p>
          <h1 className="text-3xl font-bold">CMA requests</h1>
          {!me?.isAdmin && (
            <p className="text-muted-foreground">
              Requests you submitted and CMAs the office prepared for you.
            </p>
          )}
          {quota?.limitsOn && quota.agentName && !quota.isAdmin && (
            <p className="text-sm text-muted-foreground" data-testid="cma-quota-line">
              {quota.agentUsed} of {quota.agentCap} CMAs used this month.
            </p>
          )}
          {canDecide && quota.pendingApproval > 0 && (
            <p className="text-sm font-medium text-violet-900" data-testid="cma-pending-line">
              {quota.pendingApproval} waiting for your approval.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {me?.isAdmin && queued.length > 0 && (
            <Button variant="outline" disabled={starting !== null} onClick={() => void startQueued()} data-testid="start-queued">
              {starting === "all" ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />} Start {Math.min(5, queued.length)} queued
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/lease">
              <Plus className="size-4" /> Lease CMA
            </Link>
          </Button>
          <Button asChild>
            <Link to="/new">
              <Plus className="size-4" /> New request
            </Link>
          </Button>
        </div>
      </div>

      {rows === undefined && error && <LoadError error={error} onRetry={() => void reload()} what="your full-form CMA requests" />}
      {builder.data === undefined && builder.error && <LoadError error={builder.error} onRetry={() => void builder.reload()} what="your listing CMA requests" />}
      {entries.length === 0 && loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : entries.length === 0 ? (
        !error && !builder.error && <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No requests yet.{" "}
            <Link to="/new" className="text-primary underline">
              Request your first CMA
            </Link>
            .
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {entries.map(entry => {
            if (entry.kind === "builder") return <ListingRequestCard key={`builder-${entry.row.id}`} request={entry.row} canDecide={canDecide} />;
            const r = entry.row;
            const s = STATUS[r.status] ?? STATUS.submitted;
            return (
              <Card key={`legacy-${r._id}`} data-testid="request-row">
                <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">
                        {formatAddress(r)}
                      </span>
                      <Badge className={`${s.cls} border-0`}>{s.label}</Badge>
                      {r.kind === "commercial" && (
                        <Badge variant="outline">Commercial</Badge>
                      )}
                      {r.reportType === "lease" && (
                        <Badge variant="outline" data-testid="lease-badge">
                          Lease
                        </Badge>
                      )}
                      {r.investor && Object.keys(r.investor).length > 0 && (
                        <Badge variant="outline" data-testid="investor-badge">
                          Investor
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {r.clientName} · {r.agentName} · submitted{" "}
                      {new Date(r._creationTime).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </p>
                    {r.listPrice !== undefined && (
                      <p className="text-sm" data-testid="price-line">
                        {lz(r) ? "Rent" : "Value"} {money(r.valueLow, lz(r))}–
                        {money(r.valueHigh, lz(r))} ·{" "}
                        {lz(r) ? "ask" : "list at"}{" "}
                        <strong>{money(r.listPrice, lz(r))}</strong>
                        {r.agentListPrice !== undefined &&
                          r.recommendedListPrice !== undefined &&
                          r.recommendedListPrice !== r.agentListPrice && (
                            <span className="text-muted-foreground">
                              {" "}
                              (agent's price; suggested{" "}
                              {money(r.recommendedListPrice, lz(r))})
                            </span>
                          )}
                      </p>
                    )}
                    {r.attachments.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {r.attachments.length} document
                        {r.attachments.length === 1 ? "" : "s"} attached:{" "}
                        {r.attachments.map((a, i) => (
                          <span key={a.storageId}>
                            {i > 0 && ", "}
                            {a.url ? (
                              <a
                                href={a.url}
                                target="_blank"
                                rel="noreferrer"
                                className="underline"
                              >
                                {a.name}
                              </a>
                            ) : (
                              a.name
                            )}
                          </span>
                        ))}
                      </p>
                    )}
                    {r.statusNote && (
                      <p className="text-sm text-muted-foreground whitespace-pre-line">
                        {r.statusNote}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2 shrink-0 flex-wrap sm:justify-end sm:max-w-[16rem]">
                    {canDecide && r.status === "approval" && <ApprovalButtons decide={approve => cmaApi.decideApproval(r._id, approve)} />}
                    {r.builderListingId ? (
                      <Button size="sm" asChild>
                        <Link to={`/listings/${r.builderListingId}/cma`}><Eye className="size-4" /> Open in CMA Builder</Link>
                      </Button>
                    ) : (
                      ["submitted", "revision", "needs_info", "failed"].includes(r.status) && (
                        <Button size="sm" variant="outline" disabled={starting !== null} onClick={() => void startOne(r._id)} data-testid="start-in-builder">
                          {starting === r._id ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />} Start in CMA Builder
                        </Button>
                      )
                    )}
                    {r.pdfUrl && (
                      <Button size="sm" asChild>
                        <a href={r.pdfUrl} target="_blank" rel="noreferrer">
                          <Download className="size-4" /> CMA PDF
                        </a>
                      </Button>
                    )}
                    {r.workbookUrl && (
                      <Button size="sm" variant="outline" asChild>
                        <a
                          href={r.workbookUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <FileSpreadsheet className="size-4" /> Comps
                        </a>
                      </Button>
                    )}
                    {(r.status === "ready" || r.status === "revision") &&
                      !r.builderReportId &&
                      r.listPrice !== undefined && (
                        <Button
                          size="sm"
                          variant="outline"
                          data-testid="edit-list-price"
                          onClick={() =>
                            setPriceTarget({
                              id: r._id,
                              lease: lz(r),
                              address: formatAddress(r),
                              listPrice: r.listPrice,
                              recommended: r.recommendedListPrice,
                              low: r.valueLow,
                              high: r.valueHigh,
                            })
                          }
                        >
                          <DollarSign className="size-4" />{" "}
                          {lz(r) ? "Asking rent" : "List price"}
                        </Button>
                      )}
                    <Button
                      size="sm"
                      variant="ghost"
                      asChild
                      data-testid="edit-details"
                    >
                      <Link
                        to={
                          r.reportType === "lease"
                            ? `/lease/${r._id}/edit`
                            : `/requests/${r._id}/edit`
                        }
                      >
                        <Pencil className="size-4" /> Edit details
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <SharedWithMe />
      <ListPriceDialog
        target={priceTarget}
        onClose={() => setPriceTarget(null)}
      />
    </div>
  );
}
