// Coding desk "Say it": describe the change out loud and the New task form fills itself.
// Live transcript = ElevenLabs (same as Voice Fill on the CMA form); POST /coding/voice (Gemini) turns it into
// title / what should change / finished when. Talking again adds to what's in the form. The admin checks it and starts.
import { Lightbulb, Loader2, Mic, Square, Undo2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useRealtimeTranscription } from '@/lib/viktor-speech/useRealtimeTranscription';
import { apiError, sendRequest } from '../services/api';

const AUTO_FINISH_MS = 10_000; // people pause to think while describing a feature
const DONE_ONLY = /^(?:ok(?:ay)?[\s,]+)?(?:that'?s it|that is it|i'?m done|all done|done|finished)[.!\s]*$/i;
const DONE_TAIL = /[\s,.]+(?:ok(?:ay)?[\s,]+)?(?:that'?s it|that is it|i'?m done|all done)[.!\s]*$/i;
const isDone = (s) => DONE_ONLY.test(s.trim()) || DONE_TAIL.test(' ' + s.trim());
const spoken = (finals) => finals.filter((f) => !DONE_ONLY.test(f.trim())).join(' ').replace(DONE_TAIL, '').trim();
const FIELDS = ['title', 'details', 'doneWhen'];
const TERMS = ['SpaceMatch', 'Hub', 'Lofty', 'Kohda', 'CMA', 'New Leads', 'Inbox', 'Listings', 'Lead Desk', 'Mailers', 'Growth Score',
  'Reel Studio', 'Today', 'admin panel', 'Coding desk', 'dotloop', 'Follow Up Boss', 'open house', 'dropdown', 'button', 'toggle'];
const HINTS = [
  ['Where', 'Name the page or screen: “On the New Leads page…”'],
  ['Who', 'Say who uses it: agents, admins or ops.'],
  ['Now', 'What happens today, or what’s wrong.'],
  ['Instead', 'What should happen: buttons, wording, where it goes, what it shows.'],
  ['Done when', '“It’s done when…”: how you’ll check it works.'],
];

