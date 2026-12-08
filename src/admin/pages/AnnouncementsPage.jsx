import { Megaphone, Pin, PinOff, Trash2 } from 'lucide-react';
import { useDispatch } from 'react-redux';
import ActionMenu from '../components/common/ActionMenu';
import ManagementDialog from '../components/common/ManagementDialog';
import ManagementList from '../components/common/ManagementList';
import { useGetAnnouncementsQuery } from '../services/adminApi';
import { managementRequests } from '../services/apiRequests';
import { openModal } from '../store/modalSlice';
import { webLink } from '../utils/links';
import { formatLastSignIn } from '../utils/users';

const scope = 'announcements';
const actions = {
  publish: {
    title: 'Publish an announcement',
    label: 'Publish',
    describe: () => 'The announcement will appear in the Hub news feed.',
    success: 'Announcement published.',
    fields: () => (
      <>
        <label>Headline<input autoFocus name="title" maxLength={140} /></label>
        <label>Message<textarea name="body" rows={5} maxLength={4000} required /></label>
        <label>Link<input name="link" type="url" placeholder="https://" /></label>
        <label className="check-label"><input name="pinned" type="checkbox" /> Pin to the top</label>
        <label className="check-label"><input name="notify" type="checkbox" /> Send a push notification</label>
      </>
    ),
    request: (_target, form) => ({
      url: managementRequests.announcements,
      method: 'POST',
      data: {
        title: form.get('title').trim() || null,
        body: form.get('body').trim(),
        link: form.get('link').trim() || null,
        pinned: form.has('pinned'),
        notify: form.has('notify'),
      },
    }),
  },
  pin: {
    title: 'Pin announcement?',
    label: 'Pin announcement',
    describe: ({ name }) => '“' + name + '” will appear at the top of the Hub news feed.',
    success: 'Announcement pinned.',
    request: ({ id }) => ({ url: managementRequests.announcementPin(id), method: 'PATCH', data: { pinned: true } }),
  },
  unpin: {
    title: 'Unpin announcement?',
    label: 'Unpin announcement',
    describe: ({ name }) => '“' + name + '” will return to its chronological position in the news feed.',
    success: 'Announcement unpinned.',
    request: ({ id }) => ({ url: managementRequests.announcementPin(id), method: 'PATCH', data: { pinned: false } }),
  },
  remove: {
    title: 'Delete announcement?',
    label: 'Delete announcement',
    danger: true,
    describe: ({ name }) => '“' + name + '” will be removed from the Hub news feed.',
    success: 'Announcement deleted.',
    request: ({ id }) => ({ url: managementRequests.announcement(id), method: 'DELETE' }),
  },
};

export default function AnnouncementsPage() {
  const dispatch = useDispatch();
  const query = useGetAnnouncementsQuery();

  function open(action, row) {
    dispatch(openModal({ scope, action, id: row?.id, name: row?.title || 'Announcement' }));
  }

  return (
    <>
      <ManagementList title="Announcements" description="Publish team news and manage pinned posts." label="announcements" query={query}
        primaryAction={query.data?.canPost && <button className="primary" type="button" onClick={() => open('publish')}><Megaphone size={17} /> New announcement</button>}>
        {({ rows, canPost }) => rows.length ? (
          <ul className="management-items">
            {rows.map((row) => (
              <li key={row.id} className="management-item">
                <div>
                  <h2>{row.title || 'Announcement'} {row.pinned && <span className="status active">Pinned</span>}</h2>
                  <p className="muted">{row.authorName} · {formatLastSignIn(row.createdAt)}</p>
                  <p className="item-body">{row.body}</p>
                  {webLink(row.link) && <a href={webLink(row.link)} target="_blank" rel="noreferrer">Open announcement link</a>}
                </div>
                <ActionMenu label={'Actions for ' + (row.title || row.authorName + ' announcement')}>
                  {(close) => (
                    <>
                      {canPost && <button type="button" onClick={() => { close(); open(row.pinned ? 'unpin' : 'pin', row); }}>
                        {row.pinned ? <PinOff size={16} /> : <Pin size={16} />}{row.pinned ? 'Unpin' : 'Pin'}
                      </button>}
                      <button type="button" className="danger-text" onClick={() => { close(); open('remove', row); }}>
                        <Trash2 size={16} /> Delete
                      </button>
                    </>
                  )}
                </ActionMenu>
              </li>
            ))}
          </ul>
        ) : <p className="request-state">No announcements yet.</p>}
      </ManagementList>
      <ManagementDialog scope={scope} tag="Announcements" actions={actions} />
    </>
  );
}
