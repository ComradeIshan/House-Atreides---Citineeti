"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import "./pages.css";

export type UiLang = "en" | "hi";

const NAV_ITEMS = [
  { href: "/overview", en: "Overview", hi: "परिचय" },
  { href: "/how-it-works", en: "How It Works", hi: "प्रक्रिया" },
  { href: "/math-rag", en: "Math & RAG", hi: "गणित और RAG" },
  { href: "/tech-stack", en: "Tech Stack", hi: "तकनीक" },
] as const;

interface MarketingNavbarProps {
  lang?: UiLang;
  onToggleLang?: () => void;
}

export default function MarketingNavbar({
  lang = "en",
  onToggleLang,
}: MarketingNavbarProps) {
  const pathname = usePathname();
  const isHi = lang === "hi";

  return (
    <div className="cn-nav-wrap">
      <div className="cn-nav">
        <Link href="/" className="cn-brand" aria-label="CitiNeeti Home">
          <svg
            width="30"
            height="32"
            viewBox="0 0 40 40"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M2 35h36M5 35V18l9-5v22m0-21V8l6-5 6 5v27m0-18 9 4v14M18 35v-9q2-6 4 0v9M9 21v3m0 3v3m11-20v3m0 3v3m11 4v3m0 2v3" />
          </svg>
          <span>CitiNeeti</span>
        </Link>

        <div className="cn-nav-links" role="navigation" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href || pathname?.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`cn-nav-link${active ? " active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {isHi ? item.hi : item.en}
              </Link>
            );
          })}
        </div>

        <div className="cn-nav-right">
          {onToggleLang && (
            <button
              type="button"
              className="cn-lang-btn"
              onClick={onToggleLang}
              aria-label="Toggle language"
            >
              <b>{isHi ? "हिं" : "EN"}</b> / {isHi ? "EN" : "हिं"}
            </button>
          )}
          <Link href="/world" className="cn-cta">
            {isHi ? "शहर में प्रवेश करें" : "Enter City World"}
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}
