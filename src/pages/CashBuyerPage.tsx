// /cash/:agent — an agent's cash-buyer / investor landing page (no login).
// Markup and styles match the original Hub page (research-beforehand/Latest Viktor Work/src/pages/CashBuyersPage.tsx);
// data comes from GET /forms/cash-buyer/context and submissions go to POST /cash-buyer/submissions.
import { phoneProblem } from "@/lib/phoneCheck";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router";
import { agentByEmail } from "@/lib/agents";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { photos } from "@/lib/cashPhotos";
import { formsApi, type BuyerMode } from "@/lib/formsApi";
import { profileFor } from "@/lib/rosterProfiles";
import { submissionIdForForm } from "@/lib/submissionId";
import { OFFICE_ADDRESS } from "../../convex/officeDefs";
import "./cash-buyer.css";

type Mode = "res" | "com";
type PhKey = keyof typeof photos;
const MODE: Record<Mode, BuyerMode> = { res: "Residential", com: "Commercial" };

// Original Hub wording for each buy-box group: the question above the chips and the short label in the ticket.
const COPY: Record<string, { q: string; label: string }> = {
  area: { q: "Where do you buy?", label: "Areas" },
  price: { q: "Price range", label: "Price range" },
  style: { q: "Style of home", label: "Style" },
  beds: { q: "Bedrooms", label: "Beds" },
  baths: { q: "Bathrooms", label: "Baths" },
  strategy: { q: "What's your play?", label: "Strategy" },
  funds: { q: "How do you fund?", label: "Funding" },
  ptype: { q: "Property type", label: "Type" },
  size: { q: "Building size", label: "Size" },
  occupancy: { q: "Occupancy", label: "Occupancy" },
};

const FACTS: Record<Mode, [string, string][]> = {
  res: [
    ["Address or area", "Beds, baths, square feet and style."],
    ["Asking price", "What it takes to get the deal."],
    ["ARV", "After-repair value from nearby sold comps."],
    ["Rehab estimate", "A realistic budget for the work."],
    ["Rent comps", "What it rents for, if it's a hold."],
    ["Photos", "The full set, one click away."],
    ["Access and timeline", "How to see it, when it has to close."],
    ["Terms", "Cash or hard money, earnest money, assignment or not."],
  ],
  com: [
    ["Address and zoning", "Location, lot size and zoning."],
    ["Asking price", "Plus price per square foot."],
    ["NOI and cap rate", "From the current rent roll."],
    ["Rent roll and leases", "Tenants, rents, terms and expirations."],
    ["Building size", "Square feet, units and parking."],
    ["Expenses and taxes", "Operating costs and the tax bill."],
    ["Photos and plans", "Photos, and floor plans when we have them."],
    ["Access and terms", "Tours, NDA if needed, how it's selling."],
  ],
};

// Agent-written "why" copy. Anyone else gets their roster/meet-page bio.
const WHY: Record<string, { quote: string; paras: string[]; stats: string[] }> = {
  "newell-broadway": {
    quote: "\u201cI got licensed because there weren\u2019t enough agents who could properly help investors.\u201d",
    paras: [
      "Newell owns condos, single-family homes and multifamily buildings himself, and founded NBX Capital Investments to help new investors get funded. He grew up in the south suburbs and knows the blocks these deals sit on.",
      "He reads every deal before it goes out. If the numbers don\u2019t work for him, it doesn\u2019t go to you.",
    ],
    stats: ["Investor and broker", "Founder, NBX Capital", "SpaceMatch Inc."],
  },
};

const RIBBON = ["South Side", "East Side", "West Side", "North Side", "South suburbs", "West suburbs", "Fix and flip", "Buy and hold", "Retail", "Mixed-use", "Industrial"];

function Img({ k, cls = "", lazy = true }: { k: PhKey; cls?: string; lazy?: boolean }) {
  return <img className={cls} src={`/cash/${k}.jpg`} alt={photos[k].alt} loading={lazy ? "lazy" : "eager"} />;
}

