import { Navigate, Outlet, Route, Routes } from "react-router";
import { PublicHeader } from "@/components/PublicHeader";
import { PublicLandingPage } from "@/pages/PublicLandingPage";
import { LegalLinks, LegalPage } from "@/pages/LegalPage";

function PublicShell() {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicHeader />
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
      <LegalLinks />
    </div>
  );
}

export function PublicAppRoutes() {
  return (
    <Routes>
      <Route element={<PublicShell />}>
        <Route path="/" element={<PublicLandingPage />} />
        <Route path="/privacy" element={<LegalPage />} />
        <Route path="/terms" element={<LegalPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
