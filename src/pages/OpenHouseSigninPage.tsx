// /open-houses/:id/signin: the host's screen for one open house.
// Two ways in: guests scan the QR, or fill the form on the host's phone/tablet (kiosk).
// The live guest list + each guest's 3-digit check code stop "I already scanned it" from slipping through.
import { ArrowLeft, CheckCircle2, Copy, Download, QrCode, ShieldCheck, Smartphone, Tablet } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { toast } from "sonner";
import { LoadError, Skeleton } from "@/components/hub/FormState";
import { btnDark, btnGold, btnLight, Card } from "@/components/hub/mm";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { openHousesApi } from "@/lib/marketApi";

const fmtDay = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
const fmtTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const fmtAt = (at: string | number) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" });

export function OpenHouseSigninPage() {
  const { id = "" } = useParams();
  const board = useApiData(id ? `open-houses:signin:${id}` : null, () => openHousesApi.signinBoard(id), { pollMs: 5000 });
  const [qr, setQr] = useState("");
  const started = useRef(false);
  const data = board.data;
  const key = data?.allowed ? data.key : null;
  const { reload } = board;

  // First visit: make the event's sign-in key once (the same one after that, so a printed QR keeps working).
  useEffect(() => {
    if (!data?.allowed || data.key || started.current) return;
    started.current = true;
    openHousesApi.startSignin(id).then(() => reload()).catch(err => toast.error(apiErrorMessage(err)));
  }, [data, id, reload]);

  const link = (kiosk: boolean) => {
    if (!key) return "";
    const u = new URL("/f/open-house-signin", window.location.origin);
    u.searchParams.set("oh", key);
    if (kiosk) {
      u.searchParams.set("kiosk", "1");
    }
    return u.toString();
  };
  const qrUrl = link(false);
  useEffect(() => {
    if (qrUrl) void QRCode.toDataURL(qrUrl, { width: 720, margin: 1, color: { dark: "#0A0A0A", light: "#FFFFFF" } }).then(setQr);
  }, [qrUrl]);

  const back = <Link to="/open-houses" className="inline-flex items-center gap-1.5 text-[16px] font-semibold text-stone-700 hover:text-[#0A0A0A]"><ArrowLeft className="size-[18px]" /> Open house calendar</Link>;
  if (board.notFound) return <div className="space-y-3">{back}<Card><p className="text-[17px] text-stone-700">That open house was removed.</p></Card></div>;
  if (!data && board.error) return <div className="space-y-3">{back}<LoadError error={board.error} onRetry={() => void board.reload()} what="the sign-in screen" /></div>;
  if (!data) return <div className="space-y-3">{back}<Skeleton label="Loading the sign-in screen" rows={3} /></div>;
  const { slot } = data;
  if (!data.allowed) {
    return (
      <div className="space-y-3">
        {back}
        <Card><p className="text-[17px] text-stone-700">Only the host, the listing agent or the office can run sign-in for {slot.address}.</p></Card>
      </div>
    );
  }
  const { guests } = data;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      toast.success("Sign-in link copied");
    } catch {
      toast.error("Couldn't copy. Long-press the QR to share it instead.");
    }
  };

  return (
    <div className="space-y-4" data-testid="ohs-page">
      {back}
      <header>
        <h1 className="font-['Playfair_Display'] text-[28px] font-semibold leading-tight text-[#0A0A0A]">{slot.address}</h1>
        <p className="mt-1 text-[17px] text-stone-700">{fmtDay(slot.date)} · {fmtTime(slot.start)}–{fmtTime(slot.end)}{slot.hostName ? ` · host ${slot.hostName}` : ""}</p>
      </header>

      <div className="grid gap-4 md:grid-cols-[1fr_1.1fr]">
        {/* Left: how guests sign in */}
        <div className="space-y-4">
          <Card testid="ohs-qr">
            <div className="mb-2 flex items-center gap-2 text-[19px] font-bold text-[#0A0A0A]"><QrCode className="size-5 text-[#9C7434]" /> Guests scan this</div>
            {qr ? (
              <img src={qr} alt={`Sign-in QR code for ${slot.address}`} className="mx-auto w-full max-w-[340px] rounded-xl ring-1 ring-stone-200" data-testid="ohs-qr-img" />
            ) : (
              <div className="mx-auto grid aspect-square w-full max-w-[340px] place-items-center rounded-xl bg-stone-100 text-[16px] text-stone-600">Making the QR…</div>
            )}
            <p className="mt-2 text-center text-[16px] text-stone-700">Show it on your phone, or print it for the front table.</p>
            {qr && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <a href={qr} download="open-house-signin-qr.png" className={btnLight} title="A PNG you can print"><Download className="size-[18px]" /> Download</a>
                <button type="button" onClick={copy} className={btnLight} title="Copy the sign-in link to text or post it"><Copy className="size-[18px]" /> Copy link</button>
              </div>
            )}
          </Card>
          <Card>
            <div className="mb-1 flex items-center gap-2 text-[19px] font-bold text-[#0A0A0A]"><Tablet className="size-5 text-[#9C7434]" /> Or hand them your device</div>
            <p className="text-[16px] text-stone-700">Opens the form on this phone or tablet. The form clears after each submission. For unattended use, open the link in a signed-out browser.</p>
            <a target="_blank" rel="noopener noreferrer" href={link(true) || undefined} className={`${btnGold} mt-3 w-full ${key ? "" : "pointer-events-none opacity-50"}`} data-testid="ohs-kiosk">
              <Smartphone className="size-[18px]" /> Guest fills it out here
            </a>
          </Card>
        </div>

        {/* Right: live guest list */}
        <div className="space-y-4">
          <Card testid="ohs-list">
            <div className="flex items-baseline justify-between">
              <div className="text-[19px] font-bold text-[#0A0A0A]">Signed in</div>
              <div className="text-[32px] font-bold leading-none text-[#0A0A0A]" data-testid="ohs-count">{guests.length}</div>
            </div>
            <p className="mt-1 text-[15px] text-stone-600">Updates every few seconds. Each guest gets a 3-digit code on their screen.</p>
            {guests.length === 0 ? (
              <p className="mt-4 rounded-xl bg-[#F7F5F1] p-4 text-[16px] text-stone-700">No one yet. Names show up here the moment a guest finishes the form.</p>
            ) : (
              <ul className="mt-3 divide-y divide-stone-200">
                {guests.map(g => (
                  <li key={g._id} className="flex items-center gap-3 py-3" data-testid="ohs-guest">
                    <CheckCircle2 className="size-6 shrink-0 text-emerald-600" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[17px] font-bold text-[#0A0A0A]">{g.name}</div>
                      <div className="truncate text-[15px] text-stone-600">
                        {fmtAt(g.at)} · {g.via === "kiosk" ? "on your device" : "scanned QR"}
                        {g.phone ? ` · ${g.phone}` : g.email ? ` · ${g.email}` : ""}
                        {g.withAgent === "Yes" ? " · has an agent" : ""}
                      </div>
                    </div>
                    {g.code && (
                      <span title="Matches the code on the guest's screen" className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-[18px] font-bold text-emerald-800 ring-1 ring-emerald-200" data-testid="ohs-code">{g.code}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <div className="rounded-2xl bg-[#FBF4E6] p-4 ring-1 ring-[#D9BC8C]">
            <div className="flex items-center gap-2 text-[17px] font-bold text-[#0A0A0A]"><ShieldCheck className="size-5 text-[#7a5a26]" /> Guest says they already scanned?</div>
            <p className="mt-1 text-[16px] leading-snug text-[#3b3226]">
              Ask to see their green “You’re signed in” screen. Its 3-digit code matches a name on this list, and the clock on it is live, so an old screenshot won't pass. Not on the list means not signed in: hand them your device.
            </p>
          </div>
          <Link to="/inbox" className={`${btnDark} w-full`}>Open the leads in my inbox</Link>
        </div>
      </div>
    </div>
  );
}
