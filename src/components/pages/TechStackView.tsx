"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Box,
  Cpu,
  Database,
  Globe,
  Layers3,
  Server,
  ShieldCheck,
  TestTube2,
  Users,
} from "lucide-react";
import MarketingNavbar, { type UiLang } from "./MarketingNavbar";

type PlaneId = "kernel" | "twins" | "rag";

const TechLogo = ({ id }: { id: string }): ReactNode => {
  switch (id) {
    case "nextjs":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none">
          <circle cx="12" cy="12" r="10" fill="#18181b" />
          <path d="M8.5 16V8l8.3 10.6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15.5 8v5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "react":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#0891b2" strokeWidth="1.4">
          <circle cx="12" cy="12" r="1.8" fill="#0891b2" stroke="none" />
          <ellipse cx="12" cy="12" rx="9.5" ry="3.8" />
          <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)" />
          <ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(120 12 12)" />
        </svg>
      );
    case "ts":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17">
          <rect x="2" y="2" width="20" height="20" rx="4" fill="#2563eb" />
          <text x="12" y="16" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="700" fontFamily="monospace">TS</text>
        </svg>
      );
    case "tailwind":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="#0284c7">
          <path d="M12 6c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.31.74 1.91 1.35.98 1 2.09 2.15 4.59 2.15 2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.3-.74-1.91-1.35C15.61 7.15 14.5 6 12 6zm-5 6c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.3.74 1.91 1.35C8.39 16.85 9.5 18 12 18c2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.3-.74-1.91-1.35C10.61 13.15 9.5 12 7 12z" />
        </svg>
      );
    case "lucide":
      return (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#1e4d3b" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12 3 20 8 20 16 12 21 4 16 4 8 12 3" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      );
    case "three":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#18181b" strokeWidth="1.5" strokeLinejoin="round">
          <polygon points="12 3 21 19 3 19" />
          <polygon points="12 9 16.5 17 7.5 17" />
        </svg>
      );
    case "osm":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#25694d" strokeWidth="1.6">
          <circle cx="12" cy="10" r="3" />
          <path d="M12 2C7.8 2 4.5 5.3 4.5 9.5c0 5.4 7.5 12.5 7.5 12.5s7.5-7.1 7.5-12.5C19.5 5.3 16.2 2 12 2z" />
        </svg>
      );
    case "canvas":
      return (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#8f4c12" strokeWidth="1.7">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 15l5-5 4 4 4-6 5 7" strokeLinejoin="round" />
        </svg>
      );
    case "recharts":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#1e4d3b" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 19h18" />
          <path d="M5 15l4-5 4 3 6-7" />
          <circle cx="19" cy="6" r="1.5" fill="#1e4d3b" stroke="none" />
        </svg>
      );
    case "graph":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#1e4d3b" strokeWidth="1.6">
          <circle cx="6" cy="18" r="2.2" />
          <circle cx="18" cy="6" r="2.2" />
          <circle cx="17" cy="17" r="2.2" />
          <path d="M8 16L16 8M8.2 17.8h6.6M17.4 8.2v6.6" />
        </svg>
      );
    case "zod":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17">
          <polygon points="12 2 21 7 21 17 12 22 3 17 3 7" fill="#1e3a5f" />
          <text x="12" y="15.5" textAnchor="middle" fill="#fff" fontSize="9.5" fontWeight="700" fontFamily="monospace">Z</text>
        </svg>
      );
    case "vitest":
      return (
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none">
          <path d="M4 6l8 14L20 6l-8 4-8-4z" fill="#65a30d" opacity="0.22" stroke="#4d7c0f" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9 9l3 6 3-6" stroke="#4d7c0f" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "hash":
      return (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#535f5a" strokeWidth="1.7" strokeLinecap="round">
          <path d="M9 4L7 20M17 4l-2 16M4 9h16M4 15h16" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#1e4d3b" strokeWidth="1.7">
          <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
};

const PLANES: Record<
  PlaneId,
  {
    eyebrow: string;
    title: string;
    boundary: string;
    files: string[];
    summary: string;
  }
> = {
  kernel: {
    eyebrow: "Plane 1 · Pure TypeScript",
    title: "Deterministic Simulation Kernel (< 2 ms)",
    boundary: "Zero DOM, React, or WebGL imports",
    summary:
      "Runs identically in Node (Vitest & /api/audit) and the browser. Guarantees every policy scenario, guardrail check, and robustness grid yields reproducible floating-point outputs.",
    files: [
      "src/data/city.json",
      "src/lib/engine/simulate.ts",
      "src/lib/network/dijkstra.ts",
      "src/lib/network/assign.ts",
      "src/lib/engine/guardrails.ts",
      "src/lib/engine/triageRanker.ts",
      "src/lib/engine/painPoints.ts",
      "src/lib/render/snapshotAdapter.ts",
    ],
  },
  twins: {
    eyebrow: "Plane 2 · Dual View Layer",
    title: "Dual Spatial Digital Twins",
    boundary: "Consumes read-only CityRenderSnapshot",
    summary:
      "Decoupled WebGL Three.js renderers visualize both (a) the procedural Malwa-Nagar archetype diorama with 4 terrain biomes & 5 choropleth lenses and (b) the real 6-ward OpenStreetMap Indore 3D twin with micro-traffic simulation.",
    files: [
      "src/components/world/CityCanvas3D.tsx",
      "src/components/world/Fallback.tsx",
      "src/components/world/ChoroplethMinimap.tsx",
      "src/components/world/ThemeSelector.tsx",
      "src/app/indore/Workspace.tsx",
      "src/lib/indore/scene.ts",
      "src/lib/indore/craftBuilder.ts",
      "src/lib/indore/traffic.ts",
    ],
  },
  rag: {
    eyebrow: "Plane 3 · Server API",
    title: "Policy RAG & Verified AI Auditor",
    boundary: "Zod + RAW_DIGIT_REGEX + SHA-256 cache",
    summary:
      "Recomputes the simulation server-side from scratch (zero trust in client metrics), enforces 2.4 lakh population-tier scheme eligibility, validates optional LLM drafts against {{factId}} tokens, and degrades cleanly to a deterministic memo offline.",
    files: [
      "src/app/api/audit/route.ts",
      "src/data/policyCorpus.json",
      "src/data/portal.json",
      "src/lib/rag/ragRetriever.ts",
      "src/lib/ai/validate.ts",
    ],
  },
};

const STACK_CATEGORIES = [
  {
    icon: Box,
    title: "Core Framework & UI",
    items: [
      ["nextjs", "Next.js 16 App Router", "File-system routing, SSR/client splits & API routes"],
      ["react", "React 19", "Concurrent state & interactive policy consoles"],
      ["ts", "TypeScript 5.9 (Strict)", "End-to-end typed state vectors & snapshot contracts"],
      ["tailwind", "Tailwind CSS v4", "Utility layout + warm alabaster design tokens"],
      ["lucide", "Lucide React", "Consistent geometric iconography across UI"],
    ],
  },
  {
    icon: Globe,
    title: "3D Spatial & Geospatial Visualization",
    items: [
      ["three", "Three.js 0.183 (WebGL)", "Direct scene graph with shadows, rivers & terrain biomes"],
      ["canvas", "HTML5 Canvas Fallback", "Graceful 2D isometric fallback when WebGL is unavailable"],
      ["osm", "OpenStreetMap / Overpass", "Real street & building footprints for 6-ward Indore twin"],
      ["three", "Procedural Diorama Engine", "Extruded buildings, awnings, vehicles & pedestrians"],
    ],
  },
  {
    icon: Cpu,
    title: "Simulation, Routing & Data Viz",
    items: [
      ["graph", "Coupled Difference Kernel", "15-variable annual feedback model (< 2 ms runtime)"],
      ["graph", "Dijkstra + Indian BPR", "All-pairs shortest paths (α = 0.35, β = 3.2)"],
      ["lucide", "IRC:86 & IRC:130 Rules", "3-point curve radii, ROW polygons & 12% O&M floor"],
      ["recharts", "Recharts 3.6", "Live sparklines, cliff charts & KT utility curves"],
    ],
  },
  {
    icon: Database,
    title: "RAG & Anti-Hallucination AI Pipeline",
    items: [
      ["canvas", "JSON Policy Corpus", "Curated IRC, AMRUT 2.0, UCF 2026, 16th FC, NAPS cards"],
      ["graph", "Population-Tier Retriever", "Enforces min/max lakh eligibility before synthesis"],
      ["zod", "Zod v4 Schema Gate", "Strict structured output & verdict verification"],
      ["hash", "SHA-256 Memo Cache", "Deduplicates repeated audit requests (LRU-bounded)"],
    ],
  },
  {
    icon: TestTube2,
    title: "Automated Quality Assurance",
    items: [
      ["vitest", "Vitest v4 Test Runner", "Fast deterministic invariant & calibration checks"],
      ["vitest", "invariants.test.ts", "Verifies bounds, debt cliff & Pre-GAD geometry"],
      ["vitest", "check.test.ts", "Validates policy guardrails & RAG compiler rules"],
      ["vitest", "indore*.test.ts", "Verifies Indore spatial network & scenario logic"],
    ],
  },
] as const;

const PORTALS = [
  {
    portal: "e-NagarPalika 2.0",
    role: "Municipal ERP & Revenue",
    ingested: "Property-tax collections, ward budgets, asset registers",
    output: "10-yr own-source revenue buoyancy & O&M ring-fence targets",
  },
  {
    portal: "ABPAS 3.0 + GARUD",
    role: "Automated Building & GIS Plots",
    ingested: "Plot footprints, land-use & right-of-way encumbrance layers",
    output: "Pre-GAD corridor conflict screening before tender approval",
  },
  {
    portal: "Smart City ICCC",
    role: "Integrated Command & Control",
    ingested: "Corridor traffic speeds, flood-gauge alerts, service bottlenecks",
    output: "Real-time stress-test shocks & dynamic ward pain-point ranking",
  },
  {
    portal: "CityFinance",
    role: "Audited ULB Accounts",
    ingested: "Historical R_mun, CapEx/OpEx ratios, debt-service obligations",
    output: "Creditworthiness & AMRUT 2.0 / UCF co-financing readiness",
  },
  {
    portal: "PM GatiShakti NMP",
    role: "Multi-Agency Logistics Layer",
    ingested: "Indian Railways ROW, Metro pillar buffers, arterial corridors",
    output: "Cross-agency clearance checklist & IRC:86-2018 alignment gate",
  },
];

const TEAM = [
  { name: "Rouneet Raj Sinha", role: "Systems Architecture & Digital Twin" },
  { name: "Reva Nimgaonkar", role: "Simulation Modeling & Policy Research" },
  { name: "Ishan Shahi", role: "Full-Stack Engineering & RAG Pipeline" },
  { name: "Shivam Purohit", role: "Geospatial Data & Urban Design" },
];

export default function TechStackView() {
  const [lang, setLang] = useState<UiLang>("en");
  const [activePlane, setActivePlane] = useState<PlaneId>("kernel");

  const plane = PLANES[activePlane];

  return (
    <div className="cn-page" lang={lang}>
      <MarketingNavbar
        lang={lang}
        onToggleLang={() => setLang((l) => (l === "en" ? "hi" : "en"))}
      />

      <main className="cn-doc-shell">
        {/* Hero */}
        <section className="cn-hero-card">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
            <span className="cn-badge sage">
              <Layers3 size={12} /> Three-Plane Decoupled Architecture
            </span>
            <span className="cn-badge neutral">
              <ShieldCheck size={12} /> Zero-Trust Server Verification
            </span>
          </div>
          <h1 className="cn-doc-h1">System Architecture &amp; Tech Stack</h1>
          <p className="cn-doc-lead">
            Built with a strict uni-directional boundary so mathematical truth, 3D spatial
            visualization, and AI policy narration can evolve independently—without ever
            corrupting simulation invariants.
          </p>
        </section>

        {/* Interactive Three-Plane Diagram with Animated Data-Flow Pulses */}
        <section className="cn-section">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" /> Architecture Blueprint
          </div>
          <h2 className="cn-doc-h2">Three-Plane Decoupled Flow</h2>
          <p style={{ color: "#52525b", margin: "0 0 16px" }}>
            Click any architectural plane to inspect its strict boundary and exact source modules.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr auto 1fr auto 1fr",
              gap: 10,
              alignItems: "stretch",
            }}
            className="cn-arch-row"
          >
            {(
              [
                ["kernel", Cpu, "Plane 1", "Deterministic TS Kernel", "< 2 ms · Zero DOM/WebGL"],
                ["twins", Globe, "Plane 2", "Dual 3D Digital Twins", "Malwa-Nagar + Indore OSM"],
                ["rag", Server, "Plane 3", "Policy RAG & AI Audit", "Zod + {{factId}} Compiler"],
              ] as const
            ).map(([id, Icon, label, title, sub], idx) => (
              <div key={id} style={{ display: "contents" }}>
                <button
                  type="button"
                  className="cn-plane-btn"
                  onClick={() => setActivePlane(id)}
                  style={{
                    background: activePlane === id ? "#1e4d3b" : "#ffffff",
                    color: activePlane === id ? "#ffffff" : "#18181b",
                    border: `1.5px solid ${activePlane === id ? "#1e4d3b" : "#e2ddd3"}`,
                    boxShadow:
                      activePlane === id
                        ? "0 10px 26px rgba(30,77,59,0.22)"
                        : "0 2px 8px rgba(24,24,27,0.03)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        letterSpacing: "0.12em",
                        textTransform: "uppercase",
                        opacity: activePlane === id ? 0.85 : 0.65,
                      }}
                    >
                      {label}
                    </span>
                    <Icon size={18} />
                  </div>
                  <div
                    style={{
                      fontFamily: "var(--cn-serif)",
                      fontSize: 20,
                      color: activePlane === id ? "#ffffff" : "#183d30",
                    }}
                  >
                    {title}
                  </div>
                  <div style={{ fontSize: 11.5, opacity: activePlane === id ? 0.85 : 0.65 }}>
                    {sub}
                  </div>
                </button>
                {idx < 2 && (
                  <div className="cn-flow-arrow" aria-hidden="true">
                    <div className="cn-flow-track" />
                    <ArrowRight size={15} style={{ position: "absolute", right: -2 }} />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="cn-card cn-step-animate" key={activePlane} style={{ marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>
              <div>
                <div className="cn-eyebrow">{plane.eyebrow}</div>
                <h3 style={{ margin: "4px 0 0", fontSize: 24 }}>{plane.title}</h3>
              </div>
              <span className="cn-badge sage">{plane.boundary}</span>
            </div>
            <p style={{ color: "#52525b", margin: "0 0 14px", maxWidth: 820 }}>
              {plane.summary}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {plane.files.map((f) => (
                <code
                  key={f}
                  className="cn-mono"
                  style={{
                    fontSize: 11.5,
                    background: "#faf8f4",
                    border: "1px solid #e2ddd3",
                    padding: "5px 9px",
                    borderRadius: 8,
                    color: "#1e4d3b",
                  }}
                >
                  {f}
                </code>
              ))}
            </div>
          </div>
        </section>

        {/* Categorized Technology Stack Grid with Custom SVG Brand Logos */}
        <section className="cn-section">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" /> Engineering Stack
          </div>
          <h2 className="cn-doc-h2">Categorized Technology Stack</h2>
          <div className="cn-grid-3" style={{ marginTop: 16 }}>
            {STACK_CATEGORIES.map((cat, idx) => {
              const Icon = cat.icon;
              return (
                <div
                  key={cat.title}
                  className="cn-card cn-tech-card"
                  style={{ animationDelay: `${idx * 70}ms` }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#1e4d3b", fontWeight: 700, fontSize: 15, marginBottom: 12 }}>
                    <Icon size={18} />
                    {cat.title}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                    {cat.items.map(([logoId, name, desc]) => (
                      <div key={name} className="cn-tech-row">
                        <div className="cn-tech-logo">
                          <TechLogo id={logoId} />
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 12.5 }}>{name}</div>
                          <div style={{ fontSize: 11.5, color: "#52525b" }}>{desc}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Municipal Portal Interoperability Stack */}
        <section className="cn-section">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" /> Civic Stack Integration
          </div>
          <h2 className="cn-doc-h2">Municipal Portal Interoperability Layer</h2>
          <p style={{ color: "#52525b", margin: "0 0 16px", maxWidth: 780 }}>
            CitiNeeti sits non-invasively <strong>above</strong> existing Indian urban digital
            public infrastructure—converting operational records into 10-year predictive policy
            stress tests.
          </p>

          <div className="cn-table-wrap">
            <table className="cn-table">
              <thead>
                <tr>
                  <th>Portal / System</th>
                  <th>Primary Role</th>
                  <th>Ingested Signals</th>
                  <th>CitiNeeti Predictive Output</th>
                </tr>
              </thead>
              <tbody>
                {PORTALS.map((p) => (
                  <tr key={p.portal}>
                    <td><strong style={{ color: "#1e4d3b" }}>{p.portal}</strong></td>
                    <td>{p.role}</td>
                    <td style={{ color: "#52525b" }}>{p.ingested}</td>
                    <td>{p.output}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Team House Atreides & Transparent Disclosures */}
        <section className="cn-section">
          <div className="cn-grid-2">
            <div className="cn-card">
              <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#1e4d3b", fontWeight: 700, fontSize: 16, marginBottom: 4 }}>
                <Users size={18} /> Team House Atreides
              </div>
              <div style={{ fontSize: 12, color: "#71717a", marginBottom: 14 }}>
                NSUT CodeSolstice · Theme 05: Wildcard
              </div>
              <div className="cn-grid-2" style={{ gap: 10 }}>
                {TEAM.map((m) => (
                  <div
                    key={m.name}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 11,
                      background: "#faf9f6",
                      border: "1px solid #e2ddd3",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13 }}>{m.name}</div>
                    <div style={{ fontSize: 11.5, color: "#52525b" }}>{m.role}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="cn-card">
              <div style={{ fontWeight: 700, fontSize: 16, color: "#1e4d3b", marginBottom: 10 }}>
                Open-Source &amp; AI Transparency Disclosures
              </div>
              <ul style={{ margin: 0, paddingLeft: 18, color: "#52525b", fontSize: 12.5, lineHeight: 1.65 }}>
                <li>
                  <strong>Synthetic Calibration:</strong> Malwa-Nagar is an illustrative
                  Tier-3 municipal twin calibrated to public Indore/MP, PLFS 2025, IRC,
                  16th Finance Commission, AMRUT 2.0, and UCF 2026 benchmarks—not an audited
                  government budget forecast.
                </li>
                <li>
                  <strong>Open-Source Mapping:</strong> Indore 3D street and building
                  extrusions use OpenStreetMap / Overpass geodata (© OSM contributors).
                </li>
                <li>
                  <strong>Bounded AI Usage:</strong> Language models are strictly optional,
                  confined to phrasing statutory audit memos via <code className="cn-mono">{"{{factId}}"}</code>{" "}
                  tokens, and gated by deterministic Zod + <code className="cn-mono">RAW_DIGIT_REGEX</code>{" "}
                  checks with an offline deterministic fallback.
                </li>
              </ul>
            </div>
          </div>
        </section>

        <div style={{ marginTop: 36, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <Link href="/math-rag" className="cn-cta-outline">
            ← Back to Math &amp; RAG
          </Link>
          <Link href="/indore" className="cn-cta">
            Enter City World <ArrowRight size={15} />
          </Link>
        </div>
      </main>
    </div>
  );
}
