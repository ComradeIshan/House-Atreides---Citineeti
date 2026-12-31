"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  MousePointer2,
  Pause,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { ChoroplethLens, PolicyVector, ShockEvent } from "@/lib/engine/types";
import type { ThemeId } from "@/components/world/themes/types";
import MarketingNavbar, { type UiLang } from "./MarketingNavbar";
import { ClonedCityMap } from "./ClonedCityMap";
import { SIM_PRESETS, buildRealSceneBundle, formatCr } from "./simSnapshots";

type TierChoice = "central" | "state" | "ulb";
type PdfMode = "pdf" | "twin";
type CitizenChoice = "ramesh" | "ananya" | "meera";
type OmChoice = "capex" | "optimal";
type BridgeChoice = "siteB" | "siteA_widen";
type EngineTab = "math" | "rag";

interface StoryChapter {
  num: string;
  shortTitle: string;
  headline: string;
  story: string[];
  footnote: string;
}

const STORY_CHAPTERS: StoryChapter[] = [
  {
    num: "01",
    shortTitle: "Razor's Edge",
    headline: "A city built on a razor's edge",
    story: [
      "Welcome to Malwa-Nagar—home to 2.4 lakh residents, bustling grain mandis, small factories, and a lively university.",
      "Across India, cities like this generate 60% of national GDP, yet municipal bodies collect just 0.6% of GDP in their own revenue (and only 32% in Tier-3 towns). Every rupee spent today locks in the next ten years.",
    ],
    footnote:
      "ICRIER & RBI Municipal Finance Report: ULB revenue ≈ 0.6% of GDP vs. State ~14.6% & Centre ~9.2%.",
  },
  {
    num: "02",
    shortTitle: "Static PDF Trap",
    headline: "Why static reports fail when real life hits",
    story: [
      "When a town plans a ₹100 Cr upgrade, it typically hires external consultants for ₹1 Cr+ and waits 6 to 36 months for a printed Detailed Project Report.",
      "The day that PDF is bound, its numbers freeze. When an unexpected monsoon floods riverside streets or migration surges, a static document cannot show what breaks next.",
    ],
    footnote:
      "Typical Indian municipal DPR consulting cost: 2–5% of project value across 6–36 month approval cycles.",
  },
  {
    num: "03",
    shortTitle: "Three Citizens",
    headline: "Three citizens, three hidden morning bottlenecks",
    story: [
      "Budget mistakes aren't abstract spreadsheet errors—they hit ordinary families every day. Meet three residents living inside Malwa-Nagar right now.",
      "Choose a neighbor below to fly straight to their ward and see the cost of waiting.",
    ],
    footnote:
      "Calibrated to PLFS 2025 (urban young graduate UR 23.2%) & Indore/MP Tier-3 mandi spoilage benchmarks.",
  },
  {
    num: "04",
    shortTitle: "Year 5 Mirage",
    headline: "The Year 5 mirage: when “build only” backfires",
    story: [
      "Imagine a mayor who pours the entire budget into flashy new concrete while starving routine road and drain upkeep (6.2% O&M). By Year 2, growth climbs to 6.56% and ribbons are cut.",
      "But by Year 5, neglected roads crack fast (health plunges from 72 to 15) and emergency repairs push municipal debt toward ₹418.9 Cr.",
    ],
    footnote:
      "IRC:130-2020 Road Asset Management System (RAMS): ring-fence ≥12% preventive O&M before expanding CapEx.",
  },
  {
    num: "05",
    shortTitle: "Bridge Alignment",
    headline: "Catching a bridge disaster before groundbreaking",
    story: [
      "Inspired by real-world controversies like Bhopal's Aishbagh ROB, CitiNeeti checks every road alignment before tender approval.",
      "Bridge Site B cuts into Railways & Metro land with a dangerous 118.9° sharp bend (R = 24.55m). Bridge Site A (R = 72.7m)—paired with Ward 2 exit widening—cuts freight time by 83.8% without jamming city exits.",
    ],
    footnote:
      "IRC:86-2018 urban curve standard: R_min = 70m minimum at 40 km/h design speed (4% superelevation).",
  },
  {
    num: "06",
    shortTitle: "Math + Grounded AI",
    headline: "Honest math paired with grounded policy advice",
    story: [
      "Beneath the 3D city runs a fast mathematical engine that recalculates 15 linked indicators—roads, jobs, taxes, debt, and citizen mood—in under 2 milliseconds.",
      "An AI Senior Partner grounded in real Indian schemes (AMRUT 2.0, 16th FC, Urban Challenge Fund, NAPS) translates those numbers using verified {{factId}} tokens—so it never invents a fake figure.",
    ],
    footnote:
      "Server-side Zod + RAW_DIGIT_REGEX validation blocks any raw digit outside verified engine tokens.",
  },
  {
    num: "07",
    shortTitle: "A Decade Transformed",
    headline: "A decade transformed, one balanced rupee at a time",
    story: [
      "When every rupee is stress-tested before spending, Malwa-Nagar's 10-year GDP climbs by +₹4,665 Cr (+55%), ₹398.9 Cr in debt is avoided (enough to fund ~160 primary health centres or ~100 model schools), flood damage drops 87%, and youth unemployment falls to 11.97%.",
      "Now you can step behind the commissioner's desk and test your own 10-year plan.",
    ],
    footnote:
      "Deterministic 10-year projection from src/lib/engine/simulate.ts (FY 2026–27 to FY 2036–37).",
  },
];

