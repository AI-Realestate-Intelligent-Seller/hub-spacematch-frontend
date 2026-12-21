// /my-page: the agent's public "meet me" page (/m/<slug>) in one easy place, with no tutorial first:
// link, Copy, Open, Share, QR code and where to put it. Staff also get every agent's link.
// Same agent and slug as /why (GET /why), so the link always matches the live roster.
import { Download, ExternalLink, Link2, Loader2, Send, Share2, Users } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useCurrentUser } from "@/auth/session";
import { btnDark, btnLight, Card, CopyBtn, H2, PageHead } from "@/components/hub/mm";
import { agentSlug } from "@/lib/agents";
import { apiErrorMessage } from "@/lib/apiData";
import { profileFor, rosterPhoto } from "@/lib/rosterProfiles";
import { useWhyOverview } from "@/lib/whyApi";

export const pageUrl = (slug: string) =>
  `${/spacematchinc\.com$/.test(window.location.hostname) ? "https://hub.spacematchinc.com" : window.location.origin}/m/${slug}`;

const photoFor = (name: string) => profileFor(agentSlug(name))?.photo ?? rosterPhoto(name);
const ghost =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[16px] font-bold text-white ring-2 ring-white/60 hover:bg-white/10";

function OwnCard({ name }: { name: string }) {
  const slug = agentSlug(name);
  const url = pageUrl(slug);
  const photo = photoFor(name);
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toDataURL(url, { width: 900, margin: 1 }).then(setQr).catch(() => setQr(null));
  }, [url]);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-3xl bg-[#0A0A0A] p-5 text-white shadow-lg md:p-6" data-testid="mypage-card">
        <div className="flex items-center gap-4">
          {photo ? (
            <img src={photo} alt="" className="size-20 rounded-full object-cover ring-4 ring-[#D9BC8C]" />
          ) : (
            <div className="grid size-20 place-items-center rounded-full bg-[#1c1a17] font-['Playfair_Display'] text-3xl text-[#D9BC8C]">{name[0]}</div>
          )}
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-[#D9BC8C]">Your page</p>
            <p className="font-['Playfair_Display'] text-[26px] font-semibold leading-tight">{name}</p>
          </div>
        </div>
        <p className="mt-4 break-all rounded-xl bg-white/10 px-4 py-3 text-[18px] font-semibold" data-testid="mypage-url">{url}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <CopyBtn text={url} label="Copy link" testid="mypage-copy" icon={Link2} light />
          <a href={url} target="_blank" rel="noreferrer" className={ghost} data-testid="mypage-open">
            <ExternalLink className="size-[18px]" /> Open it
          </a>
          {canShare && (
            <button type="button" className={`col-span-2 ${ghost}`} onClick={() => navigator.share({ title: `${name} · SpaceMatch`, url }).catch(() => {})}>
              <Share2 className="size-[18px]" /> Share
            </button>
          )}
        </div>
      </div>

      <Card testid="mypage-where">
        <H2>Where to put it</H2>
        <ol className="space-y-3 text-[17px] leading-snug text-stone-800">
          <li><b>Instagram bio:</b> Instagram → your profile → Edit profile → Links → Add external link → paste → Done.</li>
          <li><b>Facebook and TikTok:</b> Edit profile → Website (or Links) → paste.</li>
          <li><b>Email:</b> paste it at the end of your emails, or as the website link in your email signature.</li>
          <li><b>Texts:</b> tap Copy link and paste it after "Here's a quick look at how I work:".</li>
        </ol>
      </Card>

      <Card>
        <H2>QR code</H2>
        <p className="text-[16px] text-stone-700">For open house signs, flyers or your phone screen. Scanning it opens your page.</p>
        {qr && <img src={qr} alt="QR code for your page" className="mx-auto mt-3 w-56 rounded-xl" data-testid="mypage-qr" />}
        {qr && (
          <a href={qr} download={`${slug}-page-qr.png`} className={`${btnDark} mt-3 w-full`}>
            <Download className="size-[18px]" /> Download QR
          </a>
        )}
      </Card>

      <Card>
        <H2>Want to see who opens it?</H2>
        <p className="text-[16px] text-stone-700">
          This link is the same for everyone, so it isn't tracked per person. For a prospect you're talking to, send a personal link
          instead ("Prepared for Jane"), and you see the moment they open it.
        </p>
        <Link to="/why" className={`${btnLight} mt-3 w-full`}>
          <Send className="size-[18px]" /> Send a personal tracked link
        </Link>
      </Card>
    </div>
  );
}

