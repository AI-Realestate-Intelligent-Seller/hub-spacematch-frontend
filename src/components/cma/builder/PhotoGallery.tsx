// Property photos: 5 thumbnails + a "+N" tile; any photo opens a carousel popup (arrows, keyboard, thumbnail strip)
// that can be minimized to a small floating bar and restored where you left off.
import { ChevronLeft, ChevronRight, Images, Maximize2, Minus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const SHOWN = 5;

export function PhotoGallery({ photos }: { photos: { url: string }[] }) {
  const [open, setOpen] = useState(false);
  const [min, setMin] = useState(false);
  const [i, setI] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const n = photos.length;
  const go = (d: number) => setI(x => (x + d + n) % n);
  const show = (at: number) => {
    setI(at);
    setMin(false);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    strip.current?.querySelector<HTMLElement>(`[data-i="${i}"]`)?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [i, open]);

  if (!n) return null;
  const extra = n - SHOWN;

  return (
    <>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="photo-grid">
        {photos.slice(0, extra > 0 ? SHOWN : n).map((ph, at) => (
          <button key={ph.url} type="button" onClick={() => show(at)} className="overflow-hidden rounded-lg focus-visible:ring-2 focus-visible:ring-[#9C7434]" aria-label={`Open photo ${at + 1} of ${n}`}>
            <img src={ph.url} alt="" className="aspect-[4/3] w-full object-cover transition hover:scale-[1.03]" loading="lazy" />
          </button>
        ))}
        {extra > 0 && (
          <button type="button" onClick={() => show(SHOWN)} className="relative overflow-hidden rounded-lg focus-visible:ring-2 focus-visible:ring-[#9C7434]" data-testid="photo-more" aria-label={`Show all ${n} photos`}>
            <img src={photos[SHOWN]!.url} alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
            <span className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 text-white">
              <span className="font-display text-3xl">+{extra}</span>
              <span className="text-xs">View gallery</span>
            </span>
          </button>
        )}
      </div>

      <Dialog open={open && !min} onOpenChange={o => !o && setOpen(false)}>
        <DialogContent showCloseButton={false} className="max-w-[min(1100px,95vw)] gap-0 border-0 bg-[#0A0A0A] p-0 text-white sm:max-w-[min(1100px,95vw)]" data-testid="photo-carousel">
          <div className="flex items-center justify-between px-4 py-2.5">
            <DialogTitle className="text-sm font-semibold">Photo {i + 1} of {n}</DialogTitle>
            <DialogDescription className="sr-only">Use the arrows or the left and right keys to move between photos.</DialogDescription>
            <div className="flex gap-1">
              <button type="button" onClick={() => setMin(true)} className="rounded p-1.5 hover:bg-white/10" aria-label="Minimize gallery" data-testid="photo-minimize"><Minus className="size-4" /></button>
              <button type="button" onClick={() => setOpen(false)} className="rounded p-1.5 hover:bg-white/10" aria-label="Close gallery"><X className="size-4" /></button>
            </div>
          </div>
          <div className="relative flex h-[min(70vh,640px)] items-center justify-center bg-black">
            <img src={photos[i]!.url} alt={`Photo ${i + 1} of ${n}`} className="max-h-full max-w-full object-contain" />
            {n > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} className="absolute left-2 rounded-full bg-white/15 p-2 backdrop-blur hover:bg-white/30" aria-label="Previous photo"><ChevronLeft className="size-6" /></button>
                <button type="button" onClick={() => go(1)} className="absolute right-2 rounded-full bg-white/15 p-2 backdrop-blur hover:bg-white/30" aria-label="Next photo"><ChevronRight className="size-6" /></button>
              </>
            )}
          </div>
          <div ref={strip} className="flex gap-1.5 overflow-x-auto px-3 py-2.5">
            {photos.map((ph, at) => (
              <button key={ph.url} type="button" data-i={at} onClick={() => setI(at)} className={`shrink-0 overflow-hidden rounded ring-2 ${at === i ? "ring-[#D9BC8C]" : "opacity-60 ring-transparent hover:opacity-100"}`} aria-label={`Photo ${at + 1}`} aria-current={at === i}>
                <img src={ph.url} alt="" className="h-14 w-20 object-cover" loading="lazy" />
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {open && min && (
        <div className="fixed bottom-4 right-4 z-50 flex md:bottom-6 md:right-28 items-center gap-2 rounded-full bg-[#0A0A0A] py-1.5 pl-1.5 pr-2 text-white shadow-lg" data-testid="photo-minimized">
          <img src={photos[i]!.url} alt="" className="size-9 rounded-full object-cover" />
          <Images className="size-4 text-[#D9BC8C]" />
          <span className="text-sm">Photo {i + 1} of {n}</span>
          <button type="button" onClick={() => setMin(false)} className="rounded-full p-1.5 hover:bg-white/10" aria-label="Restore gallery"><Maximize2 className="size-4" /></button>
          <button type="button" onClick={() => setOpen(false)} className="rounded-full p-1.5 hover:bg-white/10" aria-label="Close gallery"><X className="size-4" /></button>
        </div>
      )}
    </>
  );
}
