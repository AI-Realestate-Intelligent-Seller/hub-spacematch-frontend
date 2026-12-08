// The admin's "Edit CMA request" form. Same sections, fields and dropdown options as the agent app's
// request forms (frontend/src/pages/NewRequestPage.tsx for sales, LeaseRequestPage.tsx for leases).
// Keep the option lists below in step with those files.
import { Paperclip } from 'lucide-react';
import { useState } from 'react';
import { sendRequest } from '../../services/api';
import { useGetRosterQuery } from '../../services/adminApi';
import { cmaRequests } from '../../services/apiRequests';

// ---------- Option lists (copied from the agent app) ----------
const UPGRADE_ITEMS = [
  'Kitchen remodel', 'Bathroom remodel', 'Flooring (hardwood / LVP)', 'Interior paint', 'Roof', 'Windows', 'HVAC / furnace / AC',
  'Water heater', 'Electrical panel / wiring', 'Plumbing', 'Basement finished', 'Addition (bedroom / bath / sq ft)', 'Siding / exterior',
  'Garage / driveway', 'Deck / patio / landscaping', 'Appliances', 'Laundry', 'Solar', 'Pool',
];
const PROPERTY_TYPES = ['Single-family', 'Townhome', 'Condo', '2–4 unit', 'Other'];
const CONDITIONS = ['Needs work', 'Original / dated', 'Average / well maintained', 'Partially updated', 'Fully renovated'];
const BASEMENTS = ['None / slab', 'Unfinished', 'Partially finished', 'Finished', 'Finished walkout'];
const PURPOSES = ['Listing appointment', 'Pricing check for a seller', 'Buyer offer support', 'Past-client home value update'];
const COMMERCIAL_TYPES = [
  'Multi-family 5+ units', 'Mixed use (retail + apartments)', 'Retail / storefront', 'Office', 'Industrial / warehouse',
  'Business with real estate', 'Land / development', 'Other commercial',
];
const SALE_TYPES = ['Investment (tenants stay)', 'Owner-user', 'Vacant / value-add', 'Redevelopment / land value'];
const EXPENSE_STRUCTURES = ['Gross / landlord pays most', 'Modified gross', 'NNN (tenants pay taxes, insurance, CAM)', 'Mixed / varies by tenant'];
const COMMERCIAL_PURPOSES = ['Listing appointment / BOV', 'Pricing check for an owner', 'Buyer offer support', 'Refinance / portfolio review'];
const COMMERCIAL_CONDITIONS = ['Needs major work', 'Dated but functional', 'Average / well maintained', 'Recently renovated', 'New construction'];
const BRANDING = ['SpaceMatch · a team of Real Broker', 'SpaceMatch only (no brokerage)'];
const SCHOOL_OPTIONS = ['Include assigned schools', 'Leave schools out'];
// Lease
const RES_BUILDINGS = [
  'Single-family house', 'Townhome / rowhouse', 'Condo unit', '2–4 flat apartment', 'Apartment in 5+ unit building',
  'High-rise / luxury rental', 'Garden / basement unit', 'Coach house / ADU', 'Other residential',
];
const COM_BUILDINGS = [
  'Retail / storefront', 'Restaurant / food service', 'Office', 'Medical / dental office', 'Industrial / warehouse / flex',
  'Mixed-use ground floor', 'Laundromat / service business space', 'Whole building (master lease)', 'Land / ground lease / parking', 'Other commercial',
];
const CLIENT_ROLES = ['Landlord / owner (pricing a rental)', 'Tenant (looking to lease)', 'Investor (underwriting rents)'];
const RES_PURPOSES = ['Set the asking rent for a new listing', 'Renewal / rent increase check', 'Tenant offer support', 'Investor rent underwriting'];
const COM_PURPOSES = ['Set the asking rate for a vacancy', 'Lease renewal / renegotiation', 'Tenant offer support', 'Investor / lender rent underwriting'];
const RES_CONDITIONS = ['Needs work', 'Original / dated', 'Average / well maintained', 'Partially updated', 'Fully renovated / new'];
const COM_CONDITIONS = ['Vanilla shell / cold dark shell', 'Second-generation (prior build-out)', 'Turnkey / move-in ready', 'Needs major work', 'New construction'];
const PARKING = ['None / street only', 'Permit street parking', 'Assigned outdoor space', 'Garage space included', 'Garage available for extra fee'];
const LAUNDRY = ['In-unit', 'In building (shared)', 'Hookups only', 'None'];
const PETS = ['Cats & dogs OK', 'Cats only', 'Case by case', 'No pets'];
const FURNISHED = ['Unfurnished', 'Partially furnished', 'Furnished'];
const UTILITIES = ['Heat', 'Water', 'Gas', 'Electric', 'Trash', 'Internet'];
const RES_AMENITIES = [
  'Central A/C', 'Dishwasher', 'Private outdoor space', 'Fireplace', 'Storage', 'Elevator', 'Doorman', 'Fitness center', 'Pool',
  'Rooftop deck', 'Bike room', 'EV charging',
];
const LEASE_STRUCTURES = ['NNN (tenant pays taxes, insurance, CAM)', 'Modified gross', 'Full-service gross', 'Not sure, recommend one'];
const COM_FEATURES = [
  'Street frontage / signage', 'Corner location', 'Drive-thru', 'Grease trap / hood', 'Loading dock(s)', 'Drive-in door(s)', '3-phase power',
  'Sprinklered', 'ADA restrooms', 'On-site parking', 'Outdoor seating / patio', 'Basement storage',
];