export default function CodingVoice() {
  const box = useRef(null);
  const [phase, setPhase] = useState('idle'); // idle | talking | reading | done
  const [err, setErr] = useState('');
  const [missing, setMissing] = useState([]);
  const [heard, setHeard] = useState('');
  const before = useRef(null);
  const silence = useRef(null);
  const finishRef = useRef(() => {});
  const t = useRealtimeTranscription({ languageCode: 'en', keyterms: TERMS, vadSilenceSeconds: 1.5, onFinal: (text) => { if (isDone(text)) finishRef.current(); } });

  const form = () => box.current?.closest('form');
  const read = () => Object.fromEntries(FIELDS.map((k) => [k, form()?.elements[k]?.value ?? '']));
  const write = (values) => {
    for (const k of FIELDS) {
      const el = form()?.elements[k];
      if (el && typeof values[k] === 'string') {
        el.value = values[k];
        el.dispatchEvent(new Event('input', { bubbles: true })); // so the plan notices the request changed
      }
    }
  };
  const clearSilence = () => { if (silence.current) window.clearTimeout(silence.current); silence.current = null; };

  const finish = async () => {
    if (phase !== 'talking') return;
    clearSilence();
    setPhase('reading');
    await t.stop();
  };
  finishRef.current = () => void finish();

  // After stop: send the whole transcript (and what's already typed) once the last final has landed.
  useEffect(() => {
    if (phase !== 'reading' || t.isActive) return;
    const text = spoken(t.finals);
    if (text.length < 8) { setPhase('idle'); setErr('I didn’t catch that. Tap the mic and try again.'); return; }
    setHeard(text);
    const current = read();
    sendRequest({ url: '/coding/voice', method: 'POST', data: { transcript: text, current }, timeout: 60_000 })
      .then((r) => {
        before.current = current;
        write({ title: r.title || current.title, details: r.details || current.details, doneWhen: r.doneWhen || current.doneWhen });
        setMissing(r.missing ?? []);
        if (r.repo) form()?.dispatchEvent(new CustomEvent('coding-repo', { detail: { repo: r.repo } })); // CodingRepo picks it
        setPhase('done');
      })
      .catch((e) => { setPhase('idle'); setErr(apiError(e).message || 'Couldn’t read that. Try again.'); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, t.isActive]);

  // Hands-free finish after a long quiet spell.
  useEffect(() => {
    if (phase !== 'talking' || !t.isListening) return;
    clearSilence();
    if (!t.transcript.trim()) return;
    silence.current = window.setTimeout(() => finishRef.current(), AUTO_FINISH_MS);
    return clearSilence;
  }, [phase, t.isListening, t.transcript]);

  // The session ended by itself: use what was said.
  useEffect(() => {
    if (phase === 'talking' && (t.state === 'ended' || t.state === 'error')) {
      if (t.finals.length) setPhase('reading');
      else { setPhase('idle'); if (t.error) setErr(t.error); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.state]);

  useEffect(() => clearSilence, []);

  const begin = () => {
    setErr(''); setMissing([]); setHeard('');
    t.reset();
    setPhase('talking');
    void t.start();
  };
  const undo = () => { if (before.current) write(before.current); before.current = null; setMissing([]); setPhase('idle'); };

  if (t.state === 'unavailable') return null;
  const talking = phase === 'talking';
  const reading = phase === 'reading';
  const connecting = talking && (t.state === 'connecting' || t.state === 'retrying');

  return (
    <div className="voice-task" ref={box}>
      <div className="voice-task-head">
        <button type="button" className={'voice-task-mic' + (talking ? ' on' : '')} onClick={talking ? () => void finish() : begin} disabled={reading}
          aria-label={talking ? 'Stop and fill the form' : 'Describe the task by voice'}>
          {reading || connecting ? <Loader2 size={22} className="spin" /> : talking ? <Square size={18} /> : <Mic size={22} />}
        </button>
        <div>
          <strong>{talking ? (connecting ? 'Starting the mic…' : 'Listening… talk naturally') : reading ? 'Filling in the form…' : phase === 'done' ? 'Filled in. Check it, then start the task' : 'Explain it by voice'}</strong>
          <span className="field-hint">
            {talking ? <>Say <b>“that’s it”</b> or press the red button when you’re finished.</>
              : reading ? 'Turning what you said into the task.'
              : phase === 'done' ? 'Tap the mic again to add more. It adds to what’s already here.'
              : 'Tap the mic and describe the change. The title, details and checks fill in for you.'}
          </span>
        </div>
      </div>

      {phase === 'idle' && (
        <details className="voice-task-hints" open>
          <summary><Lightbulb size={14} aria-hidden="true" /> How to explain it</summary>
          <ul>{HINTS.map(([k, v]) => <li key={k}><b>{k}:</b> {v}</li>)}</ul>
          <p className="field-hint">Example: “On the Inbox page, for admins, add a filter for Lofty leads only. Right now Lofty leads and form answers are mixed. It’s done when the filter shows only Lofty leads and works on a phone. That’s it.”</p>
        </details>
      )}

      {(talking || reading) && t.transcript && <p className="voice-task-live" aria-live="polite">{t.finals.join(' ')} <span>{t.partial}</span></p>}

      {phase === 'done' && (
        <div className="voice-task-done">
          {missing.length > 0 && (
            <div className="page-note warn">
              Worth adding (tap the mic and say it):
              <ul>{missing.map((q) => <li key={q}>{q}</li>)}</ul>
            </div>
          )}
          <details className="field-hint"><summary>What I heard</summary><p>“{heard}”</p></details>
          <button type="button" onClick={undo}><Undo2 size={14} aria-hidden="true" /> Undo voice fill</button>
        </div>
      )}

      {err && <p className="error" role="alert">{err}{(t.state === 'unreachable' || t.state === 'retrying') && <> <button type="button" onClick={t.retry}>Try again</button></>}</p>}
      {!err && t.error && talking && <p className="error" role="alert">{t.error}</p>}
    </div>
  );
}
