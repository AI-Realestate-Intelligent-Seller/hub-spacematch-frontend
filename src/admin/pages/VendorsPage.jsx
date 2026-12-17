import { Eye, EyeOff, Globe, GlobeLock, Lock, Pencil, Star, StarOff, StickyNote, Store, Trash2 } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { useSearchParams } from 'react-router';
import DataTable, { Badge, Cell, Metrics, Segmented } from '../components/common/DataTable';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetVendorsQuery, vendorRequests } from '../services/directoryApi';
import { openModal } from '../store/modalSlice';
import { webLink } from '../utils/links';
import { formatLastSignIn } from '../utils/users';

const scope = 'vendors';
// Same list as backend/src/modules/vendors/vendor.validation.ts.
const CATEGORIES = [
  'Lenders', 'Attorneys', 'Title & closing', 'Inspectors', 'Contractors', 'Maintenance & handyman', 'Listing prep & media',
  'Movers & storage', 'Property management', 'Insurance', 'Marketing & print', 'Team support', 'Other',
];
const views = {
  all: ['All', () => true],
  preferred: ['Preferred', (v) => v.preferred],
  hidden: ['Hidden', (v) => v.hidden],
  private: ['Private', (v) => v.private],
  offsite: ['Off the website', (v) => !v.onWebsite && !v.private && !v.hidden],
};
const moderate = (id, data) => ({ url: vendorRequests.moderation(id), method: 'PATCH', data });
const flag = (key, value, title, label, success, describe) => ({ title, label, success, describe, request: ({ id }) => moderate(id, { [key]: value }) });
const val = (form, key) => String(form.get(key) ?? '').trim();

