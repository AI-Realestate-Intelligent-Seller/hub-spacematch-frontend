import { AlertTriangle, ExternalLink } from 'lucide-react';
import { useState } from 'react';
import DataTable, { Badge, Cell } from '../components/common/DataTable';
import ManagementList from '../components/common/ManagementList';
import Modal from '../components/common/Modal';
import { useGetApiKeysQuery } from '../services/apiKeysApi';
import { formatLastSignIn } from '../utils/users';

// Admin › Settings › API keys: where each AI service stands, so admins can top it up before a feature stops working.
// Keys show their last 4 characters only and are changed in the server's environment, not here. Payment happens on
// each provider's own billing page (no provider sells credits through an API); coming back to this tab refreshes.

function Lines({ lines }) {
  return (
    <div className="management-stack">
      {lines.map((l) => (
        <Cell key={l.label} main={l.error ? <span role="alert">{l.label}: couldn’t read</span> : <>{l.label}{l.value ? <>: <strong>{l.value}</strong></> : null}</>}
          sub={l.error ?? l.sub} />
      ))}
    </div>
  );
}

function AddCredits({ row, onClose }) {
  return (
    <Modal title={`Add credits: ${row.name}`} description={row.billingNote} wide onClose={onClose}>
      <div className="management-stack">
        <DataTable label={`${row.name} prices`} rows={row.plans} rowKey={(p) => p.name} empty="No prices listed."
          columns={[
            { header: 'Plan or model', className: 'wide', cell: (p) => <Cell main={p.name} sub={p.detail} /> },
            { header: 'Price', align: 'end', cell: (p) => p.price },
          ]} />
        <p className="field-hint">Prices checked on {row.checkedOn}; the provider’s page has the current ones. Payment happens there, signed in to your {row.name} account. When you come back to this tab, the numbers refresh.</p>
        {row.adminKeyUrl && !row.adminKeySet && (
          <p className="field-hint">To see this account’s spend here, create an admin key at <a href={row.adminKeyUrl} target="_blank" rel="noreferrer">{row.name} admin keys</a> and set {row.id === 'anthropic' ? 'ANTHROPIC_ADMIN_KEY' : 'OPENAI_ADMIN_KEY'} on the server.</p>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>Close</button>
          <a className="button primary" href={row.billingUrl} target="_blank" rel="noreferrer">Go to billing <ExternalLink size={14} aria-hidden="true" /></a>
        </div>
      </div>
    </Modal>
  );
}

export default function ApiKeysPage() {
  const [fresh, setFresh] = useState(0);
  const query = useGetApiKeysQuery(fresh);
  const [open, setOpen] = useState(null);
  return (
    <ManagementList title="API keys" label="API keys" query={{ ...query, refetch: () => setFresh((n) => n + 1) }}
      description="The AI services the Hub and Kohda use: whether each key is set, what it has used this month, and where to add credits."
      summary={(data) => {
        const warnings = data.providers.filter((p) => p.warn).length;
        return (
          <p className={'page-note' + (warnings ? ' warn' : '')}>
            {warnings ? <><AlertTriangle size={16} aria-hidden="true" />{warnings} {warnings === 1 ? 'service needs' : 'services need'} attention. </> : null}
            Checked {formatLastSignIn(data.checkedAt)}; numbers are kept for 5 minutes (Refresh reads them again).
          </p>
        );
      }}>
      {(data) => (
        <>
          <DataTable label="API keys" rows={data.providers} rowLabel={(r) => r.name} empty="No services."
            columns={[
              { header: 'Service', className: 'wide', cell: (r) => <Cell main={r.name} sub={r.powers.join(' · ')} /> },
              { header: 'Key', cell: (r) => <Cell main={r.key.set ? <Badge tone="ok">…{r.key.last4}</Badge> : <Badge tone="bad">Not set</Badge>} sub={r.keyWhere} /> },
              { header: 'This month', className: 'wide', cell: (r) => <Lines lines={r.lines} /> },
              { header: 'Status', cell: (r) => (r.warn ? <Cell main={<Badge tone="bad">Needs attention</Badge>} sub={r.warn} /> : <Badge tone="ok">OK</Badge>) },
            ]}
            actions={(r) => () => <button type="button" onClick={() => setOpen(r)}>Add credits</button>} />
          {open && <AddCredits row={data.providers.find((p) => p.id === open.id) ?? open} onClose={() => setOpen(null)} />}
        </>
      )}
    </ManagementList>
  );
}
