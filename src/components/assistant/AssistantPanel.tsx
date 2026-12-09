// Kohda, the Hub assistant: a floating button on every signed-in page that opens a small chat popup.
// It looks things up as the signed-in person, and proposes changes on a Confirm card: nothing changes until the
// person taps Confirm (backend/src/modules/assistant).
// Hidden until the server has an Anthropic key, and in an admin "View as" tab (asking is a write).
// Voice (when the ElevenLabs key is set): the mic sends a spoken question when you pause; answers to spoken questions
// are read aloud, and the speaker toggle reads every answer.
// Files (paperclip, Kohda only): videos, photos and audio upload straight to Reel Studio's storage as they're picked;
// the question then carries only their ids, so Kohda can make a Reel or set up My voice with them.
import { ArrowDownRight, ArrowRight, ArrowUp, CalendarDays, ClipboardList, Inbox, ListTodo, Check, FileAudio, FileImage, FileVideo, History, Loader2, Mic, Paperclip, ShieldCheck, Plus, Sparkles, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { toast } from "sonner";
import { useCurrentUser } from "../../auth/session";
import { ApiError } from "../../lib/api";
import { useApiData } from "../../lib/apiData";
import { assistantApi, type AssistantThread, type Attachment, type ChatFile, type ChatItem, type PendingAction } from "../../lib/assistantApi";
import { uploadReelClip } from "../../lib/reelStudioApi";
import { useRealtimeTranscription } from "../../lib/viktor-speech/useRealtimeTranscription";
import { isViewingAs } from "../../lib/viewAs";
import "./assistant-panel.css";

const THREAD_KEY = "hub-assistant-thread";
const SPEAK_KEY = "hub-assistant-speak";
/** An empty WAV: played on a tap so phones allow the answer's audio to play later (autoplay rules). */
const SILENT = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=";
/** After the last finished sentence, this much quiet sends the spoken question. */
const SEND_AFTER_MS = 1600;
/** Pages with their own bottom bar or floating controls: no floating button there. */
const NO_BUTTON = [/^\/reels(\/|$)/, /^\/why(\/|$)/, /^\/listings\/[^/]+\/cma(\/|$)/];
/** What Reel Studio accepts (the backend checks too). */
const ACCEPT = "video/*,audio/*,image/jpeg,image/png,image/webp";
const MAX_FILES = 10;

type Upload = { key: string; file: File; sent: number; asset?: Attachment; error?: string };

function FileIcon({ mimeType, className }: { mimeType: string; className?: string }) {
  const Icon = mimeType.startsWith("image/") ? FileImage : mimeType.startsWith("audio/") ? FileAudio : FileVideo;
  return <Icon className={className} />;
}

function FileChips({ files }: { files: ChatFile[] }) {
  return (
    <div className="kohda-file-chips">
      {files.map((file, index) => (
        <span key={index} className="kohda-file-chip" title={file.name}>
          <FileIcon mimeType={file.mimeType} className="size-3.5" />
          <span className="min-w-0 truncate">{file.name}</span>
        </span>
      ))}
    </div>
  );
}

const TODAY = { label: "Today’s priorities", prompt: "What's on my plate today?", icon: ListTodo };
const SUGGESTIONS = {
  agent: [
    TODAY,
    { label: "Upcoming appointments", prompt: "Do I have any appointments coming up?", icon: CalendarDays },
    { label: "CMA requests", prompt: "Where are my CMA requests at?", icon: ClipboardList },
    { label: "New inbox forms", prompt: "Any new forms in my inbox?", icon: Inbox },
  ],
  staff: [
    { label: "Leads needing attention", prompt: "Which leads need someone right now?", icon: ListTodo },
    { label: "Lead Desk queue", prompt: "What's waiting on the Lead Desk?", icon: ClipboardList },
    TODAY,
    { label: "New inbox forms", prompt: "Any new forms in the inbox?", icon: Inbox },
  ],
};

/** **bold** inside a line. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>,
  );
}

/** Small, safe formatter for replies: paragraphs, "- " bullets, "1. " lists, **bold**, "## " headings. No HTML. */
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
  for (const raw of text.split("\n")) {
    const line = raw.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      const ordered = Boolean(numbered);
      if (list && list.ordered !== ordered) flush();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? numbered)![1]!);
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const heading = /^#{1,4}\s+(.*)$/.exec(line);
    blocks.push(heading
      ? <p key={blocks.length} className="font-semibold">{inline(heading[1]!)}</p>
      : <p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <div className="kohda-formatted">{blocks}</div>;
}

