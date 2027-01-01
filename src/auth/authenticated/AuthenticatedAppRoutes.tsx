import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { hasConvexDeployment } from "@/auth/convexClient";
import { OAUTH_CALLBACK_PATH } from "@/auth/oauthReturn";
import { SpaceSession } from "@/auth/SpaceSession";
import { RosterGate } from "@/components/RosterGate";
import { TeamRosterPage } from "@/pages/TeamRosterPage";
import { AppLayout } from "@/components/AppLayout";
import { GrowthPage } from "@/pages/GrowthPage";
import { GrowthPrintPage } from "@/pages/GrowthPrintPage";
import { HelpPage } from "@/pages/HelpPage";
import { FeedbackPage } from "@/pages/FeedbackPage";
import { GuidePage } from "@/pages/GuidePage";
import { MusePage } from "@/pages/MusePage";
import { ReelStudioPage } from "@/pages/ReelStudioPage";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { PublicLayout } from "@/components/PublicLayout";
import { PublicOnlyRoute } from "@/components/PublicOnlyRoute";
import { LandingPage, LoginPage, SettingsPage, SignupPage } from "@/pages";
import { LeaseRequestPage } from "@/pages/LeaseRequestPage";
import { NewRequestPage } from "@/pages/NewRequestPage";
import { TemplatesPage } from "@/pages/TemplatesPage";
import { TrainingPage } from "@/pages/TrainingPage";
import { PresentationsPage } from "@/pages/PresentationsPage";
import { PlaybooksPage } from "@/pages/PlaybooksPage";
import { AnnouncementsPage } from "@/pages/AnnouncementsPage";
import { RequestsPage } from "@/pages/RequestsPage";
import { SharedCmaPage } from "@/pages/SharedCmaPage";
import { HomeReportPage } from "@/pages/HomeReportPage";
import { CodingPreviewPage } from "@/pages/CodingPreviewPage";
import { DocSharePage } from "@/pages/DocSharePage";
import { ViktorOAuthCallbackPage } from "@/pages/ViktorOAuthCallbackPage";
import { SessionProvider, SIGNED_IN_HOME, useSession } from "@/auth/session";
import { HomePage } from "@/pages/HomePage";
import { FormsPage } from "@/pages/FormsPage";
import { ToolsPage } from "@/pages/ToolsPage";
import { MomentPage } from "@/pages/MomentPage";
import { ReviewsPage } from "@/pages/ReviewsPage";
import { ReviewLandingPage } from "@/pages/ReviewLandingPage";
import { BusinessCardPage } from "@/pages/BusinessCardPage";
import { PublicCardPage } from "@/pages/PublicCardPage";
import { OpenHousesPage } from "@/pages/OpenHousesPage";
import { OpenHouseSigninPage } from "@/pages/OpenHouseSigninPage";
import { DailyPastClientsPage } from "@/pages/DailyPastClientsPage";
import { HotSheetPage } from "@/pages/HotSheetPage";
import { PastClientsPage } from "@/pages/PastClientsPage";
import { PostIdeasPage } from "@/pages/PostIdeasPage";
import { MarketUpdatePage } from "@/pages/MarketUpdatePage";
import { InboxPage } from "@/pages/InboxPage";
import { CashBuyerPage } from "@/pages/CashBuyerPage";
import { CashBuyerTool } from "@/pages/CashBuyerTool";
import { PublicFormPage } from "@/pages/PublicFormPage";
import { CommissionRentalsPage } from "@/pages/CommissionRentalsPage";
import { RentalAvailabilityPage } from "@/pages/RentalAvailabilityPage";
import { ResourcesPage } from "@/pages/ResourcesPage";
import { ListingsPage } from "@/pages/ListingsPage";
import { ListingDetailPage } from "@/pages/ListingDetailPage";
import { LaunchDeskPage } from "@/pages/LaunchDeskPage";
import { LaunchStatusPage } from "@/pages/LaunchStatusPage";
import { ListingSheetPage } from "@/pages/ListingSheetPage";
import { ListingPlanPage } from "@/pages/ListingPlanPage";
import { CmaBuilderPage } from "@/pages/CmaBuilderPage";
import { AdOrdersPage } from "@/pages/AdOrdersPage";
import { AdoptionPage } from "@/pages/AdoptionPage";
import { AgentLoginsPage } from "@/pages/AgentLoginsPage";
import { BrollPage } from "@/pages/BrollPage";
import { AgentVideosPage } from "@/pages/AgentVideosPage";
import { SellerPortalPage } from "@/pages/SellerPortalPage";
import { DemoSellerPage } from "@/pages/DemoSellerPage";
import { MailersPage } from "@/pages/MailersPage";
import { PayReturnPage } from "@/pages/PayReturnPage";
import { SellerListsPage } from "@/pages/SellerListsPage";
import { MailerLandingPage } from "@/pages/MailerLandingPage";
import { WhyPage } from "@/pages/WhyPage";
import { WhyToolPage } from "@/pages/WhyToolPage";
import { DeskPage } from "@/pages/DeskPage";
import { NewLeadsPage } from "@/pages/NewLeadsPage";
import { MorningReportPage } from "@/pages/MorningReportPage";
import { BrokerAgentPage } from "@/pages/BrokerAgentPage";
import { BrokerDashboardPage } from "@/pages/BrokerDashboardPage";
import { MorningReportsPage } from "@/pages/MorningReportsPage";
import { AppointmentsPage } from "@/pages/AppointmentsPage";
import { AgentApptPage } from "@/pages/AgentApptPage";
import { ConnectedPage } from "@/pages/ConnectedPage";
import { EmailsPage } from "@/pages/EmailsPage";
import { NetSheetPage } from "@/pages/NetSheetPage";
import { SignaturePage } from "@/pages/SignaturePage";
import { MyPagePage } from "@/pages/MyPagePage";
import { GridMapPage } from "@/pages/GridMapPage";
import { MapsPage } from "@/pages/MapsPage";
import { JoinPage } from "@/pages/JoinPage";
import { LegalPage } from "@/pages/LegalPage";
import { Skeleton } from "@/components/hub/FormState";

