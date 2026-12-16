import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import { initInstall } from "./lib/install";
import { captureViewAsToken } from "./lib/viewAs";
import "./index.css";

// Admin "View as" tab: take the token out of the URL before anything else runs.
captureViewAsToken();
// Catch the browser's one-time install offer before any page that shows "Install" has mounted.
initInstall();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {window.location.pathname === "/view-as-ended" ? (
      <main className="grid min-h-svh place-items-center bg-[#F7F5F1] p-6 text-center">
        <div>
          <h1 className="font-['Playfair_Display'] text-2xl font-semibold">View ended</h1>
          <p className="mt-2 text-stone-600">You can close this tab. Open the account again from the admin panel if you need to.</p>
        </div>
      </main>
    ) : (
      <BrowserRouter>
        <App />
      </BrowserRouter>
    )}
  </StrictMode>,
);

// Dev only: exposes window.checkApiHealth() to test the connection to the new backend.
if (import.meta.env.DEV) void import("./lib/api");

// Installable home-screen app (PWA). Skipped inside the Viktor preview iframe.
if ("serviceWorker" in navigator && import.meta.env.PROD && window.self === window.top) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
