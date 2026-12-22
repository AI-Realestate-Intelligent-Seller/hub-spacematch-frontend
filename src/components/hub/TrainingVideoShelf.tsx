// Training video shelf (Michael 2026-12-06: "hard to find them"): every playbook with a video,
// shown up front on the Academy and Playbooks pages. Thumbnails in public/media/academy-videos/<id>.jpg.
import { Play } from "lucide-react";
import { Link } from "react-router";
import { PLAYBOOKS } from "@/lib/playbooks";

const ORDER = [
  "home-value-calls",
  "first-paycheck",
  "speed-to-lead",
  "objections",
  "cma-first",
  "leasing",
  "open-house",
  "buyer-consultation",
  "offers-illinois",
];

export const VIDEO_PLAYBOOKS = PLAYBOOKS.filter(p => p.video).sort(
  (a, b) => (ORDER.indexOf(a.id) + 1 || 99) - (ORDER.indexOf(b.id) + 1 || 99),
);

export function TrainingVideoShelf() {
  if (VIDEO_PLAYBOOKS.length === 0) return null;
  return (
    <section
      className="rounded-3xl bg-white p-5 ring-1 ring-[#ebe5da]"
      data-testid="video-shelf"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 font-['Playfair_Display'] text-2xl font-bold">
          <Play className="size-5 fill-[#9C7434] text-[#9C7434]" /> Training
          videos
        </h2>
        <span className="text-[15px] text-stone-500">
          {VIDEO_PLAYBOOKS.length} videos · about 1 minute each · start here
        </span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {VIDEO_PLAYBOOKS.map((p, i) => (
          <Link
            key={p.id}
            to={`/playbooks/${p.id}#video`}
            data-testid="video-shelf-item"
            className="group overflow-hidden rounded-2xl bg-[#0A0A0A] ring-1 ring-[#ebe5da] hover:ring-[#9C7434]"
          >
            <div className="relative aspect-video">
              <img
                src={`/media/academy-videos/${p.id}.jpg`}
                alt=""
                loading="lazy"
                onError={e => {
                  e.currentTarget.style.display = "none"; // no thumbnail yet (the Devonshire videos): plain dark tile
                }}
                className="size-full object-cover opacity-80 transition-opacity group-hover:opacity-100"
              />
              <span className="absolute inset-0 grid place-items-center">
                <span className="grid size-12 place-items-center rounded-full bg-[#9C7434]/90 shadow-lg transition-transform group-hover:scale-110">
                  <Play className="ml-0.5 size-5 fill-white text-white" />
                </span>
              </span>
              <span className="absolute left-2 top-2 rounded-md bg-black/70 px-2 py-0.5 text-xs font-bold text-[#D9BC8C]">
                {i + 1}
              </span>
            </div>
            <div className="px-3 py-2.5 text-[16px] font-semibold leading-snug text-white">
              {p.title}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
