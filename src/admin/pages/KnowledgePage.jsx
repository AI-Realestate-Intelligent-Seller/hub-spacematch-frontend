import { Activity, AlertTriangle, BookOpen, Clock, Database, FileText, Layers, Search } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import LoadingState from '../components/common/LoadingState';
import ManagementList from '../components/common/ManagementList';
import Modal from '../components/common/Modal';
import RequestState from '../components/common/RequestState';
import {
  useFixMemoryMutation, useForgetMemoryMutation, useGetMyMemoriesQuery, useGetRagDocsQuery, useGetRagSourcesQuery, useGetRagStatusQuery,
  useRemoveRagDocMutation, useSyncRagSourceMutation, useUploadRagDocMutation,
} from '../services/knowledgeApi';
import { formatLastSignIn } from '../utils/users';

// Kohda's knowledge (RAG): what Kohda can search, whether it's current, syncing sources and uploading documents.
// Everything shown comes from Kohda; nothing here is sample data. Deeper upkeep (knowledge bases, jobs, test searches)
// is Kohda's kohda-rag command line.

const TABS = [['overview', 'Overview'], ['sources', 'Sources'], ['documents', 'Documents'], ['memory', 'My memory']];
const TONE = { ok: 'ok', indexed: 'ok', done: 'ok', idle: 'neutral', pending: 'info', running: 'info', syncing: 'info', failed: 'bad', deleted: 'neutral', disabled: 'neutral', cancelled: 'neutral' };
const when = (v) => (v ? formatLastSignIn(v) : '—');
const num = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
const errorOf = (e) => e?.message ?? (e?.data?.error?.message) ?? 'Something went wrong.';

function Query({ query, label, children }) {
  if (query.data) return children(query.data);
  if (query.error && !query.isFetching) return <RequestState error={query.error} onRetry={query.refetch} />;
  return <LoadingState label={`Loading ${label}…`} variant="table" />;
}

function Action({ run, children, confirm, ...props }) {
  const [state, setState] = useState(null);
  const [asking, setAsking] = useState(false);
  const go = async () => {
    setAsking(false);
    setState('busy');
    try { await run(); setState('ok'); } catch (e) { setState(errorOf(e)); }
  };
  return (
    <>
      <button type="button" {...props} disabled={state === 'busy'} onClick={() => (confirm ? setAsking(true) : go())}>{state === 'busy' ? 'Working…' : children}</button>
      {state && state !== 'busy' && state !== 'ok' && <span className="field-hint" role="alert">{state}</span>}
      {asking && (
        <Modal title={children} description={confirm} onClose={() => setAsking(false)}>
          <div className="dialog-actions">
            <button type="button" autoFocus onClick={() => setAsking(false)}>Cancel</button>
            <button type="button" className="danger" onClick={go}>{children}</button>
          </div>
        </Modal>
      )}
    </>
  );
}

