import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useCurrentUser } from "@/auth/session";
import { AssistantPanel } from "@/components/assistant/AssistantPanel";
import { api } from "@/lib/api";
import { notifyDataChanged, useApiData } from "@/lib/apiData";
import { assistantApi } from "@/lib/assistantApi";
import { OPEN_ASSISTANT_EVENT } from "@/lib/assistantEvents";
import { driveApi, pickFromMyDrive } from "@/lib/driveApi";
import { isViewingAs } from "@/lib/viewAs";

/** GET /kohda-connect/chat: which chat this person gets (Admin › Kohda › New Kohda). */
type Chat = { chat: "hub" } | { chat: "standalone"; panelId: string; script: string };

/** What the new Kohda's script (kohda-panel.js, from Kohda's own address) reads from the page, and gives it. */
type PanelHooks = {
  loaded?: boolean;
  navigate?: (path: string) => void;
  changed?: () => void;
  pick?: { label: string; choose: () => Promise<unknown[]> };
  open?: () => void;
  offset?: (px: number) => void;
  remove?: () => void;
};
declare global {
  interface Window {
    KohdaPanel?: PanelHooks;
  }
}

const API = `${import.meta.env.VITE_API_URL?.trim().replace(/\/$/, "") ?? ""}/api/v1`;
const LEAVE_MS = 1000;

/** The chat on the page. It's kept here, outside React, so going between the Hub and the admin panel doesn't close it. */
let mounted: { key: string; ready: Promise<void>; tag: HTMLScriptElement } | null = null;
let leaving = 0;

function removeChat() {
  window.clearTimeout(leaving);
  window.KohdaPanel?.remove?.();
  delete window.KohdaPanel;
  mounted?.tag.remove();
  mounted = null;
}

/** Puts the chat on the page for this person, or keeps the one that's there. Rejects when Kohda can't be reached. */
function showChat(who: string, chat: Extract<Chat, { chat: "standalone" }>, hooks: PanelHooks): Promise<void> {
  window.clearTimeout(leaving);
  const key = `${who} ${chat.panelId} ${chat.script}`;
  if (mounted?.key !== key) {
    removeChat();
    window.KohdaPanel = {};
    const tag = document.createElement("script");
    tag.src = chat.script;
    tag.dataset.panel = chat.panelId;
    tag.dataset.tokenUrl = `${API}/kohda-connect/token`;
    tag.dataset.apiBase = API;
    const ready = new Promise<void>((resolve, reject) => {
      tag.onload = () => {
        if (!mounted) window.KohdaPanel?.remove?.(); // signed out while it was loading
        window.KohdaPanel?.loaded ? resolve() : reject(new Error("Kohda's chat didn't start."));
      };
      tag.onerror = () => reject(new Error("Kohda's chat couldn't be loaded."));
    });
    mounted = { key, ready, tag };
    document.body.appendChild(tag);
  }
  Object.assign(window.KohdaPanel!, hooks);
  return mounted!.ready;
}

/** How far the button sits above the bottom edge, clear of what each page has in that corner (as the older chat's does). */
function buttonOffset(path: string): number {
  if (/^\/reels(\/|$)/.test(path) && window.innerWidth < 1024) return Math.round(window.innerHeight * 0.45);
  if (window.innerWidth >= 768) return 20;
  return /^\/why(\/|$)/.test(path) ? 96 : 80; // phones: above the bottom bar
}

async function chooseFromDrive() {
  const docs = await pickFromMyDrive({ anyFile: true, title: "Choose files for Kohda" });
  return docs.length ? assistantApi.fromDrive(docs.slice(0, 10).map(d => d.id)) : [];
}

function StandaloneChat({ who, chat, onFailed }: { who: string; chat: Extract<Chat, { chat: "standalone" }>; onFailed: () => void }) {
  const navigate = useNavigate();
  const path = useLocation().pathname;
  const { data: drive } = useApiData("drive:personal", driveApi.personalStatus);
  const fromDrive = !!drive?.connected;
  const failed = useRef(onFailed);
  useEffect(() => {
    failed.current = onFailed;
  }, [onFailed]);

  useEffect(() => {
    let here = true;
    const pick = fromDrive ? { label: "From Google Drive", choose: chooseFromDrive } : undefined;
    showChat(who, chat, { navigate: to => void navigate(to), changed: notifyDataChanged, pick }).catch(() => {
      removeChat();
      if (here) failed.current();
    });
    return () => {
      here = false;
      // Another page with the chat takes it over at once; signing out doesn't, so it goes.
      window.clearTimeout(leaving);
      leaving = window.setTimeout(removeChat, LEAVE_MS);
    };
  }, [who, chat, navigate, fromDrive]);

  useEffect(() => {
    const place = () => void mounted?.ready.then(() => window.KohdaPanel?.offset?.(buttonOffset(path)), () => undefined);
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [path, who, chat]);

  // The Home search's "Ask Kohda" result opens the chat.
  useEffect(() => {
    const show = () => void mounted?.ready.then(() => window.KohdaPanel?.open?.(), () => undefined);
    window.addEventListener(OPEN_ASSISTANT_EVENT, show);
    return () => window.removeEventListener(OPEN_ASSISTANT_EVENT, show);
  }, []);
  return null;
}

/**
 * Kohda on every page: the new one (standalone Kohda) for the people an admin switched it on for, else the Hub's older
 * chat. If the new one can't be reached, the older one takes over.
 */
export function KohdaChat() {
  const user = useCurrentUser();
  const viewing = isViewingAs();
  const [answer, setAnswer] = useState<{ who: string; chat: Chat } | null>(null);
  const who = user && !viewing ? `${user._id}:${user.role}` : null;
  useEffect(() => {
    if (!who) return;
    let here = true;
    const set = (chat: Chat) => here && setAnswer({ who, chat });
    api<Chat>("/kohda-connect/chat").then(set, () => set({ chat: "hub" }));
    return () => {
      here = false;
    };
  }, [who]);

  if (!who) return viewing ? <AssistantPanel /> : null;
  if (answer?.who !== who) return null;
  if (answer.chat.chat === "standalone")
    return <StandaloneChat who={who} chat={answer.chat} onFailed={() => setAnswer({ who, chat: { chat: "hub" } })} />;
  return <AssistantPanel />;
}