function VendorFields({ vendor: v }) {
  const text = (name, label, props = {}) => <label className={props.span ? 'span-' + props.span : undefined}>{label}<input name={name} defaultValue={v[name] ?? ''} {...props} span={undefined} /></label>;
  return (
    <div className="form-grid">
      {text('name', 'Contact name *', { required: true, maxLength: 120, span: 2, autoFocus: true })}
      {text('company', 'Company', { maxLength: 120, span: 2 })}
      <label className="span-2">Category *<select name="category" required defaultValue={v.category}>
        {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select></label>
      {text('subcategory', 'Type', { maxLength: 80, placeholder: 'e.g. Staging', span: 2 })}
      <label className="span-all">What they do / why you recommend them<textarea name="description" rows={3} maxLength={2000} defaultValue={v.description ?? ''} /></label>
      {text('phone', 'Phone', { type: 'tel', placeholder: '(312) 555-0100' })}
      {text('email', 'Email', { type: 'email', maxLength: 200 })}
      {text('website', 'Website', { placeholder: 'acme.com', maxLength: 300, span: 2 })}
      {text('address', 'Address', { maxLength: 200, span: 2 })}
      {text('areas', 'Areas served', { placeholder: 'Chicago, North Shore', maxLength: 200, span: 2 })}
      {text('languages', 'Languages', { placeholder: 'English, Spanish', maxLength: 200, span: 2 })}
      {text('perk', 'Team perk / discount', { placeholder: 'e.g. 10% off for SpaceMatch clients', maxLength: 200, span: 2 })}
      <label className="check-label span-all"><input type="checkbox" name="private" defaultChecked={v.private} /> Private: only the person who added it (and admins) can see it</label>
    </div>
  );
}

const actions = {
  prefer: flag('preferred', true, 'Mark as Preferred?', 'Mark Preferred', 'Marked Preferred.', ({ name }) => name + ' gets the Preferred badge and shows first for agents.'),
  unprefer: flag('preferred', false, 'Remove Preferred?', 'Remove Preferred', 'Preferred badge removed.', ({ name }) => name + ' loses the Preferred badge.'),
  hide: { ...flag('hidden', true, 'Hide this vendor?', 'Hide vendor', 'Vendor hidden.', ({ name }) => name + ' disappears for agents and from the website. Admins still see it here.'), danger: true },
  unhide: flag('hidden', false, 'Show this vendor again?', 'Unhide', 'Vendor visible again.', ({ name }) => name + ' shows for agents again.'),
  siteOn: flag('onWebsite', true, 'Show on the website?', 'Show on website', 'Shown on spacematchinc.com.', ({ name }) => name + ' appears on the public “Trusted Local Pros” list (name, company, category, description, areas and website only, no phone, email or perk).'),
  siteOff: flag('onWebsite', false, 'Take off the website?', 'Take off website', 'Removed from the website.', ({ name }) => name + ' stays in the agent app but leaves the public “Trusted Local Pros” list.'),
  edit: {
    title: 'Edit vendor', label: 'Save vendor', wide: true, success: 'Vendor saved.',
    describe: ({ vendor }) => 'Added by ' + vendor.addedByName + '. Agents need a phone, email or website to reach them.',
    fields: ({ vendor }) => <VendorFields vendor={vendor} />,
    request: ({ id }, form) => ({
      url: vendorRequests.one(id), method: 'PUT',
      data: {
        name: val(form, 'name'), company: val(form, 'company'), category: form.get('category'), subcategory: val(form, 'subcategory'),
        description: val(form, 'description'), phone: val(form, 'phone'), email: val(form, 'email'), website: val(form, 'website'),
        address: val(form, 'address'), areas: val(form, 'areas'), languages: val(form, 'languages'), perk: val(form, 'perk'),
        private: form.get('private') === 'on',
      },
    }),
  },
  note: {
    title: 'Add a note', label: 'Save note', success: 'Note added.',
    describe: ({ name }) => 'Agents who can see ' + name + ' can read it on the Resources page, with your name and the date.',
    fields: () => <label>Note<textarea name="note" rows={5} maxLength={2000} required /></label>,
    request: ({ id }, form) => ({ url: vendorRequests.notes(id), method: 'POST', data: { note: val(form, 'note') } }),
  },
  remove: {
    title: 'Delete this vendor?', label: 'Delete vendor', danger: true, success: 'Vendor deleted.',
    describe: ({ name }) => name + ' and its ratings are deleted for good. To take it down but keep it, use Hide instead.',
    request: ({ id }) => ({ url: vendorRequests.one(id), method: 'DELETE' }),
  },
};

export default function VendorsPage() {
  const dispatch = useDispatch();
  const query = useGetVendorsQuery();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') || 'all';
  const category = params.get('category') || '';
  const search = params.get('q') || '';
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };
  const open = (action, v, close) => {
    close();
    dispatch(openModal({ scope, action, id: v.id, name: v.company ? v.name + ' (' + v.company + ')' : v.name, vendor: v }));
  };

  return (
    <>
      <ManagementList title="Vendors" description="The team’s trusted vendors: mark Preferred, hide bad ones and choose who shows on the public website." label="vendors" query={query}
        summary={({ items }) => (
          <Metrics label="Vendor totals" items={[
            { label: 'Vendors', value: items.length, Icon: Store, hint: items.filter((v) => v.private).length + ' private' },
            { label: 'Preferred', value: items.filter((v) => v.preferred).length, Icon: Star },
            { label: 'On the website', value: items.filter((v) => v.onWebsite && !v.private && !v.hidden).length, Icon: Globe },
            { label: 'Hidden', value: items.filter((v) => v.hidden).length, Icon: EyeOff },
          ]} />
        )}>
        {({ items, viewer }) => {
          const term = search.trim().toLowerCase();
          const rows = items.filter((v) => views[view][1](v) && (!category || v.category === category)
            && (!term || [v.name, v.company, v.subcategory, v.areas, v.addedByName].some((x) => x?.toLowerCase().includes(term))));
          return (
            <>
              {!viewer.isAdmin && <p className="page-note warn">Only admins can mark Preferred, hide vendors, change the website list or add notes.</p>}
              <div className="toolbar">
                <Segmented label="Vendor views" value={view} onChange={(next) => set('view', next === 'all' ? '' : next)}
                  options={Object.entries(views).map(([key, [label, test]]) => [key, label, items.filter(test).length])} />
                <div className="page-actions">
                  <label>Category<select value={category} onChange={(e) => set('category', e.target.value)}>
                    <option value="">All categories</option>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select></label>
                  <label>Search<input type="search" value={search} placeholder="Name, company, area…" onChange={(e) => set('q', e.target.value)} /></label>
                </div>
              </div>
              <DataTable label="Vendors" rows={rows} rowLabel={(v) => v.name} rowClass={(v) => v.hidden ? 'row-muted' : undefined}
                empty={items.length ? 'No vendors match.' : 'No vendors yet.'}
                actions={(v) => (close) => (
                  <>
                    <button type="button" onClick={() => open(v.preferred ? 'unprefer' : 'prefer', v, close)}>{v.preferred ? <StarOff size={16} /> : <Star size={16} />} {v.preferred ? 'Remove Preferred' : 'Mark Preferred'}</button>
                    {!v.private && <button type="button" onClick={() => open(v.onWebsite ? 'siteOff' : 'siteOn', v, close)}>{v.onWebsite ? <GlobeLock size={16} /> : <Globe size={16} />} {v.onWebsite ? 'Take off website' : 'Show on website'}</button>}
                    <button type="button" onClick={() => open(v.hidden ? 'unhide' : 'hide', v, close)}>{v.hidden ? <Eye size={16} /> : <EyeOff size={16} />} {v.hidden ? 'Unhide' : 'Hide'}</button>
                    <hr />
                    {viewer.isAdmin && <button type="button" onClick={() => open('note', v, close)}><StickyNote size={16} /> Add note…</button>}
                    <button type="button" onClick={() => open('edit', v, close)}><Pencil size={16} /> Edit…</button>
                    <button className="danger-text" type="button" onClick={() => open('remove', v, close)}><Trash2 size={16} /> Delete…</button>
                  </>
                )}
                columns={[
                  { header: 'Vendor', className: 'wide', cell: (v) => (
                    <Cell main={v.company ? v.company + ' · ' + v.name : v.name} sub={[v.category, v.subcategory].filter(Boolean).join(' · ')}>
                      {(v.description || v.perk || v.areas) && <details><summary>Details</summary>
                        {v.description && <p>{v.description}</p>}
                        {v.areas && <p className="muted">Areas: {v.areas}{v.languages ? ' · Languages: ' + v.languages : ''}</p>}
                        {v.perk && <p className="muted">Team perk: {v.perk}</p>}
                      </details>}
                      {v.noteCount > 0 && <p className="muted">Notes: {v.noteCount}</p>}
                    </Cell>
                  ) },
                  { header: 'Contact', cell: (v) => (
                    <Cell main={v.phone || v.email || '-'} sub={v.phone ? v.email : null}>
                      {webLink(v.website) && <span className="cell-links"><a href={webLink(v.website)} target="_blank" rel="noreferrer">Website</a></span>}
                    </Cell>
                  ) },
                  { header: 'Rating', className: 'nowrap', cell: (v) => v.ratingCount ? (
                    <Cell main={'★ ' + v.rating.toFixed(1)} sub={v.ratingCount + ' rating' + (v.ratingCount === 1 ? '' : 's')}>
                      {v.notes?.length > 0 && <details><summary>Notes</summary>{v.notes.map((n, i) => <p key={i}>{'★'.repeat(n.rating)} {n.note} <span className="muted">· {n.by}</span></p>)}</details>}
                    </Cell>
                  ) : <span className="muted">No ratings</span> },
                  { header: 'Shown', cell: (v) => (
                    <span className="report-chips">
                      {v.preferred && <Badge tone="ok">Preferred</Badge>}
                      {v.hidden && <Badge tone="bad">Hidden</Badge>}
                      {v.private && <Badge tone="neutral"><Lock size={11} aria-hidden="true" /> Private</Badge>}
                      {!v.private && !v.hidden && <Badge tone={v.onWebsite ? 'info' : 'neutral'}>{v.onWebsite ? 'On website' : 'Not on website'}</Badge>}
                    </span>
                  ) },
                  { header: 'Added by', cell: (v) => <Cell main={v.addedByName} sub={formatLastSignIn(v.createdAt)} /> },
                ]} />
            </>
          );
        }}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Vendors" actions={actions} />
    </>
  );
}