function EditNote({ note, save, onClose }) {
  const [text, setText] = useState(note.content);
  const [state, setState] = useState(null);
  return (
    <Modal title="Correct the note" description="Kohda uses the corrected wording from now on." busy={state === 'busy'} onClose={onClose}>
      <form className="management-form" onSubmit={async (e) => {
        e.preventDefault();
        const next = text.trim();
        if (!next || next === note.content) return onClose();
        setState('busy');
        try { await save({ id: note.id, content: next }).unwrap(); onClose(); } catch (err) { setState(errorOf(err)); }
      }}>
        <label>Note<textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} autoFocus /></label>
        {state && state !== 'busy' && <p className="error" role="alert">{state}</p>}
        <div className="dialog-actions">
          <button type="button" disabled={state === 'busy'} onClick={onClose}>Cancel</button>
          <button type="submit" className="primary" disabled={state === 'busy'}>{state === 'busy' ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function Overview({ status }) {
  const s = status.stats;
  return (
    <div className="management-stack">
      {s ? (
        <Metrics label="Knowledge, last 30 days" items={[
          { label: 'Knowledge bases', value: num(s.knowledge_bases), Icon: Layers },
          { label: 'Documents', value: num(s.documents), Icon: FileText, hint: `${num(s.indexed)} indexed, ${num(s.failed_documents)} failed` },
          { label: 'Chunks', value: num(s.chunks), Icon: Database, hint: s.chunks_without_embedding ? `${num(s.chunks_without_embedding)} keyword-only` : null },
          { label: 'Jobs waiting / failed', value: `${num(s.pending_jobs)} / ${num(s.failed_jobs)}`, Icon: AlertTriangle },
          { label: 'Searches', value: num(s.retrievals), Icon: Search, hint: `avg ${num(s.avg_retrieval_ms)} ms` },
          { label: 'Embedding tokens', value: num(Number(s.indexing_tokens) + Number(s.query_tokens)), Icon: Activity, hint: `${num(s.indexing_tokens)} indexing · ${num(s.query_tokens)} questions` },
          { label: 'Last successful sync', value: when(s.last_sync), Icon: Clock },
        ]} />
      ) : null}
      <section className="form-section">
        <h3>Configuration</h3>
        <p className="field-hint">
          Embeddings: {status.embedding.provider} {status.embedding.model} ({status.embedding.dimensions} dimensions){status.embedding.configured ? '' : ' — no API key, keyword search only'}.
          {' '}Memory {status.features.memory ? 'on' : 'off'} · Technical index {status.features.technical ? 'on' : 'off'} · Automatic sync {status.features.autoIndex ? 'on' : 'off'}
          {' '}· Rerank {status.features.rerank ? 'on' : 'off'} · Summaries {status.features.summaries ? 'on' : 'off'} · Prompt {status.features.promptMode}.
        </p>
        {status.settings && <p className="field-hint">Search: top {status.settings.vector_top_k} by meaning + {status.settings.keyword_top_k} by words → best {status.settings.final_top_k}, at most {num(status.settings.max_context_tokens)} tokens, minimum similarity {status.settings.min_similarity}. Chunks of {status.settings.chunk_size} tokens with {status.settings.chunk_overlap} overlap.</p>}
        {status.problems?.length > 0 && <ul>{status.problems.map((p) => <li key={p} className="field-hint">{p}</li>)}</ul>}
      </section>
    </div>
  );
}

function Sources() {
  const q = useGetRagSourcesQuery();
  const [sync] = useSyncRagSourceMutation();
  return (
    <Query query={q} label="sources">
      {(data) => (
        <>
          <p className="page-note">{data.autoIndex ? `Scheduled sources sync every ${data.syncIntervalMinutes} minutes.` : 'Automatic sync is off (RAG_AUTO_INDEX_ENABLED): sync sources by hand here.'} A dry run lists what would change without indexing anything.</p>
          <DataTable label="Knowledge sources" rows={data.items} rowLabel={(r) => r.name} empty="No sources yet."
            columns={[
              { header: 'Source', className: 'wide', cell: (r) => <Cell main={r.name} sub={`${r.knowledge_base} · ${r.source_type}`} /> },
              { header: 'Status', cell: (r) => <Cell main={<Badge tone={TONE[r.is_active ? r.status : 'disabled']}>{r.is_active ? r.status : 'off'}</Badge>} sub={r.last_error} /> },
              { header: 'Documents', align: 'end', cell: (r) => <Cell main={num(r.documents)} sub={r.failed ? `${num(r.failed)} failed` : null} /> },
              { header: 'Last sync', cell: (r) => <Cell main={when(r.last_successful_sync_at)} sub={r.sync_frequency === 'manual' ? 'Manual' : data.autoIndex ? 'Scheduled' : 'Scheduled (auto sync off)'} /> },
            ]}
            actions={(r) => (r.source_type === 'upload' ? null : () => (
              <>
                <Action run={() => sync({ id: r.id }).unwrap()}>Sync changes</Action>
                <Action run={() => sync({ id: r.id, dryRun: true }).unwrap()}>Dry run</Action>
                <Action run={() => sync({ id: r.id, full: true }).unwrap()} confirm="Re-index every document of this source? Unchanged text reuses its embeddings.">Re-index all</Action>
              </>
            ))} />
        </>
      )}
    </Query>
  );
}

function Upload() {
  const [upload, state] = useUploadRagDocMutation();
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  return (
    <form className="form-grid toolbar" onSubmit={async (e) => {
      e.preventDefault();
      setError(null); setResult(null);
      const form = new FormData(e.currentTarget);
      const file = form.get('file');
      if (!file?.size) return setError('Choose a file.');
      if (file.size > 8 * 1024 * 1024) return setError('Files up to 8 MB.');
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      try {
        const out = await upload({ title: form.get('title') || file.name, filename: file.name, mimeType: file.type || 'text/plain', contentBase64: btoa(binary), visibility: form.get('visibility') }).unwrap();
        setResult(`Indexed: ${out.chunks} chunks (${out.status}).`);
        e.currentTarget?.reset();
      } catch (err) { setError(errorOf(err)); }
    }}>
      <label className="span-2">Upload an approved document<input name="file" type="file" accept=".md,.markdown,.txt,.pdf" required /><span className="field-hint">Markdown, text or PDF, up to 8 MB. Lines that look like passwords or keys are removed.</span></label>
      <label>Title<input name="title" placeholder="Defaults to the file name" /></label>
      <label>Who can find it<select name="visibility" defaultValue="org"><option value="org">Everyone</option><option value="staff">Staff (admin, ops)</option><option value="admin">Admins</option></select></label>
      <div className="span-all"><button type="submit" className="primary" disabled={state.isLoading}>{state.isLoading ? 'Indexing…' : 'Upload and index'}</button>
        {result && <span className="field-hint">{result}</span>}{error && <span className="field-hint" role="alert">{error}</span>}</div>
    </form>
  );
}

function Documents() {
  const [filter, setFilter] = useState({ q: '', status: '' });
  const q = useGetRagDocsQuery({ ...(filter.q ? { q: filter.q } : {}), ...(filter.status ? { status: filter.status } : {}) });
  const [remove] = useRemoveRagDocMutation();
  return (
    <>
      <Upload />
      <div className="toolbar">
        <label>Find<input type="search" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} placeholder="Title or path" /></label>
        <label>Status<select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
          <option value="">Current</option><option value="indexed">Indexed</option><option value="failed">Failed</option><option value="pending">Pending</option><option value="deleted">Removed</option>
        </select></label>
      </div>
      <Query query={q} label="documents">
        {(data) => (
          <DataTable label="Documents" rows={data.items} rowLabel={(r) => r.title} empty="No documents match."
            columns={[
              { header: 'Document', className: 'wide', cell: (r) => <Cell main={r.title} sub={`${r.source_name} · ${r.document_type}${r.entity_id ? ` · ${r.entity_type} ${r.entity_id}` : ''}`} /> },
              { header: 'Status', cell: (r) => <Cell main={<Badge tone={TONE[r.status]}>{r.status}</Badge>} sub={r.last_error} /> },
              { header: 'Chunks', align: 'end', cell: (r) => num(r.chunks) },
              { header: 'Version', align: 'end', cell: (r) => r.active_version ?? '—' },
              { header: 'Visibility', cell: (r) => r.visibility },
              { header: 'Indexed', cell: (r) => when(r.indexed_at) },
            ]}
            actions={(r) => (r.status === 'deleted' ? null : () => (
              <Action run={() => remove(r.id).unwrap()} confirm="Remove this document from Kohda's knowledge? It stops being searchable now.">Remove</Action>
            ))} />
        )}
      </Query>
    </>
  );
}

function Memory() {
  const q = useGetMyMemoriesQuery();
  const [fix] = useFixMemoryMutation();
  const [forget] = useForgetMemoryMutation();
  const [editing, setEditing] = useState(null);
  if (q.error?.status === 404) return <div className="request-state empty-state">Long-term memory is off (RAG_MEMORY_ENABLED).</div>;
  return (
    <Query query={q} label="your notes">
      {(data) => (
        <>
          <p className="page-note">What Kohda remembers about you (only you and Kohda see these). Everyone manages their own notes by asking Kohda, or here.</p>
          <DataTable label="My memory" rows={data.items} empty="Kohda has no notes about you."
            columns={[
              { header: 'Note', className: 'wide', cell: (r) => <Cell main={r.content} sub={r.memory_type + (r.expires_at ? ` · expires ${when(r.expires_at)}` : '')} /> },
              { header: 'Saved', cell: (r) => when(r.updated_at) },
            ]}
            actions={(r) => () => (
              <>
                <button type="button" onClick={() => setEditing(r)}>Edit</button>
                <Action run={() => forget(r.id).unwrap()} confirm="Delete this note?">Delete</Action>
              </>
            )} />
          {editing && <EditNote note={editing} save={fix} onClose={() => setEditing(null)} />}
        </>
      )}
    </Query>
  );
}

export default function KnowledgePage() {
  const status = useGetRagStatusQuery(30);
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'overview';
  return (
    <ManagementList title="Kohda knowledge" label="knowledge" query={status}
      description="What Kohda can search when it answers: Hub help, CMA reports, listing feedback, marketing plans, approved templates and uploaded documents. People only ever get what they're allowed to see.">
      {(data) => (
        <>
          {!data.active && <p className="page-note warn"><BookOpen size={16} aria-hidden="true" />Knowledge search is off: {data.reason}. Kohda answers as before.</p>}
          <div className="toolbar">
            <Segmented label="Knowledge views" value={tab} onChange={(next) => setParams(next === 'overview' ? {} : { tab: next }, { replace: true })}
              options={(data.active ? TABS : TABS.slice(0, 1))} />
          </div>
          {tab === 'overview' && <Overview status={data} />}
          {data.active && tab === 'sources' && <Sources />}
          {data.active && tab === 'documents' && <Documents />}
          {data.active && tab === 'memory' && <Memory />}
        </>
      )}
    </ManagementList>
  );
}