export function CashBuyerPage() {
  const { agent = "" } = useParams();
  return <BuyerList key={agent} slug={agent} />;
}

function BuyerList({ slug }: { slug: string }) {
  const { data, error, reload, notFound } = useApiData(`cash:${slug}`, () => formsApi.cashContext(slug));
  const [mode, setMode] = useState<Mode>("res");
  const [picks, setPicks] = useState<Record<Mode, Record<string, string[]>>>({ res: {}, com: {} });
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", notes: "" });
  const [hp, setHp] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<Partial<Record<Mode, boolean>>>({});
  const ids = useRef<Partial<Record<Mode, string>>>({});
  const bbRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (data) document.title = `${data.agentName} · Cash buyer list · SpaceMatch`;
  }, [data]);

  if (!data) {
    return (
      <div className="grid min-h-svh place-content-center gap-4 bg-[#F7F5F1] p-6 text-center text-[18px] text-stone-700" role="status">
        {notFound ? (
          <>This page isn&apos;t available. Please ask your SpaceMatch agent for a new link.</>
        ) : error ? (
          <>
            {apiErrorMessage(error)}
            <button type="button" className="underline" onClick={() => void reload()}>Try again</button>
          </>
        ) : (
          <Loader2 className="mx-auto size-6 animate-spin" aria-label="Loading" />
        )}
      </div>
    );
  }

  const agent = agentByEmail(data.rosterEmail);
  const prof = slug.includes("~") ? undefined : profileFor(slug);
  const name = data.agentName;
  const first = name.split(" ")[0];
  const phone = agent?.phone ?? "";
  const digits = phone.replace(/\D/g, "").slice(-10);
  const tel = digits ? `+1${digits}` : "";
  const photo = prof?.photo ?? agent?.photo ?? null;
  const lic = prof?.lic || agent?.lic || "";
  const why = WHY[slug.toLowerCase()];
  const whyParas = why?.paras ?? (agent?.bio ? [agent.bio] : [prof?.p1, prof?.p2].filter((x): x is string => !!x));
  const credits = [...new Set(Object.values(photos).map(p => p.credit))];

  const fields = data.buyBoxes[MODE[mode]];
  const cur = picks[mode];
  const rows = fields.filter(f => cur[f.id]?.length).map(f => [COPY[f.id]?.label ?? f.label, cur[f.id].join(", ")] as const);
  const isDone = !!done[mode];

  const scrollTo = (el: HTMLElement | null) => el?.scrollIntoView({ behavior: "smooth", block: "start" });
  const toggle = (g: string, o: string, one: boolean) =>
    setPicks(p => {
      const list = p[mode][g] ?? [];
      const next = list.includes(o) ? list.filter(x => x !== o) : one ? [o] : [...list, o];
      return { ...p, [mode]: { ...p[mode], [g]: next } };
    });
  const goForm = () => {
    scrollTo(formRef.current);
    setTimeout(() => formRef.current?.querySelector("input")?.focus({ preventScroll: true }), 600);
  };
  const pickList = (m: Mode) => {
    setMode(m);
    setErr("");
    scrollTo(bbRef.current);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || isDone) return;
    setErr("");
    if (!form.fullName.trim()) return setErr("Please add your name");
    if (!form.phone.trim() && !form.email.trim()) return setErr("Please add a phone number or an email so we can send you deals");
    if (phoneProblem(form.phone)) return setErr(phoneProblem(form.phone));
    const answers: Record<string, string> = { ...form, buyerType: MODE[mode] };
    for (const f of fields) if (cur[f.id]?.length) answers[f.id] = cur[f.id].join(", ");
    for (const k of Object.keys(answers)) if (!answers[k].trim()) delete answers[k];
    setBusy(true);
    try {
      const submissionId = (ids.current[mode] ??= submissionIdForForm());
      await formsApi.submit("cash-buyer", { agent: slug, answers, submissionId, website: hp || undefined });
      setDone(d => ({ ...d, [mode]: true }));
      setTimeout(() => scrollTo(formRef.current), 50);
    } catch (x) {
      setErr(apiErrorMessage(x));
    } finally {
      setBusy(false);
    }
  };

  const Seg = ({ testid }: { testid?: string }) => (
    <div className="seg" role="tablist" data-testid={testid}>
      {(["res", "com"] as const).map(m => (
        <button key={m} type="button" role="tab" aria-selected={mode === m} className={mode === m ? "on" : ""} disabled={busy} onClick={() => { setMode(m); setErr(""); }}>
          {MODE[m]}
        </button>
      ))}
    </div>
  );

  const callBtn = tel ? <a className="btn l" href={`tel:${tel}`}>Call or text {phone}</a> : null;

  return (
    <div className="sm-cb" data-mode={mode} data-testid="cash-page">
      <div className="topbar"><div className="wrap"><img src="/logo-white.png" alt="SpaceMatch" /></div></div>

      <section className="hero"><div className="wrap hgrid">
        <div>
          <span className="pill"><i />{name}&apos;s buyer list</span>
          <h1 className="res">Chicagoland deals <em>before</em> they hit the market.</h1>
          <h1 className="com">Commercial deals <em>before</em> they hit the market.</h1>
          <p className="lead res">Flips, rentals and 2–4 units, matched to your area, price, beds and baths. Every alert comes with the numbers already run.</p>
          <p className="lead com">Retail, mixed-use, industrial and 5+ unit buildings, matched to your area, price and size. Every alert comes with NOI, cap rate and the rent roll.</p>
          <p className="seglab">I&apos;m buying</p>
          <Seg testid="cash-mode" />
          <div className="acts" style={{ marginTop: 26 }}>
            <button type="button" className="btn p" onClick={goForm}>Join the buyer list ↓</button>
            {callBtn}
          </div>
          <div className="trust"><span>Free to join</span><span>Only deals that fit your buy box</span><span>Leave any time</span></div>
        </div>
        <div className="mosaic">
          <div className="m1"><Img k="twoflat" cls="res" lazy={false} /><Img k="corner" cls="com" lazy={false} /></div>
          <div className="m2"><Img k="bung" cls="res" lazy={false} /><Img k="retail" cls="com" lazy={false} /></div>
          <div className="agent">
            {photo ? <img src={photo} alt={name} /> : null}
            <div><b>{name}</b>{tel ? <a href={`tel:${tel}`}>{phone}</a> : null}</div>
          </div>
          <div className="alert"><p>Every deal alert</p>
            <ul className="res"><li>Price</li><li>ARV</li><li>Rehab</li><li>Rent comps</li><li>Photos</li></ul>
            <ul className="com"><li>Price</li><li>NOI</li><li>Cap rate</li><li>Rent roll</li><li>Zoning</li></ul>
          </div>
        </div>
      </div></section>

      <div className="ribbon" aria-hidden="true"><div className="tr">{[...RIBBON, ...RIBBON].map((r, i) => <span key={i}>{r}</span>)}</div></div>

      <section><div className="wrap">
        <p className="kick">Two lists</p>
        <h2>Homes or commercial. <em>Pick yours.</em></h2>
        <p className="sub">Join one list or both. You only get deals that match what you tell {first} below.</p>
        <div className="lists">
          {(["res", "com"] as const).map(m => (
            <div key={m} className={`lc ${m === "res" ? "r" : "c"}`} role="button" tabIndex={0} data-testid={`cash-pick-${m}`}
              onClick={() => pickList(m)}
              onKeyDown={e => { if (e.key === "Enter") pickList(m); }}>
              <Img k={m === "res" ? "rehab" : "retail"} />
              <div className="tx">
                <h3>{MODE[m]}</h3>
                <p>{m === "res" ? "Single-family, bungalows, condos, 2–4 units and small apartment buildings." : "Retail, mixed-use, office, industrial, land and businesses with the real estate."}</p>
                <span className="go2">{m === "res" ? "Set my home buy box →" : "Set my commercial buy box →"}</span>
              </div>
            </div>
          ))}
        </div>
      </div></section>

      <section style={{ paddingTop: 0 }}><div className="wrap">
        <div className="fhead"><div><p className="kick">What you get</p><h2>Every alert, <em>same 8 facts.</em></h2></div><p className="sub">No &quot;call for details.&quot; You see the numbers first and decide in minutes.</p></div>
        <ul className="facts">
          {FACTS[mode].map(([t, s], i) => <li key={t}><span className="n">0{i + 1}</span><b>{t}</b><span>{s}</span></li>)}
        </ul>
      </div></section>

      <section style={{ paddingTop: 0 }}><div className="wrap">
        <p className="kick">How it works</p>
        <h2>Sign up today. <em>See deals this week.</em></h2>
        <p className="sub">Most alerts go out by email. A deal that won&apos;t last gets a text too.</p>
        <ol className="steps">
          <li><span className="sn">STEP 01</span><b>Set your buy box</b><span>Area, price range and the kind of property you want. One minute, right below.</span></li>
          <li><span className="sn">STEP 02</span><b>Get deals that fit</b><span>Only matches, a couple of times a week at most. Never a flood.</span></li>
          <li><span className="sn">STEP 03</span><b>Walk it and close</b><span>Reply with an offer or call {first}. Proof of funds or a lender letter gets you in.</span></li>
        </ol>
      </div></section>

      <section className="bbsec" ref={bbRef}><div className="wrap">
        <div className="fhead"><div><p className="kick">Your buy box</p><h2>Tell {first} <em>what you buy.</em></h2></div><Seg /></div>
        <div className="bbg">
          <div data-testid="cash-buybox">
            {fields.map(g => (
              <div className="grp" key={g.id}>
                <p className="q">{COPY[g.id]?.q ?? g.label}<small>{g.single ? "pick one" : "pick any"}</small></p>
                <div className="chips">
                  {g.options.map(o => {
                    const on = !!cur[g.id]?.includes(o);
                    return (
                      <button key={o} type="button" className={`chip${on ? " on" : ""}`} aria-pressed={on} disabled={busy || isDone} onClick={() => toggle(g.id, o, g.single)}>{o}</button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <aside className="ticket">
            <p className="tl">Your buy box</p>
            <h3>{MODE[mode]}</h3>
            <ul data-testid="cash-ticket">
              {rows.length ? rows.map(([l, v]) => <li key={l}><b>{l}</b><span>{v}</span></li>)
                : <li className="empty">Tap the options on the left. Your picks show up here.</li>}
            </ul>
            <button type="button" className="btn g" onClick={goForm}>Send my buy box ↓</button>
            <p className="note">Then add your name, phone and email.</p>
          </aside>
        </div>
      </div></section>

      <section className="fmsec" id="join" ref={formRef} style={{ paddingTop: 96 }}><div className="wrap">
        <div className="fm" data-testid="cash-form">
          {isDone ? (
            <div className="done" style={{ gridColumn: "1 / -1" }} data-testid="cash-done">
              <div className="ck">✓</div>
              <h2>You&apos;re on <em>the list.</em></h2>
              <p className="sub" style={{ margin: "0 auto" }}>{first} has your buy box and will send deals that fit.{phone ? ` Questions? Call or text ${phone}.` : ""}</p>
            </div>
          ) : (
            <>
              <div>
                <p className="kick">Join the buyer list</p>
                <h2>Where should {first} <em>send deals?</em></h2>
                <p style={{ color: "var(--mut)", margin: "0 0 18px" }}>Your {MODE[mode].toLowerCase()} buy box goes with it.</p>
                <ul className="sum">
                  {rows.length ? rows.map(([l, v]) => <li key={l}><b>{l}</b><span>{v}</span></li>)
                    : <li><b>Buy box</b><span>Not set yet. <button type="button" onClick={() => scrollTo(bbRef.current)} style={{ color: "var(--br)", background: "none", border: 0, padding: 0, font: "inherit", fontWeight: 700, cursor: "pointer", textDecoration: "underline" }}>Set it</button></span></li>}
                </ul>
              </div>
              <form onSubmit={onSubmit} noValidate>
                <div className="f"><label htmlFor="cb-name">Name *</label><input id="cb-name" autoComplete="name" maxLength={254} value={form.fullName} onChange={e => setForm(f => ({ ...f, fullName: e.target.value }))} /></div>
                <div className="row">
                  <div className="f"><label htmlFor="cb-phone">Phone</label><input id="cb-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={254} value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} /></div>
                  <div className="f"><label htmlFor="cb-email">Email</label><input id="cb-email" type="email" autoComplete="email" maxLength={254} value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} /></div>
                </div>
                <div className="f"><label htmlFor="cb-notes">Anything else? (optional)</label><textarea id="cb-notes" maxLength={4000} placeholder="Zip codes, max rehab budget, how fast you close" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
                <input className="hp" tabIndex={-1} autoComplete="off" name="website" value={hp} onChange={e => setHp(e.target.value)} aria-hidden />
                {err && <div className="err" role="alert">{err}</div>}
                <button type="submit" className="btn p" disabled={busy} data-testid="cash-submit">{busy ? <Loader2 className="size-5 animate-spin" /> : "Join the buyer list"}</button>
                <p style={{ fontSize: 14, color: "var(--mut)", marginTop: 12, textAlign: "center" }}>Free. Add a phone or an email. Leave any time.</p>
              </form>
            </>
          )}
        </div>
      </div></section>

      {whyParas.length > 0 && (
        <section style={{ paddingTop: 0 }}><div className="wrap why">
          {photo && <div className="ph"><img src={photo} alt={name} /></div>}
          <div>
            <p className="kick">Why {first}</p>
            {why && <p className="quote">{why.quote}</p>}
            {whyParas.map(p => <p className="b" key={p.slice(0, 20)}>{p}</p>)}
            {why && <div className="stats">{why.stats.map(s => <span key={s}>{s}</span>)}</div>}
          </div>
        </div></section>
      )}

      <section style={{ paddingTop: 0 }}><div className="wrap faqg">
        <div><p className="kick">Questions</p><h2>Before <em>you join.</em></h2></div>
        <div className="faq">
          <details><summary>Does it cost anything?</summary><p>No. Joining either list is free.</p></details>
          <details><summary>Where do the deals come from?</summary><p>Off-market and pre-market properties from {first}&apos;s network of owners, wholesalers and brokers, plus listed properties that make sense as investments. Each alert says how the deal is structured, including when it&apos;s an assignment of contract.</p></details>
          <details><summary>Do you send commercial deals?</summary><p>Yes. Pick Commercial in your buy box and you&apos;ll get retail, mixed-use, office, industrial, land and 5+ unit deals with NOI, cap rate and rent roll when the seller provides them.</p></details>
          <details><summary>Do I need proof of funds?</summary><p>Not to join. To tour a property or make an offer, expect to show proof of funds or a lender letter.</p></details>
          <details><summary>Can I change my buy box or leave?</summary><p>Yes. Reply to any alert to update what you&apos;re looking for, or ask {first} to take you off the list.</p></details>
        </div>
      </div></section>

      {!isDone && (
        <section className="final"><div className="wrap"><div className="fc">
          <div><h2>Be first on <em>the next deal.</em></h2><p>The best deals go to buyers who answer fast. Get on the list now.</p></div>
          <div className="acts"><button type="button" className="btn g" onClick={goForm}>Join the buyer list ↓</button>{callBtn}</div>
        </div></div></section>
      )}

      <div className="legal">
        <b>{name}</b>, Broker{lic ? `, IL License #${lic}` : ""} · <b>SpaceMatch Inc.</b> · a team of Real Broker, LLC · {OFFICE_ADDRESS}. Deal information comes from sellers and other third parties and is not guaranteed. Verify all numbers before you buy. Equal Housing Opportunity. Photos via Wikimedia Commons: {credits.join(" · ")}.
      </div>
    </div>
  );
}
