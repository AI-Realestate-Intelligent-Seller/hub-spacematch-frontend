import { deskRequests } from '../../services/deskRequests';

export const stages = {
  to_vet: 'To vet', booked: 'Waiting for agent', accepted: 'Accepted',
  needs_agent: 'Needs a new agent', done: 'Done', closed: 'Closed',
};

const types = { seller: 'Seller', buyer: 'Buyer', both: 'Sell + buy', renter: 'Renter', landlord: 'Landlord' };
const ratings = { hot: 'Hot', warm: 'Warm', nurture: 'Nurture' };
const outcomes = { met: 'Met, following up', signed: 'Signed', rescheduled: 'Rescheduled', no_show: 'No-show', not_fit: 'Not a fit' };
const meetingKinds = { listing: 'Listing appointment', phone: 'Phone call', video: 'Video call', office: 'Office meeting', showing: 'Showing' };
const vetting = {
  address: 'Property address', propertyType: 'Property type', bedsBaths: 'Beds and baths', condition: 'Condition',
  occupancy: 'Occupancy', priceInMind: 'Price in mind', whySelling: 'Why selling or renting out',
  listedNow: 'Listed with another agent?', areas: 'Areas of interest', budget: 'Budget', mustHaves: 'Must-haves',
  financing: 'Financing', lender: 'Lender', mustSellFirst: 'Needs to sell first?', timeline: 'Timeline', otherAgent: 'Working with another agent?',
};
const days = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };
const chicago = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});
export const appointmentDate = (time) => chicago.format(time).replace(' ', 'T');

function chicagoTime(value) {
  const local = Date.parse(value + 'Z');
  const matches = [5, 6].map((offset) => local + offset * 3_600_000)
    .filter((time) => Number.isFinite(time) && appointmentDate(time) === value);
  if (matches.length !== 1) throw new Error('Choose a Chicago time outside the daylight saving clock change.');
  return matches[0];
}

const text = (form, key) => String(form.get(key) ?? '').trim();
const options = (values) => Object.entries(values).map(([key, label]) => <option key={key} value={key}>{label}</option>);
const post = (url, data) => ({ url, data, method: 'POST' });
const displayHour = (minutes) => minutes == null ? '' : String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
const minutes = (value) => {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
};

function leadFields({ lead = {} }) {
  return (
    <>
      <label>Name<input autoFocus name="name" defaultValue={lead.name} maxLength={120} required /></label>
      <label>Source<input name="source" defaultValue={lead.source || 'Office call'} maxLength={80} required /></label>
      <label>Lead type<select name="leadType" defaultValue={lead.leadType || 'seller'}>{options(types)}</select></label>
      <label>Phone<input name="phone" type="tel" defaultValue={lead.phone} maxLength={40} /></label>
      <label>Email<input name="email" type="email" defaultValue={lead.email} /></label>
      <label>Language<input name="language" defaultValue={lead.language} maxLength={40} /></label>
      <label>Priority<select name="rating" defaultValue={lead.rating || ''}><option value="">Unrated</option>{options(ratings)}</select></label>
      <label>Notes<textarea name="notes" defaultValue={lead.notes} rows={3} maxLength={3000} /></label>
      <label>Original message<textarea name="rawText" defaultValue={lead.rawText} rows={3} maxLength={3000} /></label>
      <details><summary>Vetting details</summary>
        <div className="management-stack">
          {Object.entries(vetting).map(([key, label]) => key === 'listedNow' ? (
            <label key={key}>{label}<select name={key} defaultValue={lead.details?.[key] || ''}>
              {options({ '': 'Unknown', No: 'No', "Yes (stop, don't solicit)": 'Yes', 'Expired / withdrawn': 'Expired / withdrawn',
                ...(lead.details?.[key] ? { [lead.details[key]]: lead.details[key] } : {}) })}
            </select></label>
          ) : <label key={key}>{label}<input name={key} defaultValue={lead.details?.[key]} maxLength={600} /></label>)}
        </div>
      </details>
    </>
  );
}

function saveLead({ lead }, form) {
  const data = Object.fromEntries(['name', 'source', 'leadType', 'phone', 'email', 'language', 'rating', 'notes', 'rawText'].map((key) => [key, text(form, key)]));
  data.details = Object.fromEntries(Object.entries({ ...lead?.details, ...Object.fromEntries(Object.keys(vetting).map((key) => [key, text(form, key)])) }).filter(([, value]) => value));
  return { url: lead ? deskRequests.lead(lead.id) : deskRequests.leads, method: lead ? 'PATCH' : 'POST', data };
}

function stateAction(action, title, label, description, success, reason = false, danger = false) {
  return {
    title, label, success, danger,
    describe: ({ lead }) => description + ' ' + lead.name + '.',
    fields: reason ? () => <label>Reason<textarea name="reason" rows={3} maxLength={300} /></label> : undefined,
    request: ({ lead }, form) => post(deskRequests.state(lead.id), { action, reason: text(form, 'reason') || undefined }),
  };
}

