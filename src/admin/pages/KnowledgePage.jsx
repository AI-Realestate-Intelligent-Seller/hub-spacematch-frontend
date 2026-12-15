import { Activity, AlertTriangle, BookOpen, Clock, Database, FileText, Layers, Search } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import LoadingState from '../components/common/LoadingState';
import ManagementList from '../components/common/ManagementList';
import Modal from '../components/common/Modal';
import RequestState from '../components/common/RequestState';
import {
  useAddRagJobMutation, useAddRagKbMutation, useFixMemoryMutation, useForgetMemoryMutation, useGetMyMemoriesQuery, useGetRagDocQuery,
  useGetRagDocsQuery, useGetRagJobsQuery, useGetRagKbsQuery, useGetRagRetrievalsQuery, useGetRagSourcesQuery, useGetRagStatusQuery,
  usePatchRagKbMutation, usePatchRagSourceMutation, useReindexRagDocMutation, useRemoveRagDocMutation, useRetryRagJobMutation,
  useSearchRagMutation, useSyncRagSourceMutation, useUploadRagDocMutation,
} from '../services/knowledgeApi';
import { formatLastSignIn } from '../utils/users';

// Kohda's knowledge (RAG): what Kohda can search, whether it's current, and what searches returned. Everything shown
// comes from Kohda; nothing here is sample data.

const TABS = [
  ['overview', 'Overview'], ['sources', 'Sources'], ['documents', 'Documents'], ['search', 'Search playground'],
  ['jobs', 'Sync jobs'], ['retrievals', 'Retrieval history'], ['bases', 'Knowledge bases'], ['memory', 'My memory'],
];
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
  const [patch] = usePatchRagSourceMutation();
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
                <Action run={() => patch({ id: r.id, is_active: !r.is_active }).unwrap()}>{r.is_active ? 'Turn off (not searched)' : 'Turn on'}</Action>
              </>
            ))} />
        </>
      )}
    </Query>
  );
}

