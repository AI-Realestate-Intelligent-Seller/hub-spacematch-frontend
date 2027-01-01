// The admin sidebar: a few groups, each with its pages shown as sub-tabs above the page.
import {
  Activity, BadgeDollarSign, CreditCard, Gauge, GraduationCap, BadgePercent, Store, Building2, ClipboardCheck, Clapperboard, ContactRound, FileSpreadsheet, Headset, Inbox,
  BellRing, BookOpen, Bot, CodeXml, KeyRound, LayoutDashboard, Mails, LifeBuoy, ListChecks, Mailbox, MailPlus, Megaphone, MessageSquareText, Settings,
  ShieldCheck, UsersRound, Wallet,
} from 'lucide-react';
import { canOpenAdminPage } from '@/lib/permissions';
import { routes } from './routes';

export const navGroups = [
  { label: 'Overview', Icon: LayoutDashboard, items: [{ to: routes.overview, label: 'Overview', Icon: LayoutDashboard, end: true }] },
  {
    label: 'People', Icon: UsersRound, items: [
      { to: routes.users, label: 'Users', Icon: UsersRound },
      { to: routes.team, label: 'Team roster', Icon: ContactRound },
      { to: routes.logins, label: 'Agent logins', Icon: KeyRound },
      { to: routes.invitations, label: 'Invitations', Icon: MailPlus },
    ],
  },
  { label: 'Permissions', Icon: ShieldCheck, items: [{ to: routes.permissions, label: 'Permissions', Icon: ShieldCheck }] },
  {
    label: 'Leads', Icon: Headset, items: [
      { to: routes.desk, label: 'Lead Desk', Icon: Headset },
      { to: routes.newLeads, label: 'New Leads', Icon: ListChecks },
      { to: routes.forms, label: 'Forms Inbox', Icon: Inbox },
      { to: routes.help, label: 'Help requests', Icon: LifeBuoy },
    ],
  },
  {
    label: 'Listings', Icon: Building2, items: [
      { to: routes.listings, label: 'Listings', Icon: Building2 },
      { to: routes.cma, label: 'CMA requests', Icon: ClipboardCheck },
    ],
  },
  {
    label: 'Orders & billing', Icon: Wallet, items: [
      { to: routes.adOrders, label: 'Ad orders', Icon: BadgeDollarSign },
      { to: routes.sellerLists, label: 'Seller lists', Icon: FileSpreadsheet },
      { to: routes.reelStudio, label: 'Reel Studio', Icon: Clapperboard },
      { to: routes.mailers, label: 'Mailers', Icon: Mailbox },
      { to: routes.cardPayments, label: 'Card payments', Icon: CreditCard },
    ],
  },
  {
    label: 'Resources', Icon: Store, items: [
      { to: routes.vendors, label: 'Vendors', Icon: Store },
      { to: routes.buildings, label: 'Commission buildings', Icon: BadgePercent },
    ],
  },
  {
    label: 'Agent growth', Icon: Gauge, items: [
      { to: routes.growthScore, label: 'Growth Score', Icon: Gauge },
      { to: routes.learning, label: 'Academy & 90-day plan', Icon: GraduationCap },
    ],
  },
  {
    label: 'Team', Icon: Megaphone, items: [
      { to: routes.announcements, label: 'Announcements', Icon: Megaphone },
      { to: routes.notifications, label: 'Notifications', Icon: BellRing },
      { to: routes.emailTemplates, label: 'Email templates', Icon: Mails },
      { to: routes.feedback, label: 'Feedback', Icon: MessageSquareText },
      { to: routes.adoption, label: 'Adoption', Icon: Activity },
      { to: routes.knowledge, label: 'Knowledge', Icon: BookOpen },
    ],
  },
  {
    label: 'Kohda', Icon: Bot, items: [
      { to: routes.assistant, label: 'Kohda in the Hub', Icon: Bot },
      { to: routes.coding, label: 'Coding desk', Icon: CodeXml },
    ],
  },
  { label: 'Settings', Icon: Settings, items: [{ to: routes.settings, label: 'Settings', Icon: Settings }, { to: routes.apiKeys, label: 'API keys', Icon: KeyRound }] },
];

const owns = (item, path) => (item.end ? path === item.to : path === item.to || path.startsWith(item.to + '/'));
const mayOpen = (user, item) => canOpenAdminPage(user, item.to.slice(routes.overview.length));

/** The sidebar for this person: only the pages their role may open (lib/permissions). */
export const navGroupsFor = (user) => navGroups
  .map((group) => ({ ...group, items: group.items.filter((item) => mayOpen(user, item)) }))
  .filter((group) => group.items.length);
export const groupFor = (groups, path) => groups.find((group) => group.items.some((item) => owns(item, path)));
/** False only for a real page this person's role can't open (an unknown path still gets "not found"). */
export const mayOpenPath = (user, path) => navGroups.every((group) => group.items.every((item) => !owns(item, path) || mayOpen(user, item)));