export const deskActions = {
  add: { title: 'Add lead', label: 'Add lead', success: 'Lead added.', describe: () => 'Add a lead to the vetting queue.', fields: leadFields, request: saveLead },
  edit: { title: 'Edit lead', label: 'Save lead', success: 'Lead updated.', describe: ({ lead }) => 'Update details for ' + lead.name + '.', fields: leadFields, request: saveLead },
  book: {
    title: 'Book appointment', label: 'Book appointment', success: 'Appointment booked.',
    describe: ({ lead }) => 'Choose an agent and appointment time for ' + lead.name + '. Times use Chicago time.',
    fields: ({ lead, agents }) => (
      <>
        <label>Agent<select autoFocus required name="agentEmail" defaultValue={lead.agentEmail || ''}>
          <option value="">Select an agent</option>
          {agents.filter((agent) => agent.active).map((agent) => (
            <option key={agent.email} value={agent.email}>{agent.name} · {agent.booked30 || 0} bookings in 30 days</option>
          ))}
        </select></label>
        <label>Chicago date and time<input name="apptStart" type="datetime-local" required defaultValue={lead.apptStart ? appointmentDate(lead.apptStart) : ''} /></label>
        <label>Duration in minutes<input name="apptMinutes" type="number" min={15} max={240} required defaultValue={lead.apptMinutes || 60} /></label>
        <label>Meeting type<select name="apptKind" defaultValue={lead.apptKind || 'listing'}>{options(meetingKinds)}</select></label>
        <label>Location or meeting notes<input name="apptLocation" defaultValue={lead.apptLocation} maxLength={300} /></label>
      </>
    ),
    request: ({ lead }, form) => post(deskRequests.booking(lead.id), {
      agentEmail: text(form, 'agentEmail'), apptStart: chicagoTime(text(form, 'apptStart')), apptMinutes: Number(form.get('apptMinutes')),
      apptKind: text(form, 'apptKind'), apptLocation: text(form, 'apptLocation'),
    }),
  },
  outcome: {
    title: 'Log outcome', label: 'Save outcome', success: 'Appointment outcome recorded.',
    describe: ({ lead }) => 'Record the result of the appointment with ' + lead.name + '.',
    fields: () => <><label>Outcome<select name="outcome">{options(outcomes)}</select></label><label>Note<textarea name="note" maxLength={1000} rows={3} /></label></>,
    request: ({ lead }, form) => post(deskRequests.outcome(lead.id), { outcome: text(form, 'outcome'), note: text(form, 'note') }),
  },
  cancel: stateAction('cancel', 'Cancel booking?', 'Cancel booking', 'Cancel the appointment and return this lead to vetting for', 'Booking cancelled.', true, true),
  close: stateAction('close', 'Close lead?', 'Close lead', 'Close the lead for', 'Lead closed.', true),
  reopen: stateAction('reopen', 'Reopen lead?', 'Reopen lead', 'Return to the vetting queue for', 'Lead reopened.'),
  remove: stateAction('remove', 'Delete lead?', 'Delete lead', 'Permanently delete the lead for', 'Lead deleted.', false, true),
  agent: {
    title: 'Edit agent availability', label: 'Save availability', success: 'Agent availability updated.',
    describe: ({ agent }) => 'Manage Chicago office hours and booking preferences for ' + agent.name + '. Leave both times blank for an unavailable day.',
    fields: ({ agent }) => (
      <>
        <label className="check-label"><input type="checkbox" name="active" defaultChecked={agent.active} /> Accepting appointments</label>
        <label>Languages, comma separated<input name="languages" defaultValue={agent.languages?.join(', ')} /></label>
        <label>Service areas<textarea name="areas" maxLength={500} defaultValue={agent.areas} /></label>
        {Object.entries(days).map(([key, label]) => (
          <div className="page-actions" key={key}>
            <label>{label} opens<input name={key + '-start'} type="time" defaultValue={displayHour(agent.hours?.[key]?.[0])} /></label>
            <label>{label} closes<input name={key + '-end'} type="time" defaultValue={agent.hours?.[key]?.[1] === 1440 ? '00:00' : displayHour(agent.hours?.[key]?.[1])} /></label>
          </div>
        ))}
      </>
    ),
    request: ({ agent }, form) => {
      const hours = Object.fromEntries(Object.entries(days).map(([key, label]) => {
        const start = text(form, key + '-start');
        const end = text(form, key + '-end');
        if (!start && !end) return [key, null];
        const stop = end === '00:00' ? 1440 : minutes(end);
        if (!start || !end || minutes(start) >= stop) throw new Error('Enter valid opening and closing times for ' + label + '.');
        return [key, [minutes(start), stop]];
      }));
      const languages = text(form, 'languages').split(',').map((value) => value.trim()).filter(Boolean);
      return { url: deskRequests.agent(agent.email), method: 'PUT', data: { hours, languages, areas: text(form, 'areas'), active: form.has('active') } };
    },
  },
};
