import PaginatedTable from '../components/common/PaginatedTable';
import { CalendarPlus, ClipboardCheck, Pencil, Plus, Settings2, Trash2 } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import ActionMenu from '../components/common/ActionMenu';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { appointmentDate, deskActions, stages } from '../components/desk/deskActions';
import { useGetDeskQuery } from '../services/adminApi';
import { openModal } from '../store/modalSlice';
import { webLink } from '../utils/links';

const scope = 'desk';
const showTime = (value) => appointmentDate(new Date(value).getTime()).replace('T', ' ') + ' CT';

export default function LeadDeskPage() {
  const dispatch = useDispatch();
  const query = useGetDeskQuery();
  const [params, setParams] = useSearchParams();
  const selectedStage = params.get('stage') || '';
  const search = params.get('q') || '';
  const selectedLead = params.get('lead');

  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  function open(action, target, close) {
    close?.();
    dispatch(openModal({ scope, action, ...target }));
  }

  return (
    <>
      <ManagementList title="Lead Desk" description="Vet incoming leads, book agents, and track appointment outcomes." label="the Lead Desk" query={query}
        primaryAction={<button className="primary" type="button" onClick={() => open('add')}><Plus size={17} /> Add lead</button>}>
        {({ rows, agents, me }) => {
          const searchValue = search.trim().toLowerCase();
          const visible = rows.filter((lead) => (
            (!selectedLead || lead.id === selectedLead) && (!selectedStage || lead.stage === selectedStage) &&
            (!searchValue || [lead.name, lead.email, lead.phone, lead.details?.address].some((value) => value?.toLowerCase().includes(searchValue)))
          ));
          return (
            <>
              <div className="management-filters management-filter-grid">
                <label>Search leads<input type="search" value={search} onChange={(event) => filter('q', event.target.value)} /></label>
                <label>Stage<select value={selectedStage} onChange={(event) => filter('stage', event.target.value)}>
                  <option value="">All stages</option>
                  {Object.entries(stages).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
                </select></label>
                {selectedLead && <button type="button" onClick={() => setParams({})}>Show all leads</button>}
              </div>
              {visible.length ? <ul className="management-items">
                {visible.map((lead) => {
                  const isOpen = ['booked', 'accepted'].includes(lead.stage);
                  const isFinished = ['closed', 'done'].includes(lead.stage);
                  const ended = isOpen && lead.apptStart && Date.now() >= lead.apptStart + (lead.apptMinutes || 60) * 60_000;
                  const action = (key, close) => open(key, { lead, ...(key === 'book' ? { agents } : {}) }, close);
                  return (
                    <li className="management-item" key={lead.id}>
                      <div>
                        <h2>{lead.name} <span className="status">{stages[lead.stage]}</span></h2>
                        <p className="muted">{[lead.source, lead.leadType, lead.rating, lead.agentName].filter(Boolean).join(' · ')}</p>
                        {(lead.email || lead.phone) && <p>{[lead.email, lead.phone].filter(Boolean).join(' · ')}</p>}
                        {lead.notes && <p className="item-body">{lead.notes}</p>}
                        {lead.apptStart && <p>Appointment {showTime(lead.apptStart)} · {lead.apptMinutes} min {lead.apptLocation && '· ' + lead.apptLocation}</p>}
                        {lead.outcome && <p>Outcome: {lead.outcome.replaceAll('_', ' ')} {lead.outcomeNote && '· ' + lead.outcomeNote}</p>}
                        {lead.closeReason && <p>Closed: {lead.closeReason}</p>}
                        {lead.declineReason && <p>Agent response: {lead.declineReason}</p>}
                        {webLink(lead.calendarLink) && <a href={webLink(lead.calendarLink)} target="_blank" rel="noreferrer">Open calendar event</a>}
                        {lead.calendarError && <p className="danger-text">{lead.calendarError}</p>}
                        {lead.loftyLeadId && <p><a href={'https://crm.lofty.com/admin/home/lead/detail/' + encodeURIComponent(lead.loftyLeadId)} target="_blank" rel="noreferrer">Open in Lofty</a></p>}
                        {lead.loftyError && <p className="danger-text">{lead.loftyError}</p>}
                        {Boolean(lead.history?.length) && <details><summary>History</summary><ul>
                          {[...lead.history].reverse().map((entry, index) => <li key={index}>{showTime(entry.at)} · {entry.by} · {entry.text}</li>)}
                        </ul></details>}
                      </div>
                      <ActionMenu label={'Actions for ' + lead.name}>{(close) => (
                        <>
                          <button type="button" onClick={() => action('edit', close)}><Pencil size={16} /> Edit lead</button>
                          {!isFinished && <button type="button" onClick={() => action('book', close)}><CalendarPlus size={16} /> {isOpen ? 'Change booking' : 'Book appointment'}</button>}
                          {ended && <button type="button" onClick={() => action('outcome', close)}><ClipboardCheck size={16} /> Log outcome</button>}
                          {(isOpen || lead.stage === 'needs_agent') && <button type="button" onClick={() => action('cancel', close)}>Cancel booking</button>}
                          {!isOpen && !isFinished && <button type="button" onClick={() => action('close', close)}>Close lead</button>}
                          {isFinished && <button type="button" onClick={() => action('reopen', close)}>Reopen lead</button>}
                          {me.isAdmin && !isOpen && <button type="button" className="danger-text" onClick={() => action('remove', close)}><Trash2 size={16} /> Delete lead</button>}
                        </>
                      )}</ActionMenu>
                    </li>
                  );
                })}
              </ul> : <p className="request-state">{rows.length ? 'No leads match these filters.' : 'No leads on the board yet.'}</p>}
              <h2 className="section-title">Agent availability</h2>
              {agents.length ? <PaginatedTable label="Agent availability" rows={agents}>
                {(pageRows) => <table><thead><tr><th>Agent</th><th>Status</th><th>Bookings in 30 days</th><th className="actions-column">Actions</th></tr></thead>
                  <tbody>{pageRows.map((agent) => (
                    <tr key={agent.email}>
                      <th scope="row">{agent.name}<p className="muted">{agent.languages?.join(', ')}</p></th>
                      <td>{agent.active ? 'Accepting appointments' : 'Unavailable'}</td><td>{agent.booked30}</td>
                      <td className="actions-column"><ActionMenu label={'Actions for ' + agent.name}>{(close) => (
                        <button type="button" onClick={() => open('agent', { agent }, close)}><Settings2 size={16} /> Edit availability</button>
                      )}</ActionMenu></td>
                    </tr>
                  ))}</tbody>
                </table>}
              </PaginatedTable> : <p className="request-state">No assignable agents.</p>}
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag={['Desk', 'NewLeads']} actions={deskActions} />
    </>
  );
}
