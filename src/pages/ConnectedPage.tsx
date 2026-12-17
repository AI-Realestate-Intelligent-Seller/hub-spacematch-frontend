// /connected?app=google-calendar&result=connected: where a one-time connect link ends (made by Kohda, often in Slack).
// Gmail links also carry &listing=<id>, for a link back to that listing.
// No sign-in needed: it only says how it went. The connection itself belongs to the person's Hub account, so it
// works in the Hub and in Slack alike.
import { CheckCircle2, CircleAlert } from "lucide-react";
import { useSearchParams } from "react-router";

const APPS: Record<string, string> = { "google-drive": "Google Drive", "google-calendar": "Google Calendar", "google-mail": "Gmail" };
const RESULTS: Record<string, [ok: boolean, title: string, text: string]> = {
  connected: [true, "is connected", "You can close this tab and go back to Slack or the Hub. It's the same connection in both."],
  cancelled: [false, "wasn't connected", "You cancelled on Google's screen. Ask Kohda for a new link when you're ready."],
  "no-access": [false, "wasn't connected", "Google didn't give the Hub access to your calendar. Ask Kohda for a new link and tick the calendar box on Google's screen."],
  expired: [false, "link has expired", "Connect links work once, for 15 minutes. Ask Kohda for a new one, or connect it in the Hub under Settings › App connections."],
  failed: [false, "wasn't connected", "Something went wrong talking to Google. Try again in a minute with a new link."],
};

export function ConnectedPage() {
  const [params] = useSearchParams();
  const app = APPS[params.get("app") ?? ""] ?? "The connection";
  const [ok, title, text] = RESULTS[params.get("result") ?? ""] ?? RESULTS.failed!;
  const listing = params.get("listing");
  const heading = params.get("result") === "expired" ? `This ${app === "The connection" ? "connect" : app} ${title}` : `${app} ${title}`;
  return (
    <div className="min-h-screen bg-[#F7F5F1]">
      <div className="bg-[#0A0A0A] px-5 py-4"><img src="/logo-white.png" alt="SpaceMatch" className="h-7" /></div>
      <main className="mx-auto max-w-md px-5 py-12 text-center text-[#0A0A0A]" data-testid="connected-page">
        {ok ? <CheckCircle2 className="mx-auto size-12 text-emerald-600" /> : <CircleAlert className="mx-auto size-12 text-amber-600" />}
        <h1 className="mt-4 font-['Playfair_Display'] text-2xl font-bold">{heading}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-stone-600">{text}</p>
        {listing
          ? <a href={`/listings/${encodeURIComponent(listing)}`} className="mt-6 inline-block text-sm font-semibold text-[#9C7434] underline">Open the listing in the Hub</a>
          : <a href="/settings?app=connections" className="mt-6 inline-block text-sm font-semibold text-[#9C7434] underline">Open App connections in the Hub</a>}
      </main>
    </div>
  );
}
