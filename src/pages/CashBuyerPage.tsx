import { submissionIdForForm } from "@/lib/submissionId";
import { ArrowDown, ArrowRight, Check, Loader2, Phone } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router";
import { agentByEmail } from "@/lib/agents";
import { profileFor } from "@/lib/rosterProfiles";
import { apiErrorMessage, useApiData } from "@/lib/apiData";
import { formsApi, type BuyerMode } from "@/lib/formsApi";
import { photos } from "@/lib/cashPhotos";
import { OFFICE_ADDRESS } from "../../convex/officeDefs";
import "./cash-buyer.css";

const modes: BuyerMode[] = ["Residential", "Commercial"];
const facts = {
  Residential: [
    ["Location", "Neighborhood, home style, bedrooms and baths."],
    ["Asking price", "The seller’s price and proposed terms."],
    ["After-repair value", "An estimate based on recent nearby sales."],
    ["Rehab budget", "The work to plan for and its estimated cost."],
    ["Comparable rents", "What similar homes rent for nearby."],
    ["Property photos", "See the condition before you visit."],
    ["Access", "Tour times and the closing deadline."],
    ["Offer terms", "Funding, earnest money and assignment details."],
  ],
  Commercial: [
    ["Location and zoning", "Address, lot size and permitted uses."],
    ["Asking price", "Total price and cost per square foot."],
    ["Income and cap rate", "Net operating income relative to the price."],
    ["Leases", "Rent roll, tenants and lease expirations."],
    ["Building size", "Floor area, units and parking."],
    ["Operating costs", "Expenses and property taxes."],
    ["Photos and plans", "A look at the building and its layout."],
    ["Access and terms", "Tour instructions and offer requirements."],
  ],
};
const questions = [
  ["Is there a fee?", "Both buyer lists are free to join."],
  [
    "Where do the deals come from?",
    "Owners, brokers and wholesalers share properties with our team. We also review listed investments and flag contract assignments.",
  ],
  ["Can I join both lists?", "Yes. Join one list, then switch to the other and send its preferences separately."],
  [
    "Do I need proof of funds?",
    "You can join without it. A seller may request proof of funds or a lender letter before a tour or an offer.",
  ],
  [
    "How do I change my criteria or leave?",
    "Reply to your agent with updated preferences or ask to be removed from the list.",
  ],
];
function Picture({ name }: { name: keyof typeof photos }) {
  return <img src={`/cash/${name}.jpg`} alt={photos[name].alt} />;
}

export function CashBuyerPage() {
  const { agent = "" } = useParams();
  return <BuyerList key={agent} slug={agent} />;
}

