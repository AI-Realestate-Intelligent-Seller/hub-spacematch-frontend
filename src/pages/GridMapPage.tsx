import { ArrowLeft, Download, Link2, Maximize2 } from "lucide-react";
import { useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MAP_PAGE, SUBURB_REGIONS, posterUrl } from "@/lib/maps";

// /grid-map: Chicago & suburbs map. The map is a self-contained static page (public/maps/chicago-grid.html:
// Leaflet + City of Chicago neighborhoods, CTA lines and a grid model fitted to ~2,100 geocoded addresses and
// intersections, plus 223 suburbs with county lines and Metra stops, from the live Hub 2026-12-22, merged with
// our search/tooltip pass). Map tiles and address lookup come from Esri's public services. Posters: lib/maps.ts.
// The page passes ?q= / ?at= through to the map, and the "Try" buttons search inside it (postMessage, same origin).

const MAP = MAP_PAGE;
const POSTER = posterUrl("chicago");
const TRY: { q: string; tip: string }[] = [
  { q: "Fullerton & Ashland", tip: "Two streets: the corner's grid numbers" },
  { q: "6300 S 1600 E", tip: "A grid point: the real streets at that spot" },
  { q: "Logan Square", tip: "A neighborhood: where it sits and how far it runs" },
  { q: "233 S Wacker Dr", tip: "An address: its grid point and neighborhood" },
  { q: "Naperville", tip: "A suburb: its county, Metra stops and region" },
];

const btn =
  "inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-[16px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9C7434]";

function Tip({ tip, children }: { tip: string; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent className="max-w-[260px] bg-[#0A0A0A] text-[13.5px] leading-snug text-[#F7F5F1]">{tip}</TooltipContent>
    </Tooltip>
  );
}

export function GridMapPage() {
  const [params] = useSearchParams();
  const frame = useRef<HTMLIFrameElement>(null);
  const pass = new URLSearchParams();
  for (const k of ["q", "at", "t"]) {
    const v = params.get(k);
    if (v) pass.set(k, v);
  }
  const qs = pass.toString();
  const src = qs ? `${MAP}?${qs}` : MAP;
  const search = (q: string) => frame.current?.contentWindow?.postMessage({ type: "grid:search", q }, window.location.origin);
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(new URL(MAP, window.location.origin).toString());
      toast.success("Map link copied. Anyone can open it, no login needed.");
    } catch {
      toast.error("Copy didn't work here. Use Full screen and copy the address bar.");
    }
  };

  return (
    <TooltipProvider delayDuration={250}>
      <div className="space-y-3" data-testid="grid-map-page">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <Link to="/maps" className="mb-1 inline-flex items-center gap-1 text-[15px] font-semibold text-[#7a5a26] hover:underline" data-testid="grid-all-maps">
              <ArrowLeft className="size-4" /> All maps
            </Link>
            <h1 className="font-['Playfair_Display'] text-[28px] font-semibold leading-tight text-[#0A0A0A]">Chicago &amp; suburbs map</h1>
            <p className="mt-1 max-w-[62ch] text-[16px] leading-snug text-stone-700">
              Type an address, a grid point like 2400 N 1600 W, two streets, or a suburb. Tap the city for its grid address, or a suburb
              for its county and Metra stops. Use Jump to for each suburb region.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Tip tip="Open the map on its own page, using the whole screen">
              <a href={src} target="_blank" rel="noreferrer" className={`${btn} bg-[#0A0A0A] text-white hover:bg-[#1c1a17]`} data-testid="grid-full">
                <Maximize2 className="size-4" /> Full screen
              </a>
            </Tip>
            <Tip tip="Copy a link to the map for a client or another agent. It works without a Hub login">
              <button type="button" onClick={copyLink} className={`${btn} bg-white text-[#0A0A0A] ring-1 ring-[#E4DED3] hover:bg-[#F7F5F1]`} data-testid="grid-share">
                <Link2 className="size-4" /> Copy map link
              </button>
            </Tip>
            <Tip tip="Print-ready 24x36 poster with every neighborhood and street, plus how to read the grid">
              <a href={POSTER} target="_blank" rel="noreferrer" className={`${btn} bg-[#F7F5F1] text-[#0A0A0A] ring-1 ring-[#E4DED3] hover:bg-[#EFEAE1]`} data-testid="grid-poster">
                <Download className="size-4" /> Poster PDF (24x36)
              </a>
            </Tip>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2" data-testid="suburb-posters">
          <span className="text-[15px] font-semibold text-stone-700">Suburb posters (24x36):</span>
          {SUBURB_REGIONS.map(r => (
            <Tip key={r.id} tip={`${r.name}: ${r.sub}, ${r.towns} towns`}>
              <a
                href={posterUrl(r.id)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F7F5F1] px-3.5 text-[15px] font-semibold text-[#0A0A0A] ring-1 ring-[#E4DED3] transition-colors hover:bg-[#EFEAE1] hover:ring-[#9C7434] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9C7434]"
              >
                <Download className="size-4" /> {r.name.replace(" Suburbs", "")}
              </a>
            </Tip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2" data-testid="grid-try">
          <span className="text-[15px] font-semibold text-stone-700">Try:</span>
          {TRY.map(t => (
            <Tip key={t.q} tip={t.tip}>
              <button
                type="button"
                onClick={() => search(t.q)}
                className="min-h-[36px] rounded-full bg-white px-3.5 text-[15px] font-semibold text-[#0A0A0A] ring-1 ring-[#E4DED3] transition-colors hover:bg-[#F7F5F1] hover:ring-[#9C7434] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9C7434]"
              >
                {t.q}
              </button>
            </Tip>
          ))}
        </div>
        <iframe
          ref={frame}
          title="Chicago and suburbs map"
          src={src}
          className="block h-[calc(100dvh-300px)] min-h-[520px] w-full rounded-2xl border-0 bg-[#0B0B0C] shadow"
          data-testid="grid-frame"
          allow="clipboard-write; geolocation"
        />
      </div>
    </TooltipProvider>
  );
}
