import {
  LayoutDashboard,
  Fish,
  ScanSearch,
  History,
  Settings,
  ShieldCheck,
  Globe2,
  GitCompare,
  type LucideIcon,
} from "lucide-react";

import { ROUTES } from "./constants";

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  description?: string;
  exact?: boolean;
  adminOnly?: boolean;
}

export interface NavSection {
  title?: string;
  adminOnly?: boolean;
  items: NavItem[];
}

export const primaryNav: NavItem[] = [
  {
    title: "Dashboard",
    href: ROUTES.home,
    icon: LayoutDashboard,
    description: "Overview of scans, threats, and metrics",
    exact: true,
  },
  {
    title: "Phishing Inspector",
    href: ROUTES.phishing,
    icon: Fish,
    description: "Analyze URLs with ML-powered phishing detection",
  },
  {
    title: "Vulnerability Auditor",
    href: ROUTES.audit,
    icon: ScanSearch,
    description: "Audit web apps for security misconfigurations",
  },
  {
    title: "Monitored Targets",
    href: ROUTES.targets,
    icon: Globe2,
    description: "Asset inventory and per-domain security posture",
  },
  {
    title: "Compare Scans",
    href: ROUTES.compareScans,
    icon: GitCompare,
    description: "Diff two scans to track fixed and new findings",
  },
  {
    title: "Scan History",
    href: ROUTES.history,
    icon: History,
    description: "Browse past scans and reports",
  },
];

export const secondaryNav: NavItem[] = [
  {
    title: "Settings",
    href: ROUTES.settings,
    icon: Settings,
    description: "Account, API keys, and preferences",
  },
];

export const adminNav: NavItem[] = [
  {
    title: "Admin Console",
    href: ROUTES.admin,
    icon: ShieldCheck,
    badge: "FULL ACCESS",
    adminOnly: true,
    description: "System administration, user access control, and platform monitoring",
  },
];

export const navSections: NavSection[] = [
  { items: primaryNav },
  { title: "Administration", adminOnly: true, items: adminNav },
  { title: "Account", items: secondaryNav },
];

export const headerQuickActions = [
  {
    title: "New Phishing Scan",
    href: ROUTES.phishing,
    shortcut: "P",
  },
  {
    title: "New Vulnerability Audit",
    href: ROUTES.audit,
    shortcut: "A",
  },
  {
    title: "View History",
    href: ROUTES.history,
    shortcut: "H",
  },
] as const;

export const breadcrumbLabels: Record<string, string> = {
  phishing: "Phishing Inspector",
  audit: "Vulnerability Auditor",
  history: "Scan History",
  settings: "Settings",
  admin: "Admin Console",
};