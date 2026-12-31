"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Ban,
  Bot,
  CheckCircle2,
  Cpu,
  Globe,
  MousePointer2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import cityData from "@/data/city.json";
import type {
  ChoroplethLens,
  PolicyVector,
  ShockEvent,
  WardId,
} from "@/lib/engine/types";
import { rankInterventions } from "@/lib/engine/triageRanker";
import { screenBridgeAlignment } from "@/lib/engine/guardrails";
import { retrievePolicyChunks } from "@/lib/rag/ragRetriever";
import { compileZeroHallucinationMemo } from "@/lib/ai/validate";
import { THEME_META, type ThemeId } from "@/components/world/themes";
import { centers, color, paths } from "@/components/world/plan";
import MarketingNavbar, { type UiLang } from "./MarketingNavbar";
import { ClonedCityMap } from "./ClonedCityMap";
import { SIM_PRESETS, buildRealSceneBundle, formatCr } from "./simSnapshots";

type ConsultingMode = "drift" | "sandbox" | "crisis";
type CorridorChoice = "none" | "siteA" | "siteA_widen" | "siteB";
type AiWorkflowTab = "diagnose" | "recommend" | "stress";

const THEMES: Array<[ThemeId, string]> = [
  ["city", "City"],
  ["coastal", "Coastal"],
  ["beach", "Beach"],
  ["mountain", "Mountain"],
];

const RAG_TAGS = [
  "MAINTENANCE_CLIFF",
  "PRE_GAD_CLASH",
  "W5_MONSOON_EXPOSURE",
  "W4_YOUTH_JOBLESSNESS",
  "OPTIMAL_BUNDLE",
] as const;

const PORTALS = [
  ["e-NagarPalika 2.0", "Feeds tax & billing records so CitiNeeti projects own-source revenue growth."],
  ["ABPAS 3.0 + GARUD", "Supplies plot & permit boundaries so new bridges are screened before tender."],
  ["Smart City ICCC", "Streams traffic & flood alerts to calibrate realistic crisis stress tests."],
  ["CityFinance", "Provides audited municipal accounts to check bond & grant bankability."],
  ["PM GatiShakti NMP", "Overlays Railways & Metro corridors to flag multi-agency land clashes early."],
] as const;

