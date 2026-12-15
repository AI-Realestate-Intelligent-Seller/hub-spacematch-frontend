import { ArrowRight, Building2, ClipboardCheck, Headset, Inbox, LifeBuoy, RefreshCw, UsersRound } from 'lucide-react';
import { Link } from 'react-router';
import { AccountChart, ActivityChart, DashboardPanel, ListingChart, MetricCard, WorkQueue } from '../components/overview/DashboardWidgets';
import { Spinner } from '../components/common/LoadingState';
import { routes } from '../routes';
import {
  useGetAdoptionQuery, useGetCmaRequestsQuery, useGetDeskQuery, useGetFormsInboxQuery,
  useGetHelpRequestsQuery, useGetListingsQuery, useGetUsersQuery,
} from '../services/adminApi';
import { roleLabels } from '../utils/users';

const listingColors = {
  Active: '#9c7434', Preparing: '#d0ac72', 'Coming soon': '#bc9460',
  'Under contract': '#547269', Closed: '#7a8063', Withdrawn: '#aca495',
};
const roleColors = { admin: '#9c7434', ops: '#547269', agent: '#d0ac72', broker: '#3f5f8a', guest: '#8c8273' };
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function breakdown(items, key, labels, colors) {
  const counts = new Map();
  for (const item of items) counts.set(item[key], (counts.get(item[key]) || 0) + 1);
  return [...new Set([...Object.keys(labels), ...counts.keys()])].map((value) => ({
    label: labels[value] ?? value,
    value: counts.get(value) || 0,
    color: colors[value] ?? '#9a9286',
  }));
}

export default function OverviewPage() {
  const users = useGetUsersQuery();
  const listings = useGetListingsQuery();
  const activity = useGetAdoptionQuery();
  const forms = useGetFormsInboxQuery('new');
  const cma = useGetCmaRequestsQuery();
  const desk = useGetDeskQuery();
  const help = useGetHelpRequestsQuery();
  const queries = [users, listings, activity, forms, cma, desk, help];
  const fetching = queries.some(({ isFetching }) => isFetching);
  const hasErrors = queries.some(({ isError }) => isError);
  const lastUpdated = Math.max(0, ...queries.map(({ fulfilledTimeStamp }) => fulfilledTimeStamp || 0));

  const activeAccounts = users.data?.items.filter(({ status }) => status === 'active');
  const activeListings = listings.data?.items.filter(({ status }) => status === 'Active');
  const approvals = cma.data?.items.filter(({ status }) => status === 'approval').length;
  const newForms = forms.data?.counts?.new ?? forms.data?.rows.length;

  const queue = [
    { label: 'New form responses', description: 'Unreviewed submissions', value: newForms, to: routes.forms, Icon: Inbox, query: forms },
    { label: 'CMA approvals', description: 'Requests awaiting a decision', value: approvals, to: routes.cma, Icon: ClipboardCheck, query: cma },
    { label: 'Lead Desk follow-up', description: 'Leads to vet or reassign', value: desk.data?.rows.filter(({ stage }) => ['to_vet', 'needs_agent'].includes(stage)).length, to: routes.desk, Icon: Headset, query: desk },
    { label: 'Open help requests', description: 'New, in progress, or waiting', value: help.data?.toMe.filter(({ status }) => status !== 'done').length, to: routes.help, Icon: LifeBuoy, query: help },
  ];

  function refresh() {
    void Promise.allSettled(queries.map(({ refetch }) => refetch()));
  }

  return (
    <div className="dashboard">
      <header className="dashboard-hero">
        <div>
          <h1>Overview</h1>
          <p>Team activity, listing performance, and work that needs attention.</p>
          <p className="dashboard-freshness" role="status">
            {fetching ? 'Refreshing dashboard…' : lastUpdated ? 'Latest data refreshed ' + dateTime.format(lastUpdated) : 'Waiting for dashboard data'}
          </p>
        </div>
        <button type="button" onClick={refresh} disabled={fetching}>
          {fetching ? <Spinner /> : <RefreshCw size={16} aria-hidden="true" />}
          Refresh dashboard
        </button>
      </header>

      {hasErrors && !fetching && <p className="refresh-error" role="alert">Some dashboard data is unavailable. Refresh to try again.</p>}

      <section className="dashboard-metrics" aria-label="Key metrics">
        <MetricCard label="Active accounts" value={activeAccounts?.length} detail={users.data?.items.length + ' total accounts'}
          to={routes.users} Icon={UsersRound} tone="gold" query={users} />
        <MetricCard label="Active listings" value={activeListings?.length} detail={listings.data?.items.length + ' total listings'}
          to={routes.listings} Icon={Building2} tone="green" query={listings} />
        <MetricCard label="New form responses" value={newForms} detail="Awaiting review"
          to={routes.forms} Icon={Inbox} tone="slate" query={forms} />
        <MetricCard label="CMA approvals" value={approvals} detail="Awaiting a decision"
          to={routes.cma} Icon={ClipboardCheck} tone="rust" query={cma} />
      </section>

      <div className="dashboard-grid">
        <DashboardPanel title="Weekly Hub activity" subtitle="Agents who opened the Hub or took action by week" link={routes.adoption} linkLabel="Adoption" query={activity}>
          <ActivityChart weeks={activity.data?.trend ?? []} />
        </DashboardPanel>
        <DashboardPanel title="Needs attention" subtitle="Open work across the workspace">
          <WorkQueue items={queue} />
        </DashboardPanel>
        <DashboardPanel title="Listing pipeline" subtitle="Current listings by status" link={routes.listings} linkLabel="Listings" query={listings}>
          <ListingChart rows={breakdown(listings.data?.items ?? [], 'status', Object.fromEntries(Object.keys(listingColors).map((status) => [status, status])), listingColors)} />
        </DashboardPanel>
        <DashboardPanel title="Account access" subtitle="Active Hub accounts by role" link={routes.users} linkLabel="Users" query={users}>
          <AccountChart rows={breakdown(activeAccounts ?? [], 'role', roleLabels, roleColors)} />
        </DashboardPanel>
      </div>
      <nav className="panel dashboard-links" aria-label="More admin tools">
        <strong>More admin tools</strong>
        {[['Ad Orders', routes.adOrders], ['New Leads', routes.newLeads], ['Feedback', routes.feedback], ['Settings', routes.settings]].map(([label, path]) => (
          <Link key={path} to={path}>{label}<ArrowRight size={14} aria-hidden="true" /></Link>
        ))}
      </nav>
    </div>
  );
}
