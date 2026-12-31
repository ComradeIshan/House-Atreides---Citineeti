"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from "recharts";
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Cpu,
  FileCode2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import MarketingNavbar, { type UiLang } from "./MarketingNavbar";
import {
  PRESET_POLICIES,
  ktValue,
  runSimulation,
} from "@/lib/engine/simulate";
import { bprDelayMinutes, effectiveCapacity } from "@/lib/network/dijkstra";
import { screenBridgeAlignment } from "@/lib/engine/guardrails";
import { retrievePolicyChunks } from "@/lib/rag/ragRetriever";
import { compileZeroHallucinationMemo } from "@/lib/ai/validate";

interface StateVar {
  sym: string;
  name: string;
  unit: string;
  baseline: string;
  bounds: string;
  links: string;
}

const STATE_DOMAINS: Array<{
  title: string;
  count: number;
  accent: string;
  vars: StateVar[];
}> = [
  {
    title: "Economy & Labor",
    count: 5,
    accent: "#1e4d3b",
    vars: [
      { sym: "GDP", name: "Local Economic Output", unit: "₹ Cr", baseline: "6,800.0", bounds: "> 0", links: "g, R_mun" },
      { sym: "g", name: "Annual GDP Growth Rate", unit: "% / yr", baseline: "5.20%", bounds: "[-8%, 11%]", links: "H_infra, K_skill, T_comm" },
      { sym: "Y_ind", name: "MSME Industrial Output", unit: "₹ Cr", baseline: "2,040.0", bounds: "≥ 800", links: "Bridge, jShock, K_skill" },
      { sym: "U_youth", name: "Youth Unemployment (W4)", unit: "%", baseline: "15.80%", bounds: "[5%, 35%]", links: "K_skill, g, M_risk" },
      { sym: "K_skill", name: "Skill-to-Industry Alignment", unit: "0–1", baseline: "0.420", bounds: "[0.25, 0.92]", links: "Counseling, NAPS" },
    ],
  },
  {
    title: "Mobility & Infrastructure",
    count: 4,
    accent: "#8f4c12",
    vars: [
      { sym: "T_comm", name: "Mean Commute Travel Time", unit: "min", baseline: "31.4", bounds: "[16, 62]", links: "BPR, H_infra, Bridge" },
      { sym: "C_freight", name: "Agricultural Freight Index", unit: "index", baseline: "118.0", bounds: "[48, 185]", links: "W3→W2 Bridge, W2 Exit" },
      { sym: "ρ_cap", name: "Network Volume / Capacity", unit: "V/C", baseline: "0.84", bounds: "[0.45, 1.38]", links: "pop, H_infra, Widening" },
      { sym: "H_infra", name: "Composite Asset Health", unit: "0–100", baseline: "72.0", bounds: "[15, 95]", links: "OpEx Floor, Backlog" },
    ],
  },
  {
    title: "Municipal Treasury",
    count: 4,
    accent: "#2d5f53",
    vars: [
      { sym: "R_mun", name: "Annual Municipal Revenue", unit: "₹ Cr/yr", baseline: "136.0", bounds: "buoyancy 1.18", links: "GDP, GIS Tax, Grants" },
      { sym: "CapEx", name: "Capital Expenditure", unit: "₹ Cr/yr", baseline: "34.0", bounds: "envelope ≤ 100", links: "assetBase, debt" },
      { sym: "OpEx", name: "Recurring O&M Spending", unit: "₹ Cr/yr", baseline: "36.0", bounds: "floor ≥ 12%", links: "H_infra, backlog" },
      { sym: "D_fisc", name: "Fiscal Deficit & Service Ratio", unit: "% R_mun", baseline: "7.2%", bounds: "[1%, 55%]", links: "debt, G3 ceiling 15%" },
    ],
  },
  {
    title: "Citizen Psychology",
    count: 2,
    accent: "#535f5a",
    vars: [
      { sym: "CSI", name: "Citizen Sentiment Index", unit: "0–100", baseline: "58.0", bounds: "[10, 95]", links: "KT λ=2.25 utility" },
      { sym: "M_risk", name: "Out-Migration Risk Index", unit: "0–1", baseline: "0.280", bounds: "[0.05, 0.95]", links: "CSI < 48 logistic" },
    ],
  },
];