function Bubble({ item, onSpeak, speaking }: { item: ChatItem; onSpeak?: () => void; speaking?: boolean }) {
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
      <span className="kohda-reply-icon" aria-hidden="true"><Sparkles className="size-4" /></span>
      <div className="kohda-reply-content">
        {item.steps.length > 0 && (
          <div className="kohda-steps">
            {item.steps.map(step => <span key={step} className="kohda-step">{step}</span>)}
          </div>
        )}
        <div className="kohda-message kohda-message-assistant"><Formatted text={item.text} /></div>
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
  const path = useLocation().pathname;
  const { data: status, reload: reloadStatus } = useApiData(user && !viewing ? "assistant:status" : null, assistantApi.status);
  const [open, setOpen] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const [thread, setThread] = useState<AssistantThread | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<{ text: string; files: ChatFile[] } | null>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [deciding, setDeciding] = useState<"confirm" | "cancel" | null>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const { data: threads, reload: reloadThreads } = useApiData(open && showHistory ? "assistant:threads" : null, assistantApi.threads);

  // ---- Voice ----
  const [speakAll, setSpeakAll] = useState(() => localStorage.getItem(SPEAK_KEY) === "1");
  const [speakingAt, setSpeakingAt] = useState<number | null>(null); // index of the answer being read
  const [loadingVoice, setLoadingVoice] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrl = useRef<string | null>(null);
  const [mic, setMic] = useState<"idle" | "talking" | "sending">("idle");
  const sendTimer = useRef<number | null>(null);
  const askRef = useRef<(q: string, spoken: boolean) => void>(() => {});
  const clearSendTimer = () => { if (sendTimer.current) window.clearTimeout(sendTimer.current); sendTimer.current = null; };
  const t = useRealtimeTranscription({
    languageCode: "en",
    vadSilenceSeconds: 1.2,
    getSession: assistantApi.listen,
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
  useEffect(() => { if (mic === "talking") setText(t.transcript); }, [mic, t.transcript]);
  // Stopped: send what was heard.
  useEffect(() => {
    if (mic !== "sending" || t.isActive) return;
    const heard = t.finals.join(" ").trim();
    setMic("idle");
    t.reset();
    if (heard) askRef.current(heard, true);
    else { setText(""); toast.error("I didn't catch that. Tap the mic and try again."); }
  }, [mic, t.isActive, t.finals, t]);
  // The mic failed to start or dropped.
  useEffect(() => {
    if (mic === "idle" || !t.error || t.isActive) return;
    clearSendTimer();
    setMic("idle");
    toast.error(t.error);
  }, [mic, t.error, t.isActive]);

  /** Phones only play audio started from a tap: "unlock" the player during the tap. */
  function unlockAudio() {
    const a = (audioRef.current ??= new Audio());
    if (!a.src || a.src === SILENT) { a.src = SILENT; a.play().catch(() => {}); }
  }
  function stopAudio() {
    audioRef.current?.pause();
    if (audioUrl.current) URL.revokeObjectURL(audioUrl.current);
    audioUrl.current = null;
    setSpeakingAt(null);
  }
  async function readAloud(index: number, words: string) {
    if (speakingAt === index) return stopAudio();
    stopAudio();
    setSpeakingAt(index);
    setLoadingVoice(true);
    try {
      const blob = await assistantApi.speak(words);
      const a = (audioRef.current ??= new Audio());
      audioUrl.current = URL.createObjectURL(blob);
      a.src = audioUrl.current;
      a.onended = () => stopAudio();
      await a.play();
    } catch (error) {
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
    if (t.isActive) { clearSendTimer(); setMic("idle"); void t.stop(); t.reset(); }
  }, [open]);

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

  if (!status?.enabled) return null;
  const name = status.name;
  const staff = user?.role === "admin" || user?.role === "ops";
  const left = Math.max(0, status.dailyLimit - status.usedToday);

  const uploading = uploads.some(u => !u.asset && !u.error);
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
      setUploads(prev => [...prev, { key, file, sent: 0 }]);
      uploadReelClip(file, undefined, sent => patchUpload(key, { sent }))
        .then(clip => patchUpload(key, { asset: { id: clip.id, name: clip.name, mimeType: clip.mimeType, size: clip.size } }))
        .catch(error => patchUpload(key, { error: error instanceof Error ? error.message : "Upload failed." }));
    }
    if (fileInput.current) fileInput.current.value = "";
  }

  async function ask(question: string, spoken = false) {
    const files = spoken ? [] : ready;
    const q = question.trim() || (files.length ? (files.length === 1 ? "Here's a file." : "Here are my files.") : "");
    if (!q || pending || (!spoken && uploading)) return;
    if (status?.voice && (spoken || speakAll)) unlockAudio();
    setPending({ text: q, files: files.map(({ name, mimeType }) => ({ name, mimeType })) });
    setText("");
    try {
      const next = await assistantApi.ask(q, thread?._id, files);
      if (files.length) setUploads(list => list.filter(u => !u.asset));
      setThread(next);
      localStorage.setItem(THREAD_KEY, next._id);
      const reply = next.messages.at(-1);
      if (status?.voice && (spoken || speakAll) && reply?.role === "assistant" && reply.text) void readAloud(next.messages.length - 1, reply.text);
    } catch (error) {
      setText(q);
      toast.error(error instanceof ApiError ? error.message : `${name} couldn't answer just now. Try again.`);
      if (error instanceof ApiError && error.code === "thread_full") newChat();
    } finally {
      setPending(null);
      reloadStatus();
    }
  }

  askRef.current = (q, spoken) => void ask(q, spoken);

  async function decide(choice: "confirm" | "cancel") {
    if (!thread || deciding) return;
    const id = thread._id;
    if (choice === "confirm" && status?.voice && speakAll) unlockAudio();
    setDeciding(choice);
    try {
      const next = choice === "confirm" ? await assistantApi.confirm(id) : await assistantApi.cancel(id);
      setThread(next);
      const reply = next.messages.at(-1);
      if (choice === "confirm" && status?.voice && speakAll && reply?.role === "assistant" && reply.text) void readAloud(next.messages.length - 1, reply.text);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Something went wrong. Check the result below.");
      assistantApi.thread(id).then(setThread).catch(() => {});
    } finally {
      setDeciding(null);
    }
  }

  function toggleMic() {
    if (mic === "talking") return finishMicRef.current();
    if (mic !== "idle" || pending) return;
    stopAudio();
    unlockAudio();
    t.reset();
    setText("");
    setMic("talking");
    t.start();
  }

  function toggleSpeakAll() {
    const next = !speakAll;
    setSpeakAll(next);
    localStorage.setItem(SPEAK_KEY, next ? "1" : "0");
    if (!next) stopAudio();
  }

  function newChat() {
    setThread(null);
    setShowHistory(false);
    localStorage.removeItem(THREAD_KEY);
  }

  async function openThread(id: string) {
    try {
      setThread(await assistantApi.thread(id));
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
  return (
    <>
      {!open && !NO_BUTTON.some(route => route.test(path)) && (
        <button ref={launcherRef} type="button" onClick={() => setOpen(true)} className="kohda-launcher print:hidden"
          aria-label={`Ask ${name}`} aria-haspopup="dialog">
          <Sparkles className="size-5" />
          <span>Ask {name}</span>
        </button>
      )}

      {open && (
        <div role="dialog" aria-label={`Chat with ${name}`} className="kohda-panel print:hidden">
          <header className="kohda-header">
            <span className="kohda-brand-icon" aria-hidden="true"><Sparkles className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <div className="kohda-name">{name}</div>
              <div className="kohda-subtitle">Hub assistant</div>
            </div>
            {status.voice && (
              <button type="button" onClick={toggleSpeakAll} className="kohda-header-button" aria-pressed={speakAll}
                aria-label="Read every answer aloud" title="Read every answer aloud">
                {speakAll ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              </button>
            )}
            <button ref={closeRef} type="button" onClick={() => setOpen(false)} className="kohda-header-button" aria-label="Close chat" title="Close chat">
              <X className="size-5" />
            </button>
          </header>

          <div className="kohda-toolbar">
            <button type="button" onClick={newChat} className="kohda-tool kohda-tool-new"><Plus className="size-4" />New chat</button>
            <button type="button" onClick={() => setShowHistory(value => !value)} className="kohda-tool" aria-pressed={showHistory}>
              <History className="size-4" />History
            </button>
            <span className="kohda-quota">{left}/{status.dailyLimit} left today</span>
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
                  <span className="kohda-welcome-icon" aria-hidden="true"><Sparkles className="size-6" /></span>
                  <h2>{user?.name?.trim() ? `Hi, ${user.name.trim().split(/\s+/)[0]}` : `Ask ${name}`}</h2>
                  <p>What can I help you with today?</p>
                  <div className="kohda-suggestions">
                    {(staff ? SUGGESTIONS.staff : SUGGESTIONS.agent).map(({ label, prompt, icon: Icon }) => (
                      <button key={prompt} type="button" onClick={() => void ask(prompt)} disabled={left === 0 || uploading || mic !== "idle"}>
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
                  onSpeak={status.voice && message.role === "assistant" && message.text ? () => { unlockAudio(); void readAloud(index, message.text); } : undefined} />
              ))}
              {!pending && thread && thread.pending.length > 0 && (
                <ConfirmCard actions={thread.pending} busy={deciding} onConfirm={() => void decide("confirm")} onCancel={() => void decide("cancel")} />
              )}
              {deciding === "confirm" && <div className="kohda-status" role="status"><Loader2 className="size-4 animate-spin" />Applying changes…</div>}
              {loadingVoice && <div className="kohda-status" role="status"><Loader2 className="size-4 animate-spin" />Getting the voice ready…</div>}
              {pending && (
                <>
                  <Bubble item={{ role: "user", text: pending.text, files: pending.files, at: Date.now() }} />
                  <div className="kohda-status" role="status"><Loader2 className="size-4 animate-spin" />Looking it up…</div>
                </>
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
                      <span key={upload.key} className="kohda-file-chip" data-error={Boolean(upload.error)} title={upload.error ?? upload.file.name}>
                        {upload.asset ? <FileIcon mimeType={upload.file.type} className="size-3.5" />
                          : upload.error ? <X className="size-3.5" />
                          : <Loader2 className="size-3.5 animate-spin" />}
                        <span className="min-w-0 truncate">{upload.file.name}</span>
                        {!upload.asset && !upload.error && <span className="tabular-nums">{Math.min(99, Math.floor((upload.sent / Math.max(1, upload.file.size)) * 100))}%</span>}
                        {upload.error && <span>Failed</span>}
                        <button type="button" onClick={() => setUploads(list => list.filter(item => item.key !== upload.key))} aria-label={`Remove ${upload.file.name}`}><X className="size-3.5" /></button>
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
                  placeholder={mic === "talking" ? "Listening… pause when you’re done" : left > 0 ? `Ask ${name}…` : "Daily limit reached"}
                  disabled={Boolean(pending) || Boolean(deciding) || left === 0}
                  rows={1}
                  maxLength={4000}
                />
                <div className="kohda-composer-tools">
                  {status.files && (
                    <>
                      <input ref={fileInput} type="file" accept={ACCEPT} multiple hidden onChange={event => pickFiles(event.target.files)} />
                      <button type="button" onClick={() => fileInput.current?.click()} disabled={Boolean(pending) || left === 0 || mic !== "idle" || uploads.length >= MAX_FILES}
                        className="kohda-input-button" aria-label="Attach videos, photos or audio" title="Attach videos, photos or audio">
                        <Paperclip className="size-4" />
                      </button>
                    </>
                  )}
                  {status.voice && t.isSupported && (
                    <button type="button" onClick={toggleMic} disabled={Boolean(pending) || left === 0 || mic === "sending"}
                      className="kohda-input-button kohda-mic" aria-label={mic === "talking" ? "Stop and send" : "Ask by voice"} aria-pressed={mic === "talking"}>
                      {mic === "sending" ? <Loader2 className="size-4 animate-spin" /> : mic === "talking" ? <Square className="size-4" /> : <Mic className="size-4" />}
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
        </div>
      )}
    </>
  );
}