const THEMES: Array<[ThemeId, string]> = [
  ["city", "City"],
  ["coastal", "Coastal"],
  ["beach", "Beach"],
  ["mountain", "Mountain"],
];

const AUTO_MS = 7000;

export default function OverviewStoryExperience() {
  const [lang, setLang] = useState<UiLang>("en");
  const [chapter, setChapter] = useState(1);
  const [theme, setTheme] = useState<ThemeId>("city");
  const [autoPlay, setAutoPlay] = useState(false);
  const [progress, setProgress] = useState(0);

  // Interactive chapter choices
  const [tier, setTier] = useState<TierChoice>("ulb");
  const [pdfMode, setPdfMode] = useState<PdfMode>("twin");
  const [monsoonShock, setMonsoonShock] = useState(true);
  const [citizen, setCitizen] = useState<CitizenChoice>("ramesh");
  const [omChoice, setOmChoice] = useState<OmChoice>("capex");
  const [scrubYear, setScrubYear] = useState(5);
  const [bridge, setBridge] = useState<BridgeChoice>("siteA_widen");
  const [engineTab, setEngineTab] = useState<EngineTab>("math");

  const pauseAuto = () => {
    setAutoPlay(false);
    setProgress(0);
  };

  useEffect(() => {
    if (!autoPlay) return;
    let start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const pct = Math.min(1, (now - start) / AUTO_MS);
      setProgress(pct);
      if (pct >= 1) {
        if (chapter < STORY_CHAPTERS.length) {
          setChapter((c) => c + 1);
          start = now;
          setProgress(0);
        } else {
          setAutoPlay(false);
          setProgress(1);
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [autoPlay, chapter]);

  const scene = useMemo(() => {
    let policy: PolicyVector = SIM_PRESETS.optimal;
    let year = 5;
    let lens: ChoroplethLens = "traffic";
    let shock: ShockEvent = {};
    let camera = "City";

    if (chapter === 1) {
      policy = SIM_PRESETS.statusQuo;
      year = 0;
      lens = tier === "ulb" ? "tax" : "traffic";
      camera = "City";
    } else if (chapter === 2) {
      policy = pdfMode === "pdf" ? SIM_PRESETS.statusQuo : SIM_PRESETS.optimal;
      year = 3;
      lens = monsoonShock ? "flood" : "traffic";
      shock = monsoonShock ? { floodW5: 0.85 } : {};
      camera = monsoonShock ? "W5" : "City";
    } else if (chapter === 3) {
      policy = SIM_PRESETS.statusQuo;
      year = 0;
      if (citizen === "ramesh") {
        camera = "Site A";
        lens = "traffic";
      } else if (citizen === "ananya") {
        camera = "W4";
        lens = "youth";
      } else {
        camera = "W5";
        lens = "flood";
        shock = { floodW5: 0.85 };
      }
    } else if (chapter === 4) {
      policy = omChoice === "capex" ? SIM_PRESETS.capexOnly : SIM_PRESETS.optimal;
      year = scrubYear;
      lens = omChoice === "capex" && scrubYear >= 5 ? "sentiment" : "traffic";
      camera = "City";
    } else if (chapter === 5) {
      policy = {
        ...SIM_PRESETS.optimal,
        bridgeSite: bridge === "siteB" ? "siteB" : "siteA",
        bridgeW3W2: true,
        widenW2Exit: bridge === "siteA_widen",
      };
      year = 5;
      lens = "traffic";
      camera = bridge === "siteB" ? "Site B" : "Site A";
    } else if (chapter === 6) {
      policy = SIM_PRESETS.optimal;
      year = 5;
      lens = engineTab === "math" ? "traffic" : "sentiment";
      camera = "City";
    } else {
      policy = SIM_PRESETS.optimal;
      year = 10;
      lens = "sentiment";
      camera = "City";
    }

    return {
      ...buildRealSceneBundle(policy, year, lens, shock),
      camera,
      year,
    };
  }, [
    chapter,
    tier,
    pdfMode,
    monsoonShock,
    citizen,
    omChoice,
    scrubYear,
    bridge,
    engineTab,
  ]);

  const current = STORY_CHAPTERS[chapter - 1];
  const st = scene.state;

  const renderChoices = () => {
    switch (chapter) {
      case 1:
        return (
          <div className="cn-seg-row">
            {(
              [
                ["central", "Central (9.2% GDP)"],
                ["state", "State (14.6% GDP)"],
                ["ulb", "Municipal ULB (0.6%)"],
              ] as const
            ).map(([v, lbl]) => (
              <button
                key={v}
                type="button"
                className={`cn-seg-btn${v === "ulb" ? " danger" : ""}${tier === v ? " active" : ""}`}
                onClick={() => {
                  pauseAuto();
                  setTier(v);
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        );
      case 2:
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="cn-seg-row">
              <button
                type="button"
                className={`cn-seg-btn amber${pdfMode === "pdf" ? " active" : ""}`}
                onClick={() => {
                  pauseAuto();
                  setPdfMode("pdf");
                }}
              >
                Static PDF (Frozen)
              </button>
              <button
                type="button"
                className={`cn-seg-btn${pdfMode === "twin" ? " active" : ""}`}
                onClick={() => {
                  pauseAuto();
                  setPdfMode("twin");
                }}
              >
                Living Twin (Live)
              </button>
            </div>
            <button
              type="button"
              className={`cn-seg-btn amber${monsoonShock ? " active" : ""}`}
              onClick={() => {
                pauseAuto();
                setMonsoonShock((s) => !s);
              }}
            >
              {monsoonShock
                ? "Year 3 Monsoon Shock: ON (click to clear)"
                : "Trigger Year 3 Monsoon Shock"}
            </button>
          </div>
        );
      case 3:
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="cn-seg-row">
              {(
                [
                  ["ramesh", "Meet Ramesh (W3)"],
                  ["ananya", "Meet Ananya (W4)"],
                  ["meera", "Meet Meera (W5)"],
                ] as const
              ).map(([c, lbl]) => (
                <button
                  key={c}
                  type="button"
                  className={`cn-seg-btn${citizen === c ? " active" : ""}`}
                  onClick={() => {
                    pauseAuto();
                    setCitizen(c);
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <div
              style={{
                background: "#fff",
                border: "1px solid #e2ddd3",
                borderRadius: 11,
                padding: "9px 12px",
                fontSize: 12.5,
                color: "#535f5a",
                lineHeight: 1.5,
              }}
            >
              {citizen === "ramesh" &&
                "Ramesh (Agri Trader) loses 6–15% of fresh produce on a 52.6-minute detour around the river."}
              {citizen === "ananya" &&
                "Ananya (University Graduate) faces 23.2% urban graduate unemployment without local industry apprenticeships."}
              {citizen === "meera" &&
                "Meera's family lives among ~7,700 low-lying riverside households exposed to annual monsoon flooding."}
            </div>
          </div>
        );
      case 4:
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="cn-seg-row">
              <button
                type="button"
                className={`cn-seg-btn danger${omChoice === "capex" ? " active" : ""}`}
                onClick={() => {
                  pauseAuto();
                  setOmChoice("capex");
                }}
              >
                CapEx-Only Mirage
              </button>
              <button
                type="button"
                className={`cn-seg-btn${omChoice === "optimal" ? " active" : ""}`}
                onClick={() => {
                  pauseAuto();
                  setOmChoice("optimal");
                }}
              >
                12% O&amp;M Ring-Fence
              </button>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, fontWeight: 600 }}>
              <span>Year 0 → Year 5 → Year 10</span>
              <span className="cn-mono">Year {scrubYear}</span>
            </div>
            <input
              type="range"
              className="cn-slider"
              min={0}
              max={10}
              step={1}
              value={scrubYear}
              onChange={(e) => {
                pauseAuto();
                setScrubYear(Number(e.target.value));
              }}
            />
          </div>
        );
      case 5:
        return (
          <div className="cn-seg-row">
            <button
              type="button"
              className={`cn-seg-btn danger${bridge === "siteB" ? " active" : ""}`}
              onClick={() => {
                pauseAuto();
                setBridge("siteB");
              }}
            >
              Site B (Blocked ROW Clash)
            </button>
            <button
              type="button"
              className={`cn-seg-btn${bridge === "siteA_widen" ? " active" : ""}`}
              onClick={() => {
                pauseAuto();
                setBridge("siteA_widen");
              }}
            >
              Site A + W2 Widening
            </button>
          </div>
        );
      case 6:
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="cn-seg-row">
              <button
                type="button"
                className={`cn-seg-btn${engineTab === "math" ? " active" : ""}`}
                onClick={() => {
                  pauseAuto();
                  setEngineTab("math");
                }}
              >
                1. Live Math Engine (&lt;2 ms)
              </button>
              <button
                type="button"
                className={`cn-seg-btn${engineTab === "rag" ? " active" : ""}`}
                onClick={() => {
                  pauseAuto();
                  setEngineTab("rag");
                }}
              >
                2. Policy RAG &amp; AI Memo
              </button>
            </div>
            <div style={{ background: "#fff", border: "1px solid #e2ddd3", borderRadius: 11, padding: "9px 12px", fontSize: 12, color: "#535f5a" }}>
              {engineTab === "math"
                ? `Recomputes 15 linked city metrics instantly—Year 5 GDP ${formatCr(st.GDP)}, Road Health ${st.H_infra.toFixed(1)}/100, Debt ${formatCr(st.debt)}.`
                : "Grounds recommendations in AMRUT 2.0, 16th FC, UCF 2026 & NAPS—blocking hallucinated digits via {{factId}} tokens."}
            </div>
          </div>
        );
      case 7:
      default:
        return (
          <div className="cn-grid-2" style={{ gap: 8 }}>
            {[
              ["+₹4,665 Cr", "Year-10 GDP Lift (+55%)"],
              ["₹398.9 Cr", "Debt Avoided (~160 PHCs)"],
              ["-87%", "Monsoon Flood Damage"],
              ["11.97%", "Youth Unemployment (from 15.8%)"],
            ].map(([big, lbl]) => (
              <div
                key={big}
                style={{
                  background: "#fff",
                  border: "1px solid #e2ddd3",
                  borderRadius: 11,
                  padding: "9px 11px",
                }}
              >
                <div style={{ fontFamily: "var(--cn-serif)", fontSize: 20, color: "#1e4d3b" }}>
                  {big}
                </div>
                <div style={{ fontSize: 10.5, color: "#606c66" }}>{lbl}</div>
              </div>
            ))}
          </div>
        );
    }
  };

  const renderOverlayCallout = () => {
    if (chapter === 1) {
      return (
        <div
          className={`cn-stage-pill ${tier === "ulb" ? "bad" : "good"}`}
          style={{ bottom: 16, left: 16 }}
        >
          {tier === "central"
            ? "Central Govt · 9.2% of GDP tax pool"
            : tier === "state"
              ? "State Govt · 14.6% of GDP tax pool"
              : "Municipal ULB · Just 0.6% of GDP own revenue"}
        </div>
      );
    }
    if (chapter === 2) {
      return (
        <div
          className={`cn-stage-pill ${pdfMode === "pdf" && monsoonShock ? "bad" : "good"}`}
          style={{ bottom: 16, left: 16 }}
        >
          {pdfMode === "pdf"
            ? monsoonShock
              ? "Frozen PDF · Cannot see W5 flooding or debt spiral"
              : "Static DPR · Outdated the day it is printed"
            : monsoonShock
              ? `Living Twin · Recomputed live · Road Health ${st.H_infra.toFixed(1)}/100`
              : `Living Twin · Year ${scene.year} GDP ${formatCr(st.GDP)}`}
        </div>
      );
    }
    if (chapter === 3) {
      const txt =
        citizen === "ramesh"
          ? "Ramesh (W3) · 52.6-min detour → 6–15% produce spoilage"
          : citizen === "ananya"
            ? "Ananya (W4) · 23.2% young urban graduate joblessness"
            : "Meera's Family (W5) · ~7,700 homes at monsoon risk";
      return (
        <div className="cn-stage-pill amber" style={{ bottom: 16, left: 16 }}>
          {txt}
        </div>
      );
    }
    if (chapter === 4) {
      const cliff = omChoice === "capex" && scrubYear >= 5;
      return (
        <div
          className={`cn-stage-pill ${cliff ? "bad" : "good"}`}
          style={{ bottom: 16, left: 16 }}
        >
          {omChoice === "capex" ? "CapEx-Only" : "12% O&M Floor"} · Year{" "}
          {scrubYear} · Health {st.H_infra.toFixed(1)}/100 · Debt{" "}
          {formatCr(st.debt)}
        </div>
      );
    }
    if (chapter === 5) {
      return bridge === "siteB" ? (
        <div className="cn-stage-pill bad" style={{ bottom: 16, left: 16 }}>
          <ShieldAlert size={14} /> Site B Blocked · 118.9° bend · Railways/Metro ROW Clash
        </div>
      ) : (
        <div className="cn-stage-pill good" style={{ bottom: 16, left: 16 }}>
          <CheckCircle2 size={14} /> Site A + Widening · 52.6 → 8.5 min (-83.8% freight time)
        </div>
      );
    }
    if (chapter === 6) {
      return (
        <div className="cn-stage-pill good" style={{ bottom: 16, left: 16 }}>
          {engineTab === "math"
            ? "Pure TypeScript Engine · 15 linked metrics in < 2 ms"
            : "Verified {{factId}} Tokens · Zero Hallucinated Numbers"}
        </div>
      );
    }
    return (
      <div className="cn-stage-pill good" style={{ bottom: 16, left: 16 }}>
        <Sparkles size={14} /> Year 10 · GDP {formatCr(st.GDP)} · Debt {formatCr(st.debt)}
      </div>
    );
  };

  return (
    <div className="cn-page cn-fieldbook" lang={lang}>
      <MarketingNavbar
        lang={lang}
        mode="docked"
        onToggleLang={() => setLang((l) => (l === "en" ? "hi" : "en"))}
      />

      <main className="cn-fb-main">
        {/* Left Story Narrative Pane (~40%) */}
        <section className="cn-fb-left cn-step-animate" key={chapter}>
          <div>
            <div className="cn-step-head">
              <div className="cn-micro-eyebrow">
                <span className="cn-eyebrow-dot" />
                Chapter {current.num} of 07
              </div>
              <span className="cn-badge sage">{current.shortTitle}</span>
            </div>

            <h1 className="cn-fb-title" style={{ fontSize: "clamp(28px, 2.55vw, 38px)" }}>
              {current.headline}
            </h1>

            <div className="cn-fb-body">
              {current.story.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>

            <div className="cn-try-box">
              <div className="cn-try-label">
                <span>Explore This Moment</span>
                <span style={{ fontWeight: 500, letterSpacing: 0.02 }}>
                  Live 3D response
                </span>
              </div>
              {renderChoices()}
            </div>
          </div>

          <div className="cn-anchor-card">
            <div className="cn-anchor-eyebrow">
              <BookmarkCheck size={12} /> Real-World Grounding
            </div>
            <div>{current.footnote}</div>
          </div>
        </section>

        {/* Right Live 3D City Stage (~60%) */}
        <section
          className="cn-fb-right"
          onPointerDown={() => {
            if (autoPlay) pauseAuto();
          }}
        >
          <div className="cn-theme-strip" style={{ top: 14, left: 14 }}>
            {THEMES.map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                className={theme === id ? "active" : ""}
                onClick={() => {
                  pauseAuto();
                  setTheme(id);
                }}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div
            className={`cn-stage-pill ${scene.audit.alignment.preGadStatus === "BLOCKED_CLASH" ? "bad" : "good"}`}
            style={{ top: 14, right: 14 }}
          >
            Pre-GAD · {scene.audit.alignment.preGadStatus.replaceAll("_", " ")}
          </div>

          <ClonedCityMap
            snap={scene.snap}
            camera={scene.camera}
            theme={theme}
            expanded
            showPins
            showZoom
          />

          {renderOverlayCallout()}

          <div
            className="cn-stage-pill"
            style={{ bottom: 16, right: 16, fontSize: 10.5 }}
          >
            <MousePointer2 size={12} /> Drag to orbit · Year {scene.year}
          </div>
        </section>
      </main>

      {/* Bottom Unified Story Director Bar */}
      <div className="cn-fb-bar-wrap">
        <div className="cn-fb-bar">
          <button
            type="button"
            className={`cn-auto-btn${autoPlay ? " on" : ""}`}
            onClick={() => {
              if (!autoPlay && chapter === STORY_CHAPTERS.length) setChapter(1);
              setProgress(0);
              setAutoPlay((a) => !a);
            }}
          >
            {autoPlay ? <Pause size={14} /> : <Play size={14} />}
            <span>{autoPlay ? "Pause Story" : "Auto-Play Story"}</span>
          </button>

          <div className="cn-progress-center">
            <div
              className="cn-segments"
              style={{
                gridTemplateColumns: `repeat(${STORY_CHAPTERS.length}, 1fr)`,
              }}
            >
              {STORY_CHAPTERS.map((ch, idx) => {
                const n = idx + 1;
                const fill =
                  n < chapter ? 1 : n === chapter ? (autoPlay ? progress : 1) : 0;
                return (
                  <button
                    key={ch.num}
                    type="button"
                    className="cn-seg-bar"
                    title={`Chapter ${ch.num}: ${ch.shortTitle}`}
                    aria-label={`Chapter ${ch.num}: ${ch.shortTitle}`}
                    onClick={() => {
                      pauseAuto();
                      setChapter(n);
                    }}
                  >
                    <span
                      className="cn-seg-bar-fill"
                      style={{ transform: `scaleX(${fill})` }}
                    />
                  </button>
                );
              })}
            </div>
            <div className="cn-progress-meta">
              <span
                className="cn-mono"
                style={{ fontWeight: 700, color: "#1e4d3b" }}
              >
                {current.num} / 07
              </span>
              <span className="cn-progress-caption">
                {current.shortTitle} — {current.headline}
              </span>
            </div>
          </div>

          <div className="cn-fb-nav-btns">
            <button
              type="button"
              className="cn-cta-outline"
              disabled={chapter === 1}
              onClick={() => {
                pauseAuto();
                setChapter((c) => Math.max(1, c - 1));
              }}
            >
              <ArrowLeft size={14} /> Previous
            </button>
            {chapter < STORY_CHAPTERS.length ? (
              <button
                type="button"
                className="cn-cta"
                onClick={() => {
                  pauseAuto();
                  setChapter((c) => Math.min(STORY_CHAPTERS.length, c + 1));
                }}
              >
                Next Chapter <ArrowRight size={14} />
              </button>
            ) : (
              <div style={{ display: "flex", gap: 6 }}>
                <Link href="/how-it-works" className="cn-cta-outline">
                  See How It Works <ArrowRight size={14} />
                </Link>
                <Link href="/indore" className="cn-cta">
                  Enter City World <ArrowRight size={14} />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