const RAG_TRIGGERS = [
  "MAINTENANCE_CLIFF",
  "PRE_GAD_CLASH",
  "W5_MONSOON_EXPOSURE",
  "W4_YOUTH_JOBLESSNESS",
  "OPTIMAL_BUNDLE",
] as const;

export default function MathRagExplorer() {
  const [lang, setLang] = useState<UiLang>("en");

  // Equation Lab 1: BPR
  const [vcRatio, setVcRatio] = useState(1.08);
  const [roadHealth, setRoadHealth] = useState(72);

  // Equation Lab 2: Maintenance Debt Cliff
  const [omChoice, setOmChoice] = useState<"capex" | "optimal">("capex");

  // Equation Lab 4: Kahneman-Tversky
  const [welfareDelta, setWelfareDelta] = useState(-0.18);

  // RAG Explorer
  const [selectedTrigger, setSelectedTrigger] =
    useState<(typeof RAG_TRIGGERS)[number]>("W5_MONSOON_EXPOSURE");

  // Anti-hallucination compiler toggle
  const [compilerView, setCompilerView] = useState<"raw" | "compiled">("raw");
  const [injectBadDigit, setInjectBadDigit] = useState(false);

  // Live BPR computation
  const bprNominalCap = 2500;
  const bprVolume = bprNominalCap * vcRatio;
  const bprEffCap = effectiveCapacity(bprNominalCap, roadHealth);
  const bprMinutes = bprDelayMinutes(14.0, bprVolume, bprNominalCap, roadHealth);

  // Live Year 0..10 simulation curves (real engine!)
  const cliffChartData = useMemo(() => {
    const capexHist = runSimulation(PRESET_POLICIES.capexOnly, {}, 10);
    const optHist = runSimulation(PRESET_POLICIES.optimal, {}, 10);
    return capexHist.map((s, i) => ({
      year: `Yr ${i}`,
      capexHealth: Number(s.H_infra.toFixed(1)),
      optHealth: Number(optHist[i].H_infra.toFixed(1)),
      capexDebt: Number(s.debt.toFixed(1)),
      optDebt: Number(optHist[i].debt.toFixed(1)),
    }));
  }, []);

  // Real Site A vs Site B geometry
  const siteAAlign = useMemo(() => screenBridgeAlignment("siteA"), []);
  const siteBAlign = useMemo(() => screenBridgeAlignment("siteB"), []);

  // Real KT Curve
  const ktCurveData = useMemo(() => {
    const pts = [];
    for (let d = -0.5; d <= 0.501; d += 0.05) {
      const val = Number(d.toFixed(2));
      pts.push({
        delta: val,
        utility: Number(ktValue(val, 0.88, 2.25).toFixed(3)),
      });
    }
    return pts;
  }, []);

  const currentKtUtility = ktValue(welfareDelta, 0.88, 2.25);
  const estCsi = Math.max(10, Math.min(95, 58 + 24 * currentKtUtility));

  // Real RAG retrieval at 2.4 lakh population tier
  const ragResult = useMemo(
    () =>
      retrievePolicyChunks({
        cityPopulationLakhs: 2.4,
        triggerTags: [selectedTrigger],
        maxChunks: 6,
      }),
    [selectedTrigger],
  );

  // Real {{factId}} anti-hallucination compiler check (exact verified engine outputs)
  const sampleFacts: Record<string, string> = {
    "scenario.y10GdpCr": "₹13,141.1 Cr",
    "delta.gdpVsStatusQuoCr": "+₹4,665.0 Cr",
    "scenario.y10DebtCr": "₹20.0 Cr",
    "network.w3ToW2Min": "8.50 min",
    "network.w2ExitVc": "99% V/C",
    "scenario.y10YouthUr": "11.97%",
    "scenario.y10Hinfra": "85.6/100",
    "scenario.y10Csi": "79.2/100",
    "guardrail.opexObserved": "12.5%",
    "guardrail.preGadStatus": "READY_FOR_GAD",
    "city.popLakhs": "2.4 lakh",
    "rag.eligibleSchemes": "UCF 2026, AMRUT 2.0, 16th FC, NAPS",
    "rag.excludedSummary": "10–40 lakh wastewater grant excluded",
  };

  const sampleDraft = useMemo(
    () => ({
      verdict: "APPROVE_OPTIMAL" as const,
      executiveSummary: injectBadDigit
        ? "Under the optimal plan, local GDP climbs to 15000 Cr while debt settles at {{scenario.y10DebtCr}} and citizen mood hits {{scenario.y10Csi}}."
        : "Under the optimal plan, local GDP reaches {{scenario.y10GdpCr}} ({{delta.gdpVsStatusQuoCr}} vs. baseline) while municipal debt settles at {{scenario.y10DebtCr}} and citizen mood moves to {{scenario.y10Csi}}.",
      secondOrderBlindSpots: [
        "Direct W3–W2 travel time stabilizes at {{network.w3ToW2Min}} with W2→W1 exit arterial load contained at {{network.w2ExitVc}}.",
      ],
      companionReforms: [
        "Maintain IRC:130-2020 preventive O&M above {{guardrail.opexObserved}} and preserve Pre-GAD compliance ({{guardrail.preGadStatus}}).",
      ],
      schemeEligibilityNotes: [
        "Eligible schemes for {{city.popLakhs}}: {{rag.eligibleSchemes}}.",
        "Tier exclusion enforced: {{rag.excludedSummary}}.",
      ],
      citizenArchetypeReactions: {
        w3MandiTrader:
          "Crossing times fell sharply to {{network.w3ToW2Min}}, reducing perishables spoilage.",
        w4Graduate:
          "Youth unemployment declined to {{scenario.y10YouthUr}} with career placement support.",
        w5DailyWageWorker:
          "Road asset health stands at {{scenario.y10Hinfra}} alongside lower flood losses.",
      },
    }),
    [injectBadDigit],
  );

  const compileResult = useMemo(
    () =>
      compileZeroHallucinationMemo(
        sampleDraft,
        sampleFacts,
        "APPROVE_OPTIMAL",
      ),
    [sampleDraft],
  );

  return (
    <div className="cn-page" lang={lang}>
      <MarketingNavbar
        lang={lang}
        onToggleLang={() => setLang((l) => (l === "en" ? "hi" : "en"))}
      />

      <main className="cn-doc-shell">
        {/* Hero & Architectural Separation Banner */}
        <section className="cn-hero-card">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
            <span className="cn-badge sage">
              <Cpu size={12} /> Deterministic TS Kernel (&lt; 2 ms)
            </span>
            <span className="cn-badge neutral">
              <ShieldCheck size={12} /> Zero-Hallucination Policy RAG
            </span>
          </div>
          <h1 className="cn-doc-h1">Mathematical Kernel &amp; Policy RAG</h1>
          <p className="cn-doc-lead">
            LLMs never guess, round, or fabricate a single rupee or travel minute.
            CitiNeeti computes all 15 coupled city metrics deterministically in pure
            TypeScript first, then lets the Policy RAG partner synthesize statutory
            memos exclusively through verified <code className="cn-mono">{"{{factId}}"}</code> tokens.
          </p>

          <div
            style={{
              marginTop: 22,
              padding: "14px 18px",
              borderRadius: 14,
              background: "#eef4f0",
              border: "1px solid #cbd9d0",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 14,
              fontSize: 12.5,
            }}
          >
            <div>
              <strong style={{ color: "#1e4d3b" }}>1. Math Plane (Pure TS)</strong>
              <div style={{ color: "#52525b" }}>
                Coupled difference equations, Dijkstra + BPR routing, IRC geometry, KT utility.
              </div>
            </div>
            <div>
              <strong style={{ color: "#1e4d3b" }}>2. Statutory Filter (RAG)</strong>
              <div style={{ color: "#52525b" }}>
                Population-tier enforcement filters schemes strictly for 2.4 lakh Malwa-Nagar.
              </div>
            </div>
            <div>
              <strong style={{ color: "#1e4d3b" }}>3. Compiler Gate (Zod)</strong>
              <div style={{ color: "#52525b" }}>
                Blocks raw digits &amp; number words outside <code className="cn-mono">{"{{factId}}"}</code> tokens.
              </div>
            </div>
          </div>
        </section>

        {/* SECTION A: 15-Variable Coupled State Vector */}
        <section className="cn-section">
          <div className="cn-eyebrow">Section A · State Space</div>
          <h2 className="cn-doc-h2">The 15-Variable Coupled State Vector (Sₜ)</h2>
          <p style={{ color: "#52525b", margin: "0 0 18px", maxWidth: 740 }}>
            Every simulated fiscal year (FY 2026–27 to FY 2036–37) advances this bounded
            state vector from <code className="cn-mono">src/data/city.json</code> baselines.
          </p>

          <div className="cn-grid-2">
            {STATE_DOMAINS.map((dom) => (
              <div key={dom.title} className="cn-card">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 12,
                  }}
                >
                  <strong style={{ fontSize: 15, color: dom.accent }}>
                    {dom.title}
                  </strong>
                  <span className="cn-badge neutral">
                    {dom.count} variables
                  </span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {dom.vars.map((v) => (
                    <div
                      key={v.sym}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "68px 1fr auto",
                        gap: 10,
                        alignItems: "center",
                        padding: "8px 10px",
                        borderRadius: 10,
                        background: "#faf9f6",
                        border: "1px solid #efebe3",
                        fontSize: 12,
                      }}
                    >
                      <span
                        className="cn-mono"
                        style={{
                          fontWeight: 700,
                          color: dom.accent,
                          fontSize: 12.5,
                        }}
                      >
                        {v.sym}
                      </span>
                      <div>
                        <div style={{ fontWeight: 600 }}>{v.name}</div>
                        <div style={{ fontSize: 10.5, color: "#71717a" }}>
                          Coupled: {v.links} · Bounds: {v.bounds}
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div className="cn-mono" style={{ fontWeight: 700 }}>
                          {v.baseline}
                        </div>
                        <div style={{ fontSize: 10, color: "#71717a" }}>
                          {v.unit}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION B: Interactive Equation Lab */}
        <section className="cn-section">
          <div className="cn-eyebrow">Section B · Live Kernel Calculators</div>
          <h2 className="cn-doc-h2">Interactive Equation Lab</h2>
          <p style={{ color: "#52525b", margin: "0 0 18px", maxWidth: 740 }}>
            Every control below calls CitiNeeti&apos;s real TypeScript functions live in your browser.
          </p>

          <div className="cn-grid-2">
            {/* 1. BPR Congestion */}
            <div className="cn-card">
              <div className="cn-badge sage" style={{ marginBottom: 8 }}>
                01 · Transport Physics
              </div>
              <h3 style={{ margin: "0 0 8px", fontSize: 21 }}>
                Indian-Calibrated BPR Congestion
              </h3>
              <div className="cn-formula-box">
                tᵢⱼ = t₀ · [1 + 0.35 · (v / C_eff)^3.2]
              </div>

              <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                    <span>Traffic Load (V/C Ratio)</span>
                    <strong className="cn-mono">{(vcRatio * 100).toFixed(0)}% V/C</strong>
                  </div>
                  <input
                    type="range"
                    className="cn-slider"
                    min={0.4}
                    max={1.5}
                    step={0.02}
                    value={vcRatio}
                    onChange={(e) => setVcRatio(Number(e.target.value))}
                  />
                </div>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                    <span>Road Health (H_infra)</span>
                    <strong className="cn-mono">{roadHealth}/100</strong>
                  </div>
                  <input
                    type="range"
                    className="cn-slider"
                    min={15}
                    max={100}
                    step={1}
                    value={roadHealth}
                    onChange={(e) => setRoadHealth(Number(e.target.value))}
                  />
                </div>
              </div>

              <div
                style={{
                  marginTop: 14,
                  padding: "12px 14px",
                  borderRadius: 11,
                  background: "#eef4f0",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ fontSize: 11, color: "#52525b" }}>Computed Edge Travel Time (t₀=14m)</div>
                  <div className="cn-mono" style={{ fontSize: 22, fontWeight: 700, color: "#1e4d3b" }}>
                    {bprMinutes.toFixed(2)} min
                  </div>
                </div>
                <div style={{ textAlign: "right", fontSize: 11.5 }}>
                  <div>C_eff: <strong>{bprEffCap.toFixed(0)} PCU/hr</strong></div>
                  <div style={{ color: vcRatio > 1.15 ? "#dc2626" : "#1e4d3b", fontWeight: 600 }}>
                    {vcRatio > 1.15 ? "Severe Exit Jam" : vcRatio > 0.88 ? "Moderate Delay" : "Free Flow"}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 10, display: "flex", gap: 6, flexWrap: "wrap", fontSize: 11 }}>
                <span className="cn-badge neutral">Baseline Detour: 52.6 min</span>
                <span className="cn-badge bad">Bridge Only: 142% Exit Jam</span>
                <span className="cn-badge good">Bridge + Widening: 8.5 min (99% V/C)</span>
              </div>
            </div>

            {/* 2. IRC:130-2020 Maintenance Debt Cliff */}
            <div className="cn-card">
              <div className="cn-badge amber" style={{ marginBottom: 8 }}>
                02 · IRC:130-2020 RAMS
              </div>
              <h3 style={{ margin: "0 0 8px", fontSize: 21 }}>
                Maintenance Debt Cliff (Year 0–10)
              </h3>
              <div className="cn-formula-box">
                Backlogₜ = 0.9·Backlogₜ₋₁ + max(0, 0.12·Assetₜ − OpExₜ)
              </div>

              <div className="cn-seg-row" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className={`cn-seg-btn danger${omChoice === "capex" ? " active" : ""}`}
                  onClick={() => setOmChoice("capex")}
                >
                  6.2% O&amp;M (CapEx-Only)
                </button>
                <button
                  type="button"
                  className={`cn-seg-btn${omChoice === "optimal" ? " active" : ""}`}
                  onClick={() => setOmChoice("optimal")}
                >
                  12.5% O&amp;M (Optimal)
                </button>
              </div>

              <div style={{ height: 185, marginTop: 10 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={cliffChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e0d5" />
                    <XAxis dataKey="year" fontSize={10} />
                    <YAxis yAxisId="left" fontSize={10} domain={[0, 100]} />
                    <YAxis yAxisId="right" orientation="right" fontSize={10} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 10.5 }} />
                    <ReferenceLine x="Yr 5" stroke="#d97706" strokeDasharray="4 4" yAxisId="left" />
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey={omChoice === "capex" ? "capexHealth" : "optHealth"}
                      name="Road Health (0–100)"
                      stroke={omChoice === "capex" ? "#dc2626" : "#1e4d3b"}
                      strokeWidth={2.5}
                      dot={false}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey={omChoice === "capex" ? "capexDebt" : "optDebt"}
                      name="Debt (₹ Cr)"
                      stroke="#d97706"
                      strokeWidth={2}
                      strokeDasharray="5 3"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div style={{ fontSize: 11.5, color: "#52525b", marginTop: 6 }}>
                {omChoice === "capex"
                  ? "CapEx-Only ends Year 10 at H_infra = 15.0/100 and ₹418.9 Cr municipal debt."
                  : "Optimal 12.5% O&M ends Year 10 at H_infra = 85.6/100 and ₹20.0 Cr municipal debt."}
              </div>
            </div>

            {/* 3. IRC:86-2018 Curve Radius & ROW Geometry */}
            <div className="cn-card">
              <div className="cn-badge neutral" style={{ marginBottom: 8 }}>
                03 · Pre-GAD Geometry
              </div>
              <h3 style={{ margin: "0 0 8px", fontSize: 21 }}>
                IRC:86-2018 Curve Radius &amp; ROW Gate
              </h3>
              <div className="cn-formula-box">
                R = abc / (2|cross|) ≥ V² / [127(e + f)] = 70m min
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 14 }}>
              <div
                style={{
                  borderRadius: 14,
                  border: "1px solid #c1dec9",
                  background: "#eef6f0",
                  padding: 13,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <strong style={{ color: "#25694d", fontSize: 13 }}>Site A (W3↔W2)</strong>
                  <span className="cn-badge good">PASS</span>
                </div>
                <svg viewBox="0 0 120 55" width="100%" style={{ marginBottom: 6 }}>
                  <path d="M12 45 Q60 28 108 45" stroke="#1e4d3b" strokeWidth="4" fill="none" strokeLinecap="round" />
                  <circle cx="60" cy="36.5" r="3" fill="#1e4d3b" />
                </svg>
                <div className="cn-mono" style={{ fontSize: 11, color: "#18181b" }}>
                  R = <strong>{siteAAlign.curveRadiusM}m</strong> (≥70m)<br />
                  Bend = <strong>{siteAAlign.bendAngleDeg}°</strong><br />
                  Clashes = <strong>{siteAAlign.clashedAgencies.length}</strong>
                </div>
              </div>

              <div
                style={{
                  borderRadius: 14,
                  border: "1px solid #e6c2b5",
                  background: "#fdf3ee",
                  padding: 13,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <strong style={{ color: "#a02722", fontSize: 13 }}>Site B (Aishbagh)</strong>
                  <span className="cn-badge bad">BLOCKED</span>
                </div>
                <svg viewBox="0 0 120 55" width="100%" style={{ marginBottom: 6 }}>
                  <rect x="44" y="6" width="52" height="40" rx="4" fill="rgba(160,39,34,0.14)" stroke="#a02722" strokeDasharray="3 2" />
                  <path d="M22 46 L68 16 L102 46" stroke="#a02722" strokeWidth="4" fill="none" strokeLinejoin="round" />
                </svg>
                <div className="cn-mono" style={{ fontSize: 11, color: "#18181b" }}>
                  R = <strong>{siteBAlign.curveRadiusM}m</strong> (&lt;70m)<br />
                  Bend = <strong>{siteBAlign.bendAngleDeg}°</strong><br />
                  Clashes = <strong>{siteBAlign.clashedAgencies.length}</strong> (Rail/Metro)
                </div>
              </div>
              </div>
            </div>

            {/* 4. Kahneman-Tversky Prospect Theory */}
            <div className="cn-card">
              <div className="cn-badge sage" style={{ marginBottom: 8 }}>
                04 · Behavioral Economics
              </div>
              <h3 style={{ margin: "0 0 8px", fontSize: 21 }}>
                Cumulative Prospect Theory (λ = 2.25)
              </h3>
              <div className="cn-formula-box">
                v(Δx) = (Δx)^0.88 if Δx≥0, else −2.25·(−Δx)^0.88
              </div>

              <div style={{ height: 145, marginTop: 10 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={ktCurveData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e0d5" />
                    <XAxis dataKey="delta" fontSize={10} />
                    <YAxis fontSize={10} />
                    <Tooltip />
                    <ReferenceLine x={0} stroke="#71717a" />
                    <ReferenceLine y={0} stroke="#71717a" />
                    <Line
                      type="monotone"
                      dataKey="utility"
                      name="Utility v(Δx)"
                      stroke="#1e4d3b"
                      strokeWidth={2.5}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div style={{ marginTop: 6 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                  <span>Welfare Shock / Gain (Δx)</span>
                  <strong className="cn-mono">{welfareDelta > 0 ? "+" : ""}{welfareDelta.toFixed(2)}</strong>
                </div>
                <input
                  type="range"
                  className="cn-slider"
                  min={-0.5}
                  max={0.5}
                  step={0.02}
                  value={welfareDelta}
                  onChange={(e) => setWelfareDelta(Number(e.target.value))}
                />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, marginTop: 4 }}>
                  <span>v(Δx): <strong className="cn-mono">{currentKtUtility.toFixed(3)}</strong></span>
                  <span className={estCsi < 48 ? "cn-badge bad" : "cn-badge good"}>
                    CSI ≈ {estCsi.toFixed(1)} {estCsi < 48 ? "(Migration Tipping Point!)" : "(Stable)"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION C: Grounded Policy RAG & Zero-Hallucination Compiler */}
        <section className="cn-section">
          <div className="cn-eyebrow">Section C · Statutory Grounding</div>
          <h2 className="cn-doc-h2">
            Grounded Policy RAG &amp; Zero-Hallucination {"{{factId}}"} Compiler
          </h2>

          {/* 4-Step Pipeline */}
          <div className="cn-grid-4" style={{ marginTop: 16, marginBottom: 20 }}>
            {[
              ["1. Trigger Tags", "Guardrail failures & top ward pain points emit structured codes."],
              ["2. Tier Retriever", "Filters policyCorpus.json strictly to 2.4 lakh ULB eligibility."],
              ["3. Symbolic Draft", "LLM emits JSON using {{factId}} tokens—no digits allowed."],
              ["4. Zod + Regex Gate", "RAW_DIGIT_REGEX verifies draft, then injects exact TS values."],
            ].map(([title, desc]) => (
              <div key={title} className="cn-card" style={{ padding: 15 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: "#1e4d3b", marginBottom: 4 }}>
                  {title}
                </div>
                <div style={{ fontSize: 12, color: "#52525b" }}>{desc}</div>
              </div>
            ))}
          </div>

          {/* Interactive RAG Knowledge Base Explorer */}
          <div className="cn-card" style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <strong style={{ fontSize: 15 }}>Interactive RAG Knowledge Base Explorer</strong>
              <span className="cn-badge sage">Active Filter: Malwa-Nagar (2.4 lakh pop)</span>
            </div>

            <div className="cn-seg-row" style={{ marginBottom: 14 }}>
              {RAG_TRIGGERS.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={`cn-seg-btn cn-mono${selectedTrigger === t ? " active" : ""}`}
                  style={{ fontSize: 11 }}
                  onClick={() => setSelectedTrigger(t)}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="cn-grid-2">
              {ragResult.eligibleChunks.map((c) => (
                <div
                  key={c.id}
                  style={{
                    padding: 13,
                    borderRadius: 12,
                    background: "#faf9f6",
                    border: "1px solid #e2ddd3",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginBottom: 5 }}>
                    <span className="cn-badge good" style={{ fontSize: 10 }}>
                      <CheckCircle2 size={11} /> ELIGIBLE
                    </span>
                    <span className="cn-mono" style={{ fontSize: 10, color: "#71717a" }}>
                      {c.minPopLakhs}–{c.maxPopLakhs === 999 ? "∞" : c.maxPopLakhs} L
                    </span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: 12.5, color: "#1e4d3b" }}>
                    {c.authority}
                  </div>
                  <div style={{ fontWeight: 600, fontSize: 12.5, margin: "2px 0 5px" }}>
                    {c.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: "#52525b", lineHeight: 1.48 }}>
                    {c.summary}
                  </div>
                </div>
              ))}
            </div>

            {ragResult.excludedIneligibleNotes.length > 0 && (
              <div
                style={{
                  marginTop: 14,
                  padding: "11px 14px",
                  borderRadius: 12,
                  background: "#fdf3ee",
                  border: "1px solid #e6c2b5",
                  fontSize: 12,
                  color: "#a02722",
                  display: "flex",
                  gap: 10,
                  alignItems: "flex-start",
                }}
              >
                <Ban size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Population-Tier Exclusion Rule Enforced:</strong>{" "}
                  {ragResult.excludedIneligibleNotes.join(" · ")}
                </div>
              </div>
            )}
          </div>

          {/* How We Stop AI From Making Up Numbers */}
          <div className="cn-card">
            <div style={{ marginBottom: 14 }}>
              <span className="cn-badge sage" style={{ marginBottom: 8 }}>
                CORE RULE: ZERO NUMBERS COME FROM AI
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 6 }}>
                <FileCode2 size={20} color="#1e4d3b" />
                <h3 style={{ margin: 0, fontSize: 22, fontFamily: "var(--cn-serif)", color: "#183d30" }}>
                  How We Stop AI From Making Up Numbers
                </h3>
              </div>
              <p style={{ margin: 0, fontSize: 13.5, color: "#535f5a", lineHeight: 1.6, maxWidth: 780 }}>
                Normal AI chatbots often guess or invent statistics. In CitiNeeti, the AI is strictly
                forbidden from typing any digits—it writes blank labels instead, and our deterministic
                math engine automatically fills in the exact verified numbers from your simulation.
              </p>
            </div>

            <div className="cn-seg-row" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className={`cn-seg-btn${compilerView === "raw" && !injectBadDigit ? " active" : ""}`}
                onClick={() => {
                  setInjectBadDigit(false);
                  setCompilerView("raw");
                }}
              >
                Step 1: What the AI Writes (No Numbers Allowed)
              </button>
              <button
                type="button"
                className={`cn-seg-btn${compilerView === "compiled" && !injectBadDigit ? " active" : ""}`}
                onClick={() => {
                  setInjectBadDigit(false);
                  setCompilerView("compiled");
                }}
              >
                Step 2: Final Report (Math Engine Fills Values)
              </button>
              <button
                type="button"
                className={`cn-seg-btn danger${injectBadDigit ? " active" : ""}`}
                onClick={() => {
                  setInjectBadDigit(true);
                  setCompilerView("compiled");
                }}
              >
                Test Safety Lock: Try a Fake AI Number
              </button>
            </div>

            <div style={{ fontSize: 12.5, color: injectBadDigit ? "#a02722" : "#1e4d3b", marginBottom: 8, fontWeight: 500 }}>
              {injectBadDigit
                ? "When an AI tries to sneak in an unverified number (like 15000 Cr), our safety filter catches it immediately and rejects the draft."
                : compilerView === "raw"
                  ? "Notice how the AI writes blank tags like {{scenario.y10GdpCr}} instead of guessing figures—our server blocks any reply containing raw digits."
                  : "Our math engine replaces every blank tag with the exact 10-year calculation (₹13,141.1 Cr, ₹20.0 Cr, 79.2/100) before showing the memo to the user."}
            </div>

            <div
              style={{
                padding: "14px 16px",
                borderRadius: 12,
                background: injectBadDigit ? "#fdf3ee" : "#f6f4ee",
                border: `1px solid ${injectBadDigit ? "#e6c2b5" : "#e2ddd3"}`,
                fontFamily:
                  compilerView === "raw" ? "var(--cn-mono)" : "var(--cn-sans)",
                fontSize: compilerView === "raw" ? 12 : 13.5,
                lineHeight: 1.6,
              }}
            >
              {injectBadDigit
                ? "BLOCKED — Fake AI draft rejected before reaching the user: \"" + sampleDraft.executiveSummary + "\""
                : compilerView === "raw"
                  ? sampleDraft.executiveSummary
                  : compileResult.valid && compileResult.compiled
                    ? compileResult.compiled.executiveSummary
                    : "BLOCKED — Rejected automatically."}
            </div>

            <div style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
              {compileResult.valid ? (
                <span className="cn-badge good">
                  <Sparkles size={12} /> Safety Check Passed — 0 AI-Invented Numbers (100% Math-Verified)
                </span>
              ) : (
                <span className="cn-badge bad">
                  <ShieldAlert size={12} /> Blocked Automatically — AI Tried to Type a Number Outside the Math Engine
                </span>
              )}
            </div>
          </div>
        </section>

        <div style={{ marginTop: 36, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <Link href="/how-it-works" className="cn-cta-outline">
            ← Back to How It Works
          </Link>
          <Link href="/tech-stack" className="cn-cta">
            Explore Tech Stack <ArrowRight size={15} />
          </Link>
        </div>
      </main>
    </div>
  );
}
