import PaginatedTable from '../components/common/PaginatedTable';
import { FolderPlus, ImagePlus, Pencil, UserMinus, UserPlus, UserRoundCheck } from 'lucide-react';
import { useDispatch } from 'react-redux';
import ActionMenu from '../components/common/ActionMenu';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetRosterQuery } from '../services/adminApi';
import { managementRequests } from '../services/apiRequests';
import { openModal } from '../store/modalSlice';
import { webLink } from '../utils/links';
import { formatLastSignIn, initials, roleLabels } from '../utils/users';
import { linkResult } from '../components/common/linkResult';

const scope = 'roster';

function profileFields({ member }, isNew) {
  return (
    <>
      {isNew && <label>Company email<input autoFocus name="email" type="email" required maxLength={254} /></label>}
      <label>First and last name<input autoFocus={!isNew} name="name" defaultValue={member?.name} required maxLength={60} /></label>
      <label>Cell phone<input name="phone" type="tel" defaultValue={member?.phone} required maxLength={30} /></label>
      <label>Title<input name="title" defaultValue={member?.title} maxLength={80} /></label>
      <label>License number<input name="lic" defaultValue={member?.lic} maxLength={40} /></label>
      <label>MRED agent ID<input name="mredId" defaultValue={member?.mredId} maxLength={40} pattern="[A-Za-z0-9 \-]*" title="Letters and digits only" /></label>
      <label>Bio<textarea name="bio" defaultValue={member?.bio} maxLength={1500} rows={4} /></label>
    </>
  );
}

function profileRequest({ member }, form, isNew) {
  return {
    url: managementRequests.roster, method: 'POST',
    data: {
      email: isNew ? form.get('email').trim().toLowerCase() : member.email,
      name: form.get('name').trim(), phone: form.get('phone').trim(), title: form.get('title').trim(),
      lic: form.get('lic').trim(), mredId: form.get('mredId').trim(), bio: form.get('bio').trim(), isNew,
    },
  };
}

// Edits return invited: false (no email): no result dialog then.
const accountResult = (kind) => (response, target) => response.invited === false ? null
  : linkResult({ ...response, email: response.email ?? target?.member?.email ?? 'them' }, kind);

const actions = {
  add: {
    title: 'Add a team member', label: 'Add member', success: 'Team member added.',
    describe: () => 'Create a roster profile and Drive video folder, and email them an invite link to choose their password.',
    fields: (target) => profileFields(target, true),
    request: (target, form) => profileRequest(target, form, true),
    result: accountResult('Invite'),
  },
  edit: {
    title: 'Edit team member', label: 'Save profile', success: 'Profile updated.',
    describe: ({ member }) => 'Update the roster profile for ' + member.email + '.',
    fields: (target) => profileFields(target, false),
    request: (target, form) => profileRequest(target, form, false),
  },
  photo: {
    title: 'Upload headshot', label: 'Save headshot', success: 'Headshot updated.',
    describe: ({ member }) => 'Choose a square JPEG up to 3 MB for ' + member.name + '.',
    fields: () => <label>JPEG headshot<input autoFocus name="photo" type="file" accept="image/jpeg,.jpg,.jpeg" required /></label>,
    request: ({ member }, form) => ({
      url: managementRequests.rosterPhoto(member.email), method: 'PUT', data: form.get('photo'),
      headers: { 'Content-Type': 'image/jpeg' },
    }),
  },
  folder: {
    title: 'Set up Drive folder', label: 'Set up folder', success: 'Drive folder is ready.',
    describe: ({ member }) => 'Create or reconnect the video folder for ' + member.name + '.',
    request: ({ member }) => ({ url: managementRequests.rosterFolder(member.email), method: 'POST' }),
    result: ({ error }) => error ? { title: 'Drive folder unavailable', description: error } : null,
  },
  remove: {
    title: 'Remove team member?', label: 'Remove member', success: 'Team member removed.', danger: true,
    describe: ({ member }) => member.name + ' will be signed out and moved to Former members.',
    request: ({ member }) => ({ url: managementRequests.rosterRemove(member.email), method: 'POST' }),
  },
  restore: {
    title: 'Restore team member?', label: 'Restore member', success: 'Team member restored.',
    describe: ({ member }) => 'Restore access and email ' + member.name + ' a link to choose a new password.',
    request: ({ member }) => ({ url: managementRequests.rosterRestore(member.email), method: 'POST' }),
    result: accountResult('New-password'),
  },
};

