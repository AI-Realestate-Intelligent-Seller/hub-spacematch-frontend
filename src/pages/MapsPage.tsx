import { Download, Map as MapIcon, Maximize2 } from "lucide-react";
import { Link } from "react-router";
import { SUBURB_REGIONS, posterUrl, thumbUrl } from "@/lib/maps";

// /maps: SpaceMatch Maps, same as the live Hub. The Chicago card opens the interactive map (/grid-map) or its
// poster; each suburb card opens that region's 24x36 poster PDF.

const btn = "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-[16px] font-bold";

export function MapsPage() {
  return (
    <div className="space-y-5" data-testid="maps-page">
      <div>
        <h1 className="flex items-center gap-2 text-[28px] font-bold leading-tight text-[#0A0A0A]">
          <MapIcon className="size-7 text-[#9C7434]" /> SpaceMatch Maps
        </h1>
        <p className="mt-1 text-[17px] text-[#1c1917]">
          Find any address in Chicago or the suburbs, and hand clients a 24x36 wall poster of their area. Every town, county line and
          Metra stop.
        </p>
      </div>

      <section
        className="grid gap-4 overflow-hidden rounded-2xl bg-[#0C1828] p-4 text-white ring-2 ring-[#D9BC8C] md:grid-cols-[260px_1fr] md:p-5"
        data-testid="maps-chicago"
      >
        <a href={posterUrl("chicago")} target="_blank" rel="noreferrer" className="block">
          <img src={thumbUrl("chicago")} alt="Chicago grid map poster" className="w-full rounded-lg shadow-lg ring-1 ring-white/10" loading="lazy" />
        </a>
        <div className="flex flex-col justify-center gap-3">
          <div className="text-[14px] font-bold tracking-[0.2em] text-[#D9BC8C]">CHICAGO</div>
          <h2 className="font-serif text-[30px] font-bold leading-tight">Chicago &amp; suburbs map</h2>
          <p className="text-[17px] text-white/85">
            98 neighborhoods with the address grid and L stops, plus 223 suburbs with county lines and Metra stops. Type an address,
            two streets or a town, or tap the map.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to="/grid-map" className={`${btn} bg-[#D9BC8C] text-[#0C1828]`} data-testid="maps-open-grid">
              <Maximize2 className="size-5" /> Open interactive map
            </Link>
            <a href={posterUrl("chicago")} target="_blank" rel="noreferrer" className={`${btn} bg-white/10 text-white ring-1 ring-white/30`}>
              <Download className="size-5" /> Poster PDF (24x36)
            </a>
          </div>
        </div>
      </section>

      <section>
        <h2 className="mb-1 text-[20px] font-bold text-[#0A0A0A]">Suburb posters</h2>
        <p className="mb-3 text-[16px] text-stone-700">24x36 prints. Tap a poster to open it, or send the link to a client.</p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" data-testid="maps-suburbs">
          {SUBURB_REGIONS.map(r => (
            <a
              key={r.id}
              href={posterUrl(r.id)}
              target="_blank"
              rel="noreferrer"
              className="group flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-[#ebe5da] transition-all hover:-translate-y-0.5 hover:shadow-lg"
              data-testid={`maps-${r.id}`}
            >
              <div className="bg-[#0C1828] p-2">
                <img src={thumbUrl(r.id)} alt={`${r.name} poster`} className="w-full rounded" loading="lazy" />
              </div>
              <div className="flex flex-1 flex-col gap-1 p-3">
                <span className="text-[17px] font-bold leading-tight text-[#0A0A0A]">{r.name}</span>
                <span className="text-[14px] text-stone-600">
                  {r.sub} · {r.towns} towns
                </span>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-[15px] font-bold text-[#7a5a26]">
                  <Download className="size-4" /> Poster PDF
                </span>
              </div>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
