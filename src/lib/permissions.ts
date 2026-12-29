// What this person's role may do. The list comes from the backend (backend/src/shared/permissions.ts, changed in the
// admin panel › Permissions); the backend checks it too. Admins can do everything.
type Person = { role?: string; permissions?: string[] } | null | undefined;

export const can = (user: Person, permission: string): boolean =>
  !!user && (user.role === "admin" || !!user.permissions?.includes(permission));

/** Admin panel page (path under /admin-panel) → the permission it needs. A page not listed is for admins only. */
export const ADMIN_PAGE_PERMISSION: Record<string, string> = {
  "": "admin_panel.open",
  "/users": "users.manage",
  "/invitations": "users.manage",
  "/team": "team.manage",
  "/logins": "team.manage",
  "/desk": "desk.manage",
  "/new-leads": "new_leads.manage",
  "/inbox": "forms.team",
  "/help": "help.manage",
  "/listings": "listings.manage",
  "/cma-approvals": "cma.manage",
  "/ad-orders": "ad_orders.manage",
  "/seller-lists": "seller_lists.manage",
  "/reel-studio": "reels.manage",
  "/mailers": "mailers.manage",
  "/card-payments": "card_payments.manage",
  "/vendors": "vendors.manage",
  "/commission-buildings": "rentals.manage",
  "/growth-score": "growth.manage",
  "/learning": "learning.manage",
  "/announcements": "announcements.post",
  "/notifications": "notifications.manage",
  "/email-templates": "email_templates.review",
  "/feedback": "feedback.review",
  "/adoption": "adoption.view",
  "/settings": "settings.login_domains",
};

/** `path` is under /admin-panel: "" (Overview), "/users"… */
export function canOpenAdminPage(user: Person, path: string): boolean {
  if (user?.role === "admin") return true;
  const needed = ADMIN_PAGE_PERMISSION[path];
  return can(user, "admin_panel.open") && !!needed && can(user, needed);
}