export default function TeamRosterPage() {
  const dispatch = useDispatch();
  const query = useGetRosterQuery();

  function open(action, member, close) {
    close?.();
    dispatch(openModal({ scope, action, member }));
  }

  return (
    <>
      <ManagementList title="Team roster" description="Manage team profiles, headshots, access, and Drive video folders." label="the team roster" query={query}
        primaryAction={<button className="primary" type="button" onClick={() => open('add')}><UserPlus size={17} /> Add member</button>}>
        {({ agents, removed }) => (
          <>
            <h2 className="section-title">Active members</h2>
            {agents.length ? <PaginatedTable label="Active members" rows={agents}>
              {(pageRows) => <table>
                <thead><tr><th>Member</th><th>Role</th><th>Phone</th><th>Drive folder</th><th className="actions-column">Actions</th></tr></thead>
                <tbody>{pageRows.map((member) => (
                  <tr key={member.email}>
                    <th scope="row"><div className="identity">
                      {webLink(member.photo) ? <img className="avatar" src={webLink(member.photo)} alt="" loading="lazy" /> : <span className="avatar" aria-hidden="true">{initials(member.name)}</span>}
                      <div><strong>{member.name}</strong><span>{member.email}</span>{member.title && <span>{member.title}</span>}{member.mredId && <span>MRED ID {member.mredId}</span>}</div>
                    </div></th>
                    <td>{roleLabels[member.role]}</td>
                    <td>{member.phone || '—'}</td>
                    <td>{webLink(member.folderUrl) ? <a href={webLink(member.folderUrl)} target="_blank" rel="noreferrer">Open folder</a> : 'Not set up'}</td>
                    <td className="actions-column"><ActionMenu label={'Actions for ' + member.email}>{(close) => (
                      <>
                        <button type="button" onClick={() => open('edit', member, close)}><Pencil size={16} /> Edit profile</button>
                        <button type="button" onClick={() => open('photo', member, close)}><ImagePlus size={16} /> Upload headshot</button>
                        {!member.folderUrl && <button type="button" onClick={() => open('folder', member, close)}><FolderPlus size={16} /> Set up folder</button>}
                        {member.canRemove && <button className="danger-text" type="button" onClick={() => open('remove', member, close)}><UserMinus size={16} /> Remove member</button>}
                      </>
                    )}</ActionMenu></td>
                  </tr>
                ))}</tbody>
              </table>}
            </PaginatedTable> : <p className="request-state">No active roster members.</p>}
            <h2 className="section-title">Former members</h2>
            {removed.length ? <PaginatedTable label="Former members" rows={removed}>
              {(pageRows) => <table>
                <thead><tr><th>Member</th><th>Removed</th><th className="actions-column">Actions</th></tr></thead>
                <tbody>{pageRows.map((member) => (
                  <tr key={member.email}>
                    <th scope="row"><strong>{member.name}</strong><p className="muted">{member.email}</p></th>
                    <td>{member.removedAt ? formatLastSignIn(member.removedAt) : '—'}</td>
                    <td className="actions-column"><ActionMenu label={'Actions for ' + member.email}>{(close) => (
                      <button type="button" onClick={() => open('restore', member, close)}><UserRoundCheck size={16} /> Restore member</button>
                    )}</ActionMenu></td>
                  </tr>
                ))}</tbody>
              </table>}
            </PaginatedTable> : <p className="request-state">No former members.</p>}
          </>
        )}
      </ManagementList>
      <ManagementDialog scope={scope} tag={['Roster', 'Users', 'Logins']} actions={actions} />
    </>
  );
}
