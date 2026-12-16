// /privacy and /terms: SpaceMatch Inc.'s Privacy Policy and Terms of Use (one document, as on spacematchinc.com).
// Public: no sign-in. Google's sign-in screen links here.
import { Fragment, useEffect, type ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { LEGAL_POLICY, type LegalBlock } from "@/content/legalPolicy";

const WEBSITE_COPY = "https://spacematchinc.com/terms-and-conditions";

/** **bold** and [text](link) inside a block's text. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) out.push(<strong key={m.index} className="font-semibold text-stone-900">{m[1]}</strong>);
    else {
      const href = m[3];
      const external = /^https?:/.test(href);
      out.push(
        <a key={m.index} href={href} className="font-medium text-[#7a5a26] underline underline-offset-2 break-words"
          {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>
          {m[2]}
        </a>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Blocks in order; neighbouring list items share one list. */
function Blocks({ blocks }: { blocks: LegalBlock[] }) {
  const groups: LegalBlock[][] = [];
  for (const b of blocks) {
    const prev = groups.at(-1);
    if (prev && (b.k === "ol" || b.k === "ul") && prev[0].k === b.k) prev.push(b);
    else groups.push([b]);
  }
  return (
    <>
      {groups.map((g, i) => {
        const b = g[0];
        if (b.k === "ol" || b.k === "ul") {
          const List = b.k;
          return (
            <List key={i} className={`space-y-2 pl-6 ${b.k === "ol" ? "list-decimal" : "list-disc"}`}>
              {g.map((item, j) => <li key={j}>{inline(item.t)}</li>)}
            </List>
          );
        }
        if (b.k === "h") return <h3 key={i} className="pt-2 text-[17px] font-semibold text-stone-900">{inline(b.t)}</h3>;
        if (b.k === "address") {
          return (
            <address key={i} className="not-italic">
              {b.t.split("\n").map((line, j) => <Fragment key={j}>{j > 0 && <br />}{inline(line)}</Fragment>)}
            </address>
          );
        }
        return <p key={i}>{inline(b.t)}</p>;
      })}
    </>
  );
}

const sectionId = (n: number) => `section-${n}`;

export function LegalPage() {
  const { hash } = useLocation();
  const doc = LEGAL_POLICY;

  useEffect(() => {
    document.title = `${doc.title} | SpaceMatch Hub`;
  }, [doc.title]);
  // Links like /privacy#section-12 land on that section.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [hash]);

  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-14">
      <p className="text-[13px] font-semibold uppercase tracking-[.14em] text-[#9C7434]">SpaceMatch Inc.</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">{doc.title}</h1>
      <p className="mt-2 text-[15px] text-stone-500">Last updated: {doc.updated}</p>

      <div className="mt-8 space-y-4 text-[16px] leading-relaxed text-stone-700">
        <Blocks blocks={doc.intro} />
      </div>

      <nav aria-label="Contents" className="mt-10 rounded-2xl border border-stone-200 bg-stone-50 p-5">
        <h2 className="text-[15px] font-semibold text-stone-900">Contents</h2>
        <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-[15px] sm:grid-cols-2">
          {doc.sections.map((s, i) => (
            <li key={s.title} className="flex gap-2">
              <span className="w-6 shrink-0 tabular-nums text-stone-400">{i + 1}.</span>
              <a href={`#${sectionId(i + 1)}`} className="text-stone-700 hover:text-[#7a5a26] hover:underline">{s.title}</a>
            </li>
          ))}
        </ol>
      </nav>

      {doc.sections.map((s, i) => (
        <section key={s.title} id={sectionId(i + 1)} className="mt-10 scroll-mt-24">
          <h2 className="text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
            <span className="mr-2 tabular-nums text-[#9C7434]">{i + 1}.</span>{s.title}
          </h2>
          <div className="mt-4 space-y-4 text-[16px] leading-relaxed text-stone-700">
            <Blocks blocks={s.blocks} />
          </div>
        </section>
      ))}

      <footer className="mt-14 border-t border-stone-200 pt-6 text-[14px] text-stone-500">
        Also published at{" "}
        <a href={WEBSITE_COPY} target="_blank" rel="noreferrer" className="text-[#7a5a26] underline">spacematchinc.com</a>.{" "}
        <Link to="/" className="text-[#7a5a26] underline">Back to the Hub</Link>
      </footer>
    </div>
  );
}

/** Small links under public pages (sign-in, landing). */
export function LegalLinks() {
  return (
    <p className="px-5 py-6 text-center text-[13px] text-stone-500">
      <Link to="/privacy" className="hover:text-stone-800 hover:underline">Privacy Policy</Link>
      <span aria-hidden="true" className="mx-2">·</span>
      <Link to="/terms" className="hover:text-stone-800 hover:underline">Terms of Use</Link>
    </p>
  );
}
