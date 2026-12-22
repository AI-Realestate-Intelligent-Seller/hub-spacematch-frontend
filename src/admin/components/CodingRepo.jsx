// Coding desk New task form: which code the task is for. "SpaceMatch Hub" (the Hub's own repos, with a preview), or
// one of the admin's own GitHub repos (Settings › App connections), where the task ends in a pull request that
// Approve merges. The voice button picks it from what was said (a "coding-repo" event on the form); a spoken
// request that could mean more than one leaves the choice to the admin and says so.
import { GitBranch, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiError, sendRequest } from '../services/api';

const SEARCH_FROM = 12;

export default function CodingRepo({ hubReady = true }) {
  const box = useRef(null);
  const [state, setState] = useState({ loading: true, connected: false, needsReconnect: false, repos: [], error: '' });
  const [value, setValue] = useState(hubReady ? '' : null);
  const [filter, setFilter] = useState('');
  const [unclear, setUnclear] = useState(false);

  useEffect(() => {
    let alive = true;
    sendRequest({ url: '/coding/repos', timeout: 60_000 })
      .then((r) => alive && setState({ loading: false, ...r, error: '' }))
      .catch((e) => alive && setState({ loading: false, connected: false, needsReconnect: false, repos: [], error: apiError(e).message || 'Your GitHub repositories couldn’t be loaded.' }));
    return () => { alive = false; };
  }, []);

  // Voice: { repo: "hub" | "owner/name" | "unclear" }.
  useEffect(() => {
    const form = box.current?.closest('form');
    if (!form) return undefined;
    const said = (e) => {
      const repo = e.detail?.repo;
      if (repo === 'unclear') { setUnclear(true); return; }
      setUnclear(false);
      if (repo === 'hub' && hubReady) pick('');
      else if (state.repos.some((r) => r.fullName === repo)) pick(repo);
    };
    form.addEventListener('coding-repo', said);
    return () => form.removeEventListener('coding-repo', said);
  });

  const select = () => box.current?.querySelector('select');
  function pick(next) {
    setValue(next);
    // The plan notices: a plan for another repo has to be made again.
    window.setTimeout(() => select()?.dispatchEvent(new Event('change', { bubbles: true })), 0);
  }

  const shown = state.repos.filter((r) => !filter || r.fullName.toLowerCase().includes(filter.toLowerCase()));
  const current = value ?? '';

  return (
    <div className="management-stack" ref={box}>
      {state.repos.length >= SEARCH_FROM && (
        <label>Find a repository
          <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Type part of its name" />
        </label>
      )}
      <label>Which code?
        <select name="repo" value={current} onChange={(e) => { setUnclear(false); setValue(e.target.value); }} required={!hubReady}>
          {hubReady ? <option value="">SpaceMatch Hub (preview with test data, Approve puts it live)</option> : <option value="" disabled>Pick one of your repositories</option>}
          {state.repos.length > 0 && (
            <optgroup label="Your GitHub repositories (Approve merges the pull request)">
              {shown.map((r) => <option value={r.fullName} key={r.fullName}>{r.fullName}{r.private ? ' (private)' : ''}</option>)}
              {current && !shown.some((r) => r.fullName === current) && <option value={current}>{current}</option>}
            </optgroup>
          )}
        </select>
        <span className="field-hint">
          {state.loading ? 'Loading your GitHub repositories…'
            : state.error ? state.error
            : state.needsReconnect ? <>GitHub needs a reconnect to use your own repositories: <a href="/settings">Settings › App connections</a>.</>
            : !state.connected ? <>To have the AI change one of your own GitHub repositories, connect GitHub in <a href="/settings">Settings › App connections</a>.</>
            : current ? <><GitBranch size={12} aria-hidden="true" /> The AI works in {current} only and opens a pull request there. No preview: you read the pull request, then Approve merges it into its main branch.</>
            : 'The Hub’s website, API and Kohda. Or pick one of your own GitHub repositories.'}
        </span>
      </label>
      {unclear && <p className="page-note warn"><TriangleAlert size={15} aria-hidden="true" /> I couldn’t tell from what you said which code this is for. Pick it above.</p>}
    </div>
  );
}