const COMMERCIAL_KEYS = [
  'buildingSf', 'landSf', 'units', 'unitMix', 'stories', 'zoning', 'parking', 'pins', 'occupancy', 'saleType', 'grossIncome',
  'operatingExpenses', 'noi', 'propertyTaxes', 'expenseStructure', 'tenants', 'capex', 'dataSources',
];
const LEASE_RES = ['beds', 'bathsFull', 'bathsHalf', 'sqft', 'floor', 'yearBuilt', 'parking', 'laundry', 'pets', 'furnished', 'utilitiesIncluded', 'amenities'];
const LEASE_COM = ['spaceSf', 'buildingSf', 'suite', 'frontage', 'ceilingHeight', 'docks', 'zoning', 'currentUse', 'leaseStructure', 'camEstimate', 'tiExpectation', 'features'];
const LEASE_BOTH = ['clientRole', 'currentRent', 'askingRent', 'availableDate', 'leaseTerm', 'recentUpdates'];
const LEASE_MULTI = new Set(['utilitiesIncluded', 'amenities', 'features']);

// Every top-level field PUT /cma/:id accepts (the backend schema is strict).
const BODY_KEYS = [
  'reportType', 'kind', 'lease', 'investor', 'commercial', 'agentName', 'agentEmail', 'agentPhone', 'clientName', 'clientEmail',
  'clientPhone', 'street', 'unit', 'city', 'state', 'zip', 'propertyType', 'beds', 'bathsFull', 'bathsHalf', 'sqft', 'yearBuilt',
  'basement', 'garage', 'hoaDues', 'condition', 'otherUpgrades', 'knownIssues', 'sellerPriceExpectation', 'timeline', 'purpose',
  'neededBy', 'branding', 'schools', 'compNotes', 'notes',
];

// ---------- Small field helpers (uncontrolled inputs; the dialog reads them with FormData) ----------
function Text({ name, label, value, span, ...props }) {
  return <label className={span ? 'span-' + span : undefined}>{label}<input name={name} defaultValue={value ?? ''} {...props} /></label>;
}
function Area({ name, label, value, rows = 3, hint }) {
  return (
    <label className="span-all">{label}{hint && <span className="field-hint">{hint}</span>}
      <textarea name={name} rows={rows} maxLength={4000} defaultValue={value ?? ''} />
    </label>
  );
}
function Choice({ name, label, value, options, required, span, placeholder = 'Choose…' }) {
  const list = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <label className={span ? 'span-' + span : undefined}>{label}
      <select name={name} defaultValue={value ?? ''} required={required}>
        {!required && <option value="">{placeholder}</option>}
        {required && !value && <option value="" disabled>{placeholder}</option>}
        {list.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    </label>
  );
}
function Checks({ name, label, value, options }) {
  const picked = new Set((value || '').split(',').map((v) => v.trim()).filter(Boolean));
  const list = [...options, ...[...picked].filter((v) => !options.includes(v))];
  return (
    <fieldset className="span-all check-grid">
      <legend>{label}</legend>
      {list.map((option) => (
        <label key={option} className="check-label"><input type="checkbox" name={name} value={option} defaultChecked={picked.has(option)} /> {option}</label>
      ))}
    </fieldset>
  );
}
function Section({ title, hint, children }) {
  return (
    <fieldset className="form-section">
      <legend>{title}</legend>
      {hint && <p className="field-hint">{hint}</p>}
      <div className="form-grid">{children}</div>
    </fieldset>
  );
}

