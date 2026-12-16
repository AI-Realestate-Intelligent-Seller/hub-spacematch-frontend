import { Outlet } from "react-router";
import { Header } from "./Header";
import { LegalLinks } from "@/pages/LegalPage";

export function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
      <LegalLinks />
    </div>
  );
}
