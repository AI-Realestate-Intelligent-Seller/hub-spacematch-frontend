// Kohda, the Hub assistant: a floating button on every signed-in page that opens a small chat popup.
// It looks things up as the signed-in person, and proposes changes on a Confirm card: nothing changes until the
// person taps Confirm (backend/src/modules/assistant).
// Hidden until the server has an Anthropic key, and in an admin "View as" tab (asking is a write).
// Voice first (when the ElevenLabs key is set): answers are read aloud by default (the speaker toggles it), Kohda says
// hello in voice the first time it's opened in a session.
// Voice mode (the button next to send, when the ElevenLabs key is set): a hands-free conversation like a call. Kohda
// listens, sends when you pause, answers aloud, then listens again; the screen shows only Kohda's animated figure
// (KohdaAvatar: listening, thinking, speaking), no messages or typing box, and "Go to chat" shows the same conversation
// in text. "Yes" / "cancel" answers a Confirm card. The speaker toggle reads every typed answer aloud too.
// Buttons (Kohda's show_buttons): choices under a reply (tap = send it as the next message, only on the latest reply)
// and links (open a page, copy, text, email). Actions (header menu + the welcome screen) start a guided flow.
// Files (paperclip, Kohda only): any file uploads straight to storage as it's picked (POST /assistant/uploads); the
// question then carries only its id, and Kohda hands that id to the feature that needs it (Reel, headshot, CMA, …).
import { Globe, ArrowDownRight, ArrowRight, ArrowUp, AudioLines, MicOff, CalendarDays, ClipboardList, Copy, ExternalLink, Film, FileText, Inbox, LayoutGrid, ListTodo, Mail, MessageSquare, Check, Calculator, Lightbulb, Maximize2, Minimize2, Minus, UserRound, File as FileGeneric, FileAudio, FileImage, FileVideo, HardDrive, History, Loader2, Mic, Monitor, Paperclip, ShieldCheck, Plus, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { driveResultToast } from "../hub/DriveCards";
import { driveApi, pickFromMyDrive } from "../../lib/driveApi";
import { toast } from "sonner";
import { useCurrentUser, useSession } from "../../auth/session";
import { DEFAULT_LANGUAGES, LANGUAGE_OPTIONS } from "../../lib/languages";
import { ApiError } from "../../lib/api";
import { useApiData } from "../../lib/apiData";
import { assistantApi, idOf, type AssistantThread, type Attachment, type ChatButton, type ChatFile, type ChatItem, type LiveAnswer, type PendingAction } from "../../lib/assistantApi";
import { useRealtimeTranscription } from "../../lib/viktor-speech/useRealtimeTranscription";
import { spokenDecision } from "../../lib/spokenDecision";
import { OPEN_ASSISTANT_EVENT } from "../../lib/assistantEvents";
import { isViewingAs } from "../../lib/viewAs";
import { KohdaFace, type KohdaExpression } from "./KohdaFace";
import { KohdaAvatar, type KohdaAvatarState } from "./KohdaAvatar";
import { CodingWatch } from "./CodingWatch";
import { listingsApi, useListingsData } from "../../lib/listingsApi";
import { useKohdaTheme } from "../../lib/kohdaTheme";
import "./assistant-panel.css";

const THREAD_KEY = "hub-assistant-thread";
const SPEAK_KEY = "hub-assistant-speak";
/** Once per browser session: the spoken hello. */
const INTRO_KEY = "hub-assistant-intro";
/** What they speak, for the mic: remembered on this device. "Auto" often hears Urdu as Hindi, so Urdu can be picked. */
const LANGUAGE_KEY = "hub-assistant-mic-language"; // renamed: choices saved before "Any of my languages" start fresh
const ANY_MINE = "mine";
type MicLanguage = { id: string; short: string; label: string };
/** The mic's languages: only the ones they chose in Settings › Profile (main first). With more than one, the default
 *  is "Any of my languages": ElevenLabs detects which, but only among theirs (the backend limits it). */
function micLanguages(codes: string[] | undefined): MicLanguage[] {
  const list = (codes?.length ? codes : DEFAULT_LANGUAGES).map(code => {
    const o = LANGUAGE_OPTIONS.find(l => l.code === code);
    const label = o ? (o.native && o.native !== o.name ? `${o.native} (${o.name})` : o.name) : code;
    return { id: code, short: code.toUpperCase(), label };
  });
  return list.length > 1 ? [{ id: ANY_MINE, short: "Auto", label: "Any of my languages" }, ...list] : list;
}
/** The language last picked on this device, if it's still one of theirs; else their main one. */
function savedLanguage(list: MicLanguage[]): string {
  const saved = localStorage.getItem(LANGUAGE_KEY);
  return list.find(l => l.id === saved)?.id ?? list[0].id;
}
/** An empty WAV: played on a tap so phones allow the answer's audio to play later (autoplay rules). */
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
/** After the last finished sentence, this much quiet sends the spoken question. */
const SEND_AFTER_MS = 1600;
// Voice mode pauses the mic after this long with nothing said (no paying to transcribe silence).
const VOICE_IDLE_MS = 45_000;
/** Pages with their own bottom bar or floating controls: Kohda stays, as a small round button placed clear of them
 *  ("side" = the right edge, above Reels' order bar; "raised" = above the corner, e.g. the CMA's minimized photo). */
const COMPACT: [RegExp, "side" | "raised"][] = [
  [/^\/reels(\/|$)/, "side"],
  [/^\/why(\/|$)/, "raised"],
  [/^\/listings\/[^/]+\/cma(\/|$)/, "raised"],
];
const MAX_FILES = 10;

/** size 0 = from Google Drive (copied by the server, no progress to show). */
type Upload = { key: string; name: string; size: number; sent: number; asset?: Attachment; error?: string };
/** Set before going to Google to connect Drive from the chat, so the chat reopens on the way back. */
const DRIVE_RETURN_KEY = "hub-assistant-drive";

function FileIcon({ mimeType, className }: { mimeType: string; className?: string }) {
  const Icon = mimeType.startsWith("image/") ? FileImage : mimeType.startsWith("audio/") ? FileAudio : mimeType.startsWith("video/") ? FileVideo : FileGeneric;
  return <Icon className={className} />;
}

/** An image of the person's (attached, or made by Kohda): loaded with their sign-in; opens full size; can be downloaded. */
function ChatPicture({ image, size = "small" }: { image: { id?: string; _id?: string; name: string }; size?: "small" | "large" }) {
  const imageId = idOf(image);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let made: string | null = null;
    let live = true;
    if (!imageId) { setFailed(true); return; }
    assistantApi.imageUrl(imageId).then(u => { made = u; if (live) setUrl(u); else URL.revokeObjectURL(u); }).catch(() => live && setFailed(true));
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [imageId]);
  if (failed) return <span className="kohda-file-chip" title={image.name}><FileImage className="size-3.5" /><span className="min-w-0 truncate">{image.name}</span></span>;
  return (
    <span className={`kohda-picture kohda-picture-${size}`}>
      {url ? (
        <a href={url} target="_blank" rel="noopener noreferrer" title={`${image.name} (open full size)`}><img src={url} alt={image.name} /></a>
      ) : <span className="kohda-picture-loading" aria-label={`Loading ${image.name}`}><Loader2 className="size-4 animate-spin" /></span>}
      {size === "large" && url && <a className="kohda-picture-save" href={url} download={image.name}>Download</a>}
    </span>
  );
}