function Upgrades({ upgrades }) {
  const stored = new Map((upgrades || []).map((u) => [u.item, u]));
  const [on, setOn] = useState(() => new Set(UPGRADE_ITEMS.filter((item) => stored.has(item))));
  const toggle = (item, checked) => setOn((cur) => {
    const next = new Set(cur);
    if (checked) next.add(item); else next.delete(item);
    return next;
  });
  const extra = (upgrades || []).filter((u) => !UPGRADE_ITEMS.includes(u.item));
  return (
    <div className="span-all upgrade-list">
      {UPGRADE_ITEMS.map((item, i) => (
        <div key={item} className={on.has(item) ? 'upgrade on' : 'upgrade'}>
          <label className="check-label"><input type="checkbox" name={'up.' + i} checked={on.has(item)} onChange={(e) => toggle(item, e.target.checked)} /> {item}</label>
          {on.has(item) && <div className="upgrade-detail">
            <input name={'up.' + i + '.year'} aria-label={item + ' year'} placeholder="Year" maxLength={20} defaultValue={stored.get(item)?.year ?? ''} />
            <input name={'up.' + i + '.notes'} aria-label={item + ' details'} placeholder="Details, e.g. quartz, Sub-Zero, shaker cabinets" maxLength={1000} defaultValue={stored.get(item)?.notes ?? ''} />
          </div>}
        </div>
      ))}
      {extra.length > 0 && <p className="field-hint">Also kept as entered: {extra.map((u) => u.item).join(', ')}.</p>}
    </div>
  );
}

function Files({ attachments }) {
  return (
    <div className="span-all file-list">
      {attachments?.length ? attachments.map((a) => (
        <label key={a.storageId} className="check-label">
          <input type="checkbox" name="keep" value={a.storageId} defaultChecked />
          <Paperclip size={14} aria-hidden="true" />
          {a.url ? <a href={a.url} target="_blank" rel="noreferrer">{a.name}</a> : a.name}
        </label>
      )) : <p className="field-hint">No documents attached.</p>}
      {attachments?.length > 0 && <p className="field-hint">Untick a document to remove it.</p>}
      <label>Add documents<input type="file" name="files" multiple /></label>
    </div>
  );
}