type Picks = Record<string, string[]>;
function BuyerList({ slug }: { slug: string }) {
  const { data, error, reload, notFound } = useApiData(`cash:${slug}`, () => formsApi.cashContext(slug));
  const [mode, setMode] = useState<BuyerMode>("Residential");
  const [selections, setSelections] = useState<Record<BuyerMode, Picks>>({ Residential: {}, Commercial: {} });
  const [contact, setContact] = useState({ fullName: "", phone: "", email: "", notes: "" });
  const [done, setDone] = useState<Partial<Record<BuyerMode, boolean>>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const ids = useRef<Partial<Record<BuyerMode, string>>>({});
  const join = useRef<HTMLElement>(null);
  const builder = useRef<HTMLElement>(null);
  useEffect(() => {
    if (data) document.title = data.agentName + " · Cash buyer list · SpaceMatch";
  }, [data]);
  if (!data)
    return (
      <main className="grid min-h-svh place-content-center gap-4 bg-[#F7F5F1] p-6 text-center" role="status">
        {notFound ? (
          "This page is unavailable. Please ask your agent for a new link."
        ) : error ? (
          <>
            {apiErrorMessage(error)}
            <button onClick={() => void reload()}>Try again</button>
          </>
        ) : (
          "Loading buyer list…"
        )}
      </main>
    );
  const agent = agentByEmail(data.rosterEmail);
  const profile = slug.includes("~") ? undefined : profileFor(slug);
  const name = data.agentName;
  const first = name.split(" ")[0];
  const photo = agent?.photo || profile?.photo;
  const phone = agent?.phone;
  const license = agent?.lic || profile?.lic;
  const commercial = mode === "Commercial";
  const other = commercial ? "Residential" : "Commercial";
  const fields = data.buyBoxes[mode];
  const picks = selections[mode];
  const selected = fields.filter((f) => picks[f.id]?.length);
  const switchTo = (m: BuyerMode) => {
    setMode(m);
    setMessage("");
  };
  const go = (target: HTMLElement | null) => {
    target?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
    (target?.querySelector<HTMLElement>("input") ?? target?.querySelector<HTMLElement>("h2"))?.focus({
      preventScroll: true,
    });
  };
  const choose = (m: BuyerMode) => {
    switchTo(m);
    go(builder.current);
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || done[mode]) return;
    if (!contact.fullName.trim()) return setMessage("Please enter your name.");
    if (!contact.email.trim() && !contact.phone.trim())
      return setMessage("Add a phone number or email so your agent can reach you.");
    const website = String(new FormData(event.currentTarget).get("website") || "");
    setBusy(true);
    setMessage("");
    try {
      const answers = {
        ...contact,
        buyerType: mode,
        ...Object.fromEntries(selected.map((f) => [f.id, picks[f.id].join(", ")])),
      };
      const submissionId = (ids.current[mode] ??= submissionIdForForm());
      await formsApi.submit("cash-buyer", { agent: slug, answers, submissionId, website });
      setDone((prev) => ({ ...prev, [mode]: true }));
      setContact((prev) => ({ ...prev, notes: "" }));
      requestAnimationFrame(() => go(join.current));
    } catch (e) {
      setMessage(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const toggle = (
    <div className="cb-switch" role="group" aria-label="Buyer list">
      {modes.map((m) => (
        <button type="button" key={m} disabled={busy} aria-pressed={mode === m} onClick={() => switchTo(m)}>
          {m}
        </button>
      ))}
    </div>
  );
  const portrait = photo ? (
    <img className="cb-photo" src={photo} alt={name} />
  ) : (
    <span className="cb-photo">
      {name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
  const call = phone && (
    <a className="cb-btn outline" href={`tel:${phone.replace(/[^+\d]/g, "")}`}>
      <Phone size={17} /> {phone}
    </a>
  );
  const actions = (
    <div className="cb-actions">
      <button className="cb-btn" onClick={() => go(join.current)}>
        Join the buyer list <ArrowDown size={18} />
      </button>
      {call}
    </div>
  );
  const summary = (
    <dl data-testid="cash-ticket">
      {selected.map((f) => (
        <div key={f.id}>
          <dt>{f.id === "area" ? "Areas" : f.label}</dt>
          <dd>{picks[f.id].join(", ")}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <main className="cash" data-testid="cash-page">
      <header>
        <div className="cb-wrap">
          <img src="/logo-white.png" alt="SpaceMatch" />
          <span>{name} · Chicagoland</span>
        </div>
      </header>
      <section className="cb-wrap cb-hero">
        <div>
          <div className="cb-label">{first}’s buyer list</div>
          <h1>
            {commercial ? "Commercial" : "Chicagoland"} deals <em>before</em> they hit the market.
          </h1>
          <p className="cb-intro">
            {commercial
              ? "Find retail, industrial, mixed-use and multifamily investments. Compare rents, operating income and cap rates when available."
              : "Find flips, rentals and two-to-four-unit buildings that fit your budget. See the asking price, estimated repairs and nearby rents."}
          </p>
          <strong>I’m buying</strong>
          {toggle}
          {actions}
          <div className="cb-trust">
            {["Free to join", "Deals that fit your criteria", "Leave anytime"].map((t) => (
              <span key={t}>
                <Check size={16} />
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="cb-mosaic">
          <Picture name={commercial ? "corner" : "twoflat"} />
          <Picture name={commercial ? "retail" : "bung"} />
          <div className="cb-agent">
            {portrait}
            <div>
              <strong>{name}</strong>
              <small>{agent?.title || "Real Estate Broker"}</small>
            </div>
          </div>
          <div className="cb-alert">
            <small>Inside a deal alert</small>
            {commercial ? "Price · Cap rate · Leases · Zoning" : "Price · Rehab · Rent comps · Photos"}
          </div>
        </div>
      </section>
      <div className="cb-band" aria-hidden="true">
        South Side　 ✦　 East Side　 ✦　 West Side　 ✦　 North Side　 ✦　 South suburbs　 ✦　 West suburbs
      </div>
      <section className="cb-wrap">
        <div className="cb-label">Two lists</div>
        <h2>
          Homes or commercial. <em>Pick yours.</em>
        </h2>
        <p>Join either list or both. Tell {first} what to look for in each property.</p>
        <div className="cb-pair">
          {modes.map((m) => (
            <button className="cb-card" key={m} disabled={busy} onClick={() => choose(m)}>
              <Picture name={m === "Commercial" ? "retail" : "rehab"} />
              <span>
                <b>{m}</b>
                {m === "Commercial"
                  ? "Offices, retail, industrial buildings, land and businesses with real estate."
                  : "Single-family homes, condos, bungalows and small apartment buildings."}
                <strong>
                  Set my {m.toLowerCase()} buy box <ArrowRight size={18} />
                </strong>
              </span>
            </button>
          ))}
        </div>
      </section>
      <div className="cb-dark">
        <section className="cb-wrap">
          <div className="cb-label">What you get</div>
          <div className="cb-heading">
            <h2>
              Eight details to <em>compare deals.</em>
            </h2>
            {toggle}
          </div>
          <div className="cb-facts">
            {facts[mode].map(([title, text], i) => (
              <div key={title}>
                <small>0{i + 1}</small>
                <strong>{title}</strong>
                {text}
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="cb-wrap">
        <div className="cb-label">How it works</div>
        <h2>
          From signup to <em>showing.</em>
        </h2>
        <div className="cb-steps">
          {[
            ["Set your buy box", "Choose the locations, prices and property features that matter to you."],
            ["Get matching deals", `${first} can send opportunities by email or text as they come up.`],
            ["Plan a visit", "Reply to your agent to ask for more details or arrange a tour."],
          ].map(([title, text], i) => (
            <div key={title}>
              <small>Step 0{i + 1}</small>
              <h3>{title}</h3>
              {text}
            </div>
          ))}
        </div>
      </section>
      <section className="cb-wrap cb-builder" ref={builder} id="buy-box">
        <div className="cb-label">Your buy box</div>
        <div className="cb-heading">
          <h2 tabIndex={-1}>
            Tell {first} <em>what you buy.</em>
          </h2>
          {toggle}
        </div>
        <div className="cb-cols">
          <div data-testid="cash-buybox">
            {fields.map((f) => (
              <fieldset key={f.id} disabled={busy || done[mode]}>
                <legend>
                  {f.label} <small>{f.single ? "Pick one" : "Pick any"}</small>
                </legend>
                {f.options.map((option) => {
                  const list = picks[f.id] || [];
                  const active = list.includes(option);
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const next = active
                          ? list.filter((v) => v !== option)
                          : f.single
                            ? [option]
                            : [...list, option];
                        setSelections({ ...selections, [mode]: { ...picks, [f.id]: next } });
                      }}
                    >
                      {option}
                    </button>
                  );
                })}
              </fieldset>
            ))}
          </div>
          <aside>
            <small>Your buy box</small>
            <h3>{mode}</h3>
            {selected.length ? summary : <p>Your choices will appear here as you select them.</p>}
            <button className="cb-btn" onClick={() => go(join.current)}>
              {done[mode] ? "View confirmation" : "Send my buy box"} <ArrowDown size={18} />
            </button>
            {!done[mode] && <p>Next, add your contact details.</p>}
          </aside>
        </div>
      </section>
      <section className="cb-wrap" id="join" ref={join}>
        {done[mode] ? (
          <div className="cb-panel" role="status" data-testid="cash-done">
            <h2 tabIndex={-1}>
              You’re on the <em>{mode.toLowerCase()} list.</em>
            </h2>
            <p>{first} has your preferences and can contact you about matching deals.</p>
            {!done[other] && (
              <button className="cb-btn" onClick={() => choose(other)}>
                Join the {other.toLowerCase()} list <ArrowRight size={18} />
              </button>
            )}
          </div>
        ) : (
          <div className="cb-panel cb-pair">
            <div>
              <div className="cb-label">{mode} list</div>
              <h2>
                Where should {first} <em>send deals?</em>
              </h2>
              <p>Enter your name and at least one way to reach you.</p>
              {summary}
              <button className="cb-edit" onClick={() => go(builder.current)}>
                Edit my buy box
              </button>
            </div>
            <form onSubmit={submit} data-testid="cash-form">
              {(["fullName", "phone", "email"] as const).map((k) => (
                <label key={k}>
                  {k === "fullName" ? "Full name" : k === "phone" ? "Phone" : "Email"}
                  <input
                    type={k === "fullName" ? "text" : k === "phone" ? "tel" : "email"}
                    autoComplete={k === "fullName" ? "name" : k === "phone" ? "tel" : "email"}
                    required={k === "fullName"}
                    value={contact[k]}
                    maxLength={254}
                    onChange={(e) => setContact({ ...contact, [k]: e.target.value })}
                  />
                </label>
              ))}
              <label>
                Notes (optional)
                <textarea
                  rows={3}
                  maxLength={4000}
                  value={contact.notes}
                  onChange={(e) => setContact({ ...contact, notes: e.target.value })}
                />
              </label>
              <input hidden name="website" autoComplete="off" />
              {message && <p role="alert">{message}</p>}
              <button className="cb-btn" disabled={busy}>
                {busy && <Loader2 className="animate-spin" />}Join the buyer list <ArrowRight size={18} />
              </button>
            </form>
          </div>
        )}
      </section>
      <section className="cb-wrap cb-pair cb-about">
        <div>
          {portrait}
          <h2>
            Meet <em>{name}.</em>
          </h2>
          <p>{agent?.bio || profile?.p1 || `${name} works with SpaceMatch investors across Chicagoland.`}</p>
          {!agent?.bio && profile?.p2 && <p>{profile.p2}</p>}
          {call}
        </div>
        <div>
          <div className="cb-label">Questions</div>
          <h2>
            Before <em>you join.</em>
          </h2>
          {questions.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="cb-dark">
        <section className="cb-wrap">
          <h2>
            Ready for <em>the next deal?</em>
          </h2>
          {actions}
          <div className="cb-legal">
            {name}
            {license && ` · Illinois license #${license}`} · SpaceMatch Inc. · A team of Real Broker, LLC ·{" "}
            {OFFICE_ADDRESS}
            <p>
              Property details and estimates come from third parties and may change. Verify the numbers before you buy.
              Equal Housing Opportunity.
            </p>
            <details>
              <summary>Photo credits · Wikimedia Commons</summary>
              {Object.values(photos).map((p) => (
                <div key={p.source}>
                  <a href={p.source}>{p.alt}</a> · <a href={p.license}>{p.credit}</a>
                </div>
              ))}
            </details>
          </div>
        </section>
      </footer>
    </main>
  );
}
