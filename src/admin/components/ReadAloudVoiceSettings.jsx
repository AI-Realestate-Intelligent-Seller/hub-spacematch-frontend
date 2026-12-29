// Admin Settings › Read-aloud voice: an admin uploads a recording once, and Kohda's read aloud (the Read aloud
// button, answers read automatically, the hello) speaks in that voice for everyone. Until it's ready, or with none,
// read aloud uses the default voice. API: /assistant/admin/voice (backend assistant.voice.ts).
import { useCallback, useEffect, useState } from 'react';
import { AudioLines, Trash2 } from 'lucide-react';
import { uploadReelClip } from '@/lib/reelStudioApi';
import LoadingState, { Spinner } from './common/LoadingState';
import { apiError, sendRequest } from '../services/api';

const MAX_BYTES = 200 * 1024 * 1024;

export default function ReadAloudVoiceSettings() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [file, setFile] = useState(null);
  const [name, setName] = useState('');
  const [consent, setConsent] = useState(false);
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);

  const load = useCallback(() => {
    sendRequest({ url: '/assistant/admin/voice' }).then(setData, (e) => setError(apiError(e).message));
  }, []);
  useEffect(() => { load(); }, [load]);
  const voice = data?.voice;
  // While the voice is being made, check every few seconds.
  useEffect(() => {
    if (voice?.status !== 'cloning') return undefined;
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [voice?.status, load]);

  const create = async (event) => {
    event.preventDefault();
    setError(''); setMessage('');
    if (!file) return setError('Choose a recording first.');
    if (file.size > MAX_BYTES) return setError('Use a recording under 200 MB (1–3 minutes is plenty).');
    if (!consent) return setError('Tick the consent box first.');
    setBusy(true);
    try {
      setSent(0);
      const clip = await uploadReelClip(file, undefined, (bytes) => setSent(Math.round((bytes / file.size) * 100)));
      setData(await sendRequest({ url: '/assistant/admin/voice', method: 'POST', data: { assetId: clip.id, name: name.trim() || 'Hub voice', consent: true } }));
      setMessage('Creating the voice. This takes about a minute.');
      setFile(null); setName(''); setConsent(false);
      event.target.reset();
    } catch (e) {
      setError(e?.response ? apiError(e).message : e?.message || 'The recording couldn’t be uploaded. Try again.');
    } finally {
      setBusy(false); setSent(null);
    }
  };

  const remove = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      await sendRequest({ url: '/assistant/admin/voice', method: 'DELETE' });
      setMessage('The voice was removed. Read aloud uses the default voice again.');
      load();
    } catch (e) {
      setError(apiError(e).message);
    } finally {
      setBusy(false); setSure(false);
    }
  };

  return (
    <section className="panel settings-panel" id="read-aloud-voice" aria-labelledby="read-aloud-voice-heading">
      <div className="settings-heading">
        <div className="icon-tile"><AudioLines size={22} aria-hidden="true" /></div>
        <div>
          <h2 id="read-aloud-voice-heading">Read-aloud voice</h2>
          <p className="muted">Upload a recording once, and read aloud across the Hub speaks in that voice: Kohda’s Read aloud button, answers read automatically, and its hello. Without a ready voice, read aloud uses the default voice.</p>
        </div>
      </div>
      {!data && !error && <LoadingState label="Loading the read-aloud voice…" />}
      {data && !data.available && <p className="page-note warn">Voice cloning isn’t set up on the server yet: it needs a Fish Audio or ElevenLabs key (FISH_API_KEY or REEL_SCRIBE_KEY). Read aloud uses the default voice.</p>}
      {data?.problem && <p className="page-note warn" role="alert">{data.problem}</p>}
      {voice?.status === 'ready' && (
        <div className="slack-workspace">
          <div>
            <strong>{voice.name}</strong>
            <span className="domain-message">Ready: read aloud speaks in this voice</span>
          </div>
          <div className="slack-actions">
            {sure ? (
              <button type="button" className="danger" onClick={remove} disabled={busy}>{busy ? <Spinner /> : <Trash2 size={15} aria-hidden="true" />} Yes, remove</button>
            ) : (
              <button type="button" onClick={() => setSure(true)} disabled={busy}><Trash2 size={15} aria-hidden="true" /> Remove</button>
            )}
          </div>
        </div>
      )}
      {voice?.status === 'cloning' && (
        <p className="page-note" role="status"><Spinner /> Creating “{voice.name}” from the recording. This takes about a minute; read aloud uses the default voice until it’s ready.</p>
      )}
      {voice?.status === 'failed' && <p className="page-note warn" role="alert">The voice couldn’t be created: {voice.error ?? 'try another recording.'}</p>}
      {data?.available && voice?.status !== 'cloning' && (
        <form className="domain-form" onSubmit={create}>
          <strong>{voice?.status === 'ready' ? 'Upload a new recording to replace it' : 'Set it up'}</strong>
          <p className="muted">Upload 1–3 minutes of one person talking naturally, in a quiet room, with no music. A phone voice memo or a video works.</p>
          <label>Recording (audio or video)
            <input type="file" accept="audio/*,video/*" disabled={busy} onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(''); }} />
          </label>
          <label>Voice name
            <input type="text" maxLength={60} placeholder="Hub voice" value={name} disabled={busy} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="check-label"><input type="checkbox" checked={consent} disabled={busy} onChange={(e) => setConsent(e.target.checked)} /> The person in this recording agreed to an AI copy of their voice being used for read aloud in the Hub.</label>
          {sent !== null && (
            <div className="progress" aria-label="Upload progress">
              <div className="progress-bar"><span style={{ width: sent + '%' }} /></div>
              <span className="progress-num">{sent}%</span>
            </div>
          )}
          <div className="page-actions">
            <button className="primary" type="submit" disabled={busy || !file || !consent}>
              {busy && <Spinner />}{busy ? 'Uploading…' : voice?.status === 'ready' ? 'Replace the voice' : 'Create the voice'}
            </button>
          </div>
        </form>
      )}
      {message && <p className="domain-message" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
