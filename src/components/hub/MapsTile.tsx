import { ArrowRight } from "lucide-react";
import { Link } from "react-router";
import { thumbUrl } from "@/lib/maps";

// Home tile for SpaceMatch Maps (same as the live Hub): three fanned poster thumbnails, opens /maps.
export function MapsTile() {
  return (
    <Link
      to="/maps"
      data-testid="maps-tile"
      className="group flex items-center gap-4 overflow-hidden rounded-2xl bg-[#0C1828] p-3 pr-4 text-white ring-2 ring-[#D9BC8C] transition-all hover:-translate-y-0.5 hover:shadow-lg md:p-4"
    >
      <span className="flex shrink-0 -space-x-6">
        {(["chicago", "north", "west"] as const).map((id, i) => (
          <img
            key={id}
            src={thumbUrl(id)}
            alt=""
            loading="lazy"
            className="h-[72px] w-[48px] rounded object-cover shadow-md ring-1 ring-black/40"
            style={{ transform: `rotate(${(i - 1) * 7}deg)` }}
          />
        ))}
      </span>
      <span className="min-w-0 flex-1 pl-2">
        <span className="block text-[18px] font-bold leading-tight">SpaceMatch Maps</span>
        <span className="mt-0.5 block text-[14px] text-white/80">Interactive Chicago &amp; suburbs map + 5 wall posters</span>
      </span>
      <ArrowRight className="size-5 shrink-0 text-[#D9BC8C]" />
    </Link>
  );
}
