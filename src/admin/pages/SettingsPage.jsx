import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Globe, Plus, Trash2 } from 'lucide-react';
import LoadingState, { Spinner } from '../components/common/LoadingState';
import RequestState from '../components/common/RequestState';
import ReadAloudVoiceSettings from '../components/ReadAloudVoiceSettings';
import SlackSettings from '../components/SlackSettings';
import { useGetLoginDomainsQuery, useUpdateLoginDomainsMutation } from '../services/adminApi';

const domainPattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const normalize = (value) => value.trim().replace(/^@+/, '').trim().toLowerCase();

function DomainSettings({ saved }) {
  const [draft, setDraft] = useState(null);
  const [value, setValue] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [update, { isLoading }] = useUpdateLoginDomainsMutation();
  const domains = draft ?? saved;

  function append() {
    const domain = normalize(value);
    if (!domainPattern.test(domain) || domain.length > 253) {
      setError('Enter a valid email domain, such as example.com.');
      return null;
    }
    if (domains.includes(domain)) {
      setError('@' + domain + ' is already on the list.');
      return null;
    }
    if (domains.length >= 100) {
      setError('You can save up to 100 domains.');
      return null;
    }
    return [...domains, domain];
  }

  function add(event) {
    event.preventDefault();
    setMessage('');
    const next = append();
    if (!next) return;
    setDraft(next);
    setValue('');
    setError('');
  }

  async function save() {
    setMessage('');
    const next = value.trim() ? append() : domains;
    if (!next) return;
    setError('');
    const result = await update(next);
    if (result.error) {
      setError(result.error.message || 'Couldn’t save the login domains.');
      return;
    }
    setDraft(null);
    setValue('');
    setMessage('Login domains saved.');
  }

  return (
    <>
      <ul className="domain-list" aria-label="Allowed login domains">
        {domains.map((domain) => (
          <li key={domain}>
            <span><span aria-hidden="true">@</span>{domain}</span>
            <button type="button" aria-label={'Remove @' + domain} disabled={isLoading || domains.length === 1}
              onClick={() => {
                setDraft(domains.filter((item) => item !== domain));
                setMessage('');
                setError('');
              }}>
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <form className="domain-form" onSubmit={add}>
        <label htmlFor="login-domain">Add a domain</label>
        <div className="domain-entry">
          <div className="domain-field">
            <span aria-hidden="true">@</span>
            <input id="login-domain" type="text" inputMode="url" autoCapitalize="none" spellCheck={false}
              maxLength={254} placeholder="example.com" value={value} disabled={isLoading}
              onChange={(event) => { setValue(event.target.value); setError(''); setMessage(''); }} />
          </div>
          <button type="submit" disabled={isLoading || !value.trim()}><Plus size={16} aria-hidden="true" /> Add domain</button>
        </div>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="page-actions">
        <button className="primary" type="button" disabled={isLoading || (!value.trim() && domains.join(',') === saved.join(','))} onClick={save}>
          {isLoading && <Spinner />}{isLoading ? 'Saving…' : 'Save changes'}
        </button>
        <span className="domain-message" role="status">{message}</span>
      </div>
    </>
  );
}

export default function SettingsPage() {
  const isAdmin = useSelector((state) => state.auth.user.role === 'admin');
  const { data, error, isFetching, refetch } = useGetLoginDomainsQuery();

  return (
    <>
      <header className="page-header">
        <div><h1>Settings</h1><p className="muted">Manage workspace settings.</p></div>
      </header>
      <section className="panel settings-panel" aria-labelledby="login-domains-heading">
        <div className="settings-heading">
          <div className="icon-tile"><Globe size={22} aria-hidden="true" /></div>
          <div>
            <h2 id="login-domains-heading">Allowed login domains</h2>
            <p className="muted">Control which email domains can start new Hub sessions. Administrators retain access to manage this setting.</p>
          </div>
        </div>
        {data ? <DomainSettings saved={data.domains} /> : (
          error && !isFetching ? <RequestState error={error} onRetry={refetch} />
            : <LoadingState label="Loading login domains…" />
        )}
      </section>
      {isAdmin && <ReadAloudVoiceSettings />}
      {isAdmin && <SlackSettings />}
    </>
  );
}