/** A file Kohda made (a song or voice MP3, a file from its sandbox): audio gets a player; every file a Download link. */
function MadeFile({ file }: { file: ChatFile }) {
  const fileId = idOf(file);
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let made: string | null = null;
    let live = true;
    if (!fileId) { setFailed(true); return; }
    assistantApi.fileUrl(fileId, file.mimeType).then(u => { made = u; if (live) setUrl(u); else URL.revokeObjectURL(u); }).catch(() => live && setFailed(true));
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [fileId, file.mimeType]);
  const audio = file.mimeType.startsWith("audio/");
  return (
    <div className={`kohda-made-file${audio ? " kohda-made-audio" : ""}`}>
      <span className="kohda-made-file-name" title={file.name}>
        <FileIcon mimeType={file.mimeType} className="size-3.5 shrink-0" />
        <span className="min-w-0 truncate">{file.name}</span>
      </span>
      {failed ? <span className="kohda-made-file-note">Couldn’t load this file.</span>
        : !url ? <Loader2 className="size-4 animate-spin" aria-label={`Loading ${file.name}`} />
        : (
          <>
            {audio && <audio controls preload="metadata" src={url} />}
            <a className="kohda-picture-save" href={url} download={file.name}>Download</a>
          </>
        )}
    </div>
  );
}

function FileChips({ files }: { files: ChatFile[] }) {
  return (
    <div className="kohda-file-chips">
      {files.map((file, index) => idOf(file) && file.mimeType.startsWith("image/") && !file.mimeType.includes("svg") ? (
        <ChatPicture key={idOf(file)} image={{ id: idOf(file), name: file.name }} />
      ) : (
        <span key={index} className="kohda-file-chip" title={file.name}>
          <FileIcon mimeType={file.mimeType} className="size-3.5" />
          <span className="min-w-0 truncate">{file.name}</span>
        </span>
      ))}
    </div>
  );
}

type Action = { label: string; prompt: string; icon: typeof ListTodo };
const TODAY: Action = { label: "Today’s priorities", prompt: "What's on my plate today?", icon: ListTodo };
const REEL: Action = { label: "Make a Reel for a listing", prompt: "I want to make a Reel for one of my listings.", icon: Film };
const FORM: Action = { label: "Send a form", prompt: "I want to send a form.", icon: FileText };
const REQUEST_CMA: Action = { label: "Request a CMA", prompt: "I want to request a CMA for a client's home.", icon: Calculator };
const CMA_STATUS: Action = { label: "CMA requests", prompt: "Where are my CMA requests at?", icon: ClipboardList };
const APPOINTMENTS: Action = { label: "Upcoming appointments", prompt: "Do I have any appointments coming up?", icon: CalendarDays };
const PROFILE: Action = { label: "Update my profile", prompt: "I want to update my profile.", icon: UserRound };
const FEEDBACK: Action = { label: "Report a bug or idea", prompt: "I want to report a bug or share an idea for the Hub.", icon: Lightbulb };
const CONNECT_DRIVE: Action = { label: "Connect Google Drive", prompt: "I want to connect my Google Drive.", icon: HardDrive };
const LEADS: Action = { label: "Leads needing attention", prompt: "Which leads need someone right now?", icon: ListTodo };
const DESK: Action = { label: "Lead Desk queue", prompt: "What's waiting on the Lead Desk?", icon: ClipboardList };
/** welcome: the quick actions on an empty chat. all: the header's Actions menu (any time). */
const ACTIONS: Record<"agent" | "staff", { welcome: Action[]; all: Action[] }> = {
  agent: {
    welcome: [TODAY, REEL, FORM, REQUEST_CMA, CMA_STATUS, { label: "New inbox forms", prompt: "Any new forms in my inbox?", icon: Inbox }],
    all: [TODAY, REEL, FORM, REQUEST_CMA, CMA_STATUS, APPOINTMENTS, { label: "New inbox forms", prompt: "Any new forms in my inbox?", icon: Inbox }, PROFILE, CONNECT_DRIVE, FEEDBACK],
  },
  staff: {
    welcome: [LEADS, DESK, TODAY, REEL, FORM, { label: "New inbox forms", prompt: "Any new forms in the inbox?", icon: Inbox }],
    all: [LEADS, DESK, TODAY, REEL, FORM, REQUEST_CMA, CMA_STATUS, { label: "New inbox forms", prompt: "Any new forms in the inbox?", icon: Inbox }, PROFILE, CONNECT_DRIVE, FEEDBACK],
  },
};

function pageSuggestions(path: string, listing?: string): Action[] | undefined {
  if (listing) {
    return [
      { label: "Draft listing copy", prompt: `Draft marketing copy for ${listing} using verified listing details.`, icon: FileText },
      { label: "Find comparable sales", prompt: `Help me find recent comparable sales for ${listing}.`, icon: Calculator },
    ];
  }
  if (path === "/listings") return [REQUEST_CMA, REEL];
  if (path === "/reels") return [
    { label: "Write a Reel hook", prompt: "Help me write a short opening hook for my next real estate Reel.", icon: Film },
    REEL,
  ];
  if (path === "/forms" || path === "/inbox") return [
    FORM, { label: "Check my inbox", prompt: "Any new forms in my inbox?", icon: Inbox },
  ];
  if (path === "/emails") return [
    { label: "Draft a client follow-up", prompt: "Help me draft a follow-up email to a client.", icon: Mail },
    { label: "Draft a listing update", prompt: "Help me draft a listing update email for a seller.", icon: FileText },
  ];
}