function DocumentDetail({ id, onClose }) {
  const q = useGetRagDocQuery(id);
  const [reindex] = useReindexRagDocMutation();
  const [remove] = useRemoveRagDocMutation();
  return (
    <Modal title={q.data?.title ?? 'Document'} description="The text Kohda searches, how it was split, and who can read it." wide onClose={onClose}>
      <Query query={q} label="the document">
        {(d) => (
          <div className="management-stack">
            <p className="field-hint">
              {d.document_type} · version {d.active_version ?? '—'} of {d.version} · {d.visibility} · <Badge tone={TONE[d.status]}>{d.status}</Badge>
              {' '}· indexed {when(d.indexed_at)}{d.source_url ? ` · page ${d.source_url}` : ''}{d.last_error ? ` · last error: ${d.last_error}` : ''}
            </p>
            <p className="field-hint">Identity: {d.source_identifier}. Index settings: {d.index_config || '—'}.</p>
            {d.permissions.length > 0 && <p className="field-hint">Readable by: {d.permissions.map((p) => `${p.principal_type} ${p.principal_id}`).join(', ')} (listings are checked live against the Hub).</p>}
            <details><summary>Metadata</summary><pre className="kb-pre">{JSON.stringify(d.metadata, null, 2)}</pre></details>
            <details><summary>Extracted text ({num(d.content?.length)} characters)</summary><pre className="kb-pre">{d.content}</pre></details>
            <h3>Chunks ({d.chunks.length})</h3>
            {d.chunks.map((c) => (
              <details key={c.id}>
                <summary>#{c.chunk_index} {c.section_title ?? ''} · {c.token_count} tokens{c.page_number ? ` · page ${c.page_number}` : ''}{c.embedded ? '' : ' · no embedding'}</summary>
                <pre className="kb-pre">{c.contextual_content}</pre>
              </details>
            ))}
            <div className="dialog-actions">
              <Action run={() => reindex(id).unwrap()}>Re-index</Action>
              <Action run={async () => { await remove(id).unwrap(); onClose(); }} confirm="Remove this document from Kohda's knowledge? It stops being searchable now.">Remove</Action>
              <button type="button" onClick={onClose}>Close</button>
            </div>
          </div>
        )}
      </Query>
    </Modal>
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
  const [open, setOpen] = useState(null);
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
              { header: 'Document', className: 'wide', cell: (r) => <Cell main={<button type="button" className="link" onClick={() => setOpen(r.id)}>{r.title}</button>} sub={`${r.source_name} · ${r.document_type}${r.entity_id ? ` · ${r.entity_type} ${r.entity_id}` : ''}`} /> },
              { header: 'Status', cell: (r) => <Cell main={<Badge tone={TONE[r.status]}>{r.status}</Badge>} sub={r.last_error} /> },
              { header: 'Chunks', align: 'end', cell: (r) => num(r.chunks) },
              { header: 'Version', align: 'end', cell: (r) => r.active_version ?? '—' },
              { header: 'Visibility', cell: (r) => r.visibility },
              { header: 'Indexed', cell: (r) => when(r.indexed_at) },
            ]} />
        )}
      </Query>
      {open && <DocumentDetail id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Hits({ title, rows }) {
  if (!rows?.length) return <p className="field-hint">{title}: nothing.</p>;
  return (
    <DataTable label={title} rows={rows} rowKey={(r) => title + r.chunk} empty=""
      columns={[
        { header: title, className: 'wide', cell: (r) => <Cell main={r.title + (r.section ? ` › ${r.section}` : '')} sub={`#${r.chunkIndex} · ${r.documentType}${r.url ? ` · ${r.url}` : ''}`} /> },
        { header: 'Similarity', align: 'end', cell: (r) => r.vector ?? '—' },
        { header: 'Keyword', align: 'end', cell: (r) => r.keyword ?? '—' },
        { header: 'Fused', align: 'end', cell: (r) => (r.fused ? r.fused : r.exact ? 'exact' : '—') },
        { header: 'Rerank', align: 'end', cell: (r) => r.rerank ?? '—' },
        { header: 'Tokens', align: 'end', cell: (r) => r.tokens },
      ]} />
  );
}

function Playground() {
  const [search, state] = useSearchRagMutation();
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  return (
    <div className="management-stack">
      <form className="form-grid" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setError(null);
        try { setResult(await search({ query: f.get('query'), category: f.get('category') || null, channel: f.get('channel') }).unwrap()); } catch (err) { setError(errorOf(err)); }
      }}>
        <label className="span-2">Question<input name="query" required minLength={2} placeholder="How are comparable properties selected?" /></label>
        <label>Kind<select name="category" defaultValue=""><option value="">All</option><option value="application">Hub help</option><option value="cma">CMA</option><option value="listings">Listings</option><option value="marketing">Marketing</option><option value="uploads">Uploads</option><option value="technical">Technical</option></select></label>
        <label>As if asked in<select name="channel" defaultValue="web"><option value="web">The Hub (your access)</option><option value="slack_channel">A shared Slack channel</option></select></label>
        <div className="span-all"><button type="submit" className="primary" disabled={state.isLoading}>{state.isLoading ? 'Searching…' : 'Search'}</button>
          {error && <span className="field-hint" role="alert">{error}</span>}</div>
      </form>
      <p className="field-hint">Searches run with your own access only. Similarity and keyword numbers are ranking signals, not confidence.</p>
      {result && (
        <>
          <p className="page-note">Scope: {result.scope.user} ({result.scope.role}) in {result.scope.organization}, {result.scope.channel}{result.scope.technical ? ', technical included' : ''}. {result.durationMs} ms · {num(result.contextTokens)} context tokens · {num(result.embeddingTokens)} embedding tokens{result.error ? ` · ${result.error}` : ''}.</p>
          {result.identifiers?.length > 0 && <p className="field-hint">Exact identifiers looked for: {result.identifiers.join(', ')}</p>}
          <Hits title="Final (sent to Kohda)" rows={result.final} />
          <Hits title="By meaning" rows={result.semantic} />
          <Hits title="By words" rows={result.keyword} />
          <Hits title="Exact matches" rows={result.exact} />
          <details><summary>Context exactly as Kohda would get it</summary><pre className="kb-pre">{result.context || '(nothing relevant: no context is added)'}</pre></details>
        </>
      )}
    </div>
  );
}

function Jobs() {
  const q = useGetRagJobsQuery(undefined, { pollingInterval: 10_000 });
  const [retry] = useRetryRagJobMutation();
  const [add] = useAddRagJobMutation();
  return (
    <>
      <div className="toolbar">
        <span className="field-hint">Jobs run inside Kohda, one at a time; a stopped job resumes where it was.</span>
        <div><Action run={() => add({ type: 'reconcile' }).unwrap()}>Remove deleted records</Action>{' '}
          <Action run={() => add({ type: 'rebuild_embeddings' }).unwrap()} confirm="Embed every chunk that has no embedding (or one from an older model)? This uses Voyage tokens.">Rebuild embeddings</Action></div>
      </div>
      <Query query={q} label="jobs">
        {(data) => (
          <DataTable label="Sync jobs" rows={data.items} rowLabel={(r) => r.job_type} empty="No jobs yet."
            columns={[
              { header: 'Job', className: 'wide', cell: (r) => <Cell main={r.job_type.replace(/_/g, ' ') + (r.dry_run ? ' (dry run)' : '')} sub={(r.source_name ?? '') + (r.created_by ? ` · by ${r.created_by}` : '')} /> },
              { header: 'Status', cell: (r) => <Cell main={<Badge tone={TONE[r.status]}>{r.status}</Badge>} sub={r.errors?.length ? r.errors.slice(0, 2).map((e) => (e.document ? `${e.document}: ` : '') + e.error).join(' · ') : null} /> },
              { header: 'Changed / same', align: 'end', cell: (r) => `${num(r.processed_documents)} / ${num(r.skipped_documents)}` },
              { header: 'Chunks', align: 'end', cell: (r) => num(r.generated_chunks) },
              { header: 'Tokens', align: 'end', cell: (r) => num(r.embedding_tokens) },
              { header: 'When', cell: (r) => <Cell main={when(r.created_at)} sub={r.finished_at ? `Finished ${when(r.finished_at)}` : r.started_at ? `Started ${when(r.started_at)}` : null} /> },
            ]}
            actions={(r) => (['failed', 'cancelled'].includes(r.status) ? () => <Action run={() => retry(r.id).unwrap()}>Retry</Action> : null)} />
        )}
      </Query>
    </>
  );
}