export function CmaEditForm({ item }) {
  const lease = item.reportType === 'lease';
  const [kind, setKind] = useState(item.kind || 'residential');
  const roster = useGetRosterQuery().data?.agents?.filter((a) => a.role !== 'ops') ?? [];
  const [agent, setAgent] = useState({ name: item.agentName, email: item.agentEmail, phone: item.agentPhone ?? '' });
  const agentNames = roster.map((a) => a.name);
  const com = item.commercial || {};
  const ls = item.lease || {};
  const res = kind === 'residential';

  function pickAgent(name) {
    const a = roster.find((x) => x.name === name);
    setAgent(a ? { name: a.name, email: a.email, phone: a.phone } : { ...agent, name });
  }

  return (
    <div className="cma-edit">
      <p className="field-hint">{lease ? 'Lease' : 'Sale'} CMA. Same fields as the agent’s request form. Fields marked * are required.</p>

      <Section title="1 · Agent" hint="Whose Cloud CMA profile goes on the presentation.">
        <label>Agent *
          <select name="agentName" required value={agent.name} onChange={(e) => pickAgent(e.target.value)}>
            {!agentNames.includes(agent.name) && <option value={agent.name}>{agent.name}</option>}
            {agentNames.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label>Agent email<input name="agentEmail" type="email" required value={agent.email} onChange={(e) => setAgent({ ...agent, email: e.target.value })} /></label>
        <label>Agent cell<input name="agentPhone" value={agent.phone} onChange={(e) => setAgent({ ...agent, phone: e.target.value })} /></label>
      </Section>

      <Section title={lease ? '2 · Client & space' : '2 · Client & property'}>
        <div className="span-all kind-toggle" role="radiogroup" aria-label="Property kind">
          {['residential', 'commercial'].map((k) => (
            <label key={k} className="check-label"><input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} /> {k === 'residential' ? 'Residential' : 'Commercial'}</label>
          ))}
        </div>
        {lease && <Choice name="lease.clientRole" label="Client is" value={ls.clientRole} options={CLIENT_ROLES} required span={2} />}
        <Text name="clientName" label="Client name *" value={item.clientName} required span={2} />
        <Text name="clientEmail" label="Client email" value={item.clientEmail} type="email" />
        <Text name="clientPhone" label="Client phone" value={item.clientPhone} />
        <Text name="street" label="Street address *" value={item.street} required span={2} />
        <Text name="unit" label="Unit #" value={item.unit} />
        <Text name="city" label="City *" value={item.city} required />
        <Text name="state" label="State" value={item.state || 'IL'} maxLength={2} pattern="[A-Za-z]{2}" />
        <Text name="zip" label="ZIP *" value={item.zip} required pattern="\d{5}(-\d{4})?" />
        <Choice key={'type-' + kind} name="propertyType" label={lease ? 'Building type *' : 'Property type *'} value={item.propertyType} required span={2}
          options={lease ? (res ? RES_BUILDINGS : COM_BUILDINGS) : (res ? PROPERTY_TYPES : COMMERCIAL_TYPES)} />
        <Choice key={'purpose-' + kind} name="purpose" label="Purpose *" value={item.purpose} required span={2}
          options={lease ? (res ? RES_PURPOSES : COM_PURPOSES) : (res ? PURPOSES : COMMERCIAL_PURPOSES)} />
      </Section>

      {!lease && res && <>
        <Section title="3 · Home facts" hint="Leave blank to use MLS / county records. Fill in only what’s different now.">
          <Text name="beds" label="Beds" value={item.beds} />
          <Text name="bathsFull" label="Full baths" value={item.bathsFull} />
          <Text name="bathsHalf" label="Half baths" value={item.bathsHalf} />
          <Text name="sqft" label="Sq ft" value={item.sqft} />
          <Text name="yearBuilt" label="Year built" value={item.yearBuilt} />
          <Text name="garage" label="Garage" value={item.garage} />
          <Choice name="basement" label="Basement" value={item.basement} options={BASEMENTS} span={2} />
          <Text name="hoaDues" label="HOA dues ($/mo)" value={item.hoaDues} />
          <Choice name="condition" label="Overall condition *" value={item.condition} options={CONDITIONS} required span={2} />
        </Section>
        <Section title="4 · Upgrades & renovations" hint="Everything done since the owner bought it. Year and a few words make the adjustments more accurate.">
          <Upgrades upgrades={item.upgrades} />
          <Area name="otherUpgrades" label="Other upgrades or features" value={item.otherUpgrades} />
          <Area name="knownIssues" label="Known issues / what still needs work" value={item.knownIssues} />
        </Section>
      </>}

      {!lease && !res && <>
        <Section title="3 · Building facts" hint="Anything in the OM or rent roll can be left blank.">
          <Text name="com.buildingSf" label="Building sq ft" value={com.buildingSf} />
          <Text name="com.landSf" label="Land / lot sq ft" value={com.landSf} />
          <Text name="com.units" label="Units / tenant spaces" value={com.units} />
          <Text name="com.unitMix" label="Unit mix" value={com.unitMix} span={2} />
          <Text name="com.stories" label="Stories" value={com.stories} />
          <Text name="yearBuilt" label="Year built" value={item.yearBuilt} />
          <Text name="com.zoning" label="Zoning" value={com.zoning} />
          <Text name="com.parking" label="Parking" value={com.parking} />
          <Text name="com.pins" label="PIN(s)" value={com.pins} span={2} />
          <Choice name="condition" label="Overall condition *" value={item.condition} options={COMMERCIAL_CONDITIONS} required span={2} />
          <Choice name="com.saleType" label="Sale type" value={com.saleType} options={SALE_TYPES} span={2} />
          <Area name="com.capex" label="Recent capital improvements" value={com.capex} />
          <Area name="knownIssues" label="Known issues / deferred maintenance" value={item.knownIssues} />
        </Section>
        <Section title="4 · Income & expenses">
          <Text name="com.occupancy" label="Occupancy %" value={com.occupancy} />
          <Text name="com.grossIncome" label="Gross annual income" value={com.grossIncome} />
          <Text name="com.operatingExpenses" label="Annual operating expenses" value={com.operatingExpenses} />
          <Text name="com.noi" label="NOI (net operating income)" value={com.noi} />
          <Text name="com.propertyTaxes" label="Annual property taxes" value={com.propertyTaxes} />
          <Choice name="com.expenseStructure" label="Lease structure" value={com.expenseStructure} options={EXPENSE_STRUCTURES} span={2} />
          <Area name="com.tenants" label="Tenants & leases" value={com.tenants} />
        </Section>
      </>}

      {lease && res && (
        <Section title="3 · The rental">
          <Text name="lease.beds" label="Beds" value={ls.beds ?? item.beds} />
          <Text name="lease.bathsFull" label="Full baths" value={ls.bathsFull ?? item.bathsFull} />
          <Text name="lease.bathsHalf" label="Half baths" value={ls.bathsHalf ?? item.bathsHalf} />
          <Text name="lease.sqft" label="Sq ft" value={ls.sqft ?? item.sqft} />
          <Text name="lease.floor" label="Floor" value={ls.floor} />
          <Text name="lease.yearBuilt" label="Year built" value={ls.yearBuilt ?? item.yearBuilt} />
          <Choice name="lease.parking" label="Parking" value={ls.parking} options={PARKING} span={2} />
          <Choice name="lease.laundry" label="Laundry" value={ls.laundry} options={LAUNDRY} />
          <Choice name="lease.pets" label="Pets" value={ls.pets} options={PETS} />
          <Choice name="lease.furnished" label="Furnished" value={ls.furnished} options={FURNISHED} />
          <Choice name="condition" label="Condition *" value={item.condition} options={RES_CONDITIONS} required span={2} />
          <Checks name="lease.utilitiesIncluded" label="Utilities included" value={ls.utilitiesIncluded} options={UTILITIES} />
          <Checks name="lease.amenities" label="Amenities" value={ls.amenities} options={RES_AMENITIES} />
        </Section>
      )}

      {lease && !res && (
        <Section title="3 · The space">
          <Text name="lease.spaceSf" label="Space sq ft" value={ls.spaceSf ?? item.sqft} />
          <Text name="lease.buildingSf" label="Building sq ft" value={ls.buildingSf} />
          <Text name="lease.suite" label="Suite / unit" value={ls.suite} />
          <Text name="lease.frontage" label="Frontage" value={ls.frontage} />
          <Text name="lease.ceilingHeight" label="Ceiling height" value={ls.ceilingHeight} />
          <Text name="lease.docks" label="Docks / drive-ins" value={ls.docks} />
          <Text name="lease.zoning" label="Zoning" value={ls.zoning} />
          <Text name="lease.currentUse" label="Current / last use" value={ls.currentUse} />
          <Choice name="lease.leaseStructure" label="Lease structure" value={ls.leaseStructure} options={LEASE_STRUCTURES} span={2} />
          <Text name="lease.camEstimate" label="CAM estimate" value={ls.camEstimate} />
          <Text name="lease.tiExpectation" label="TI expectation" value={ls.tiExpectation} />
          <Choice name="condition" label="Condition *" value={item.condition} options={COM_CONDITIONS} required span={2} />
          <Checks name="lease.features" label="Features" value={ls.features} options={COM_FEATURES} />
        </Section>
      )}

      {lease && (
        <Section title="4 · Rent & terms">
          <Text name="lease.currentRent" label="Current rent" value={ls.currentRent} />
          <Text name="lease.askingRent" label="Asking rent (target)" value={ls.askingRent ?? item.sellerPriceExpectation} />
          <Text name="lease.availableDate" label="Available" value={ls.availableDate} />
          <Text name="lease.leaseTerm" label="Lease term" value={ls.leaseTerm} />
          <Area name="lease.recentUpdates" label="Recent updates" value={ls.recentUpdates} />
          <Area name="knownIssues" label="Known issues" value={item.knownIssues} />
        </Section>
      )}

      <Section title="5 · Documents" hint={!lease && !res ? 'OM, rent roll, T-12, leases…' : 'Photos, disclosures, prior appraisals…'}>
        <Files attachments={item.attachments} />
        {!lease && !res && <Text name="com.dataSources" label="Other data sources" value={com.dataSources} span={3} placeholder="CoStar comp IDs, links to the listing or OM" />}
        {item.investor && Object.keys(item.investor).length > 0 && <p className="field-hint span-all">Investor numbers ({Object.keys(item.investor).length} fields) are kept as the agent entered them.</p>}
      </Section>

      <Section title="6 · Pricing & delivery">
        {!lease && <Text name="sellerPriceExpectation" label={res ? 'Seller’s price expectation' : 'Owner’s price expectation'} value={item.sellerPriceExpectation} placeholder="$" />}
        <Text name="timeline" label={lease ? 'Timeline' : res ? 'Seller’s timeline' : 'Owner’s timeline'} value={item.timeline} placeholder="e.g. list in spring, ASAP" />
        <Text name="neededBy" label="Needed by" value={item.neededBy} type="date" />
        <Choice name="branding" label="Branding on the CMA *" value={item.branding} options={BRANDING} required span={2} />
        {res && <Choice name="schools" label="Schools for this address" value={item.schools || SCHOOL_OPTIONS[0]} options={SCHOOL_OPTIONS} required span={2} />}
        <Area name="compNotes" label="Comp preferences" value={item.compNotes} hint="Neighborhoods, comps to include or skip…" />
        <Area name="notes" label="Additional information" value={item.notes} />
      </Section>
    </div>
  );
}

