// Multi-select dropdown for preferred languages (onboarding + Settings › Profile). Order = the order they were
// picked: the first is the main language. At least one stays chosen.
import { Check, ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LANGUAGE_OPTIONS, languageName } from "@/lib/languages";

export function LanguagePicker({ id, value, onChange }: { id?: string; value: string[]; onChange: (codes: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const toggle = (code: string) => {
    if (value.includes(code)) {
      if (value.length > 1) onChange(value.filter(c => c !== code));
    } else onChange([...value, code]);
  };
  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button id={id} type="button" aria-haspopup="listbox" aria-expanded={open}
            className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 text-left text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <span className="truncate">{value.map(languageName).join(", ")}</span>
            <ChevronDown className="size-4 shrink-0 opacity-60" aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="max-h-72 w-[var(--radix-popover-trigger-width)] overflow-y-auto p-1">
          <div role="listbox" aria-multiselectable="true" aria-label="Preferred languages">
            {LANGUAGE_OPTIONS.map(l => {
              const on = value.includes(l.code);
              const last = on && value.length === 1;
              return (
                <button key={l.code} type="button" role="option" aria-selected={on} disabled={last} onClick={() => toggle(l.code)}
                  title={last ? "Keep at least one language" : undefined}
                  className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent disabled:cursor-default disabled:hover:bg-transparent">
                  <span className={`flex size-4 items-center justify-center rounded-[4px] border ${on ? "border-[#9C7434] bg-[#9C7434] text-white" : "border-input"}`}>
                    {on && <Check className="size-3" aria-hidden="true" />}
                  </span>
                  <span className="flex-1">{l.name}</span>
                  {l.native && l.native !== l.name && <span className="text-muted-foreground" dir="auto">{l.native}</span>}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
      {value.length > 1 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Chosen languages">
          {value.map((code, i) => (
            <li key={code} className="inline-flex items-center gap-1 rounded-full bg-[#F7F5F1] py-1 pl-2.5 pr-1 text-xs font-medium text-stone-700">
              {languageName(code)}{i === 0 && <span className="text-stone-400">· main</span>}
              <button type="button" onClick={() => toggle(code)} aria-label={`Remove ${languageName(code)}`} className="rounded-full p-0.5 hover:bg-stone-200">
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
