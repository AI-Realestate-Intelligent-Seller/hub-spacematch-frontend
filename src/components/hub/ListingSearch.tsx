import { Loader2, Mic, Search, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { spokenToBox } from "@/lib/listingSearch";
import { useRealtimeTranscription } from "@/lib/viktor-speech/useRealtimeTranscription";

/** Search box for /listings with tap-to-speak (Michael 12-07). Same live transcription as the Home search (ElevenLabs via /voice-fill/session). */
export function ListingSearchBar({ value, onChange, keyterms }: { value: string; onChange: (v: string) => void; keyterms: string[] }) {
  const [micErr, setMicErr] = useState<string | null>(null);
  const heard = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const terms = useRef(keyterms);
  terms.current = keyterms;
  const t = useRealtimeTranscription({
    languageCode: "en",
    keyterms: ["SpaceMatch", "MLS", ...terms.current].slice(0, 60),
    vadSilenceSeconds: 1.1, // people pause inside an address ("2106… Gideon")
    // One phrase is one search: stop the mic (and the billing) after the first final.
    onFinal: text => {
      const said = spokenToBox(text);
      if (!said) return;
      heard.current = true;
      onChange(said);
      void t.stop();
    },
  });
  const listening = t.isActive;
  const connecting = t.state === "connecting" || t.state === "retrying";
  useEffect(() => {
    if (listening && t.transcript) onChange(spokenToBox(t.transcript));
  }, [listening, t.transcript]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if ((t.state === "ended" || t.state === "error" || t.state === "unreachable") && !heard.current)
      setMicErr(t.error ?? "I didn't catch that. Tap the mic and try again.");
  }, [t.state, t.error]);
  useEffect(() => {
    if (!micErr) return;
    const id = window.setTimeout(() => setMicErr(null), 6000);
    return () => window.clearTimeout(id);
  }, [micErr]);
  useEffect(() => () => void t.stop(), []); // eslint-disable-line react-hooks/exhaustive-deps
  const micTap = () => {
    if (listening) { void t.stop(); return; }
    setMicErr(null);
    heard.current = false;
    onChange("");
    t.reset();
    void t.start();
  };
  return (
    <div className="relative">
      <div className={`flex items-center gap-3 rounded-2xl bg-white px-4 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,.10)] ring-1 transition ${listening ? "ring-red-300" : "ring-black/5 focus-within:ring-[#9C7434]/50"}`}>
        <Search className="size-5 shrink-0 text-[#9C7434]" />
        <input
          ref={input}
          value={value}
          onChange={e => onChange(e.target.value)}
          onKeyDown={e => { if (e.key === "Escape") onChange(""); if (e.key === "Enter") input.current?.blur(); }}
          enterKeyHint="search"
          type="search"
          placeholder={listening ? (connecting ? "Starting the mic…" : "Listening… say an address or name") : "Find a listing: address, seller, agent, MLS #"}
          className="min-w-0 w-full bg-transparent py-1 text-[17px] text-[#0A0A0A] outline-none placeholder:text-[#78716c] [&::-webkit-search-cancel-button]:hidden"
          aria-label="Search listings"
          data-testid="listing-search"
        />
        {value && !listening && (
          <button type="button" onClick={() => { onChange(""); input.current?.focus(); }} aria-label="Clear search" className="grid size-9 shrink-0 place-items-center rounded-full text-stone-500 hover:bg-stone-100">
            <X className="size-5" />
          </button>
        )}
        {t.state !== "unavailable" && t.isSupported && (
          <button
            type="button"
            onClick={micTap}
            data-testid="listing-search-mic"
            aria-label={listening ? "Stop listening" : "Tap to speak"}
            title={listening ? "Stop listening" : "Tap to speak"}
            className={`relative grid size-11 shrink-0 place-items-center rounded-full transition-transform active:scale-95 ${listening ? "bg-red-600 text-white" : "bg-[#0A0A0A] text-white hover:bg-[#9C7434]"}`}
          >
            {listening && !connecting && <span className="absolute inset-0 animate-ping rounded-full bg-red-500/40" aria-hidden />}
            {connecting ? <Loader2 className="size-5 animate-spin" /> : listening ? <Square className="size-4 fill-white" /> : <Mic className="size-5" />}
          </button>
        )}
      </div>
      {micErr && !listening && (
        <div role="alert" data-testid="listing-search-mic-error" className="absolute inset-x-0 top-full z-30 mt-2 rounded-xl bg-white px-4 py-3 text-[15px] text-[#57534e] shadow ring-1 ring-black/5">
          {micErr}
        </div>
      )}
    </div>
  );
}