// The admin panel (src/admin/): its own layout and sidebar, loaded only when an admin opens it.
const AdminPanel = lazy(() => import("@/admin/AdminPanel"));

function RootRoute() {
  const { isAuthenticated, isLoading } = useSession();
  if (!isLoading && isAuthenticated) return <Navigate to={SIGNED_IN_HOME} replace />;
  return <LandingPage />;
}

export function AuthenticatedRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<RootRoute />} />
        {/* Invite / new-password email link: choose a password, then signed in (works signed in or out). */}
        <Route path="/join/:token" element={<JoinPage />} />
        {/* Privacy Policy and Terms of Use (one document): public, linked from Google sign-in. */}
        <Route path="/privacy" element={<LegalPage />} />
        <Route path="/terms" element={<LegalPage />} />
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
        </Route>
      </Route>

      {/* Return leg of "Sign in with Viktor" — outside the auth guards
          because it owns the loading/outcome handling itself. */}
      {/* Client-facing forms: no login */}
      <Route path="/cash/:agent" element={<CashBuyerPage />} />
      <Route path="/f/:formId" element={<PublicFormPage />} />
      {/* Seller Launch Portal: private token link, no login */}
      <Route path="/s/:token" element={<SellerPortalPage />} />
      {/* The seller's private CMA report link (Phase 2): no login, opens counted */}
      <Route path="/report/:token" element={<HomeReportPage />} />
      {/* Send to client: decks and guides as one link, no login, opens counted */}
      <Route path="/d/:token" element={<DocSharePage />} />
      {/* A Coding desk task's preview: a one-hour link, no login */}
      <Route path="/preview/:token" element={<CodingPreviewPage />} />
      <Route path="/demo/seller" element={<DemoSellerPage />} />
      {/* Seller mailer QR codes: public, no login */}
      <Route path="/v/:code" element={<MailerLandingPage />} />
      <Route path="/m/:slug" element={<WhyPage />} />
      {/* Market myself (11-22): client review page + digital business card, no login */}
      <Route path="/r/:token" element={<ReviewLandingPage />} />
      <Route path="/c/:slug" element={<PublicCardPage />} />
      {/* Lead Desk one-tap link for the booked agent (token, no login) */}
      <Route path="/a/:token" element={<AgentApptPage />} />
      {/* End of a one-time connect link (Google Drive / Calendar, often from Slack): no login */}
      <Route path="/connected" element={<ConnectedPage />} />

      <Route path={OAUTH_CALLBACK_PATH} element={hasConvexDeployment ? <ViktorOAuthCallbackPage /> : <Navigate to="/login" replace />} />

      <Route element={<ProtectedRoute />}>
        <Route
          path="/admin-panel/*"
          element={<Suspense fallback={<main className="mx-auto max-w-6xl px-4 py-8"><Skeleton label="Loading the admin panel" /></main>}><AdminPanel /></Suspense>}
        />
        {/* Printed 90-day plan week: signed in, but outside the app layout so it prints clean */}
        <Route path="/growth/print" element={<GrowthPrintPage />} />
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/tools" element={<ToolsPage />} />
          <Route path="/do/:id" element={<MomentPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/card" element={<BusinessCardPage />} />
          <Route path="/open-houses" element={<OpenHousesPage />} />
          <Route path="/open-houses/:id/signin" element={<OpenHouseSigninPage />} />
          <Route path="/hot-sheet" element={<HotSheetPage />} />
          <Route path="/past-clients/today" element={<DailyPastClientsPage />} />
          <Route path="/past-clients" element={<PastClientsPage />} />
          <Route path="/post-ideas" element={<PostIdeasPage />} />
          <Route path="/market-update" element={<MarketUpdatePage />} />
          <Route path="/why" element={<WhyToolPage />} />
          <Route path="/desk" element={<DeskPage />} />
          <Route path="/new-leads" element={<NewLeadsPage />} />
          <Route path="/broker" element={<BrokerDashboardPage />} />
          <Route path="/broker/agents/:id" element={<BrokerAgentPage />} />
          <Route path="/morning-reports" element={<MorningReportsPage />} />
          <Route path="/morning-reports/:date" element={<MorningReportPage />} />
          <Route path="/appointments" element={<AppointmentsPage />} />
          <Route path="/cash-buyers" element={<CashBuyerTool />} />
          <Route path="/forms" element={<FormsPage />} />
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/commission-rentals" element={<CommissionRentalsPage />} />
          <Route path="/rental-availability" element={<RentalAvailabilityPage />} />
          <Route path="/listings" element={<ListingsPage />} />
          <Route path="/listings/:id" element={<ListingDetailPage />} />
          <Route path="/listings/:id/sheet" element={<ListingSheetPage />} />
          <Route path="/launch-status" element={<LaunchStatusPage />} />
          <Route path="/launch-desk" element={<LaunchDeskPage />} />
          <Route path="/listings/:id/plan" element={<ListingPlanPage />} />
          <Route path="/listings/:id/cma" element={<CmaBuilderPage />} />
          <Route path="/ad-orders" element={<AdOrdersPage />} />
          <Route path="/adoption" element={<AdoptionPage />} />
          <Route path="/logins" element={<AgentLoginsPage />} />
          <Route path="/team" element={<TeamRosterPage />} />
          <Route path="/templates" element={<TemplatesPage />} />
          <Route path="/broll" element={<BrollPage />} />
          <Route path="/my-videos" element={<AgentVideosPage />} />
          <Route path="/reels" element={<ReelStudioPage />} />
          <Route path="/mailers" element={<MailersPage />} />
          <Route path="/seller-lists" element={<SellerListsPage />} />
          <Route path="/emails" element={<EmailsPage />} />
          <Route path="/net-sheet" element={<NetSheetPage />} />
          <Route path="/signature" element={<SignaturePage />} />
          <Route path="/my-page" element={<MyPagePage />} />
          <Route path="/grid-map" element={<GridMapPage />} />
          <Route path="/maps" element={<MapsPage />} />
          <Route path="/training" element={<TrainingPage />} />
          <Route path="/presentations" element={<PresentationsPage />} />
          <Route path="/playbooks" element={<PlaybooksPage />} />
          <Route path="/growth" element={<GrowthPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/feedback" element={<FeedbackPage />} />
          <Route path="/guide" element={<GuidePage />} />
          <Route path="/muse" element={<MusePage />} />
          <Route path="/announcements" element={<AnnouncementsPage />} />
          <Route path="/announce" element={<AnnouncementsPage />} />
          <Route path="/playbooks/:id" element={<PlaybooksPage />} />
          <Route path="/new" element={<NewRequestPage />} />
          <Route path="/lease" element={<LeaseRequestPage />} />
          <Route path="/lease/:id/edit" element={<LeaseRequestPage />} />
          <Route path="/requests" element={<RequestsPage />} />
          <Route path="/requests/shared/:listingId" element={<SharedCmaPage />} />
          <Route path="/requests/:id/edit" element={<NewRequestPage />} />
          <Route path="/pay/return" element={<PayReturnPage />} />
          <Route path="/profile" element={<ProfileRedirect />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function AuthenticatedAppRoutes() {
  return (
    <SessionProvider>
      <SpaceSession>
        {/* The roster comes from the new backend now, so it loads with or without Convex. */}
        <RosterGate><AuthenticatedRoutes /></RosterGate>
      </SpaceSession>
    </SessionProvider>
  );
}

/** Profile and Settings are one page: old /profile links (with ?app= or #section) land on /settings. */
function ProfileRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={`/settings${search}${hash}`} replace />;
}