// ---------- Form → PUT /cma/:id body ----------
const present = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== null && v !== undefined));
const trimmed = (v) => (typeof v === 'string' ? v.trim() : '');

async function upload(file) {
  const contentType = file.type || 'application/octet-stream';
  const { key, uploadUrl } = await sendRequest({ url: cmaRequests.uploads, method: 'POST', data: { name: file.name, size: file.size, contentType } });
  const res = await fetch(uploadUrl, { method: 'PUT', headers: { 'Content-Type': contentType }, body: file });
  if (!res.ok) throw new Error('Upload failed for ' + file.name + '. Try again.');
  return present({ storageId: key, name: file.name, size: file.size, contentType: file.type || undefined });
}

export async function cmaEditBody(item, form) {
  const lease = item.reportType === 'lease';
  const kind = form.get('kind') || item.kind || 'residential';
  const res = kind === 'residential';
  const body = present(Object.fromEntries(BODY_KEYS.map((key) => [key, item[key]])));
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string' && !key.includes('.') && key !== 'kind' && key !== 'keep') body[key] = value.trim();
  }
  body.kind = kind;
  if (body.state) body.state = body.state.toUpperCase();

  // Upgrades (residential sale): the checklist, plus any stored item not on the list.
  body.upgrades = !lease && res ? [
    ...UPGRADE_ITEMS.flatMap((thing, i) => form.get('up.' + i)
      ? [present({ item: thing, year: trimmed(form.get('up.' + i + '.year')) || undefined, notes: trimmed(form.get('up.' + i + '.notes')) || undefined })]
      : []),
    ...(item.upgrades || []).filter((u) => !UPGRADE_ITEMS.includes(u.item)).map((u) => present({ item: u.item, year: u.year, notes: u.notes })),
  ] : [];

  // Documents: the ticked ones, plus new uploads.
  const keep = new Set(form.getAll('keep'));
  const files = form.getAll('files').filter((f) => f instanceof File && f.size > 0);
  body.attachments = [
    ...(item.attachments || []).filter((a) => keep.has(a.storageId)).map(({ storageId, name, size, contentType }) => present({ storageId, name, size, contentType })),
    ...(await Promise.all(files.map(upload))),
  ];

  if (!lease) {
    if (res) {
      delete body.commercial;
    } else {
      const commercial = { ...(item.commercial || {}) };
      for (const key of COMMERCIAL_KEYS) commercial[key] = trimmed(form.get('com.' + key));
      body.commercial = Object.fromEntries(Object.entries(commercial).filter(([, v]) => v));
      for (const key of ['beds', 'bathsFull', 'bathsHalf', 'sqft', 'basement', 'garage', 'hoaDues', 'otherUpgrades', 'schools']) delete body[key];
    }
    return body;
  }

  // Lease: the details live in `lease`; a few are mirrored to the top level (as the agent app does).
  const details = { ...(item.lease || {}) };
  for (const key of [...LEASE_BOTH, ...(res ? LEASE_RES : LEASE_COM)]) {
    details[key] = LEASE_MULTI.has(key) ? form.getAll('lease.' + key).join(', ') : trimmed(form.get('lease.' + key));
  }
  for (const key of res ? LEASE_COM : LEASE_RES) delete details[key];
  body.lease = Object.fromEntries(Object.entries(details).filter(([, v]) => v));
  const pick = (key) => body.lease[key] || undefined;
  Object.assign(body, {
    beds: res ? pick('beds') : undefined, bathsFull: res ? pick('bathsFull') : undefined, bathsHalf: res ? pick('bathsHalf') : undefined,
    sqft: res ? pick('sqft') : pick('spaceSf'), yearBuilt: res ? pick('yearBuilt') : undefined, sellerPriceExpectation: pick('askingRent'),
  });
  if (!res) delete body.schools;
  return present(body);
}
