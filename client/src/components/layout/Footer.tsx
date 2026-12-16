import { Link, useLocation } from "react-router-dom";
import { Shield, ExternalLink } from "lucide-react";

import { APP, ROUTES } from "@/config/constants";

const PATH_LABELS: Record<string, string> = {
  "": "Security Dashboard",
  phishing: "Phishing Inspector",
  audit: "Vulnerability Auditor",
  compare: "Compare Scans",
  targets: "Monitored Targets",
  history: "Scan History",
  settings: "Settings",
  pricing: "Pricing & Plans",
  checkout: "Checkout",
  admin: "Admin Console",
};

interface FooterLink {
  label: string;
  to?: string;
  href?: string;
}

interface FooterColumn {
  title: string;
  links: FooterLink[];
}

const FOOTER_COLUMNS: FooterColumn[] = [
  {
    title: "Security Tools",
    links: [
      { label: "Phishing Inspector", to: ROUTES.phishing },
      { label: "Vulnerability Auditor", to: ROUTES.audit },
      { label: "Monitored Targets", to: ROUTES.targets },
      { label: "Compare Scans", to: ROUTES.compareScans },
      { label: "Scan History", to: ROUTES.history },
    ],
  },
  {
    title: "Support & Resources",
    links: [
      { label: "Account Settings", to: ROUTES.settings },
      { label: "Pricing & Plans", to: ROUTES.pricing },
      { label: "API Documentation", href: "http://localhost:8000/docs" },
      { label: "Contact Support", href: `mailto:${APP.supportEmail}` },
    ],
  },
  {
    title: "Our Company",
    links: [
      { label: "About WebGuard AI", to: ROUTES.welcome },
      { label: "Privacy Policy", to: ROUTES.settings },
      { label: "Security & Compliance", to: ROUTES.audit },
      { label: "Terms of Use", to: ROUTES.settings },
    ],
  },
];

export function Footer() {
  const { pathname } = useLocation();
  const segments = pathname.split("/").filter(Boolean);

  const breadcrumbs = [
    { label: "Home", to: ROUTES.home },
    ...(segments.length === 0
      ? [{ label: "Security Dashboard", to: ROUTES.home }]
      : segments.map((seg, idx) => ({
          label: PATH_LABELS[seg] ?? seg,
          to: "/" + segments.slice(0, idx + 1).join("/"),
        }))),
  ];

  return (
    <footer className="no-print mt-12 border-t border-border/60 bg-background/40 backdrop-blur-md">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Breadcrumb trail */}
        <nav
          aria-label="Footer breadcrumb"
          className="mb-8 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"
        >
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <span key={`${crumb.to}-${idx}`} className="flex items-center gap-2">
                {idx > 0 && <span className="text-muted-foreground/50">/</span>}
                {isLast ? (
                  <span className="font-medium text-foreground">{crumb.label}</span>
                ) : (
                  <Link
                    to={crumb.to}
                    className="transition-colors hover:text-foreground"
                  >
                    {crumb.label}
                  </Link>
                )}
              </span>
            );
          })}
        </nav>

        {/* Link columns */}
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 md:grid-cols-4">
          {/* Brand summary */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="btn-gradient-hero flex h-8 w-8 items-center justify-center rounded-lg text-white">
                <Shield className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold tracking-tight text-foreground">
                {APP.name}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {APP.description}
            </p>
          </div>

          {/* Link columns */}
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title} className="space-y-3">
              <h3 className="text-xs font-semibold tracking-wide text-foreground">
                {col.title}
              </h3>
              <ul className="space-y-2.5">
                {col.links.map((item) => (
                  <li key={item.label}>
                    {item.to ? (
                      <Link
                        to={item.to}
                        className="text-xs text-muted-foreground transition-colors hover:text-primary"
                      >
                        {item.label}
                      </Link>
                    ) : (
                      <a
                        href={item.href}
                        target={item.href?.startsWith("http") ? "_blank" : undefined}
                        rel={item.href?.startsWith("http") ? "noopener noreferrer" : undefined}
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-primary"
                      >
                        {item.label}
                        {item.href?.startsWith("http") && (
                          <ExternalLink className="h-3 w-3 opacity-70" />
                        )}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-border/50 pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {APP.name}. All rights reserved.
          </p>
          <div className="flex items-center gap-4">
            <span>Version {APP.version}</span>
            <span>·</span>
            <a
              href={`mailto:${APP.supportEmail}`}
              className="transition-colors hover:text-foreground"
            >
              {APP.supportEmail}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