function TeamList({ agents }: { agents: { name: string; email: string }[] }) {
  const [q, setQ] = useState("");
  const rows = agents.filter(a => a.name.toLowerCase().includes(q.trim().toLowerCase()));
  const all = agents.map(a => `${a.name}: ${pageUrl(agentSlug(a.name))}`).join("\n");
  return (
    <Card testid="mypage-team">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-[19px] font-bold text-[#0A0A0A]">
            <Users className="size-5 text-[#9C7434]" /> Every agent's page ({agents.length})
          </h2>
          <p className="mt-0.5 text-[15px] text-stone-700">
            All links start with {pageUrl("").replace(/\/m\/$/, "").replace(/^https?:\/\//, "")}. Copy gives the full link.
          </p>
        </div>
        <CopyBtn text={all} label="Copy all" light testid="mypage-copy-all" />
      </div>
      <input
        value={q}
        onChange={e => setQ(e.target.value)}
        placeholder="Find an agent"
        aria-label="Find an agent"
        className="mt-3 w-full rounded-xl border-2 border-stone-300 bg-white px-3.5 py-3 text-[17px] outline-none focus:border-[#0A0A0A]"
      />
      <ul className="mt-3 divide-y divide-stone-100">
        {rows.map(a => {
          const url = pageUrl(agentSlug(a.name));
          const photo = photoFor(a.name);
          return (
            <li key={a.email} className="flex items-center gap-3 py-3" data-testid="mypage-agent">
              {photo ? (
                <img src={photo} alt="" className="size-11 shrink-0 rounded-full object-cover" />
              ) : (
                <div className="grid size-11 shrink-0 place-items-center rounded-full bg-[#F7F5F1] font-bold text-[#9C7434]">{a.name[0]}</div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-semibold leading-tight text-[#0A0A0A]">{a.name}</p>
                <p className="mt-0.5 break-all text-[15px] leading-snug text-stone-700">{url.replace(/^https?:\/\/[^/]+/, "")}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <CopyBtn text={url} label="Copy" light />
                <a href={url} target="_blank" rel="noreferrer" className={`${btnLight} px-3`} aria-label={`Open ${a.name}'s page`}>
                  <ExternalLink className="size-[18px]" />
                </a>
              </div>
            </li>
          );
        })}
        {rows.length === 0 && <li className="py-3 text-[16px] text-stone-600">No agent matches "{q}".</li>}
      </ul>
    </Card>
  );
}

export function MyPagePage() {
  const me = useCurrentUser();
  const { data, error } = useWhyOverview();
  const loading = !data && !error;
  // Staff not on the roster get another agent back from /why: only show "Your page" when it's really theirs.
  const own = data && me && data.agent.email.toLowerCase() === me.email.toLowerCase() ? data.agent : null;
  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-6" data-testid="mypage">
      <PageHead
        title="My page (link in bio)"
        sub="Your own page with your photo, your story and what SpaceMatch does for sellers and buyers. Put it in your Instagram bio, texts and emails."
      />
      {loading ? (
        <div className="grid min-h-[30vh] place-items-center">
          <Loader2 className="size-6 animate-spin text-stone-400" />
        </div>
      ) : own ? (
        <OwnCard name={own.name} />
      ) : (
        !data?.isStaff && (
          <Card>
            <p className="text-[17px] text-stone-700">
              {error ? apiErrorMessage(error) : "You aren't on the agent roster yet, so there's no page yet."} Ask an admin to add you to the team roster.
            </p>
          </Card>
        )
      )}
      {data?.isStaff && <TeamList agents={data.agents} />}
    </div>
  );
}
