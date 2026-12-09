// "Talk it in" on the new backend (backend/src/modules/voice-fill). Replaces convex/viktorSpeech.ts + convex/voiceFill.ts.

import {
  CANT_REACH_MESSAGE,
  type TranscriptionStartErrorData,
} from "../../convex/viktorSpeechErrors";
import { ApiError } from "./api";
import { apiSend } from "./apiData";

export type VoiceFillResult = Record<string, unknown>;

/** Same shape the transcription client reads from a failed start (`error.data.kind`). */
class SessionStartError extends Error {
  readonly data: TranscriptionStartErrorData;
  constructor(data: TranscriptionStartErrorData) {
    super(data.message);
    this.data = data;
  }
}

/**
 * POST a path that returns a single-use WebSocket URL for ElevenLabs live transcription. Failures say whether to
 * retry: 501 = not set up here (button hidden), 5xx / no answer = unreachable (retried), else refused (shown).
 * Used by Voice Fill and by Jarvis's mic button (/assistant/listen).
 */
export async function transcriptionSession(path: string, input: object = {}): Promise<{ url: string }> {
  try {
    return await apiSend<{ url: string }>("POST", path, input, false);
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 501) throw new SessionStartError({ kind: "unavailable", message: e.message });
      // A refused key or used-up credit won't fix itself on retry; anything else server-side might.
      if (e.status >= 500 && e.code !== "upstream_refused" && e.code !== "upstream_limited") {
        throw new SessionStartError({ kind: "unreachable", message: CANT_REACH_MESSAGE });
      }
      throw new SessionStartError({ kind: "refused", message: e.message });
    }
    throw new SessionStartError({ kind: "unreachable", message: CANT_REACH_MESSAGE });
  }
}

export const voiceFillApi = {
  /**
   * A single-use WebSocket URL for ElevenLabs live transcription. Failures say whether to retry:
   * 501 = not set up here (button hidden), 5xx / no answer = unreachable (retried), else refused (shown).
   */
  session: (input: {
    languageCode?: string;
    keyterms?: string[];
    vadSilenceSeconds?: number;
  }) => transcriptionSession("/voice-fill/session", input),
  /** The finished transcript → the form's fields. */
  parse: (input: {
    mode: "sale" | "lease";
    kind: "residential" | "commercial";
    transcript: string;
    today: string;
    options: Record<string, string[]>;
  }) => apiSend<VoiceFillResult>("POST", "/voice-fill/parse", input, false),
};
