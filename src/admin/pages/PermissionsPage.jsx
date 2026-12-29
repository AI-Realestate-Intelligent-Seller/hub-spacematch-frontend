import { Fragment, useState } from 'react';
import { Lock, RotateCcw } from 'lucide-react';
import LoadingState, { Spinner } from '../components/common/LoadingState';
import RequestState from '../components/common/RequestState';
import { useGetPermissionsQuery, useUpdateRolePermissionsMutation } from '../services/adminApi';
import { roleLabels } from '../utils/users';

const same = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

function PermissionTable({ data }) {
  // Unsaved choices only: role → permission ids. A role not in here shows what is saved.
  const [draft, setDraft] = useState({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [update] = useUpdateRolePermissionsMutation();
  const chosen = (role) => draft[role.role] ?? role.permissions;
  const changed = data.roles.filter((role) => !same(chosen(role), role.permissions));

  function change(role, permissions) {
    setMessage('');
    setError('');
    setDraft((current) => ({ ...current, [role.role]: permissions }));
  }

  function toggle(role, id) {
    const now = chosen(role);
    change(role, now.includes(id) ? now.filter((item) => item !== id) : [...now, id]);
  }

  async function save() {
    setSaving(true);
    setMessage('');
    setError('');
    const saved = [];
    for (const role of changed) {
      const result = await update({ role: role.role, permissions: chosen(role) });
      if (result.error) {
        setError(roleLabels[role.role] + ': ' + (result.error.message || 'Couldn’t save the permissions.'));
        break;
      }
      saved.push(role.role);
    }
    setDraft((current) => Object.fromEntries(Object.entries(current).filter(([role]) => !saved.includes(role))));
    if (saved.length) setMessage('Saved: ' + saved.map((role) => roleLabels[role]).join(', ') + '.');
    setSaving(false);
  }

  return (
    <>
      <div className="table-scroll permission-scroll" role="region" aria-label="Role permissions" tabIndex={0}>
        <table className="data-table permission-table" aria-label="Role permissions">
          <thead>
            <tr>
              <th scope="col">Permission</th>
              {data.roles.map((role) => (
                <th key={role.role} scope="col">
                  {roleLabels[role.role] ?? role.role}
                  {role.locked
                    ? <span className="permission-note"><Lock size={12} aria-hidden="true" /> Always everything</span>
                    : <span className="permission-note">{chosen(role).length} on</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.groups.map((group) => (
              <Fragment key={group.label}>
                <tr className="permission-group"><th scope="colgroup" colSpan={data.roles.length + 1}>{group.label}</th></tr>
                {group.permissions.map((permission) => (
                  <tr key={permission.id}>
                    <th scope="row">{permission.label}<span className="cell-sub">{permission.description}</span></th>
                    {data.roles.map((role) => (
                      <td key={role.role}>
                        <input type="checkbox" checked={role.locked || chosen(role).includes(permission.id)} disabled={role.locked || saving}
                          aria-label={(roleLabels[role.role] ?? role.role) + ': ' + permission.label} onChange={() => toggle(role, permission.id)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
            <tr>
              <th scope="row">Back to the standard permissions<span className="cell-sub">Nothing changes until you save</span></th>
              {data.roles.map((role) => (
                <td key={role.role}>
                  {!role.locked && <button type="button" disabled={saving || same(chosen(role), role.defaults)} onClick={() => change(role, role.defaults)}
                    aria-label={'Reset ' + roleLabels[role.role] + ' to the standard permissions'}><RotateCcw size={14} aria-hidden="true" /> Reset</button>}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="permission-footer">
        {error && <p className="error" role="alert">{error}</p>}
        <div className="page-actions">
          <button className="primary" type="button" disabled={saving || !changed.length} onClick={save}>
            {saving && <Spinner />}{saving ? 'Saving…' : 'Save changes'}
          </button>
          {changed.length > 0 && <button type="button" disabled={saving} onClick={() => { setDraft({}); setError(''); }}>Discard</button>}
          <span role="status">{message || (changed.length ? 'Unsaved: ' + changed.map((role) => roleLabels[role.role]).join(', ') : '')}</span>
        </div>
        <p className="muted">Only admins can ever do these: {data.adminOnly.join(' · ')}.</p>
      </div>
    </>
  );
}

export default function PermissionsPage() {
  const { data, error, isFetching, refetch } = useGetPermissionsQuery();
  return (
    <>
      <header className="page-header">
        <div>
          <h1>Permissions</h1>
          <p className="muted">Choose what each role can do. People always keep access to their own work. Change someone’s role on the Users page.</p>
        </div>
      </header>
      <section className="panel" aria-label="Role permissions">
        {data ? <PermissionTable data={data} />
          : error && !isFetching ? <RequestState error={error} onRetry={refetch} />
            : <LoadingState label="Loading permissions…" variant="table" />}
      </section>
    </>
  );
}
