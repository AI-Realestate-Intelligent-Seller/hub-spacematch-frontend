import { Check, Link2, Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { ApiError, api } from "@/lib/api";
import { copyText } from "@/components/hub/AskMuseButton";

// /preview/:token: a Coding desk task's finished pages before they're approved, for anyone with the link (an hour, no
// login). They are pictures of the real pages (HTML and styles, no scripts) with made-up data, so nothing in them runs,
// saves or changes anything. Approving happens in the chat, the Coding desk or Slack, by an admin.
type Page = { file: string; path: string; title: string };
type Preview = { title: string; expiresAt: string; pages: Page[] };

const ORIGIN = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, "") || window.location.origin;
// Only looked at: this page follows the links, and nothing can be typed or pressed.
const STILL = "input,textarea,select,button,video,audio,[contenteditable]{pointer-events:none!important}a{cursor:pointer}";
const pathOf = (path: string) => path.split(/[?#]/)[0]?.replace(/\/+$/, "") || "/";

export function CodingPreviewPage() {
  const { token = "" } = useParams();
  const base = `/public/previews/${encodeURIComponent(token)}`;
  const [preview, setPreview] = useState<Preview>();
  const [at, setAt] = useState(0);
  const [html, setHtml] = useState<{ file: string; text: string }>();
  const [failed, setFailed] = useState<string>();
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  const fail = useCallback((e: unknown) => {
    if (e instanceof DOMException && e.name === "AbortError") return;
    setFailed(e instanceof ApiError && e.status === 404 ? e.message : "We couldn't load the preview. Please try again in a moment.");
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    const load = () => void api<Preview>(base, { signal: abort.signal }).then(p => setPreview(was => was ?? p)).catch(fail);
    load();
    // Approved meanwhile, or the hour is over: say so when they come back to this tab.
    const back = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", back);
    const clock = setInterval(() => setNow(Date.now()), 15_000);
    return () => { abort.abort(); document.removeEventListener("visibilitychange", back); clearInterval(clock); };
  }, [base, fail]);

  useEffect(() => {
    document.title = preview ? `Preview: ${preview.title}` : "Preview · SpaceMatch";
  }, [preview]);

  const page = preview?.pages[at];
  const file = page?.file;
  useEffect(() => {
    if (!file) return;
    const abort = new AbortController();
    api(`${base}/${file}`, { signal: abort.signal }, r => r.text()).then(text => setHtml({ file, text })).catch(fail);
    return () => abort.abort();
  }, [base, file, fail]);

  const left = preview ? Math.min(60, Math.ceil((Date.parse(preview.expiresAt) - now) / 60_000)) : null;
  const over = failed ?? (left !== null && left <= 0 ? "This preview has ended. Open it again from the Coding desk or the chat." : null);

  // Its scripts are off, so this page listens to its clicks.
  const onLoad = () => {
    const doc = frame.current?.contentDocument;
    doc?.addEventListener("click", e => {
      const link = (e.target as Element | null)?.closest?.("a,area");
      if (!link) return;
      e.preventDefault();
      const href = link.getAttribute("data-preview-href") ?? "";
      if (!href.startsWith("/")) return; // another website, or nowhere
      const to = preview?.pages.findIndex(p => pathOf(p.path) === pathOf(href)) ?? -1;
      if (to >= 0) setAt(to);
    });
  };

  const copy = async () => {
    if (!(await copyText(window.location.href))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const source = html && html.file === file
    ? html.text.replace(/<head\b[^>]*>/i, head => `${head}<base href="${ORIGIN}/api/v1${base}/"><style>${STILL}</style>`)
    : null;

  return (
    <div className="flex h-dvh flex-col bg-white text-[#0A0A0A]" data-testid="coding-preview">
      <meta name="robots" content="noindex, nofollow" />
      <header className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 bg-[#0A0A0A] px-4 py-2 text-sm text-white">
        <img src="/logo-white.png" alt="SpaceMatch" className="h-5" />
        <h1 className="min-w-0 truncate font-medium">{preview?.title ?? "Preview"}</h1>
        {!over && preview && (
          <>
            <p className="text-xs text-stone-300">Only to look at, with made-up data · ends in {left} min</p>
            <div className="ml-auto flex items-center gap-2">
              {preview.pages.length > 1 && (
                <select aria-label="Page" className="h-9 max-w-56 rounded-md bg-white px-2 text-xs text-[#0A0A0A]" value={at} onChange={e => setAt(Number(e.target.value))}>
                  {preview.pages.map((p, i) => <option key={p.file} value={i}>{p.path === "/" ? "Home" : p.path}</option>)}
                </select>
              )}
              <button type="button" onClick={copy} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-medium text-[#0A0A0A]">
                {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Link2 className="size-3.5" aria-hidden="true" />}{copied ? "Copied" : "Copy link"}
              </button>
            </div>
          </>
        )}
      </header>
      <main className="min-h-0 flex-1">
        {over ? (
          <p role="alert" className="mx-auto max-w-md px-4 py-24 text-center text-stone-700">{over}</p>
        ) : source ? (
          <iframe key={file} ref={frame} title={page?.title || page?.path || "The page"} sandbox="allow-same-origin" srcDoc={source} onLoad={onLoad} className="size-full border-0 bg-white" />
        ) : (
          <Loader2 className="mx-auto mt-24 size-6 animate-spin" aria-label="Opening the preview" />
        )}
      </main>
    </div>
  );
}