function resultDetails(button: ChatButton) {
  if (button.kind === "copy" && /^copy (?:the )?(?:draft|listing copy|email|hook)\b/i.test(button.label)) {
    return { title: "Draft", icon: FileText };
  }
  if (button.kind !== "open") return null;
  const [path] = button.value.split(/[?#]/);
  if (/^\/api\/v1\/cma-reports\/[^/]+\/pdf$/.test(path)) return { title: "CMA report", icon: Calculator };
  if (/^\/api\/v1\/documents\/[^/]+$/.test(path)) {
    const name = new URLSearchParams(button.value.split("?")[1]).get("name");
    return { title: name || "PDF document", icon: FileText };
  }
  if (/\.pdf$/i.test(path)) return { title: "PDF document", icon: FileText };
  if (/\.(mp4|mov|webm)$/i.test(path) || /^download (?:the )?(?:reel|video)\b/i.test(button.label)) {
    return { title: "Video", icon: Film };
  }
  if (button.value === "/reels?tab=mine") return { title: "Your Reels", icon: Film };
  return null;
}

const BUTTON_ICON = { reply: ArrowRight, open: ExternalLink, copy: Copy, text: MessageSquare, email: Mail } as const;

function Buttons({ buttons, canReply, onButton }: { buttons: ChatButton[]; canReply: boolean; onButton: (button: ChatButton) => void }) {
  const shown = canReply ? buttons : buttons.filter(b => b.kind !== "reply");
  if (!shown.length) return null;
  const results = shown.map(button => ({ button, details: resultDetails(button) }));
  return (
    <>
      {results.filter(result => result.details).map(({ button, details }, index) => {
        if (!details) return null;
        const Icon = details.icon;
        const ActionIcon = BUTTON_ICON[button.kind];
        return (
          <div className="kohda-result" key={index}>
            <span className="kohda-option-icon"><Icon className="size-4" aria-hidden="true" /></span>
            <div className="kohda-result-content">
              <strong>{details.title}</strong>
              <button type="button" onClick={() => onButton(button)}>
                {button.label}<ActionIcon className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        );
      })}
      {results.some(result => !result.details) && (
        <div className="kohda-buttons">
          {results.filter(result => !result.details).map(({ button }, index) => {
            const Icon = BUTTON_ICON[button.kind];
            return (
              <button key={index} type="button" data-kind={button.kind} onClick={() => onButton(button)}>
                <span>{button.label}</span><Icon className="size-3.5" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

/** **bold** inside a line. */
/** **bold**, *italic*, `code` and [links](https://…) inside a line. Plain text otherwise: never HTML. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|\/)[^\s)]+\)|\*[^*\s][^*]*\*|(?<![\w])_[^_\s][^_]*_(?![\w]))/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push(<Fragment key={out.length}>{text.slice(last, m.index)}</Fragment>);
    const t = m[0];
    if (t.startsWith("**") || t.startsWith("__")) out.push(<strong key={out.length}>{t.slice(2, -2)}</strong>);
    else if (t.startsWith("`")) out.push(<code key={out.length} className="kohda-code">{t.slice(1, -1)}</code>);
    else if (t.startsWith("[")) {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t)!;
      out.push(<a key={out.length} href={link[2]} target={link[2]!.startsWith("/") ? undefined : "_blank"} rel="noopener noreferrer">{link[1]}</a>);
    } else out.push(<em key={out.length}>{t.slice(1, -1)}</em>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(<Fragment key={out.length}>{text.slice(last)}</Fragment>);
  return out;
}

const tableCells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
const isTableDivider = (line: string) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
const HEADING_CLASS = ["kohda-h1", "kohda-h2", "kohda-h3", "kohda-h4"];

/** Small, safe formatter for replies: paragraphs, "#"–"####" headings (sized), "- " bullets, "1. " lists, **bold**,
 * *italic*, `code`, ``` blocks, | tables |, "---" rules and links. No HTML. */
function Formatted({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const items = list.items.map((item, i) => <li key={i}>{inline(item)}</li>);
    blocks.push(list.ordered
      ? <ol key={blocks.length} className="ml-5 list-decimal space-y-1">{items}</ol>
      : <ul key={blocks.length} className="ml-5 list-disc space-y-1">{items}</ul>);
    list = null;
  };
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trimEnd();
    if (/^\s*```/.test(line)) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !/^\s*```/.test(lines[i]!); i++) code.push(lines[i]!);
      blocks.push(<pre key={blocks.length} className="kohda-pre"><code>{code.join("\n")}</code></pre>);
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(line)) {
      flush();
      const rows: string[][] = [];
      for (; i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i]!.trimEnd()); i++) if (!isTableDivider(lines[i]!)) rows.push(tableCells(lines[i]!));
      i--;
      const [head, ...body] = rows;
      blocks.push(
        <div key={blocks.length} className="kohda-table-wrap">
          <table className="kohda-table">
            {head && <thead><tr>{head.map((c, k) => <th key={k}>{inline(c)}</th>)}</tr></thead>}
            <tbody>{body.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if ((bullet || numbered) && !/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flush();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]!);
      continue;
    }
    flush();
    if (!line.trim()) continue;
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { blocks.push(<hr key={blocks.length} className="kohda-rule" />); continue; }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    blocks.push(heading
      ? <p key={blocks.length} className={HEADING_CLASS[heading[1]!.length - 1]} role="heading" aria-level={heading[1]!.length + 2}>{inline(heading[2]!)}</p>
      : <p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  if (blocks.length === 0) return null;
  return (
    <div className="kohda-message kohda-message-assistant">
      <div className="kohda-formatted">{blocks}</div>
    </div>
  );
}

/** A cited website's icon, from Google's icon service (it is only told the site's name); a globe if it can't load. */
function SiteIcon({ site }: { site: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Globe className="size-4" aria-hidden="true" />;
  return (
    <img src={`https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(site)}`} alt="" width={18} height={18}
      loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
  );
}

function Bubble({ item, onSpeak, speaking, working, canReply = false, canAct = false, onButton }: { item: ChatItem; onSpeak?: () => void; speaking?: boolean; working?: boolean; canReply?: boolean; canAct?: boolean; onButton?: (button: ChatButton) => void }) {
  if (item.role === "user") {
    return (
      <div className="kohda-message kohda-message-user">
        {item.files && item.files.length > 0 && <FileChips files={item.files} />}
        {item.text}
      </div>
    );
  }
  return (
    <div className="kohda-reply">
      <span className="kohda-reply-icon" aria-hidden="true"><KohdaFace expression={speaking ? "speaking" : working ? "working" : "idle"} /></span>
      <div className="kohda-reply-content">
        {item.steps.length > 0 && (
          <div className="kohda-steps">
            {item.steps.map(step => <span key={step} className="kohda-step">{step}</span>)}
          </div>
        )}
        <Formatted text={item.text} />
        {item.images && item.images.length > 0 && (
          <div className="kohda-pictures">{item.images.map(image => <ChatPicture key={idOf(image)} image={image} size="large" />)}</div>
        )}
        {item.files && item.files.length > 0 && (
          <div className="kohda-made-files">{item.files.map(file => <MadeFile key={idOf(file)} file={file} />)}</div>
        )}
        {item.coding && onButton && item.coding.map(watch => (
          <CodingWatch key={watch.kind === "plan" ? watch.session + watch.file : idOf(watch)} watch={watch} canReply={canAct} onButton={onButton} Text={Formatted} />
        ))}
        {item.sources && item.sources.length > 0 && (
          <div className="kohda-sources">
            <span title={item.sourcesSearched ? "The pages Kohda read and the top pages its search found" : undefined}>{item.sourcesSearched ? "Searched" : "Sources"}</span>
            <ul>
              {item.sources.filter(s => /^https?:\/\//.test(s.url)).map(s => (
                <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" title={`${s.title} (${s.url.split("/")[2].replace(/^www\./, "")})`} aria-label={`${s.title} (opens in a new tab)`}><SiteIcon site={s.url.split("/")[2]} /></a></li>
              ))}
            </ul>
          </div>
        )}
        {item.references && item.references.length > 0 && (
          <div className="kohda-references">
            <span>From the Hub</span>
            <ol>
              {item.references.map(ref => (
                <li key={ref.n}>
                  <span className="kohda-reference-n">S{ref.n}</span>
                  {ref.url?.startsWith("/") && onButton
                    ? <button type="button" onClick={() => onButton({ label: ref.title, kind: "open", value: ref.url! })}>{ref.title}</button>
                    : <span>{ref.title}</span>}
                </li>
              ))}
            </ol>
          </div>
        )}
        {item.buttons && onButton && <Buttons buttons={item.buttons} canReply={canReply} onButton={onButton} />}
        {onSpeak && (
          <button type="button" onClick={onSpeak} className="kohda-read">
            {speaking ? <><Square className="size-3" />Stop</> : <><Volume2 className="size-3" />Read aloud</>}
          </button>
        )}
      </div>
    </div>
  );
}

/** What Kohda wants to do, with Confirm / Cancel. */
function ConfirmCard({ actions, busy, onConfirm, onCancel }: {
  actions: PendingAction[]; busy: "confirm" | "cancel" | null; onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <div className="kohda-confirm">
      <div className="kohda-confirm-title">
        <ShieldCheck className="size-3.5" />{actions.length > 1 ? `Confirm these ${actions.length} changes` : "Confirm this change"}
      </div>
      <div className="space-y-2.5">
        {actions.map(a => (
          <div key={a._id}>
            <div className="font-semibold">{a.summary}</div>
            {a.fields.length > 0 && (
              <dl className="kohda-fields">
                {a.fields.map(([k, v]) => <Fragment key={k}><dt>{k}</dt><dd>{v}</dd></Fragment>)}
              </dl>
            )}
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onConfirm} disabled={Boolean(busy)} className="kohda-primary">
          {busy === "confirm" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}Confirm
        </button>
        <button type="button" onClick={onCancel} disabled={Boolean(busy)} className="kohda-secondary">
          {busy === "cancel" ? <Loader2 className="mx-auto size-4 animate-spin" /> : "Cancel"}
        </button>
      </div>
    </div>
  );
}

export function AssistantPanel() {
  const user = useCurrentUser();
  const viewing = isViewingAs();
  const path = useLocation().pathname.replace(/\/$/, "") || "/";
  const { data: status, reload: reloadStatus } = useApiData(user && !viewing ? "assistant:status" : null, assistantApi.status);
  useKohdaTheme(Boolean(user && !viewing)); // the app's colors from Kohda's THEME.md, if it has one
  const [open, setOpen] = useState(false);
  const listingId = path.match(/^\/listings\/([^/]+)/)?.[1];
  const { data: listingPage } = useListingsData(
    open && listingId ? `listings:summary:${listingId}` : null,
    () => listingsApi.get(listingId!, "summary"),
  );
  // Their own Google Drive (Settings › App connections): the paperclip's "From Google Drive".
  const { data: drive } = useApiData(open && status?.files ? "drive:personal" : null, driveApi.personalStatus);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const [thread, setThread] = useState<AssistantThread | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [menu, setMenu] = useState<"actions" | "attach" | "language" | null>(null);
  const showActions = menu === "actions";
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // The Actions and attach menus close on a tap outside them or Escape.
  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => { if (!(event.target as Element | null)?.closest(".kohda-actions, .kohda-attach")) setMenu(null); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); setMenu(null); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape, true); };
  }, [menu]);
  // Back from Google after "Connect Google Drive" in the chat: reopen the chat where it was.
  const driveResult = params.get("drive");
  useEffect(() => {
    if (!driveResult || sessionStorage.getItem(DRIVE_RETURN_KEY) === null) return;
    sessionStorage.removeItem(DRIVE_RETURN_KEY);
    driveResultToast(driveResult, params.get("reason"));
    setParams(p => { p.delete("drive"); p.delete("reason"); return p; }, { replace: true });
    setOpen(true);
  }, [driveResult, params, setParams]);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<{ text: string; files: ChatFile[] } | null>(null);
  const [replyReadyAt, setReplyReadyAt] = useState(0);
  useEffect(() => {
    if (!replyReadyAt) return;
    const timer = window.setTimeout(() => setReplyReadyAt(0), 2400);
    return () => window.clearTimeout(timer);
  }, [replyReadyAt]);
  const [live, setLive] = useState<LiveAnswer | null>(null); // the answer being written
  const [uploads, setUploads] = useState<Upload[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [deciding, setDeciding] = useState<"confirm" | "cancel" | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const { data: threads, reload: reloadThreads } = useApiData(open && showHistory ? "assistant:threads" : null, assistantApi.threads);

  // ---- Voice ----
  // Read answers aloud unless they've turned it off.
  const [speakAll, setSpeakAll] = useState(() => localStorage.getItem(SPEAK_KEY) !== "0");
  // normal | max (big window) | min (just the header bar; the chat keeps going underneath).
  const [size, setSize] = useState<"normal" | "max" | "min">("normal");
  // What was typed before the mic started: speech is added after it, and nothing is sent until they tap send.
  const micPrefix = useRef("");
  const [speakingAt, setSpeakingAt] = useState<number | null>(null); // index of the answer being read
  const [loadingVoice, setLoadingVoice] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrl = useRef<string | null>(null);
  const [mic, setMic] = useState<"idle" | "talking" | "sending">("idle");
  const sendTimer = useRef<number | null>(null);
  const askRef = useRef<(q: string, spoken: boolean) => void>(() => {});
  const clearSendTimer = () => { if (sendTimer.current) window.clearTimeout(sendTimer.current); sendTimer.current = null; };
  const { user: me } = useSession();
  const prefs = (me?.preferredLanguages ?? []).join(",");
  const languages = useMemo(() => micLanguages(prefs ? prefs.split(",") : undefined), [prefs]);
  const [language, setLanguage] = useState<string>(() => savedLanguage(languages));
  // Their languages changed in Settings: keep the mic on one of them.
  useEffect(() => { if (!languages.some(l => l.id === language)) setLanguage(languages[0].id); }, [languages, language]);
  const spoken = languages.find(l => l.id === language) ?? languages[0];
  // Voice mode: listen → send on a pause → answer aloud → listen again, until they pause it or leave.
  const [voice, setVoice] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const avatarRef = useRef<HTMLDivElement>(null);
  const waveformRef = useRef<HTMLSpanElement>(null); // the composer mic's level bars
  const emptyTurns = useRef(0);
  const readSeq = useRef(0); // a newer read (or a stop) wins over a voice still loading
  const t = useRealtimeTranscription({
    vadSilenceSeconds: 1.2,
    getSession: () => assistantApi.listen(language === ANY_MINE ? undefined : language),
    onAudioLevel: rms => {
      const level = Math.min(1, Math.max(0, (rms - 0.008) / 0.12));
      avatarRef.current?.style.setProperty("--kohda-voice-level", String(level));
      waveformRef.current?.style.setProperty("--kohda-voice-level", String(level));
    },
    onFinal: () => { clearSendTimer(); sendTimer.current = window.setTimeout(() => finishMicRef.current(), SEND_AFTER_MS); },
  });
  const finishMicRef = useRef<() => void>(() => {});
  finishMicRef.current = () => {
    if (mic !== "talking") return;
    clearSendTimer();
    setMic("sending");
    void t.stop();
  };
  // Still talking: hold off sending.
  useEffect(() => { if (t.partial) clearSendTimer(); }, [t.partial]);
  // Show what's being heard in the box.
  useEffect(() => {
    if (mic === "talking" && !voice) setText([micPrefix.current, t.transcript].filter(Boolean).join(" "));
  }, [mic, t.transcript, voice]);
  // Stopped: send what was heard.
  useEffect(() => {
    if (mic !== "sending" || t.isActive) return;
    const heard = t.finals.join(" ").trim();
    setMic("idle");
    t.reset();
    // The composer mic only types: the words stay in the box to check, then they send.
    if (!voice) {
      setText([micPrefix.current, heard].filter(Boolean).join(" "));
      if (!heard) toast.error("I didn't catch that. Tap the mic and try again.");
      return;
    }
    if (heard) { emptyTurns.current = 0; askRef.current(heard, true); return; }
    setText("");
    // Voice mode listens again by itself; a few empty turns in a row pause it.
    if (++emptyTurns.current >= 3) { emptyTurns.current = 0; setVoiceMuted(true); }
  }, [mic, t.isActive, t.finals, t, voice]);
  // The mic failed to start or dropped.
  useEffect(() => {
    if (mic === "idle" || !t.error || t.isActive) return;
    clearSendTimer();
    setMic("idle");
    if (voice) setVoiceMuted(true);
    toast.error(t.error);
  }, [mic, t.error, t.isActive, voice]);

  /** Phones only play audio started from a tap: "unlock" the player during the tap. */
  function unlockAudio() {
    const a = (audioRef.current ??= new Audio());
    if (!a.src || a.src === SILENT) { a.src = SILENT; a.play().catch(() => {}); }
  }
  function stopAudio() {
    readSeq.current += 1;
    audioRef.current?.pause();
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = null;
    setSpeakingAt(null);
  }
  async function readAloud(index: number, words: string) {
    if (speakingAt === index) return stopAudio();
    stopAudio();
    const seq = readSeq.current;
    setSpeakingAt(index);
    setLoadingVoice(true);
    try {
      const blob = await assistantApi.speak(words);
      if (seq !== readSeq.current) return; // stopped (or replaced) while the voice was loading
      const a = (audioRef.current ??= new Audio());
      audioUrl.current = URL.createObjectURL(blob);
      a.src = audioUrl.current;
      a.onended = () => stopAudio();
      await a.play();
    } catch (error) {
      if (seq !== readSeq.current) return;
      setSpeakingAt(null);
      toast.error(error instanceof ApiError ? error.message : "Couldn't read that out. Tap Read aloud to try again.");
    } finally {
      setLoadingVoice(false);
    }
  }
  // Closing the popup stops the mic and the voice.
  useEffect(() => {
    if (open) return;
    stopAudio();
    setVoice(false);
    setVoiceMuted(false);
    if (t.isActive) { clearSendTimer(); setMic("idle"); void t.stop(); t.reset(); }
  }, [open]);

  // Voice mode: listen again whenever Kohda is free (not transcribing, thinking or speaking). A waiting Confirm card
  // still listens: "yes" / "cancel" answers it.
  const voiceIdle = voice && !voiceMuted && open && mic === "idle" && !pending && !deciding && speakingAt === null && !loadingVoice;
  useEffect(() => {
    if (!voiceIdle) return;
    const limit = status?.dailyLimit ?? 0;
    if (limit !== 0 && (status?.usedToday ?? 0) >= limit) { setVoiceMuted(true); return; }
    const timer = window.setTimeout(() => startListening(), 300);
    return () => window.clearTimeout(timer);
  }, [voiceIdle]); // eslint-disable-line react-hooks/exhaustive-deps
  // Nothing said for a while: pause the mic.
  useEffect(() => {
    if (!voice || mic !== "talking") return;
    const timer = window.setTimeout(() => { stopMic(); setVoiceMuted(true); }, VOICE_IDLE_MS);
    return () => window.clearTimeout(timer);
  }, [voice, mic, t.transcript, t.partial]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reopen the last conversation when the panel opens.
  useEffect(() => {
    if (!open || thread) return;
    const id = localStorage.getItem(THREAD_KEY);
    if (!id) return;
    assistantApi.thread(id).then(setThread).catch(() => localStorage.removeItem(THREAD_KEY));
  }, [open, thread]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (transcript) transcript.scrollTop = transcript.scrollHeight;
  }, [thread?._id, thread?.messages.length, thread?.pending.length, pending, deciding, open, showHistory]);
  // While an answer is being written, follow it unless they've scrolled up to read.
  useEffect(() => {
    const transcript = transcriptRef.current;
    if (live && transcript && transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 140) transcript.scrollTop = transcript.scrollHeight;
  }, [live]);

  // Move focus into the panel without opening the mobile keyboard.
  useEffect(() => {
    if (!open) {
      if (restoreFocus.current) launcherRef.current?.focus();
      restoreFocus.current = false;
      return;
    }
    restoreFocus.current = true;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  // The Home search's "Ask Kohda" result opens the chat.
  useEffect(() => {
    const show = () => { setSize(value => (value === "min" ? "normal" : value)); setOpen(true); };
    window.addEventListener(OPEN_ASSISTANT_EVENT, show);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, show);
  }, []);

  if (!status?.enabled) return null;
  const name = status.name;
  const staff = user?.role === "admin" || user?.role === "ops";
  /** The error's message; staff also see the underlying reason (e.g. what Anthropic refused) to help fix it. */
  const failText = (error: unknown, fallback: string) => {
    if (!(error instanceof ApiError)) return fallback;
    const reason = (error.details as { reason?: unknown } | undefined)?.reason;
    return staff && typeof reason === "string" && reason ? `${error.message} (${reason.slice(0, 240)})` : error.message;
  };
  const unlimited = status.dailyLimit === 0; // limits switched off (admin panel › Kohda › Settings)
  const left = unlimited ? Infinity : Math.max(0, status.dailyLimit - status.usedToday);

  const uploading = uploads.some(u => !u.asset && !u.error);
  const canAttach = !pending && left > 0 && mic === "idle" && uploads.length < MAX_FILES;
  const ready = uploads.flatMap(u => (u.asset ? [u.asset] : []));

  function patchUpload(key: string, patch: Partial<Upload>) {
    setUploads(list => list.map(u => (u.key === key ? { ...u, ...patch } : u)));
  }
  /** Each picked file starts uploading at once, so it's usually ready by the time the question is typed. */
  function pickFiles(list: FileList | null) {
    const picked = Array.from(list ?? []).slice(0, Math.max(0, MAX_FILES - uploads.length));
    if (list && list.length > picked.length) toast.error(`Attach up to ${MAX_FILES} files at a time.`);
    for (const file of picked) {
      const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setUploads(prev => [...prev, { key, name: file.name, size: file.size, sent: 0 }]);
      assistantApi.upload(file, sent => patchUpload(key, { sent }))
        .then(asset => patchUpload(key, { asset }))
        .catch(error => patchUpload(key, { error: error instanceof Error ? error.message : "Upload failed." }));
    }
    if (fileInput.current) fileInput.current.value = "";
  }

  /** Google sign-in for the person's own Drive; comes back to this page and reopens the chat. */
  function connectDrive() {
    sessionStorage.setItem(DRIVE_RETURN_KEY, "1");
    window.location.assign(driveApi.connectUrl("agent", path));
  }

  /** Google's picker on their own Drive (any file); the server copies the picked files in, like the paperclip. */
  async function pickFromDrive() {
    setMenu(null);
    let docs;
    try {
      docs = (await pickFromMyDrive({ anyFile: true, title: `Choose files for ${name}` })).slice(0, Math.max(0, MAX_FILES - uploads.length));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't open Google Drive.");
      return;
    }
    if (!docs.length) return;
    const keys = docs.map(doc => `drive-${doc.id}-${Date.now()}`);
    setUploads(prev => [...prev, ...docs.map((doc, i) => ({ key: keys[i]!, name: doc.name, size: 0, sent: 0 }))]);
    try {
      const assets = await assistantApi.fromDrive(docs.map(doc => doc.id));
      keys.forEach((key, i) => patchUpload(key, assets[i] ? { asset: assets[i], name: assets[i]!.name } : { error: "Not copied." }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Couldn't bring the files in from Google Drive.";
      keys.forEach(key => patchUpload(key, { error: message }));
    }
  }

  async function ask(question: string, spoken = false) {
    const files = spoken ? [] : ready;
    const q = question.trim() || (files.length ? (files.length === 1 ? "Here's a file." : "Here are my files.") : "");
    if (!q || pending || (!spoken && uploading)) return;
    // "Yes" / "haan, kar do" to a waiting Confirm card presses its button.
    const decision = thread?.pending.length && !files.length ? spokenDecision(q) : null;
    if (decision) { setText(""); void decide(decision); return; }
    if (status?.voice && (spoken || speakAll)) unlockAudio();
    setReplyReadyAt(0);
    setPending({ text: q, files: files.map(({ name, mimeType, id }) => ({ name, mimeType, id })) });
    setText("");
    // The files go with the question: out of the box at once (they're on the sent message), back if it fails.
    const sent = files.length ? uploads.filter(u => u.asset) : [];
    if (sent.length) setUploads(list => list.filter(u => !u.asset));
    try {
      const next = await assistantApi.ask(q, thread?._id, files, setLive);
      setThread(next);
      localStorage.setItem(THREAD_KEY, next._id);
      const reply = next.messages.at(-1);
      if (reply?.role === "assistant" && !next.pending.length) setReplyReadyAt(Date.now());
      // "Give me a walkthrough": Kohda answers with a button to /home?tour=1, and the tour starts right away.
      const tour = reply?.role === "assistant" ? reply.buttons?.find(b => b.kind === "open" && b.value.startsWith("/home?tour=1")) : undefined;
      if (tour) { setOpen(false); navigate(tour.value); }
      if (status?.voice && (spoken || speakAll) && reply?.role === "assistant" && reply.text.trim()) void readAloud(next.messages.length - 1, reply.text);
    } catch (error) {
      setText(q);
      if (sent.length) setUploads(list => [...sent, ...list.filter(u => !sent.some(s => s.key === u.key))].slice(0, MAX_FILES));
      toast.error(failText(error, `${name} couldn't answer just now. Try again.`));
      if (error instanceof ApiError && error.code === "thread_full") newChat();
    } finally {
      setPending(null);
      setLive(null);
      reloadStatus();
    }
  }

  askRef.current = (q, spoken) => void ask(q, spoken);

  async function decide(choice: "confirm" | "cancel") {
    if (!thread || deciding) return;
    const id = thread._id;
    if (choice === "confirm" && status?.voice && (speakAll || voice)) unlockAudio();
    setReplyReadyAt(0);
    setDeciding(choice);
    try {
      const next = choice === "confirm" ? await assistantApi.confirm(id, setLive) : await assistantApi.cancel(id);
      setThread(next);
      const reply = next.messages.at(-1);
      if (choice === "confirm" && reply?.role === "assistant" && !next.pending.length && !reply.steps.some(step => step.startsWith("✗"))) setReplyReadyAt(Date.now());
      if (choice === "confirm" && status?.voice && (speakAll || voice) && reply?.role === "assistant" && reply.text.trim()) void readAloud(next.messages.length - 1, reply.text);
    } catch (error) {
      toast.error(failText(error, "Something went wrong. Check the result below."));
      assistantApi.thread(id).then(setThread).catch(() => {});
    } finally {
      setLive(null);
      setDeciding(null);
    }
  }

  function startListening() {
    t.reset();
    micPrefix.current = "";
    setMic("talking");
    t.start();
  }
  function stopMic() {
    if (mic === "idle") return;
    clearSendTimer();
    setMic("idle");
    void t.stop();
    t.reset();
  }
  /** The composer mic: speech typed into the box, added after anything already typed. Tap again to stop. */
  function toggleDictation() {
    if (mic === "talking") return finishMicRef.current();
    if (mic !== "idle" || pending) return;
    setMenu(null);
    t.reset();
    micPrefix.current = text.trim();
    setMic("talking");
    t.start();
  }
  /** Voice mode, like a call with Kohda: hands-free, answers spoken, the transcript kept in this conversation. */
  function startVoice() {
    setMenu(null);
    stopAudio();
    unlockAudio(); // phones play audio only after a tap: this is the tap
    emptyTurns.current = 0;
    setVoiceMuted(false);
    setVoice(true); // the voiceIdle effect starts listening
  }
  /** "chat": back to the text chat (an answer being read finishes); "end": stop everything. */
  function leaveVoice(how: "chat" | "end") {
    stopMic();
    if (how === "end") stopAudio();
    setVoice(false);
    setVoiceMuted(false);
    setMenu(null);
  }
  function toggleVoiceMute() {
    if (voiceMuted) { unlockAudio(); emptyTurns.current = 0; setVoiceMuted(false); return; }
    stopMic();
    setVoiceMuted(true);
  }
  /** The figure: speaking → stop and listen; hearing words → send now; paused → listen. */
  function tapOrb() {
    if (speakingAt !== null || loadingVoice) { stopAudio(); setVoiceMuted(false); return; }
    if (mic === "talking") { if (t.transcript.trim()) finishMicRef.current(); return; }
    if (voiceMuted) toggleVoiceMute();
  }

  /** Opening from the launcher: the first time this session, Kohda says hello (the tap allows the audio). */
  function openChat() {
    setSize(value => (value === "min" ? "normal" : value));
    setOpen(true);
    if (!status?.voice || !speakAll || sessionStorage.getItem(INTRO_KEY)) return;
    sessionStorage.setItem(INTRO_KEY, "1");
    unlockAudio();
    const first = user?.name?.trim().split(/\s+/)[0];
    void readAloud(-1, `Hi${first ? ` ${first}` : ""}! I'm ${status.name}, your Hub assistant. Tap the voice button and just talk to me. I can look things up, make Reels, send forms, write PDFs and more.`);
  }

  function toggleSpeakAll() {
    const next = !speakAll;
    setSpeakAll(next);
    localStorage.setItem(SPEAK_KEY, next ? "1" : "0");
    if (!next) stopAudio();
  }

  function newChat() {
    setReplyReadyAt(0);
    setThread(null);
    setShowHistory(false);
    localStorage.removeItem(THREAD_KEY);
  }

  async function openThread(id: string) {
    try {
      setThread(await assistantApi.thread(id));
      setReplyReadyAt(0);
      localStorage.setItem(THREAD_KEY, id);
      setShowHistory(false);
    } catch {
      toast.error("Couldn't open that conversation.");
    }
  }

  async function removeThread(id: string) {
    await assistantApi.remove(id).catch(() => toast.error("Couldn't delete that conversation."));
    if (thread?._id === id) newChat();
    reloadThreads();
  }

  const messages = thread?.messages ?? [];
  const actions = staff ? ACTIONS.staff : ACTIONS.agent;
  const listingAddress = listingPage?.listing._id === listingId ? listingPage?.listing.address : undefined;
  const listingContext = listingId ? listingAddress || `listing ID ${listingId}` : undefined;
  const contextualActions = pageSuggestions(path, listingContext);
  const suggested = contextualActions ?? actions.welcome;
  const menuActions = contextualActions
    ? [...contextualActions, ...actions.all.filter(action => !contextualActions.some(item => item.prompt === action.prompt))]
    : actions.all;
  const working = Boolean(pending || deciding === "confirm");
  const expression: KohdaExpression = mic === "talking" ? "listening"
    : mic === "sending" || working ? "working"
    : speakingAt !== null ? "speaking" : replyReadyAt ? "ready" : "idle";
  const activity = voice && voiceMuted && mic === "idle" && speakingAt === null && !working ? "Voice paused"
    : mic === "talking" ? (t.isListening ? "Listening" : "Connecting microphone")
    : mic === "sending" ? "Transcribing"
    : working ? (deciding === "confirm" ? "Applying changes" : "Working on your request")
    : speakingAt !== null ? "Reading aloud" : replyReadyAt ? "Reply ready" : "Hub assistant";
  const voiceState = speakingAt !== null || loadingVoice ? "speaking"
    : working || mic === "sending" ? "thinking"
    : mic === "talking" ? (t.isListening ? "listening" : "connecting")
    : voiceMuted ? "paused" : "connecting";
  const avatarState: KohdaAvatarState = voiceState === "speaking" && !loadingVoice ? "speaking"
    : voiceState === "thinking" || loadingVoice ? "thinking"
    : voiceState === "listening" ? "listening" : "idle";
  // Only what Kohda is doing: the words themselves stay out of voice mode (they're in the chat).
  const caption = voiceState === "listening" ? (t.transcript.trim() ? "Listening… pause when you’re done" : "Listening…")
    : voiceState === "connecting" ? "Connecting the microphone…"
    : voiceState === "thinking" ? (mic === "sending" ? "Got it…" : live?.steps.at(-1) ?? "Thinking…")
    : voiceState === "speaking" ? (loadingVoice ? "Getting the voice ready…" : `Tap ${name} to interrupt`)
    : thread?.pending.length ? `Paused. Tap Confirm or Cancel, or tap ${name} and say yes or cancel.`
    : `Paused. Tap ${name} to talk.`;
  const lastReply = messages.at(-1);
  const voiceHint = voiceState !== "thinking" && lastReply?.role === "assistant" && (lastReply.buttons?.length || lastReply.images?.length || lastReply.files?.length || lastReply.coding?.length)
    ? "There’s something to open in the chat." : "";
  const orbLabel = voiceState === "speaking" ? "Stop speaking" : voiceState === "listening" ? "Send what I said" : voiceState === "paused" ? "Start listening" : `${name} voice`;
  const canAsk = left > 0 && !uploading && mic === "idle" && !pending && !deciding;

  /** A button under a reply. Links leave the chat open, except a Hub page, which the chat makes way for. */
  function pressButton(button: ChatButton) {
    if (button.kind === "reply") { if (canAsk) void ask(button.value); return; }
    if (button.kind === "open") {
      if (button.value.startsWith("/api/v1/drive/connect")) { connectDrive(); return; }
      if (button.value.startsWith("/api/")) window.open(button.value, "_blank", "noopener"); // a download, e.g. a PDF
      else if (button.value.startsWith("/")) { setOpen(false); navigate(button.value); }
      else window.open(button.value, "_blank", "noopener,noreferrer");
      return;
    }
    if (button.kind === "copy") {
      void navigator.clipboard.writeText(button.value).then(() => toast.success("Copied"), () => toast.error("Couldn't copy. Select the text and copy it instead."));
      return;
    }
    window.location.href = button.kind === "text"
      ? `sms:?&body=${encodeURIComponent(button.value)}`
      : `mailto:${encodeURIComponent(button.to ?? "")}?subject=${encodeURIComponent(button.subject ?? "")}&body=${encodeURIComponent(button.value)}`;
  }

  const spot = COMPACT.find(([route]) => route.test(path))?.[1];

  return (
    <>
      {!open && (
        <button ref={launcherRef} type="button" onClick={openChat} className="kohda-launcher print:hidden" data-spot={spot}
          aria-label={`Ask ${name}`} aria-haspopup="dialog">
          <span className="kohda-launcher-icon" aria-hidden="true">
            <KohdaFace showMessage={!working} expression={working ? "working" : "idle"} />
          </span>
        </button>
      )}

      {open && (
        <div role="dialog" aria-label={`Chat with ${name}`} className="kohda-panel print:hidden" data-size={size} data-spot={spot}>
          <header className="kohda-header">
            <span className="kohda-brand-icon" aria-hidden="true"><KohdaFace expression={expression} /></span>
            <div className="min-w-0 flex-1" onClick={() => size === "min" && setSize("normal")}>
              <div className="kohda-name">{name}</div>
              <div className="kohda-subtitle" role="status">{activity}</div>
            </div>
            <div className="kohda-actions">
              <button type="button" onClick={() => setMenu(value => (value === "actions" ? null : "actions"))} className="kohda-header-button" aria-expanded={showActions}
                aria-haspopup="menu" aria-label="Actions" title="Actions">
                <LayoutGrid className="size-4" />
              </button>
              {showActions && (
                <div role="menu" className="kohda-actions-menu">
                  {menuActions.map(({ label, prompt, icon: Icon }) => (
                    <button key={label} type="button" role="menuitem" disabled={!canAsk}
                      onClick={() => { setMenu(null); setShowHistory(false); void ask(prompt); }}>
                      <Icon className="size-4" aria-hidden="true" /><span>{label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {status.voice && (
              <button type="button" onClick={toggleSpeakAll} className="kohda-header-button" aria-pressed={speakAll}
                aria-label="Read every answer aloud" title="Read every answer aloud">
                {speakAll ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              </button>
            )}
            <button type="button" onClick={() => setSize(value => (value === "min" ? "normal" : "min"))} className="kohda-header-button"
              aria-label={size === "min" ? "Restore chat" : "Minimize chat"} title={size === "min" ? "Restore" : "Minimize"}>
              {size === "min" ? <Maximize2 className="size-4" /> : <Minus className="size-4" />}
            </button>
            {size !== "min" && (
              <button type="button" onClick={() => setSize(value => (value === "max" ? "normal" : "max"))} className="kohda-header-button kohda-max-button"
                aria-label={size === "max" ? "Smaller window" : "Maximize chat"} title={size === "max" ? "Smaller window" : "Maximize"}>
                {size === "max" ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </button>
            )}
            <button ref={closeRef} type="button" onClick={() => setOpen(false)} className="kohda-header-button" aria-label="Close chat" title="Close chat">
              <X className="size-5" />
            </button>
          </header>

          {voice ? (
            <div className="kohda-voice" data-state={voiceState}>
              <div className="kohda-voice-top">
                <div className="kohda-attach">
                  <button type="button" className="kohda-voice-chip" onClick={() => setMenu(value => (value === "language" ? null : "language"))}
                    disabled={languages.length < 2} aria-haspopup="menu" aria-expanded={menu === "language"}
                    title={languages.length < 2 ? "Add languages in Settings › Profile" : "Language you speak"}>
                    {spoken.label}
                  </button>
                  {menu === "language" && (
                    <div role="menu" className="kohda-actions-menu kohda-voice-language-menu">
                      {languages.map(l => (
                        <button key={l.id} type="button" role="menuitemradio" aria-checked={l.id === language}
                          onClick={() => { setLanguage(l.id); localStorage.setItem(LANGUAGE_KEY, l.id); setMenu(null); stopMic(); }}>
                          <Check className="size-4" aria-hidden="true" style={{ opacity: l.id === language ? 1 : 0 }} /><span>{l.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div ref={avatarRef} className="kohda-voice-figure-wrap">
                <button type="button" className="kohda-voice-figure" onClick={tapOrb} aria-label={orbLabel}>
                  <KohdaAvatar state={avatarState} />
                </button>
              </div>
              <p className="kohda-voice-caption" role="status" aria-live="polite">{caption}</p>
              {voiceHint && <p className="kohda-voice-hint">{voiceHint}</p>}
              {!pending && thread && thread.pending.length > 0 && (
                <ConfirmCard actions={thread.pending} busy={deciding} onConfirm={() => void decide("confirm")} onCancel={() => void decide("cancel")} />
              )}
              <div className="kohda-voice-controls">
                <button type="button" className="kohda-voice-control" onClick={toggleVoiceMute} aria-pressed={voiceMuted}
                  aria-label={voiceMuted ? "Unmute the microphone" : "Mute the microphone"} title={voiceMuted ? "Unmute" : "Mute"}>
                  {voiceMuted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
                </button>
                <button type="button" className="kohda-voice-control" onClick={() => leaveVoice("chat")}>
                  <MessageSquare className="size-4" aria-hidden="true" />Go to chat
                </button>
                <button type="button" className="kohda-voice-control kohda-voice-end" onClick={() => leaveVoice("end")} aria-label="End voice" title="End voice">
                  <X className="size-5" />
                </button>
              </div>
            </div>
          ) : (<>
          <div className="kohda-toolbar">
            <button type="button" onClick={newChat} className="kohda-tool kohda-tool-new"><Plus className="size-4" />New chat</button>
            <button type="button" onClick={() => setShowHistory(value => !value)} className="kohda-tool" aria-pressed={showHistory}>
              <History className="size-4" />History
            </button>
            <span className="kohda-quota">{unlimited ? "No daily limit" : `${left}/${status.dailyLimit} left today`}</span>
          </div>

          {showHistory ? (
            <div className="kohda-scroll kohda-history">
              <h2>Conversations</h2>
              {!threads ? <p className="kohda-status" role="status">Loading…</p>
                : threads.length === 0 ? <p className="kohda-status">No conversations yet.</p>
                : threads.map(saved => (
                  <div key={saved._id} className="kohda-history-row" data-current={thread?._id === saved._id}>
                    <button type="button" onClick={() => openThread(saved._id)} aria-current={thread?._id === saved._id ? "true" : undefined}>
                      <span className="kohda-history-title">{saved.title}</span>
                      <span className="kohda-history-date">{new Date(saved.updatedAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                    </button>
                    <button type="button" onClick={() => removeThread(saved._id)} className="kohda-delete" aria-label={`Delete conversation: ${saved.title}`} title="Delete conversation">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
            </div>
          ) : (
            <div ref={transcriptRef} className="kohda-scroll kohda-transcript">
              {messages.length === 0 && !pending && (
                <div className="kohda-welcome">
                  <span className="kohda-welcome-icon" aria-hidden="true"><KohdaFace /></span>
                  <h2>{user?.name?.trim() ? `Hi, ${user.name.trim().split(/\s+/)[0]}` : `Ask ${name}`}</h2>
                  <p>What can I help you with today?</p>
                  <div className="kohda-suggestions">
                    {suggested.map(({ label, prompt, icon: Icon }) => (
                      <button key={prompt} type="button" onClick={() => void ask(prompt)} disabled={!canAsk}>
                        <span className="kohda-option-icon"><Icon className="size-4" /></span>
                        <ArrowDownRight className="kohda-option-arrow size-4" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((message, index) => (
                <Bubble key={index} item={message} speaking={speakingAt === index}
                  canReply={index === messages.length - 1 && !pending && !thread?.pending.length && canAsk}
                  canAct={!pending && !thread?.pending.length && canAsk} onButton={pressButton}
                  onSpeak={status.voice && message.role === "assistant" && message.text.trim() ? () => { unlockAudio(); void readAloud(index, message.text); } : undefined} />
              ))}
              {!pending && thread && thread.pending.length > 0 && (
                <ConfirmCard actions={thread.pending} busy={deciding} onConfirm={() => void decide("confirm")} onCancel={() => void decide("cancel")} />
              )}
              {loadingVoice && <div className="kohda-status" role="status"><Loader2 className="size-4 animate-spin" />Getting the voice ready…</div>}
              {pending && <Bubble item={{ role: "user", text: pending.text, files: pending.files, at: Date.now() }} />}
              {working && (
                <div className="kohda-progress">
                  <div className="kohda-progress-heading">
                    <Loader2 className="size-4 kohda-progress-spinner" aria-hidden="true" />
                    <span>{deciding === "confirm" ? "Applying changes…" : "Working on your request…"}</span>
                  </div>
                  {live?.steps.length ? (
                    <ul className="kohda-progress-steps" aria-label="Activity">
                      {live.steps.map(step => <li key={step}>{step}</li>)}
                    </ul>
                  ) : null}
                </div>
              )}
              {live?.text && (
                <Bubble working item={{ role: "assistant", text: live.text, steps: [], at: Date.now() }} />
              )}
            </div>
          )}

          {showHistory ? (
            <footer className="kohda-footer">
              <button type="button" onClick={() => setShowHistory(false)} className="kohda-tool">Back to chat<ArrowRight className="size-4" /></button>
            </footer>
          ) : (
            <footer className="kohda-footer">
              <form className="kohda-composer" onSubmit={event => {
                event.preventDefault();
                if (left > 0 && !deciding && mic === "idle") void ask(text);
              }}>
                {uploads.length > 0 && (
                  <div className="kohda-uploads">
                    {uploads.map(upload => (
                      <span key={upload.key} className="kohda-file-chip" data-error={Boolean(upload.error)} title={upload.error ?? upload.name}>
                        {upload.asset ? <FileIcon mimeType={upload.asset.mimeType} className="size-3.5" />
                          : upload.error ? <X className="size-3.5" />
                          : <Loader2 className="size-3.5 animate-spin" />}
                        <span className="min-w-0 truncate">{upload.name}</span>
                        {!upload.asset && !upload.error && upload.size > 0 && <span className="tabular-nums">{Math.min(99, Math.floor((upload.sent / upload.size) * 100))}%</span>}
                        {upload.error && <span>Failed</span>}
                        <button type="button" onClick={() => setUploads(list => list.filter(item => item.key !== upload.key))} aria-label={`Remove ${upload.name}`}><X className="size-3.5" /></button>
                      </span>
                    ))}
                  </div>
                )}
                <textarea
                  value={text}
                  readOnly={mic !== "idle"}
                  onChange={event => setText(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  aria-label="Message"
                  dir="auto"
                  placeholder={mic === "talking" ? "Listening… your words appear here" : status.voice ? `Type to ${name}, or tap voice to talk…` : left > 0 ? `Ask ${name}…` : "Daily limit reached"}
                  disabled={Boolean(pending) || Boolean(deciding) || left === 0}
                  rows={1}
                />
                <div className="kohda-composer-tools">
                  {status.files && (
                    <>
                      <input ref={fileInput} type="file" multiple hidden onChange={event => pickFiles(event.target.files)} />
                      <div className="kohda-attach">
                        {/* With Google sign-in set up, the paperclip offers this device or Google Drive. */}
                        <button type="button" disabled={!canAttach}
                          onClick={() => (drive?.configured ? setMenu(value => (value === "attach" ? null : "attach")) : fileInput.current?.click())}
                          aria-haspopup={drive?.configured ? "menu" : undefined} aria-expanded={drive?.configured ? menu === "attach" : undefined}
                          className="kohda-input-button" aria-label="Attach files" title="Attach files: videos, photos, audio, PDFs, spreadsheets">
                          <Paperclip className="size-4" />
                        </button>
                        {menu === "attach" && (
                          <div role="menu" className="kohda-actions-menu kohda-attach-menu">
                            <button type="button" role="menuitem" onClick={() => { setMenu(null); fileInput.current?.click(); }}>
                              <Monitor className="size-4" aria-hidden="true" /><span>From this device</span>
                            </button>
                            {drive?.connected ? (
                              <button type="button" role="menuitem" onClick={() => void pickFromDrive()}>
                                <HardDrive className="size-4" aria-hidden="true" /><span>From Google Drive</span>
                              </button>
                            ) : (
                              <button type="button" role="menuitem" onClick={connectDrive}>
                                <HardDrive className="size-4" aria-hidden="true" /><span>Connect Google Drive</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                  {status.voice && t.isSupported && languages.length > 1 && (
                    <div className="kohda-attach">
                      <button type="button" disabled={mic !== "idle"} onClick={() => setMenu(value => (value === "language" ? null : "language"))}
                        aria-haspopup="menu" aria-expanded={menu === "language"} className="kohda-input-button kohda-language"
                        aria-label={`Language you speak: ${spoken.label}`} title="Language you speak">
                        {spoken.short}
                      </button>
                      {menu === "language" && (
                        <div role="menu" className="kohda-actions-menu kohda-attach-menu">
                          {languages.map(l => (
                            <button key={l.id} type="button" role="menuitemradio" aria-checked={l.id === language}
                              onClick={() => { setLanguage(l.id); localStorage.setItem(LANGUAGE_KEY, l.id); setMenu(null); }}>
                              <Check className="size-4" aria-hidden="true" style={{ opacity: l.id === language ? 1 : 0 }} /><span>{l.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {mic === "talking" && t.isListening && (
                    <span ref={waveformRef} className="kohda-voice-waveform" aria-hidden="true">
                      <span /><span /><span /><span /><span />
                    </span>
                  )}
                  {status.voice && t.isSupported && (
                    <button type="button" onClick={toggleDictation} disabled={Boolean(pending) || Boolean(deciding) || left === 0 || mic === "sending"}
                      className="kohda-input-button kohda-mic" aria-pressed={mic === "talking"}
                      aria-label={mic === "talking" ? "Stop dictating" : "Dictate a message"} title={mic === "talking" ? "Stop dictating" : "Dictate: speak and it’s typed for you"}>
                      {mic === "sending" ? <Loader2 className="size-4 animate-spin" /> : mic === "talking" ? <Square className="size-4" /> : <Mic className="size-4" />}
                    </button>
                  )}
                  {status.voice && t.isSupported && (
                    <button type="button" onClick={startVoice} disabled={Boolean(pending) || Boolean(deciding) || left === 0 || mic !== "idle"}
                      className="kohda-input-button kohda-mic" data-primary={mic === "idle" && !text.trim() && uploads.length === 0}
                      aria-label="Voice mode" title={`Voice mode: talk with ${name} and hear the answers`}>
                      <AudioLines className="size-4" />
                    </button>
                  )}
                  <button type="submit" disabled={(!text.trim() && ready.length === 0) || uploading || Boolean(pending) || Boolean(deciding) || left === 0 || mic !== "idle"}
                    title={uploading ? "Waiting for uploads" : "Send message"} className="kohda-send" aria-label="Send message">
                    {pending ? <Loader2 className="size-5 animate-spin" /> : <ArrowUp className="size-5" />}
                  </button>
                </div>
              </form>
              <p className="kohda-privacy"><ShieldCheck className="size-3.5" />You confirm changes before they’re made.</p>
            </footer>
          )}
          </>)}
        </div>
      )}
    </>
  );
}
