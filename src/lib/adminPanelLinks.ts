// Hub page → the admin panel page (src/admin/routes.js) that manages the same thing.
// Admins see a "View in admin panel" link on these pages (AppLayout's BackBar).

export const ADMIN_PANEL = "/admin-panel";

const LINKS: Record<string, string> = {
  "/desk": "/desk",
  "/new-leads": "/new-leads",
  "/inbox": "/inbox",
  "/forms": "/inbox",
  "/help": "/help",
  "/team": "/team",
  "/logins": "/logins",
  "/adoption": "/adoption",
  "/announcements": "/announcements",
  "/announce": "/announcements",
  "/feedback": "/feedback",
  "/listings": "/listings",
  "/requests": "/cma-approvals",
  "/ad-orders": "/ad-orders",
  "/seller-lists": "/seller-lists",
  "/reels": "/reel-studio",
  "/mailers": "/mailers",
  "/emails": "/email-templates",
  "/resources": "/vendors",
  "/commission-rentals": "/commission-buildings",
  "/growth": "/growth-score",
  "/training": "/learning",
  "/playbooks": "/learning",
  "/settings": "/users",
};

/** The admin panel page for a Hub path ("/listings/abc" → "/admin-panel/listings"), if there is one. */
export function adminPanelLinkFor(path: string): string | undefined {
  const top = `/${path.split("/")[1] ?? ""}`;
  const target = LINKS[top];
  return target ? ADMIN_PANEL + target : undefined;
}
