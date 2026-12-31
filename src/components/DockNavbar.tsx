"use client";

import MarketingNavbar from "./pages/MarketingNavbar";

interface DockNavbarProps {
  links: string[];
  routes: string[];
  langLabel: string;
  onLangToggle: () => void;
  ctaHref: string;
  ctaLabel: string;
}

export default function DockNavbar({
  links,
  routes,
  langLabel,
  onLangToggle,
  ctaHref,
  ctaLabel,
}: DockNavbarProps) {
  return (
    <MarketingNavbar
      mode="fixed"
      customLinks={links}
      customRoutes={routes}
      customLangLabel={langLabel}
      onToggleLang={onLangToggle}
      ctaHref={ctaHref}
      ctaLabel={ctaLabel}
    />
  );
}