export default function HowItWorksWalkthrough() {
  const [lang, setLang] = useState<UiLang>("en");

  // Module 1
  const [twinMode, setTwinMode] = useState<"malwa" | "indore">("malwa");
  const [theme, setTheme] = useState<ThemeId>("city");
  const [selectedWard, setSelectedWard] = useState<WardId>("W3");

  // Module 2
  const [modeTab, setModeTab] = useState<ConsultingMode>("sandbox");
  const [omPct, setOmPct] = useState(12.5);
  const [youthCr, setYouthCr] = useState(12);
  const [drainCr, setDrainCr] = useState(14);
  const [gisTax, setGisTax] = useState(true);
  const [shockFlood, setShockFlood] = useState(true);
  const [shockFactory, setShockFactory] = useState(false);
  const [shockMigrate, setShockMigrate] = useState(false);

  // Module 3
  const [corridor, setCorridor] = useState<CorridorChoice>("siteA_widen");

  // Module 4
  const [lens, setLens] = useState<ChoroplethLens>("traffic");
  const [lensYear, setLensYear] = useState(5);

  // Module 5
  const [aiTab, setAiTab] = useState<AiWorkflowTab>("diagnose");
  const [ragTag, setRagTag] =
    useState<(typeof RAG_TAGS)[number]>("W5_MONSOON_EXPOSURE");
  const [compilerView, setCompilerView] = useState<"raw" | "compiled">("raw");
  const [injectBadDigit, setInjectBadDigit] = useState(false);

  const m1Bundle = useMemo(
    () => buildRealSceneBundle(SIM_PRESETS.optimal, 5, "traffic"),
    [],
  );

  const triageRows = useMemo(
    () => rankInterventions(SIM_PRESETS.statusQuo),
    [],
  );

  const m2Bundle = useMemo(() => {
    const base: PolicyVector =
      modeTab === "drift"
        ? { ...SIM_PRESETS.statusQuo }
        : {
            ...SIM_PRESETS.optimal,
            opexRatio: omPct / 100,
            youthCounselingCr: youthCr,
            floodDrainCr: drainCr,
            taxComplianceBoost: gisTax ? 0.12 : 0,
          };
    const shock: ShockEvent =
      modeTab === "crisis"
        ? {
            floodW5: shockFlood ? 0.85 : 0,
            factoryW2: shockFactory ? 0.18 : 0,
            migrationW6: shockMigrate ? 0.15 : 0,
          }
        : {};
    return buildRealSceneBundle(
      base,
      modeTab === "crisis" ? 3 : 5,
      "traffic",
      shock,
    );
  }, [modeTab, omPct, youthCr, drainCr, gisTax, shockFlood, shockFactory, shockMigrate]);

  const m3Bundle = useMemo(() => {
    const policy: PolicyVector = {
      ...SIM_PRESETS.optimal,
      bridgeSite:
        corridor === "none" ? "none" : corridor === "siteB" ? "siteB" : "siteA",
      bridgeW3W2: corridor !== "none",
      widenW2Exit: corridor === "siteA_widen",
    };
    const bundle = buildRealSceneBundle(policy, 5, "traffic");
    const align = screenBridgeAlignment(policy.bridgeSite);
    return { ...bundle, align, camera: corridor === "siteB" ? "Site B" : "Site A" };
  }, [corridor]);

  const m4Bundle = useMemo(
    () =>
      buildRealSceneBundle(
        SIM_PRESETS.optimal,
        lensYear,
        lens,
        lens === "flood" ? { floodW5: 0.85 } : {},
      ),
    [lens, lensYear],
  );

  const ragResult = useMemo(
    () =>
      retrievePolicyChunks({
        cityPopulationLakhs: 2.4,
        triggerTags: [ragTag],
        maxChunks: 5,
      }),
    [ragTag],
  );

  const sampleFacts: Record<string, string> = {
    "scenario.y10GdpCr": "₹13,141.1 Cr",
    "delta.gdpVsStatusQuoCr": "+₹4,665.0 Cr",
    "scenario.y10DebtCr": "₹20.0 Cr",
    "scenario.y10Csi": "79.2/100",
    "network.w3ToW2Min": "8.50 min",
    "network.w2ExitVc": "99% V/C",
    "scenario.y10YouthUr": "11.97%",
    "scenario.y10Hinfra": "85.6/100",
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
        ? "Under this plan GDP jumps to 15000 Cr with debt at {{scenario.y10DebtCr}} and mood at {{scenario.y10Csi}}."
        : "Year-10 GDP reaches {{scenario.y10GdpCr}} ({{delta.gdpVsStatusQuoCr}} vs. baseline) with debt at {{scenario.y10DebtCr}} and mood at {{scenario.y10Csi}}.",
      secondOrderBlindSpots: [
        "W3–W2 crossing takes {{network.w3ToW2Min}} while W2→W1 exit arterial holds at {{network.w2ExitVc}}.",
      ],
      companionReforms: [
        "Keep IRC:130-2020 O&M above {{guardrail.opexObserved}} and Pre-GAD status at {{guardrail.preGadStatus}}.",
      ],
      schemeEligibilityNotes: [
        "Eligible for {{city.popLakhs}}: {{rag.eligibleSchemes}}.",
        "Exclusion applied: {{rag.excludedSummary}}.",
      ],
      citizenArchetypeReactions: {
        w3MandiTrader:
          "Mandi-to-mill runs dropped to {{network.w3ToW2Min}} with lower spoilage.",
        w4Graduate:
          "Graduate unemployment improved to {{scenario.y10YouthUr}} via placement support.",
        w5DailyWageWorker:
          "Asset health stands at {{scenario.y10Hinfra}} with reduced monsoon risk.",
      },
    }),
    [injectBadDigit],
  );

  const compileRes = useMemo(
    () =>
      compileZeroHallucinationMemo(sampleDraft, sampleFacts, "APPROVE_OPTIMAL"),
    [sampleDraft],
  );

  const meta = THEME_META[theme];
  const scrollTo = (id: string) => {
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const activeWardObj = cityData.wards.find((w) => w.id === selectedWard) ?? cityData.wards[0];

  return (
    <div className="cn-page" lang={lang}>
      <MarketingNavbar
        lang={lang}
        onToggleLang={() => setLang((l) => (l === "en" ? "hi" : "en"))}
      />

      {/* HERO & END-TO-END FLOW RIBBON */}
      <section className="cn-band cn-band-paper">
        <div className="cn-band-inner">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" />
            Guided Feature &amp; AI Walkthrough
          </div>
          <h1 className="cn-display-serif" style={{ maxWidth: 960 }}>
            How CitiNeeti works: <em>Every control explained</em> before you test it.
          </h1>
          <p className="cn-hero-sub">
            You don&apos;t need to be an economist or civil engineer to run a 10-year city plan.
            Each module below explains what a control does in real life, lets you try it on our
            living 3D city, and tells you immediately how the roadmap changed.
          </p>

          <div className="cn-flow-ribbon">
            {(
              [
                ["m1", "01", "Dual 3D City Twins", "Meet Malwa-Nagar & real Indore"],
                ["m2", "02", "Budget & Crisis Modes", "Test ₹100 Cr choices & shocks"],
                ["m3", "03", "Bridges & Safety Checks", "Prevent detours & land clashes"],
                ["m5", "04", "Grounded AI Partner", "Policy rules without fake numbers"],
              ] as const
            ).map(([id, num, title, sub]) => (
              <button
                key={id}
                type="button"
                className="cn-flow-node"
                onClick={() => scrollTo(id)}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                  <span className="cn-step-pill">{num}</span>
                  <ArrowRight size={14} color="#194b38" />
                </div>
                <strong style={{ fontSize: 16.5, fontWeight: 600, letterSpacing: "-0.02em", color: "#0e1310", marginTop: 6 }}>
                  {title}
                </strong>
                <span style={{ fontSize: 12.5, color: "#425048" }}>{sub}</span>
              </button>
            ))}
          </div>

          {/* Global 5-Map Analysis Toggle — updates EVERY 3D map across this page */}
          <div style={{ marginTop: 32 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
              <span className="cn-micro-eyebrow">Active Map Across All Modules</span>
              <span style={{ fontSize: 12.5, color: "#425048" }}>
                Analyzing: <strong style={{ color: "#194b38" }}>{twinMode === "indore" ? "Realistic Indore (OSM 6-Ward Twin)" : `Malwa-Nagar · ${meta.name}`}</strong>
              </span>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                border: "1px solid rgba(25, 75, 56, 0.12)",
                borderRadius: 10,
                overflow: "hidden",
                background: "#ffffff",
                boxShadow: "0 1px 2px rgba(14, 19, 16, 0.03)",
              }}
              role="tablist"
              aria-label="Global map selector"
            >
              {THEMES.map(([id, lbl], idx) => {
                const active = twinMode === "malwa" && theme === id;
                return (
                  <button
                    key={`top-${id}`}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`cn-five-tab${active ? " active" : ""}`}
                    onClick={() => {
                      setTwinMode("malwa");
                      setTheme(id);
                    }}
                  >
                    <span className="cn-mono" style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.78 }}>
                      0{idx + 1}
                    </span>
                    <span>{lbl}</span>
                  </button>
                );
              })}
              <button
                type="button"
                role="tab"
                aria-selected={twinMode === "indore"}
                className={`cn-five-tab${twinMode === "indore" ? " active" : ""}`}
                onClick={() => setTwinMode("indore")}
              >
                <span className="cn-mono" style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.78 }}>
                  05
                </span>
                <span>Realistic Indore</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 1 — Dual Spatial Digital Twins */}
      <section id="m1" className="cn-band cn-band-white">
        <div className="cn-band-inner">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 14, marginBottom: 18 }}>
            <div>
              <div className="cn-micro-eyebrow">
                <span className="cn-eyebrow-dot" /> Module 01 · Dual Spatial Digital Twins
              </div>
              <h2 className="cn-section-serif">Two ways to explore: Malwa-Nagar &amp; real Indore</h2>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className={`cn-seg-btn${twinMode === "malwa" ? " active" : ""}`} onClick={() => setTwinMode("malwa")}>
                Malwa-Nagar (Sandbox)
              </button>
              <button type="button" className={`cn-seg-btn${twinMode === "indore" ? " active" : ""}`} onClick={() => setTwinMode("indore")}>
                Indore (Real Streets)
              </button>
              {twinMode === "indore" && (
                <Link href="/indore" className="cn-cta-outline" style={{ padding: "6px 14px", fontSize: 12 }}>
                  Open /indore <ArrowUpRight size={13} />
                </Link>
              )}
            </div>
          </div>

          <div className="cn-guide-box" style={{ marginBottom: 18 }}>
            <div className="cn-guide-title">Control Guide — Understand Before You Test</div>
            <div className="cn-guide-grid">
              <div><strong>Malwa-Nagar:</strong> A safe practice city calibrated to real Indian Tier-3 town budgets, markets, and flood risks.</div>
              <div><strong>Indore Twin:</strong> Real streets, buildings, and moving traffic built from OpenStreetMap data to prove the approach works on real geography.</div>
              <div><strong>5 Map Tabs:</strong> Switch between City, Coastal, Beach, Mountain, or Realistic Indore directly above the map to compare biomes and real streets.</div>
            </div>
          </div>

          {/* 5-City selector strip ABOVE a bigger map stage (City, Coastal, Beach, Mountain, Realistic Indore) */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
              border: "1px solid rgba(25, 75, 56, 0.2)",
              borderRadius: 8,
              overflow: "hidden",
              background: "#fdfcfa",
              marginBottom: 14,
            }}
            role="tablist"
            aria-label="Five City Maps"
          >
            {THEMES.map(([id, lbl], idx) => {
              const active = twinMode === "malwa" && theme === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`cn-five-tab${active ? " active" : ""}`}
                  onClick={() => {
                    setTwinMode("malwa");
                    setTheme(id);
                  }}
                >
                  <span className="cn-mono" style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.78 }}>
                    0{idx + 1}
                  </span>
                  <span>{lbl}</span>
                </button>
              );
            })}
            <button
              type="button"
              role="tab"
              aria-selected={twinMode === "indore"}
              className={`cn-five-tab${twinMode === "indore" ? " active" : ""}`}
              onClick={() => setTwinMode("indore")}
            >
              <span className="cn-mono" style={{ fontSize: 10.5, fontWeight: 700, opacity: 0.78 }}>
                05
              </span>
              <span>Realistic Indore</span>
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1.32fr 0.88fr", gap: 22 }} className="cn-grid-2-flex">
            <div className="cn-map-box" style={{ height: 590, position: "relative" }}>
              <div className="cn-stage-pill sage" style={{ top: 14, right: 14 }}>
                <Globe size={13} /> {twinMode === "indore" ? "Real Indore · 6-Ward OSM Twin" : `Malwa-Nagar · ${meta.name}`}
              </div>
              {twinMode === "indore" ? (
                <iframe
                  src="/indore"
                  title="Realistic Indore 6-Ward Digital Twin"
                  style={{ width: "100%", height: "100%", border: 0, display: "block", background: "#faf8f5" }}
                />
              ) : (
                <ClonedCityMap snap={m1Bundle.snap} camera={selectedWard} theme={theme} expanded showPins showZoom />
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div className="cn-grid-2" style={{ gap: 10 }}>
                {cityData.wards.map((w) => {
                  const id = w.id as WardId;
                  const active = selectedWard === id;
                  return (
                    <button key={w.id} type="button" className={`cn-ward-card${active ? " active" : ""}`} onClick={() => setSelectedWard(id)}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                        <span className="cn-mono" style={{ fontWeight: 700, color: "#1e4d3b" }}>{w.id}</span>
                        <span style={{ fontSize: 10.5, color: "#606c66" }}>{(w.pop / 1000).toFixed(0)}k residents</span>
                      </div>
                      <div style={{ fontWeight: 650, fontSize: 12.5, color: "#183d30" }}>{w.name}</div>
                      <div style={{ fontSize: 11, color: "#535f5a", marginTop: 4, lineHeight: 1.4 }}>{w.bottleneck}</div>
                    </button>
                  );
                })}
              </div>

              <div className="cn-feedback-banner" style={{ marginTop: "auto" }}>
                <strong>What just changed:</strong>{" "}
                {twinMode === "indore"
                  ? `You switched the context to the real 6-ward Indore twin—click "Open /indore" to inspect actual extruded streets and traffic signals. The practice camera is still focused on ${activeWardObj.id} (${activeWardObj.name}).`
                  : `Camera focused on ${activeWardObj.id} — ${activeWardObj.name} (${(activeWardObj.pop / 1000).toFixed(0)}k people, ${(activeWardObj.gdpShare * 100).toFixed(0)}% of city GDP). Main challenge: ${activeWardObj.bottleneck}.`}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 2 — Three Consulting Modes & ₹100 Cr Policy Console */}
      <section id="m2" className="cn-band cn-band-paper">
        <div className="cn-band-inner">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" /> Module 02 · Budget Choices &amp; Stress Tests
          </div>
          <h2 className="cn-section-serif">Three ways to test a ₹100 Cr annual city budget</h2>

          <div className="cn-guide-box" style={{ margin: "16px 0 18px" }}>
            <div className="cn-guide-title">Control Guide — Understand Before You Test</div>
            <div className="cn-guide-grid">
              <div><strong>Status-Quo Drift:</strong> Shows what happens if the city does nothing new—and ranks which low-cost fixes give the highest social return per ₹10 Cr.</div>
              <div><strong>Policy Sandbox:</strong> Lets you spend ₹100 Cr across upkeep (stops road decay), youth skilling (creates jobs), drainage (stops floods), and digital tax mapping (adds fair revenue).</div>
              <div><strong>Crisis Stress-Test:</strong> Hits your budget plan with sudden monsoon floods, factory job losses, or rapid migration to see if it holds up.</div>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
            {(
              [
                ["drift", "1. Status-Quo & High-Impact Fixes"],
                ["sandbox", "2. Policy Sandbox (Move Sliders)"],
                ["crisis", "3. Crisis Stress-Test (Add Shocks)"],
              ] as const
            ).map(([m, lbl]) => (
              <button
                key={m}
                type="button"
                className={`cn-seg-btn${m === "crisis" ? " amber" : ""}${modeTab === m ? " active" : ""}`}
                style={{ flex: "none", padding: "9px 16px" }}
                onClick={() => setModeTab(m)}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 16 }}>
            {[
              ["City GDP", formatCr(m2Bundle.state.GDP)],
              ["Municipal Debt", formatCr(m2Bundle.state.debt)],
              ["Youth Joblessness", `${(m2Bundle.state.U_youth * 100).toFixed(2)}%`],
              ["Citizen Mood", `${m2Bundle.state.CSI.toFixed(1)} / 100`],
              ["Road Health", `${m2Bundle.state.H_infra.toFixed(1)} / 100`],
            ].map(([k, v]) => (
              <div key={k} className="cn-card" style={{ padding: "13px 16px" }}>
                <div style={{ fontSize: 11, color: "#606c66", fontWeight: 600 }}>{k}</div>
                <div style={{ fontFamily: "var(--cn-serif)", fontSize: 23, color: "#183d30", marginTop: 2 }}>{v}</div>
              </div>
            ))}
          </div>

          <div className="cn-card">
            {modeTab === "drift" && (
              <div>
                <h3 style={{ margin: "0 0 8px", fontSize: 21 }}>Which ₹10 Cr spends help citizens the most?</h3>
                <p style={{ margin: "0 0 12px", fontSize: 13, color: "#535f5a" }}>
                  Instead of assuming expensive new buildings always win, CitiNeeti checks every option&apos;s 10-year ripple effect per ₹10 Cr invested:
                </p>
                <div className="cn-table-wrap">
                  <table className="cn-table">
                    <thead>
                      <tr>
                        <th>Rank</th>
                        <th>Policy Fix</th>
                        <th>Cost</th>
                        <th>Impact Score</th>
                        <th>GDP Gain / ₹10 Cr</th>
                        <th>Mood Gain / ₹10 Cr</th>
                      </tr>
                    </thead>
                    <tbody>
                      {triageRows.map((row) => (
                        <tr key={row.id}>
                          <td className="cn-mono"><strong>#{row.rank}</strong></td>
                          <td><strong>{row.label}</strong></td>
                          <td className="cn-mono">₹{row.costCr.toFixed(1)} Cr</td>
                          <td className="cn-mono" style={{ color: "#1e4d3b", fontWeight: 700 }}>{row.priorityScore.toFixed(3)}</td>
                          <td className="cn-mono">+₹{row.marginalGdpLiftPer10Cr.toFixed(1)} Cr</td>
                          <td className="cn-mono">+{row.marginalCsiLiftPer10Cr.toFixed(2)} pt</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {modeTab === "sandbox" && (
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                  <SlidersHorizontal size={17} color="#1e4d3b" />
                  <h3 style={{ margin: 0, fontSize: 21 }}>Try rebalancing the annual budget</h3>
                </div>
                <div className="cn-grid-3">
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 600 }}>
                      <span>Routine Upkeep (O&amp;M Floor)</span>
                      <span className={omPct >= 12 ? "cn-badge good" : "cn-badge bad"}>{omPct.toFixed(1)}%</span>
                    </div>
                    <input type="range" className="cn-slider" min={6} max={16} step={0.5} value={omPct} onChange={(e) => setOmPct(Number(e.target.value))} />
                    <div style={{ fontSize: 11, color: "#606c66" }}>Keeps existing roads &amp; drains from crumbling into costly repairs.</div>
                  </div>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 600 }}>
                      <span>Youth Skilling (Ward 4)</span>
                      <span className="cn-mono">₹{youthCr} Cr</span>
                    </div>
                    <input type="range" className="cn-slider" min={0} max={24} step={1} value={youthCr} onChange={(e) => setYouthCr(Number(e.target.value))} />
                    <div style={{ fontSize: 11, color: "#606c66" }}>Connects university graduates with local factories via apprenticeships.</div>
                  </div>
                  <div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 600 }}>
                      <span>Riverside Drainage (Ward 5)</span>
                      <span className="cn-mono">₹{drainCr} Cr</span>
                    </div>
                    <input type="range" className="cn-slider" min={0} max={28} step={2} value={drainCr} onChange={(e) => setDrainCr(Number(e.target.value))} />
                    <div style={{ fontSize: 11, color: "#606c66" }}>Protects low-income riverside homes from annual monsoon waterlogging.</div>
                  </div>
                </div>
                <div style={{ marginTop: 14 }}>
                  <button type="button" className={`cn-seg-btn${gisTax ? " active" : ""}`} style={{ flex: "none" }} onClick={() => setGisTax((g) => !g)}>
                    Digital Property-Tax Mapping (GIS): {gisTax ? "ON — fair collection boost" : "OFF"}
                  </button>
                </div>
              </div>
            )}

            {modeTab === "crisis" && (
              <div>
                <h3 style={{ margin: "0 0 8px", fontSize: 21 }}>Hit your plan with real-world Year 3 emergencies</h3>
                <div className="cn-seg-row" style={{ marginTop: 12 }}>
                  <button type="button" className={`cn-seg-btn amber${shockFlood ? " active" : ""}`} onClick={() => setShockFlood((v) => !v)}>
                    Heavy Monsoon Flood (Ward 5)
                  </button>
                  <button type="button" className={`cn-seg-btn danger${shockFactory ? " active" : ""}`} onClick={() => setShockFactory((v) => !v)}>
                    Factory Slowdown (-18% jobs)
                  </button>
                  <button type="button" className={`cn-seg-btn amber${shockMigrate ? " active" : ""}`} onClick={() => setShockMigrate((v) => !v)}>
                    Sudden Migration (+15% inflow)
                  </button>
                </div>
              </div>
            )}

            <div className={`cn-feedback-banner${modeTab === "sandbox" && omPct < 12 ? " bad" : modeTab === "crisis" && (shockFlood || shockFactory || shockMigrate) ? " warn" : ""}`}>
              <strong>What just changed:</strong>{" "}
              {modeTab === "drift" &&
                `Under Status-Quo Drift, Year 5 GDP reaches ${formatCr(m2Bundle.state.GDP)} while debt sits at ${formatCr(m2Bundle.state.debt)}. Routine upkeep (12% O&M Floor) and fair GIS tax mapping deliver the strongest long-term gains per ₹10 Cr spent.`}
              {modeTab === "sandbox" &&
                (omPct < 12
                  ? `Warning: lowering upkeep to ${omPct.toFixed(1)}% breaks the 12% safety floor, driving Road Health down to ${m2Bundle.state.H_infra.toFixed(1)}/100 and pushing debt higher (${formatCr(m2Bundle.state.debt)}). Raise upkeep back to ≥12% to stabilize the 10-year roadmap.`
                  : `With ${omPct.toFixed(1)}% upkeep, ₹${youthCr} Cr youth skilling, ₹${drainCr} Cr drainage, and GIS mapping ${gisTax ? "ON" : "OFF"}, Year 5 GDP hits ${formatCr(m2Bundle.state.GDP)} with ${m2Bundle.audit.rules.filter((r) => r.status === "PASS").length}/5 safety guardrails passing.`)}
              {modeTab === "crisis" &&
                `Simulating ${[shockFlood && "monsoon flooding", shockFactory && "industrial job losses", shockMigrate && "migration surge"].filter(Boolean).join(", ") || "no active shocks"} in Year 3 shifts Citizen Mood to ${m2Bundle.state.CSI.toFixed(1)}/100 and GDP to ${formatCr(m2Bundle.state.GDP)}. Balanced investments cushion the blow compared to building roads alone.`}
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 3 — Bridge Alignment & Traffic Safety */}
      <section id="m3" className="cn-band cn-band-white">
        <div className="cn-band-inner">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" /> Module 03 · Bridge Alignment &amp; Safety Checks
          </div>
          <h2 className="cn-section-serif">Why where you build matters as much as what you build</h2>

          <div className="cn-guide-box" style={{ margin: "14px 0 20px" }}>
            <div className="cn-guide-title">Control Guide — Understand Before You Test</div>
            <div className="cn-guide-grid">
              <div><strong>No Bridge:</strong> Farm trucks detour 52.6 minutes through the old bazaar, spoiling fresh produce.</div>
              <div><strong>Site A Only:</strong> Cuts the river crossing fast, but dumps heavy truck traffic onto a narrow Ward 2 exit road.</div>
              <div><strong>Site A + W2 Widening:</strong> Fixes both the river crossing and the exit bottleneck for smooth citywide freight.</div>
              <div><strong>Site B (Bad Alignment):</strong> Forces an unsafe hairpin bend across Railway &amp; Metro land—blocked before tender!</div>
            </div>
          </div>

          <div className="cn-story-split">
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="cn-grid-2" style={{ gap: 10 }}>
                {(
                  [
                    ["none", "No Bridge", "52.6-min detour through Old Bazaar", "amber"],
                    ["siteA", "Site A Only", "Fast bridge, but jams Ward 2 exit", "amber"],
                    ["siteA_widen", "Site A + W2 Widening", "Best flow · 8.5-min crossing", "good"],
                    ["siteB", "Site B (Unsafe)", "Sharp bend · clashes with Rail/Metro", "bad"],
                  ] as const
                ).map(([id, title, sub, tone]) => (
                  <button key={id} type="button" className={`cn-ward-card${corridor === id ? " active" : ""}`} onClick={() => setCorridor(id)}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, marginBottom: 4 }}>
                      <strong style={{ fontSize: 13, color: "#183d30" }}>{title}</strong>
                      <span className={`cn-badge ${tone}`} style={{ fontSize: 9.5, padding: "1px 6px" }}>{corridor === id ? "Active" : "Try"}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "#535f5a" }}>{sub}</div>
                  </button>
                ))}
              </div>

              <div className={`cn-feedback-banner${corridor === "siteB" ? " bad" : corridor === "siteA" || corridor === "none" ? " warn" : ""}`}>
                <strong>What just changed:</strong>{" "}
                {corridor === "none" &&
                  "With no new river crossing, mandi trucks keep looping 52.6 minutes through congested bazaar streets—putting 6–15% of fresh produce at risk of spoilage every day."}
                {corridor === "siteA" &&
                  `Site A crosses the river safely (R = ${m3Bundle.align.curveRadiusM}m), but diverts heavy trucks onto an un-widened Ward 2 exit road (${(m3Bundle.audit.spilloverWarning.w2ToW1Vc * 100).toFixed(0)}% full). Add the ₹18 Cr exit widening to clear the jam.`}
                {corridor === "siteA_widen" &&
                  `Optimal choice: Site A plus Ward 2 exit widening cuts freight time to 8.5 minutes and keeps exit load at ${(m3Bundle.audit.spilloverWarning.w2ToW1Vc * 100).toFixed(0)}% capacity—lowering citywide freight costs by 44.7%.`}
                {corridor === "siteB" &&
                  `Blocked before groundbreaking: Site B forces a sharp ${m3Bundle.align.bendAngleDeg}° turn (radius ${m3Bundle.align.curveRadiusM}m, well below the 70m safety minimum) and collides with Railways & Metro land.`}
              </div>
            </div>

            <div className="cn-map-box" style={{ height: 420 }}>
              <div className={`cn-stage-pill ${m3Bundle.align.preGadStatus === "BLOCKED_CLASH" ? "bad" : "good"}`} style={{ top: 14, right: 14 }}>
                {m3Bundle.align.preGadStatus === "BLOCKED_CLASH" ? <ShieldAlert size={13} /> : <CheckCircle2 size={13} />} Pre-GAD · {m3Bundle.align.preGadStatus.replaceAll("_", " ")}
              </div>
              {twinMode === "indore" ? (
                <iframe
                  src="/indore"
                  title="Realistic Indore Alignment View"
                  style={{ width: "100%", height: "100%", border: 0, display: "block", background: "#faf8f5" }}
                />
              ) : (
                <ClonedCityMap snap={m3Bundle.snap} camera={m3Bundle.camera} theme={theme} expanded showPins showZoom />
              )}
              <div className="cn-stage-pill" style={{ bottom: 14, left: 14, fontSize: 11 }}>
                <MousePointer2 size={12} /> Exit road load: <strong>{(m3Bundle.audit.spilloverWarning.w2ToW1Vc * 100).toFixed(0)}%</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 4 — Spatial Lenses & Evolving Citizen Priorities */}
      <section id="m4" className="cn-band cn-band-paper">
        <div className="cn-band-inner">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 14, marginBottom: 14 }}>
            <div>
              <div className="cn-micro-eyebrow">
                <span className="cn-eyebrow-dot" /> Module 04 · Map Lenses &amp; Citizen Priorities
              </div>
              <h2 className="cn-section-serif">See what citizens feel—and how priorities shift over time</h2>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {(
                [
                  ["traffic", "Traffic"],
                  ["youth", "Youth Jobs"],
                  ["flood", "Flood Risk"],
                  ["tax", "Tax Health"],
                  ["sentiment", "Citizen Mood"],
                ] as const
              ).map(([l, lbl]) => (
                <button key={l} type="button" className={`cn-seg-btn${lens === l ? " active" : ""}`} style={{ flex: "none" }} onClick={() => setLens(l)}>
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="cn-guide-box" style={{ marginBottom: 18 }}>
            <div className="cn-guide-title">Control Guide — Understand Before You Test</div>
            <div className="cn-guide-grid">
              <div><strong>5 Map Lenses:</strong> Recolor the 3D city instantly—Traffic shows jams, Youth Jobs shows employment stress, Flood shows low-lying water risk, Tax shows digital collection health, and Mood tracks satisfaction.</div>
              <div><strong>Year 0 → 10 Scrubber:</strong> As early emergencies (like floods or freight detours) get solved, new growth challenges (like Ward 6 peri-urban crowding) naturally rise to the top of the list.</div>
            </div>
          </div>

          <div className="cn-story-split">
            <div className="cn-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 600 }}>
                  <span>Timeline Scrubber</span>
                  <span className="cn-mono">Year {lensYear} · FY {2026 + lensYear}–{String(27 + lensYear).slice(-2)}</span>
                </div>
                <input type="range" className="cn-slider" min={0} max={10} step={1} value={lensYear} onChange={(e) => setLensYear(Number(e.target.value))} />
              </div>

              {m4Bundle.pain.map((item) => (
                <div key={item.id} style={{ padding: "10px 12px", borderRadius: 12, background: "#faf9f6", border: "1px solid #e2ddd3" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, fontWeight: 650 }}>
                    <span>#{item.rank} {item.title}</span>
                    <span className="cn-mono">{Math.round(item.severity)}</span>
                  </div>
                  <div style={{ fontSize: 11, color: "#606c66", marginTop: 2 }}>{item.wardTag} · {item.metricSnapshot}</div>
                  <div style={{ height: 5, borderRadius: 99, background: "#e5e0d5", marginTop: 6 }}>
                    <div style={{ height: "100%", width: `${item.severity}%`, borderRadius: 99, background: item.rank === 1 ? "#d39a47" : "#1e4d3b" }} />
                  </div>
                </div>
              ))}

              <div className="cn-feedback-banner" style={{ marginTop: 4 }}>
                <strong>What just changed:</strong> In Year {lensYear}, citizens&apos; #1 concern is{" "}
                <strong>{m4Bundle.pain[0]?.title}</strong>. Notice how people react twice as strongly to losses (like flooding or broken roads) as to equal gains—that&apos;s why fixing acute pain early keeps residents optimistic.
              </div>
            </div>

            <div className="cn-map-box" style={{ height: 480 }}>
              {twinMode === "indore" ? (
                <iframe
                  src="/indore"
                  title="Realistic Indore Spatial Lens View"
                  style={{ width: "100%", height: "100%", border: 0, display: "block", background: "#faf8f5" }}
                />
              ) : (
                <>
                  <ClonedCityMap snap={m4Bundle.snap} camera="City" theme={theme} expanded showPins showZoom />
                  <div style={{ position: "absolute", right: 12, bottom: 12, zIndex: 10, padding: 8, borderRadius: 10, background: "rgba(255,255,255,0.92)", backdropFilter: "blur(12px)", border: "1px solid rgba(25,75,56,0.12)" }}>
                    <svg viewBox="90 60 620 570" width="88" aria-label="Live choropleth minimap">
                      <rect x="90" y="60" width="620" height="570" rx="18" fill={THEME_META[theme].palette.land} opacity="0.45" />
                      <path d={THEME_META[theme].minimapWaterPath} fill="none" stroke={THEME_META[theme].palette.waterStroke} strokeWidth={THEME_META[theme].minimapWaterWidth} />
                      {Object.entries(paths).map(([id, ps]) =>
                        id === "e_w3_w2" && m4Bundle.snap.bridges.siteA !== "active" ? null : (
                          <polyline key={id} points={ps.join(" ")} fill="none" stroke={THEME_META[theme].palette.road} strokeWidth="11" />
                        ),
                      )}
                      {m4Bundle.snap.wards.map((w, i) => (
                        <g key={w.id} transform={`translate(${centers[i]})`}>
                          <circle r="56" fill={color(w.choroplethIntensity)} />
                          <text y={18} fill="white" textAnchor="middle" fontSize="50">{w.id}</text>
                        </g>
                      ))}
                    </svg>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 5 — Grounded AI Senior Partner & Policy RAG */}
      <section id="m5" className="cn-band cn-band-sage">
        <div className="cn-band-inner">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" /> Module 05 · Grounded AI Senior Partner
          </div>
          <h2 className="cn-section-serif">AI advice that cites real laws—and never invents a number</h2>

          <div className="cn-guide-box" style={{ margin: "14px 0 20px", background: "rgba(255,255,255,0.72)" }}>
            <div className="cn-guide-title">Control Guide — How We Keep AI Trustworthy</div>
            <div className="cn-guide-grid">
              <div><strong>1. Three Workflows:</strong> Choose whether the AI explains a bottleneck, recommends a balanced ₹100 Cr budget, or stress-tests your custom idea.</div>
              <div><strong>2. Size-Matched Schemes:</strong> Filters real Indian grants strictly for a 2.4 lakh town—so big-city schemes it cannot apply for are blocked automatically.</div>
              <div><strong>3. Zero Fake Numbers:</strong> The AI writes placeholders like <code className="cn-mono">{"{{scenario.y10GdpCr}}"}</code>; our server fills in verified engine numbers and rejects raw guessed digits.</div>
            </div>
          </div>

          <div className="cn-grid-3">
            {/* Col 1: 3 AI Workflows */}
            <div className="cn-card" style={{ display: "flex", flexDirection: "column", gap: 11 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 700, color: "#1e4d3b" }}>
                <Bot size={17} /> 1. Choose an AI Workflow
              </div>
              <div className="cn-seg-row">
                {(
                  [
                    ["diagnose", "Diagnose"],
                    ["recommend", "Recommend"],
                    ["stress", "Stress-Test"],
                  ] as const
                ).map(([t, lbl]) => (
                  <button key={t} type="button" className={`cn-seg-btn${aiTab === t ? " active" : ""}`} onClick={() => setAiTab(t)}>
                    {lbl}
                  </button>
                ))}
              </div>
              <div style={{ background: "#f6f4ee", border: "1px solid #e2ddd3", borderRadius: 12, padding: 12, fontSize: 12.5, color: "#535f5a", lineHeight: 1.55 }}>
                {aiTab === "diagnose" && "Explains in plain language why a selected ward bottleneck is hurting the city and which fix stops the snowball effect."}
                {aiTab === "recommend" && "Builds a balanced ₹100 Cr plan covering upkeep, bridge + exit widening, drainage, and youth jobs—ready to apply in one click."}
                {aiTab === "stress" && "Lets you type any policy idea in plain English and immediately checks it against all 5 safety & fairness rules."}
              </div>
              <div className="cn-feedback-banner" style={{ marginTop: "auto" }}>
                <strong>What just changed:</strong> Selected <strong>{aiTab === "diagnose" ? "Diagnose" : aiTab === "recommend" ? "Recommend" : "Stress-Test"}</strong> mode—every memo also includes realistic reactions from a Mandi Trader, Graduate, and Riverside Worker.
              </div>
            </div>

            {/* Col 2: Size-Filtered Policy RAG */}
            <div className="cn-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontWeight: 700, color: "#1e4d3b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>2. Real Indian Scheme Filter</span>
                <span className="cn-badge sage" style={{ fontSize: 9.5 }}>2.4L town</span>
              </div>
              <div className="cn-seg-row">
                {RAG_TAGS.map((t) => (
                  <button key={t} type="button" className={`cn-seg-btn cn-mono${ragTag === t ? " active" : ""}`} style={{ fontSize: 9.5, padding: "4px 8px" }} onClick={() => setRagTag(t)}>
                    {t.replaceAll("_", " ")}
                  </button>
                ))}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 150, overflowY: "auto" }}>
                {ragResult.eligibleChunks.map((c) => (
                  <div key={c.id} style={{ padding: "7px 10px", borderRadius: 9, background: "#faf9f6", border: "1px solid #e2ddd3", fontSize: 11.5 }}>
                    <strong style={{ color: "#1e4d3b" }}>{c.authority}</strong>
                    <div style={{ color: "#535f5a", fontSize: 11 }}>{c.title}</div>
                  </div>
                ))}
              </div>
              {ragResult.excludedIneligibleNotes.length > 0 && (
                <div style={{ marginTop: "auto", padding: "8px 10px", borderRadius: 10, background: "#fdf3ee", border: "1px solid #e6c2b5", fontSize: 11, color: "#a02722", display: "flex", gap: 6 }}>
                  <Ban size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span><strong>Excluded automatically:</strong> The ₹56,100 Cr wastewater grant only covers 10–40 lakh cities—blocked for 2.4L Malwa-Nagar.</span>
                </div>
              )}
            </div>

            {/* Col 3: How We Stop AI From Making Up Numbers */}
            <div className="cn-card" style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              <span className="cn-badge sage" style={{ width: "fit-content", fontSize: 9.5 }}>
                CORE RULE: ZERO NUMBERS COME FROM AI
              </span>
              <div style={{ fontWeight: 700, color: "#1e4d3b", display: "flex", alignItems: "center", gap: 6, fontSize: 14 }}>
                <ShieldCheck size={16} /> 3. How We Stop AI From Making Up Numbers
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                <button
                  type="button"
                  className={`cn-seg-btn${compilerView === "raw" && !injectBadDigit ? " active" : ""}`}
                  style={{ fontSize: 10.5, textAlign: "left" }}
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
                  style={{ fontSize: 10.5, textAlign: "left" }}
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
                  style={{ fontSize: 10.5, textAlign: "left" }}
                  onClick={() => {
                    setInjectBadDigit(true);
                    setCompilerView("compiled");
                  }}
                >
                  Test Safety Lock: Try a Fake AI Number
                </button>
              </div>
              <div style={{ fontSize: 11, color: injectBadDigit ? "#a02722" : "#535f5a", lineHeight: 1.4 }}>
                {injectBadDigit
                  ? "When an AI tries to sneak in an unverified number (like 15000 Cr), our safety filter catches it immediately and rejects the draft."
                  : compilerView === "raw"
                    ? "The AI writes blank tags like {{scenario.y10GdpCr}} instead of guessing figures."
                    : "Our math engine replaces every blank tag with exact calculations (₹13,141.1 Cr, ₹20.0 Cr, 79.2/100)."}
              </div>
              <div style={{ padding: "10px 12px", borderRadius: 11, background: injectBadDigit ? "#fdf3ee" : "#f6f4ee", border: `1px solid ${injectBadDigit ? "#e6c2b5" : "#e2ddd3"}`, fontFamily: compilerView === "raw" ? "var(--cn-mono)" : "var(--cn-sans)", fontSize: 11.5, lineHeight: 1.5 }}>
                {injectBadDigit
                  ? "BLOCKED — Fake number caught before reaching the user."
                  : compilerView === "raw"
                    ? sampleDraft.executiveSummary
                    : compileRes.valid && compileRes.compiled
                      ? compileRes.compiled.executiveSummary
                      : "BLOCKED — Rejected automatically."}
              </div>
              <div className={`cn-badge ${compileRes.valid ? "good" : "bad"}`} style={{ marginTop: "auto", fontSize: 10, whiteSpace: "normal", lineHeight: 1.35 }}>
                {compileRes.valid
                  ? "Safety Check Passed — 0 AI-Invented Numbers (100% Math-Verified)"
                  : "Blocked Automatically — AI Tried to Type a Number Outside the Math Engine"}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 6 — Money & Human Impact Ledger + Existing Portals */}
      <section id="m6" className="cn-band cn-band-paper">
        <div className="cn-band-inner">
          <div className="cn-micro-eyebrow">
            <span className="cn-eyebrow-dot" /> Module 06 · Real-World Impact &amp; Portal Fit
          </div>
          <h2 className="cn-section-serif">Works alongside the city portals governments already use</h2>

          <div className="cn-grid-2" style={{ marginTop: 20 }}>
            <div className="cn-card">
              <div className="cn-badge good" style={{ marginBottom: 10 }}>
                Rupees to Livelihoods
              </div>
              <div className="cn-kpi-num">₹398.9 Cr</div>
              <p style={{ margin: "6px 0 12px", fontSize: 13.5, color: "#535f5a", lineHeight: 1.6 }}>
                Instead of abstract debt ratios, CitiNeeti translates avoided borrowing into public
                capacity: enough to build <strong>~160 primary health centres</strong> or{" "}
                <strong>~100 model schools</strong>, while unlocking eligible co-financing from
                UCF (25%), AMRUT 2.0, 16th FC, and MSDE NAPS.
              </p>
            </div>

            <div className="cn-card">
              <div className="cn-badge neutral" style={{ marginBottom: 10 }}>
                <Cpu size={11} /> No Rip-and-Replace
              </div>
              <h3 style={{ margin: "0 0 10px", fontSize: 21 }}>Plugs into existing urban portals</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {PORTALS.map(([p, desc]) => (
                  <div key={p} style={{ fontSize: 12.5, borderTop: "1px solid #efebe3", paddingTop: 7, display: "flex", justifyContent: "space-between", gap: 12 }}>
                    <strong style={{ color: "#1e4d3b", whiteSpace: "nowrap" }}>{p}</strong>
                    <span style={{ color: "#535f5a", textAlign: "right" }}>{desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div
            className="cn-hero-card"
            style={{
              marginTop: 26,
              marginBottom: 0,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 18,
              padding: "28px 34px",
            }}
          >
            <div>
              <div className="cn-micro-eyebrow">Ready to Plan a Decade?</div>
              <h3 style={{ fontFamily: "var(--cn-serif)", fontSize: 30, color: "#183d30", margin: "6px 0 4px" }}>
                Step into Malwa-Nagar or inspect the underlying math.
              </h3>
              <div style={{ fontSize: 13.5, color: "#535f5a" }}>
                Everything runs locally in your browser in under 2 ms—no signup required.
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link href="/math-rag" className="cn-cta-outline">
                Explore Math &amp; RAG <ArrowRight size={14} />
              </Link>
              <Link href="/indore" className="cn-cta">
                <Sparkles size={14} /> Enter City World <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
