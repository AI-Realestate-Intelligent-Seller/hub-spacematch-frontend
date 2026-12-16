// The admin sidebar: a few groups, each with its pages shown as sub-tabs above the page.
import {
  Activity, BadgeDollarSign, CreditCard, Gauge, GraduationCap, BadgePercent, Store, Building2, ClipboardCheck, Clapperboard, ContactRound, FileSpreadsheet, Headset, Inbox,
  BellRing, BookOpen, Bot, CodeXml, KeyRound, LayoutDashboard, Mails, LifeBuoy, ListChecks, Mailbox, MailPlus, Megaphone, MessageSquareText, Settings,
  UsersRound, Wallet,
} from 'lucide-react';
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
      { to: routes.assistant, label: 'Kohda', Icon: Bot },
      { to: routes.knowledge, label: 'Knowledge', Icon: BookOpen },
    ],
  },
  { label: 'Coding desk', Icon: CodeXml, items: [{ to: routes.coding, label: 'Coding desk', Icon: CodeXml }] },
  { label: 'Settings', Icon: Settings, items: [{ to: routes.settings, label: 'Settings', Icon: Settings }, { to: routes.apiKeys, label: 'API keys', Icon: KeyRound }] },
];

const owns = (item, path) => (item.end ? path === item.to : path === item.to || path.startsWith(item.to + '/'));
export const groupFor = (path) => navGroups.find((group) => group.items.some((item) => owns(item, path)));