function Retrievals() {
  const q = useGetRagRetrievalsQuery();
  return (
    <Query query={q} label="retrieval history">
      {(data) => (
        <>
          <p className="page-note">Questions themselves aren't stored (only their length): just which documents were found, the scores, timing and size.</p>
          <DataTable label="Retrieval history" rows={data.items} empty="No searches yet."
            columns={[
              { header: 'When', cell: (r) => when(r.created_at) },
              { header: 'How', cell: (r) => <Cell main={r.strategy} sub={r.channel} /> },
              { header: 'Found', className: 'wide', cell: (r) => <Cell main={`${r.document_ids?.length ?? 0} documents, ${r.chunk_ids?.length ?? 0} passages`} sub={r.error} /> },
              { header: 'Time', align: 'end', cell: (r) => `${r.duration_ms} ms` },
              { header: 'Context', align: 'end', cell: (r) => `${num(r.context_tokens)} tokens` },
              { header: 'Embedding', align: 'end', cell: (r) => num(r.embedding_tokens) },
            ]} />
        </>
      )}
    </Query>
  );
}

function Bases() {
  const q = useGetRagKbsQuery();
  const [add] = useAddRagKbMutation();
  const [patch] = usePatchRagKbMutation();
  const [error, setError] = useState(null);
  return (
    <>
      <form className="form-grid toolbar" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setError(null);
        try {
          await add({ name: f.get('name'), slug: f.get('slug'), description: f.get('description') || '', category: 'uploads', roles: f.get('adminsOnly') ? ['admin'] : null }).unwrap();
          e.currentTarget?.reset();
        } catch (err) { setError(errorOf(err)); }
      }}>
        <label>Name<input name="name" required minLength={2} /></label>
        <label>Short id<input name="slug" required pattern="[a-z0-9][a-z0-9-]{1,60}" placeholder="e.g. office-policies" /></label>
        <label>Description<input name="description" /></label>
        <label className="check-label"><input type="checkbox" name="adminsOnly" /> Admins only</label>
        <div className="span-all"><button type="submit">Add knowledge base</button>{error && <span className="field-hint" role="alert">{error}</span>}</div>
      </form>
      <Query query={q} label="knowledge bases">
        {(data) => (
          <DataTable label="Knowledge bases" rows={data.items} rowLabel={(r) => r.name} empty="No knowledge bases yet."
            columns={[
              { header: 'Knowledge base', className: 'wide', cell: (r) => <Cell main={r.name} sub={`${r.slug} · ${r.category}${r.description ? ` · ${r.description}` : ''}`} /> },
              { header: 'Who can search', cell: (r) => (r.configuration?.roles ? r.configuration.roles.join(', ') : 'Anyone (per document)') },
              { header: 'Documents', align: 'end', cell: (r) => num(r.documents) },
              { header: 'Status', cell: (r) => <Badge tone={r.is_active ? 'ok' : 'neutral'}>{r.is_active ? 'On' : 'Off'}</Badge> },
            ]}
            actions={(r) => () => (
              <>
                <Action run={() => patch({ id: r.id, is_active: !r.is_active }).unwrap()}>{r.is_active ? 'Turn off' : 'Turn on'}</Action>
                <Action run={() => patch({ id: r.id, ...(r.configuration?.roles ? { clearRoles: true } : { roles: ['admin'] }) }).unwrap()}>{r.configuration?.roles ? 'Open to everyone' : 'Admins only'}</Action>
              </>
            )} />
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
          {data.active && tab === 'search' && <Playground />}
          {data.active && tab === 'jobs' && <Jobs />}
          {data.active && tab === 'retrievals' && <Retrievals />}
          {data.active && tab === 'bases' && <Bases />}
          {data.active && tab === 'memory' && <Memory />}
        </>
      )}
    </ManagementList>
  );
}
