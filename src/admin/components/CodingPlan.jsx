// Coding desk "Build plan" (New task form): the AI reads the code and writes a plan; the admin reads it, then
// "Start the task" builds it in the same session (backend coding.plan.ts). The form can't start until a plan is
// ready. Changing the wording afterwards only warns (the request wins over the plan when it builds); changing the
// model, the screenshots or the repo needs an updated plan, because the planning session has the old ones.
import { Check, Circle, ClipboardList, Loader2, RefreshCw, Square, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiError, sendRequest } from '../services/api';
import { codingRequests, dollars } from '../services/codingApi';

const POLL_MS = 3000;
const MAX_SHOTS = 5;
const MAX_SHOT_BYTES = 4 * 1024 * 1024;
const STAGES = [
  ['starting', 'Starting the AI and copying the code'],
  ['reading', 'Reading the code'],
  ['writing', 'Writing up the plan'],
  ['ready', 'Plan ready for you'],
];
const shotsOf = (form) => form.elements.shots ? [...form.elements.shots.files] : [];
const shotId = (files) => files.map((f) => f.name + ':' + f.size + ':' + f.lastModified).join('|');
const textOf = (form) => ['title', 'details', 'doneWhen'].map((k) => form.elements[k]?.value.trim() ?? '').join('\u0000');
const setupOf = (form) => (form.elements.model?.value ?? '') + '|' + shotId(shotsOf(form)) + '|' + (form.elements.repo?.value ?? '');
const clock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/** The plan as written: label lines become headings, "- " lines become lists. */
export function PlanText({ text }) {
  const blocks = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const item = line.match(/^[-*•]\s+(.*)/);
    if (item) {
      const last = blocks.at(-1);
      if (last?.type === 'list') last.items.push(item[1]); else blocks.push({ type: 'list', items: [item[1]] });
    } else if (/^[^.!?]{2,48}:$/.test(line.replace(/^#+\s*|\*\*/g, ''))) {
      blocks.push({ type: 'head', text: line.replace(/^#+\s*|\*\*/g, '').replace(/:$/, '') });
    } else {
      blocks.push({ type: 'para', text: line.replace(/^#+\s*/, '') });
    }
  }
  return (
    <div className="plan-text">
      {blocks.map((b, i) => b.type === 'head' ? <h4 key={i}>{b.text}</h4>
        : b.type === 'list' ? <ul key={i}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>
        : <p key={i}>{b.text}</p>)}
    </div>
  );
}

/** The lines under the plan's "Questions:" ("None" is no question). The same reading as Kohda's coding/plan.py. */
export function questionsIn(plan) {
  const out = [];
  let inside = false;
  for (const raw of plan.replaceAll('’', "'").split('\n')) {
    let line = raw.trim();
    const label = line.replace(/^#+\s*|\*\*/g, '').match(/^(what you'll get|where|how i'll build it|questions|assumptions|size)\s*:\s*(.*)$/i);
    if (label) { inside = label[1].toLowerCase() === 'questions'; line = label[2].trim(); }
    if (!inside || !line) continue;
    const item = line.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
    const text = (item ? item[1] : line).replaceAll('**', '').trim();
    if (/^(none|no questions?|nothing|n\/?a)\b[\s.!]*(at this (time|point)|for now|right now)?[\s.!]*$/i.test(text)) continue;
    if (item || label || !out.length) out.push(text); else out[out.length - 1] += ' ' + text;
  }
  return out.filter(Boolean).slice(0, 8);
}

/** The plan's questions, each with a box, and "What should change?". Either makes a new plan from the request plus this. */
function PlanReply({ questions, assumed, onAssume, onSend }) {
  const [answers, setAnswers] = useState(() => questions.map(() => ''));
  const [changing, setChanging] = useState(false);
  const [change, setChange] = useState('');
  const asking = questions.length > 0 && !assumed;
  const box = { rows: 2, maxLength: 1500 };
  return (
    <div className="plan-reply">
      {asking && (
        <>
          <strong>Before it builds, the AI wants to know:</strong>
          {questions.map((q, i) => (
            <label key={q}>{q}
              <textarea {...box} value={answers[i]} placeholder="Your answer" onChange={(e) => setAnswers(answers.map((a, n) => (n === i ? e.target.value : a)))} />
            </label>
          ))}
          <div className="plan-actions">
            <button type="button" className="primary" disabled={!answers.some((a) => a.trim())}
              onClick={() => onSend("Answers to the plan's questions:\n" + questions.map((q, i) => '- ' + q + '\n  Answer: ' + (answers[i].trim() || 'Your choice: use your assumption.')).join('\n'))}>
              Send answers
            </button>
            <button type="button" onClick={onAssume}>Use its assumptions</button>
          </div>
        </>
      )}
      {changing ? (
        <>
          <label>What should change in the plan?
            <textarea {...box} rows={3} autoFocus value={change} placeholder="The rest of the plan stays." onChange={(e) => setChange(e.target.value)} />
          </label>
          <div className="plan-actions">
            <button type="button" className="primary" disabled={change.trim().length < 3} onClick={() => onSend('Change to the plan: ' + change.trim())}>Make a new plan</button>
            <button type="button" onClick={() => setChanging(false)}>Back</button>
          </div>
        </>
      ) : (
        <div className="plan-actions"><button type="button" onClick={() => setChanging(true)}><RefreshCw size={14} aria-hidden="true" /> Change the plan</button></div>
      )}
    </div>
  );
}

export default function CodingPlan({ setReady }) {
  const box = useRef(null);
  const [note, setNote] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | sending | following | ready | failed
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [plan, setPlan] = useState(null); // { sessionId, file, text, shotKeys, text0, setup0 }
  const [since, setSince] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [changed, setChanged] = useState(''); // '' | 'text' | 'setup'
  const [assumed, setAssumed] = useState(false);
  const follow = useRef(null); // { sessionId, file, shotKeys, text0, setup0 }
  const uploaded = useRef({ id: '', keys: [] });
  const form = () => box.current?.closest('form');
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const questions = plan ? questionsIn(plan.text) : [];
  const waiting = questions.length > 0 && !assumed; // answer them, or say its assumptions are fine
  useEffect(() => { setReady(phase === 'ready' && changed !== 'setup' && !waiting); }, [phase, changed, waiting, setReady]);

  // Notice edits made after the plan was asked for.
  useEffect(() => {
    const f = form();
    if (!f) return undefined;
    const check = () => {
      const p = follow.current;
      if (!p) return;
      setChanged(setupOf(f) !== p.setup0 ? 'setup' : textOf(f) !== p.text0 ? 'text' : '');
    };
    f.addEventListener('input', check);
    f.addEventListener('change', check);
    return () => { f.removeEventListener('input', check); f.removeEventListener('change', check); };
  }, []);

  // Follow the AI while it plans.
  useEffect(() => {
    if (phase !== 'following') return undefined;
    let alive = true;
    let timer;
    const tick = async () => {
      const p = follow.current;
      try {
        const s = await sendRequest(codingRequests.planStatus(p.sessionId, p.file));
        if (!alive) return;
        setStatus(s);
        if (s.stage === 'ready') { setPlan({ ...p, text: s.plan }); setPhase('ready'); return; }
        if (s.stage === 'failed') { setError(s.error); setPhase('failed'); return; }
      } catch (cause) {
        if (!alive) return;
        const e = apiError(cause);
        if (e.status === 404 || e.status === 409) { setError(e.message); setPhase('failed'); return; }
        // Anthropic or the network hiccuped: keep trying.
      }
      timer = window.setTimeout(tick, POLL_MS);
    };
    void tick();
    const second = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { alive = false; window.clearTimeout(timer); window.clearInterval(second); };
  }, [phase]);

  // Closing the form while it plans stops the AI (a started task keeps its session).
  useEffect(() => {
    const f = form(); // refs are gone by the time this cleans up
    return () => {
      const p = follow.current;
      if (p && !f?.dataset.started && phaseRef.current === 'following') void sendRequest(codingRequests.planStop(p.sessionId)).catch(() => {});
    };
  }, []);
  async function build() {
    const f = form();
    if (!f) return;
    for (const name of ['title', 'details']) if (!f.elements[name].reportValidity()) return;
    const files = shotsOf(f);
    if (files.length > MAX_SHOTS) { setError('Add up to ' + MAX_SHOTS + ' screenshots.'); setPhase('failed'); return; }
    if (files.some((x) => x.size > MAX_SHOT_BYTES)) { setError('Each screenshot can be 4 MB at most.'); setPhase('failed'); return; }
    setError('');
    setStatus(null);
    setPhase('sending');
    try {
      const id = shotId(files);
      if (uploaded.current.id !== id) {
        const keys = [];
        for (const file of files) keys.push((await sendRequest(codingRequests.shot(file))).key);
        uploaded.current = { id, keys };
      }
      const shotKeys = uploaded.current.keys;
      const text0 = textOf(f);
      const setup0 = setupOf(f);
      const started = await sendRequest(codingRequests.plan({
        title: f.elements.title.value, details: f.elements.details.value, doneWhen: f.elements.doneWhen.value || undefined,
        model: f.elements.model.value, budgetCents: Math.round(Number(f.elements.budget.value) * 100), shotKeys,
        sessionId: plan?.sessionId ?? follow.current?.sessionId, repo: f.elements.repo?.value || undefined,
      }));
      follow.current = { ...started, shotKeys, text0, setup0 };
      setChanged('');
      setPlan(null);
      setAssumed(false);
      setSince(Date.now());
      setNow(Date.now());
      setPhase('following');
    } catch (cause) {
      setError(apiError(cause).message || 'The plan couldn’t be started. Try again.');
      setPhase('failed');
    }
  }

  /** Answers or a change go into the request itself, where the admin can still read and edit them. */
  async function reply(text) {
    const field = form()?.elements.details;
    if (!field) return;
    const next = field.value.trim() + '\n\n' + text;
    if (field.maxLength > 0 && next.length > field.maxLength) { setNote('That makes the details too long. Shorten them above, then try again.'); return; }
    setNote('');
    field.value = next;
    await build();
  }

  async function stop() {
    const p = follow.current;
    setPhase('failed');
    setError('Stopped. Build the plan again when you’re ready.');
    if (p) await sendRequest(codingRequests.planStop(p.sessionId)).catch(() => {});
  }

  const busy = phase === 'sending' || phase === 'following';
  const stage = phase === 'sending' ? 'starting' : status?.stage ?? 'starting';
  const at = STAGES.findIndex(([k]) => k === stage);
  const cost = status?.costCents ?? 0;

  return (
    <section className="plan-panel" ref={box} aria-live="polite">
      <input type="hidden" name="planSessionId" value={phase === 'ready' ? plan.sessionId : ''} />
      <input type="hidden" name="plan" value={phase === 'ready' ? plan.text : ''} />
      <input type="hidden" name="planShotKeys" value={phase === 'ready' ? JSON.stringify(plan.shotKeys) : ''} />
      <div className="plan-panel-head">
        <ClipboardList size={18} aria-hidden="true" />
        <div>
          <strong>Plan</strong>
          <span className="field-hint">The AI reads the code and tells you how it will do this, before anything is built. Nothing changes until you start the task.</span>
        </div>
      </div>

      {phase === 'idle' && (
        <div className="plan-actions">
          <button type="button" className="primary" onClick={() => void build()}>Build plan</button>
          <span className="field-hint">Fill in the details above first. Usually 1 to 3 minutes; up to $2, counted in the task’s cost.</span>
        </div>
      )}

      {busy && (
        <div className="plan-progress">
          <ol className="plan-stages">
            {STAGES.map(([key, label], i) => (
              <li key={key} className={i < at ? 'done' : i === at ? 'now' : ''}>
                {i < at ? <Check size={15} /> : i === at ? <Loader2 size={15} className="spin" /> : <Circle size={15} />}
                <span>{i === at && status?.note ? status.note : label}</span>
              </li>
            ))}
          </ol>
          <p className="field-hint">{clock(now - since)} so far{cost ? ' · ' + dollars(cost) + ' used' : ''}. You can keep this open; it updates by itself.</p>
          {status?.steps?.length > 0 && (
            <ul className="plan-steps">{status.steps.slice(-4).map((s, i) => <li key={i}>{s}</li>)}</ul>
          )}
          <button type="button" onClick={() => void stop()} disabled={phase === 'sending'}><Square size={13} aria-hidden="true" /> Stop planning</button>
        </div>
      )}

      {phase === 'ready' && (
        <div className="plan-ready">
          <PlanText text={plan.text} />
          <p className="field-hint">Read {status?.filesRead ?? 0} file{status?.filesRead === 1 ? '' : 's'} · planning cost {dollars(cost)}, counted in the task’s cost.</p>
          {changed === 'setup' && <p className="page-note warn"><TriangleAlert size={15} aria-hidden="true" /> You changed the model, the screenshots or which code it’s for. Update the plan before you start.</p>}
          {changed === 'text' && <p className="page-note warn"><TriangleAlert size={15} aria-hidden="true" /> You changed the request after this plan. Update the plan to match, or start anyway: the request wins where they differ.</p>}
          <PlanReply key={plan.file} questions={questions} assumed={assumed} onAssume={() => setAssumed(true)} onSend={(text) => void reply(text)} />
          {note && <p className="error" role="alert">{note}</p>}
          {changed && <div className="plan-actions"><button type="button" onClick={() => void build()}><RefreshCw size={14} aria-hidden="true" /> Update plan</button></div>}
          {waiting && <p className="field-hint plan-gate">“Start the task” unlocks once you answer, or choose its assumptions.</p>}
        </div>
      )}

      {phase === 'failed' && (
        <div className="plan-actions">
          <p className="error" role="alert">{error}</p>
          <button type="button" className="primary" onClick={() => void build()}>Build the plan again</button>
        </div>
      )}

      {phase !== 'ready' && <p className="field-hint plan-gate">“Start the task” unlocks once the plan is ready.</p>}
    </section>
  );
}
