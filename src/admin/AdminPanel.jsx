import { lazy, useEffect } from 'react';
import { Provider } from 'react-redux';
import HelpRequestsPage from './pages/HelpRequestsPage';
import TeamRosterPage from './pages/TeamRosterPage';
import AgentLoginsPage from './pages/AgentLoginsPage';
import InvitationsPage from './pages/InvitationsPage';
import FeedbackPage from './pages/FeedbackPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import AdoptionPage from './pages/AdoptionPage';
import { Route, Routes } from 'react-router';
import AuthenticatedLayout from './components/layout/AuthenticatedLayout';
import NotFoundPage from './pages/NotFoundPage';
import OverviewPage from './pages/OverviewPage';
import SettingsPage from './pages/SettingsPage';
import UsersPage from './pages/UsersPage';
import { routes } from './routes';
import { AssistantPanel } from '../components/assistant/AssistantPanel';
import { store } from './store';
import { checkSession } from './store/authSlice';
import './styles.css';

const LeadDeskPage = lazy(() => import('./pages/LeadDeskPage'));
const NewLeadsPage = lazy(() => import('./pages/NewLeadsPage'));
const FormsInboxPage = lazy(() => import('./pages/FormsInboxPage'));
const CmaApprovalsPage = lazy(() => import('./pages/CmaApprovalsPage'));
const ListingsPage = lazy(() => import('./pages/ListingsPage'));
const AdOrdersPage = lazy(() => import('./pages/AdOrdersPage'));
const SellerListsPage = lazy(() => import('./pages/SellerListsPage'));
const ReelStudioPage = lazy(() => import('./pages/ReelStudioPage'));
const MailersPage = lazy(() => import('./pages/MailersPage'));
const CardPaymentsPage = lazy(() => import('./pages/CardPaymentsPage'));
const EmailTemplatesPage = lazy(() => import('./pages/EmailTemplatesPage'));
const VendorsPage = lazy(() => import('./pages/VendorsPage'));
const CommissionBuildingsPage = lazy(() => import('./pages/CommissionBuildingsPage'));
const GrowthScorePage = lazy(() => import('./pages/GrowthScorePage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const LearningPage = lazy(() => import('./pages/LearningPage'));
const AssistantPage = lazy(() => import('./pages/AssistantPage'));
const KnowledgePage = lazy(() => import('./pages/KnowledgePage'));
const ApiKeysPage = lazy(() => import('./pages/ApiKeysPage'));
const PermissionsPage = lazy(() => import('./pages/PermissionsPage'));
const CodingDeskPage = lazy(() => import('./pages/CodingDeskPage'));
const CodingTaskPage = lazy(() => import('./pages/CodingTaskPage'));

// Mounted by the Hub at /admin-panel/* (frontend/src/auth/authenticated/AuthenticatedAppRoutes.tsx).
// routes.js holds full paths for links; these <Route>s are relative to /admin-panel.
const at = (path) => path.slice(routes.overview.length + 1);

export default function AdminPanel() {
  useEffect(() => { void store.dispatch(checkSession()); }, []);
  return (
    <Provider store={store}>
      <div className="admin-panel">
        <Routes>
          <Route element={<AuthenticatedLayout />}>
            <Route index element={<OverviewPage />} />
            <Route path={at(routes.users)} element={<UsersPage />} />
            <Route path={at(routes.permissions)} element={<PermissionsPage />} />
            <Route path={at(routes.adoption)} element={<AdoptionPage />} />
            <Route path={at(routes.announcements)} element={<AnnouncementsPage />} />
            <Route path={at(routes.feedback)} element={<FeedbackPage />} />
            <Route path={at(routes.invitations)} element={<InvitationsPage />} />
            <Route path={at(routes.logins)} element={<AgentLoginsPage />} />
            <Route path={at(routes.team)} element={<TeamRosterPage />} />
            <Route path={at(routes.help)} element={<HelpRequestsPage />} />
            <Route path={at(routes.desk)} element={<LeadDeskPage />} />
            <Route path={at(routes.newLeads)} element={<NewLeadsPage />} />
            <Route path={at(routes.listings)} element={<ListingsPage />} />
            <Route path={at(routes.cma)} element={<CmaApprovalsPage />} />
            <Route path={at(routes.forms)} element={<FormsInboxPage />} />
            <Route path={at(routes.adOrders)} element={<AdOrdersPage />} />
            <Route path={at(routes.sellerLists)} element={<SellerListsPage />} />
            <Route path={at(routes.reelStudio)} element={<ReelStudioPage />} />
            <Route path={at(routes.mailers)} element={<MailersPage />} />
            <Route path={at(routes.cardPayments)} element={<CardPaymentsPage />} />
            <Route path={at(routes.emailTemplates)} element={<EmailTemplatesPage />} />
            <Route path={at(routes.vendors)} element={<VendorsPage />} />
            <Route path={at(routes.buildings)} element={<CommissionBuildingsPage />} />
            <Route path={at(routes.growthScore)} element={<GrowthScorePage />} />
            <Route path={at(routes.notifications)} element={<NotificationsPage />} />
            <Route path={at(routes.learning)} element={<LearningPage />} />
            <Route path={at(routes.assistant)} element={<AssistantPage />} />
            <Route path={at(routes.knowledge)} element={<KnowledgePage />} />
            <Route path={at(routes.apiKeys)} element={<ApiKeysPage />} />
            <Route path={at(routes.coding)} element={<CodingDeskPage />} />
            <Route path={at(routes.coding) + '/:id'} element={<CodingTaskPage />} />
            <Route path={at(routes.settings)} element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </div>
      {/* Kohda follows staff into the admin panel too (outside .admin-panel so its scoped styles don't apply). */}
      <AssistantPanel />
    </Provider>
  );
}
