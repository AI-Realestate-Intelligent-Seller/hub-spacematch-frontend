import { Suspense, useEffect } from 'react';
import { ArrowLeft, CircleCheck, LogOut, X } from 'lucide-react';
import { useSession } from '@/auth/session';
import { useMyHeadshot } from '@/lib/myHeadshot';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { groupFor, mayOpenPath, navGroupsFor } from '../../navigation';
import { routes } from '../../routes';
import { checkSession } from '../../store/authSlice';
import { closeModal, dismissNotice } from '../../store/modalSlice';
import { initials, roleLabels } from '../../utils/users';
import Brand from '../common/Brand';
import LoadingState, { Spinner } from '../common/LoadingState';
import UserActionModal from '../users/UserActionModal';

export default function AuthenticatedLayout() {
  const { status, user, error } = useSelector((state) => state.auth);
  const { signOut, isSigningOut } = useSession(); // the Hub session: signing out here signs out of the Hub
  const headshot = useMyHeadshot(status === 'authenticated' ? user?.id : undefined);
  const notice = useSelector((state) => state.modal.notice);
  const dispatch = useDispatch();
  const location = useLocation();
  const groups = navGroupsFor(user);
  const group = groupFor(groups, location.pathname);

  useEffect(() => {
    if (status !== 'authenticated') return;
    const refreshSession = () => { void dispatch(checkSession()); };
    window.addEventListener('focus', refreshSession);
    return () => window.removeEventListener('focus', refreshSession);
  }, [dispatch, status]);

  useEffect(() => () => { dispatch(closeModal()); }, [dispatch, location.pathname]);

  if (status === 'checking') {
    return <main className="session-loading"><LoadingState label="Checking your session…" /></main>;
  }
  if (status === 'signedOut') {
    return <Navigate to="/login" state={{ from: { pathname: location.pathname, search: location.search } }} replace />;
  }
  if (status !== 'authenticated') {
    const denied = status === 'denied';
    return (
      <main className="session-loading">
        <div className="panel" style={{ width: 'min(100%, 440px)' }}>
          <div className="request-state" role="alert">
            <h1>{denied ? 'No access to the admin panel' : 'The admin panel could not load'}</h1>
            <p className="muted">{denied ? 'Your role can’t open the admin panel. Ask an admin if you need it.' : error}</p>
            {denied
              ? <Link className="button" to="/home"><ArrowLeft size={16} aria-hidden="true" /> Back to the Hub</Link>
              : <button type="button" onClick={() => dispatch(checkSession())}>Try again</button>}
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <aside className="sidebar">
        <Brand />
        <nav aria-label="Admin navigation">
          {groups.map((navGroup) => (
            <Link key={navGroup.label} to={navGroup.items[0].to}
              className={navGroup.label === group?.label ? 'active' : undefined} aria-current={navGroup.label === group?.label ? 'page' : undefined}>
              <navGroup.Icon size={18} aria-hidden="true" /> {navGroup.label}
              {navGroup.items.length > 1 && <span className="nav-count">{navGroup.items.length}</span>}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="identity">
            {headshot.url
              ? <img className="avatar" src={headshot.url} alt="" onError={headshot.failed} />
              : <span className="avatar" aria-hidden="true">{initials(user.name)}</span>}
            <div><strong>{user.name}</strong><span>{roleLabels[user.role] ?? user.role}</span></div>
          </div>
          <div className="page-actions">
            <Link className="button" to="/home" aria-label="Back to the Hub"><ArrowLeft size={16} aria-hidden="true" /> <span className="button-label">Back to the Hub</span></Link>
            <button type="button" disabled={isSigningOut} onClick={() => void signOut()} aria-label={isSigningOut ? 'Signing out' : 'Sign out'}>
              {isSigningOut ? <Spinner /> : <LogOut size={16} aria-hidden="true" />}
              <span className="button-label">{isSigningOut ? 'Signing out…' : 'Sign out'}</span>
            </button>
          </div>
        </header>
        <main id="main-content" className="content" tabIndex={-1}>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="notice-region" role="status">
            {notice && <div className="notice">
              <CircleCheck size={20} aria-hidden="true" />
              <span>{notice}</span>
              <button type="button" aria-label="Dismiss notification" onClick={() => dispatch(dismissNotice())}>
                <X size={16} aria-hidden="true" />
              </button>
            </div>}
          </div>
          {group?.items.length > 1 && (
            <nav className="subtabs" aria-label={group.label + ' pages'}>
              {group.items.map(({ to, label, Icon }) => (
                <NavLink key={to} to={to}><Icon size={16} aria-hidden="true" /> {label}</NavLink>
              ))}
            </nav>
          )}
          <Suspense fallback={<LoadingState label="Loading page…" variant="table" />}>
            {mayOpenPath(user, location.pathname) ? <Outlet /> : (
              <div className="panel request-state">
                <h1>You can’t open this page</h1>
                <p className="muted">Your role doesn’t have this permission. Ask an admin if you need it.</p>
              </div>
            )}
          </Suspense>
        </main>
      </div>
      <UserActionModal />

    </div>
  );
}
