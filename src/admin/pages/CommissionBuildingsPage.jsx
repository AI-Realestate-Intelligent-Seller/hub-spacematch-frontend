import { BadgeCheck, BadgePercent, BadgeX, Eye, EyeOff, Flag, FlagOff, Pencil, ShieldAlert, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { buildingRequests, useGetBuildingsQuery } from '../services/directoryApi';
import { openModal } from '../store/modalSlice';
import { webLink } from '../utils/links';
import { formatLastSignIn } from '../utils/users';

const scope = 'buildings';
// Same as the agent app's Commission Rentals page (frontend/src/pages/CommissionRentalsPage.tsx).
const NO_PAY = { none: 'No broker commission', under: 'Pays less than a full month', unpaid: 'Didn’t pay an agent on a deal' };
const noPay = (b) => b.status === 'no_pay';
const views = {
  reported: ['Reported changes', (b) => !!b.flagNote],
  unverified: ['Needs a check', (b) => !b.verified && !b.hidden],
  pays: ['Pays 100%+', (b) => !noPay(b) && !b.hidden],
  nopay: ['Doesn’t pay', (b) => noPay(b) && !b.hidden],
  hidden: ['Hidden', (b) => b.hidden],
  all: ['All', () => true],
};
const val = (form, key) => String(form.get(key) ?? '').trim();
const moderate = (id, data) => ({ url: buildingRequests.moderation(id), method: 'PATCH', data });
const pays = (b) => noPay(b)
  ? (b.noPayReason === 'under' ? b.commissionPct + '% of a month' : NO_PAY[b.noPayReason || 'none'])
  : b.commissionPct + '% of a month';

function BuildingFields({ building: b }) {
  const [list, setList] = useState(b.status);
  const [reason, setReason] = useState(b.noPayReason || 'none');
  const needsPct = list === 'pays' || reason === 'under';
  const text = (name, label, { span, ...props } = {}) => (
    <label className={span ? 'span-' + span : undefined}>{label}<input name={name} defaultValue={b[name] ?? ''} {...props} /></label>
  );
  return (
    <div className="form-grid">
      <div className="span-all kind-toggle" role="radiogroup" aria-label="Which list">
        <label className="check-label"><input type="radio" name="status" value="pays" checked={list === 'pays'} onChange={() => setList('pays')} /> Pays 100% or more</label>
        <label className="check-label"><input type="radio" name="status" value="no_pay" checked={list === 'no_pay'} onChange={() => setList('no_pay')} /> Doesn’t pay</label>
      </div>
      {list !== b.status && <p className="field-hint span-all">Moving it takes the verified stamp off until you check it again.</p>}
      {text('address', 'Street address *', { required: true, maxLength: 200, span: 2, placeholder: '1212 S Michigan Ave, Chicago, IL 60605' })}
      {text('name', 'Building name', { maxLength: 120, span: 2, placeholder: 'Park Michigan (leave blank to use the address)' })}
      {text('neighborhood', 'Neighborhood', { maxLength: 160, span: 2, placeholder: 'South Loop' })}
      {text('manager', 'Management company', { maxLength: 160, span: 2 })}
      {list === 'no_pay' && <label className="span-2">What’s the story? *<select name="noPayReason" value={reason} onChange={(e) => setReason(e.target.value)}>
        {Object.entries(NO_PAY).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>}
      {needsPct && <label className="span-2">{list === 'pays' ? 'Commission: percent of one month’s rent *' : 'What it pays: percent of one month’s rent *'}
        <input name="commissionPct" type="number" required step={1} min={list === 'pays' ? 100 : 1} max={list === 'pays' ? 400 : 99} defaultValue={b.commissionPct || ''} />
        <span className="field-hint">100 = a full month’s rent.</span>
      </label>}
      {list === 'pays' && <>
        {text('bonus', 'Extra bonus on top', { maxLength: 160, span: 2, placeholder: '$500 gift card' })}
        {text('offerEnds', 'Offer ends (if it’s a limited promo)', { type: 'date', span: 2 })}
      </>}
      {text('keyRule', list === 'pays' ? 'The one rule agents must know' : 'What agents should know', { maxLength: 160, span: 2, placeholder: list === 'pays' ? 'Register your client before the tour' : 'Leases only through its own leasing office' })}
      {list === 'pays' && <label className="span-all">How to get paid<textarea name="terms" rows={3} maxLength={1500} defaultValue={b.terms ?? ''} placeholder="Who to invoice, by when, what they need from you" /></label>}
      {text('phone', 'Leasing or broker phone', { type: 'tel', placeholder: '(312) 555-0100' })}
      {text('email', 'Broker contact email', { type: 'email' })}
      {text('brokerUrl', 'Broker page or sign-up link', { span: 2, placeholder: 'https://' })}
      {text('website', 'Building website', { span: 2, placeholder: 'https://' })}
      {text('sourceUrl', 'Link to proof (optional)', { span: 2, placeholder: 'https://' })}
      <label className="span-all">How the team knows<textarea name="sourceNote" rows={2} maxLength={400} defaultValue={b.sourceNote ?? ''} /></label>
    </div>
  );
}

const actions = {
  verify: {
    title: 'Mark as verified?', label: 'Verify', success: 'Building verified.',
    describe: ({ name, building }) => name + (noPay(building) ? ': confirms it doesn’t pay.' : ': confirms ' + building.commissionPct + '% of a month.') + ' It also clears any reported change.',
    fields: ({ hows }) => (
      <label>How you confirmed it<select autoFocus name="how" required defaultValue={hows[0]}>
        {hows.map((how) => <option key={how} value={how}>{how}</option>)}
      </select></label>
    ),
    request: ({ id }, form) => ({ url: buildingRequests.verification(id), method: 'PUT', data: { verified: true, how: form.get('how') } }),
  },
  unverify: {
    title: 'Remove the verified stamp?', label: 'Remove stamp', danger: true, success: 'Verified stamp removed.',
    describe: ({ name }) => name + ' shows as “needs a check” for agents until someone verifies it again.',
    request: ({ id }) => ({ url: buildingRequests.verification(id), method: 'PUT', data: { verified: false } }),
  },
  clearReport: {
    title: 'Clear the reported change?', label: 'Clear report', success: 'Report cleared.',
    describe: ({ name, building }) => name + ': “' + building.flagNote + '” (' + building.flaggedByName + '). Clear it once the listing is fixed. To also confirm the numbers, use Verify instead.',
    request: ({ id }) => moderate(id, { clearReport: true }),
  },
  hide: {
    title: 'Hide this building?', label: 'Hide', danger: true, success: 'Building hidden.',
    describe: ({ name }) => name + ' disappears for agents. The office still sees it here.',
    request: ({ id }) => moderate(id, { hidden: true }),
  },
  unhide: {
    title: 'Show this building again?', label: 'Unhide', success: 'Building visible again.',
    describe: ({ name }) => name + ' shows for agents again.',
    request: ({ id }) => moderate(id, { hidden: false }),
  },
  edit: {
    title: 'Edit building', label: 'Save building', wide: true, success: 'Building saved.',
    describe: ({ building }) => 'Added by ' + building.addedByName + '. Same fields as the agents’ Commission Rentals form.',
    fields: ({ building }) => <BuildingFields building={building} />,
    request: ({ id }, form) => {
      const status = form.get('status');
      const reason = status === 'no_pay' ? form.get('noPayReason') : null;
      const pct = status === 'no_pay' && reason !== 'under' ? 0 : Number(form.get('commissionPct'));
      return {
        url: buildingRequests.one(id), method: 'PUT',
        data: {
          name: val(form, 'name'), address: val(form, 'address'), neighborhood: val(form, 'neighborhood'), manager: val(form, 'manager'),
          commissionPct: pct, status, noPayReason: reason, bonus: val(form, 'bonus'), keyRule: val(form, 'keyRule'), terms: val(form, 'terms'),
          phone: val(form, 'phone'), email: val(form, 'email'), brokerUrl: val(form, 'brokerUrl'), website: val(form, 'website'),
          sourceNote: val(form, 'sourceNote'), sourceUrl: val(form, 'sourceUrl'), offerEnds: val(form, 'offerEnds'),
        },
      };
    },
  },
  remove: {
    title: 'Delete this building?', label: 'Delete', danger: true, success: 'Building deleted.',
    describe: ({ name }) => name + ' is deleted for good. To take it down but keep the record, use Hide instead.',
    request: ({ id }) => ({ url: buildingRequests.one(id), method: 'DELETE' }),
  },
};

export default function CommissionBuildingsPage() {
  const dispatch = useDispatch();
  const query = useGetBuildingsQuery();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') || 'reported';
  const search = params.get('q') || '';
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  const open = (action, b, close, extra = {}) => {
    close();
    dispatch(openModal({ scope, action, id: b.id, name: b.name || b.address.split(',')[0], building: b, ...extra }));
  };

  return (
    <>
      <ManagementList title="Commission buildings" description="Rental buildings that pay agents (and ones that don’t): verify them, act on reported changes and keep the list clean." label="buildings" query={query}
        summary={({ items }) => (
          <Metrics label="Building totals" items={[
            { label: 'Reported changes', value: items.filter(views.reported[1]).length, Icon: Flag },
            { label: 'Need a check', value: items.filter(views.unverified[1]).length, Icon: ShieldAlert },
            { label: 'Pay 100%+', value: items.filter(views.pays[1]).length, Icon: BadgePercent, hint: items.filter((b) => views.pays[1](b) && b.verified).length + ' verified' },
            { label: 'Don’t pay', value: items.filter(views.nopay[1]).length, Icon: BadgeX },
          ]} />
        )}>
        {({ items, viewer, verifyHow, confirmHow }) => {
          const term = search.trim().toLowerCase();
          const rows = items.filter((b) => views[view][1](b)
            && (!term || [b.name, b.address, b.neighborhood, b.manager].some((x) => x?.toLowerCase().includes(term))));
          return (
            <>
              {!viewer.canVerify && <p className="page-note warn">Only admins and office staff can verify, hide or clear reports.</p>}
              <div className="toolbar">
                <Segmented label="Building views" value={view} onChange={(next) => set('view', next)}
                  options={Object.entries(views).map(([key, [label, test]]) => [key, label, items.filter(test).length])} />
                <label>Search<input type="search" value={search} placeholder="Building, street, neighborhood…" onChange={(e) => set('q', e.target.value)} /></label>
              </div>
              <DataTable label="Commission buildings" rows={rows} rowLabel={(b) => b.name || b.address} rowClass={(b) => b.hidden ? 'row-muted' : undefined}
                empty={view === 'reported' ? 'No reported changes.' : view === 'unverified' ? 'Every building is verified.' : 'No buildings here.'}
                actions={(b) => (close) => (
                  <>
                    <button type="button" onClick={() => open('verify', b, close, { hows: noPay(b) ? confirmHow : verifyHow })}><BadgeCheck size={16} /> {b.verified ? 'Verify again…' : 'Verify…'}</button>
                    {b.verified && <button type="button" onClick={() => open('unverify', b, close)}><BadgeX size={16} /> Remove stamp</button>}
                    {b.flagNote && <button type="button" onClick={() => open('clearReport', b, close)}><FlagOff size={16} /> Clear report</button>}
                    <button type="button" onClick={() => open(b.hidden ? 'unhide' : 'hide', b, close)}>{b.hidden ? <Eye size={16} /> : <EyeOff size={16} />} {b.hidden ? 'Unhide' : 'Hide'}</button>
                    <hr />
                    <button type="button" onClick={() => open('edit', b, close)}><Pencil size={16} /> Edit…</button>
                    <button className="danger-text" type="button" onClick={() => open('remove', b, close)}><Trash2 size={16} /> Delete…</button>
                  </>
                )}
                columns={[
                  { header: 'Building', className: 'wide', cell: (b) => (
                    <Cell main={b.name || b.address.split(',')[0]} sub={[b.name ? b.address : null, b.neighborhood, b.manager].filter(Boolean).join(' · ')}>
                      <span className="cell-links">
                        {webLink(b.brokerUrl) && <a href={webLink(b.brokerUrl)} target="_blank" rel="noreferrer">Broker page</a>}
                        {webLink(b.website) && <a href={webLink(b.website)} target="_blank" rel="noreferrer">Website</a>}
                        {webLink(b.sourceUrl) && <a href={webLink(b.sourceUrl)} target="_blank" rel="noreferrer">Proof</a>}
                      </span>
                    </Cell>
                  ) },
                  { header: 'Pays', cell: (b) => (
                    <Cell main={<Badge tone={noPay(b) ? 'bad' : 'ok'}>{pays(b)}</Badge>} sub={[b.bonus && '+ ' + b.bonus, b.offerEnds && 'ends ' + b.offerEnds].filter(Boolean).join(' · ')}>
                      {(b.keyRule || b.terms) && <details><summary>Rules</summary>{b.keyRule && <p>{b.keyRule}</p>}{b.terms && <p className="muted">{b.terms}</p>}</details>}
                    </Cell>
                  ) },
                  { header: 'Verified', cell: (b) => b.verified
                    ? <Cell main={<Badge tone="ok">Verified</Badge>} sub={[b.verifiedByName, b.verifiedAt && formatLastSignIn(b.verifiedAt)].filter(Boolean).join(' · ')}>{b.verifiedHow && <span className="cell-sub">{b.verifiedHow}</span>}</Cell>
                    : <Badge tone="warn">Needs a check</Badge> },
                  { header: 'Reported change', className: 'wide', cell: (b) => b.flagNote
                    ? <Cell main={<span className="danger-text">{b.flagNote}</span>} sub={b.flaggedByName + (b.flaggedAt ? ' · ' + formatLastSignIn(b.flaggedAt) : '')} />
                    : <span className="muted">-</span> },
                  { header: 'Added by', cell: (b) => <Cell main={b.addedByName} sub={[b.hidden && 'Hidden', formatLastSignIn(b.createdAt)].filter(Boolean).join(' · ')}>{b.sourceNote && <details><summary>How we know</summary><p>{b.sourceNote}</p></details>}</Cell> },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Buildings" actions={actions} />
    </>
  );
}

