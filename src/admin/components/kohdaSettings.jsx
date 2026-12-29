// Admin › Kohda › Settings: limits and tools of the Hub's chat, in the usual dialog. Kohda's own workspace settings
// always hold too: what's off there can't be switched on here. API: /kohda-connect/chat-settings.
const LIMITS = [
  ['messagesPerDay', 'Messages per day', 'Questions one person can ask in 24 hours.'],
  ['messagesPerChat', 'Messages per chat', 'After this many, they start a new chat. Long chats cost more per question.'],
];
const TOOLS = [
  ['webSearch', 'Web search', 'Look up current outside information, like interest rates or local news.'],
  ['webFetch', 'Reading web pages', 'Open a link someone pastes, or a page its search found.'],
  ['sandbox', 'Running code', 'Do math, and make charts and files like Excel or PDF.'],
  ['voice', 'Voice', 'Write out what people say, and read answers aloud.'],
  ['images', 'Images', 'Make and edit images. Each one asks for Confirm.'],
];

export const settingsAction = {
  title: 'Kohda settings', label: 'Save settings', success: 'Kohda settings saved.', wide: true,
  describe: () => 'For everyone who uses Kohda in the Hub, from their next question.',
  fields: ({ settings, workspace }) => (
    <div className="management-stack">
      <section className="form-section">
        <div className="form-grid settings-fields">
          {LIMITS.map(([name, label, hint]) => (
            <label key={name} className="span-2">{label}
              <input name={name} type="number" inputMode="numeric" min="1" max="10000" step="1" placeholder="No limit" defaultValue={settings[name] ?? ''} />
              <span className="field-hint">{hint}{workspace[name] ? ` Never more than ${workspace[name]}.` : ''}</span>
            </label>
          ))}
        </div>
      </section>
      <section className="form-section kohda-audience">
        {TOOLS.map(([name, label, hint]) => (
          <label key={name} className="check-label">
            <input type="checkbox" name={name} defaultChecked={settings[name] && workspace[name]} disabled={!workspace[name]} />
            <span>{label}<span className="field-hint">{workspace[name] ? hint : 'Switched off for the whole Kohda workspace.'}</span></span>
          </label>
        ))}
      </section>
    </div>
  ),
  request: ({ settings, workspace }, form) => ({
    url: '/kohda-connect/chat-settings', method: 'PUT', data: {
      ...Object.fromEntries(LIMITS.map(([name]) => [name, form.get(name) ? Number(form.get(name)) : null])),
      // One that's off for the workspace keeps the choice made here.
      ...Object.fromEntries(TOOLS.map(([name]) => [name, workspace[name] ? form.has(name) : settings[name]])),
    },
  }),
};
