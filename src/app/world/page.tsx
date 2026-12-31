"use client";
import { useEffect, useState } from "react";
import { Sparkles, Camera, Sigma } from "lucide-react";
import MathRagDrawer from "@/components/cockpit/MathRagDrawer";
import CityProvider, {
  base as initialBaseline,
  useCity,
  disclaimer,
  money,
} from "@/components/CityProvider";
import { PRESET_POLICIES as P } from "@/lib/engine/simulate";
import { signed } from "@/components/cockpit/analytics";
import { LiveMetrics } from "@/components/cockpit/LiveMetrics";
import Brand from "@/components/Brand";
import { World } from "@/components/world/World";
import ChoroplethMinimap from "@/components/world/ChoroplethMinimap";
import ThemeSelector from "@/components/world/ThemeSelector";
import { THEME_META } from "@/components/world/themes";
import LeftControlRail from "@/components/cockpit/LeftControlRail";
import GuardrailPanel from "@/components/cockpit/GuardrailPanel";
import TemporalPainPoints from "@/components/cockpit/TemporalPainPoints";
import TimelineDock from "@/components/cockpit/TimelineDock";
import AiPartnerSidebar from "@/components/cockpit/AiPartnerSidebar";
import MoneyHumanLedger from "@/components/ledger/MoneyHumanLedger";
import { buildCityRenderSnapshot } from "@/lib/render/snapshotAdapter";
const opening = buildCityRenderSnapshot(
  initialBaseline[0],
  P.statusQuo,
  "traffic",
);
const beats = [
  ["01", "City introduction", "", "City"],
  [
    "02",
    "The long route to the mills",
    "A 52.6-minute freight detour puts 6–15% of fresh produce at risk.",
    "Site A",
  ],
  [
    "02",
    "A degree without a job",
    "Youth unemployment starts at 15.8%. Can counselling connect graduates with the mills?",
    "W4",
  ],
  [
    "02",
    "When the river rises",
    "Seasonal flooding threatens around 7,700 riverside households.",
    "W5",
  ],
  [
    "03",
    "What happens after approval?",
    "e-NagarPalika handles billing, ABPAS and GARUD manage permits, and ICCC monitors streets. Here you can check a bridge alignment and follow its costs for a decade.",
    "Site B",
  ],
  [
    "04",
    "Your annual budget is ₹100 Cr",
    "Choose a crossing, protect maintenance funding and watch how priorities shift.",
    "City",
  ],
];
function Cockpit() {
  // Open straight into the cockpit by default; users can launch the tour anytime.
  const [beat, B] = useState(beats.length),
    intro = beat < beats.length;
  const {
    snap,
    camera,
    set,
    mode,
    year,
    now,
    drawer,
    audit,
    theme,
    statusQuoHistory: base,
  } = useCity();
  const themeMeta = THEME_META[theme];
  useEffect(() => {
    if (!intro) return;
    const t = setTimeout(() => B(beat + 1), beat === 4 ? 6500 : 4100);
    return () => clearTimeout(t);
  }, [beat, intro]);
  return (
    <>
      <main id="world" className={intro ? "intro" : ""}>
        <header>
          <Brand />
          {!intro && (
            <a
              href="/indore"
              className="world-tour-btn world-indore-pulse"
              style={{
                whiteSpace: "nowrap",
                fontSize: 12,
                padding: "6px 12px",
                borderRadius: 6,
                border: "1px solid rgba(25, 75, 56, 0.22)",
                background: "transparent",
                color: "#194b38",
                textDecoration: "none",
                display: "inline-block",
              }}
            >
              Indore
            </a>
          )}
          {intro ? (
            <button className="cta" onClick={() => B(beats.length)}>
              Skip Intro →
            </button>
          ) : (
            <>
              <div className="tabs row">
                {(["status_quo", "sandbox", "crisis"] as const).map((m, i) => (
                  <button
                    key={m}
                    className={mode === m ? "on" : ""}
                    onClick={() =>
                      set({
                        mode: m,
                        policy: i ? P.optimal : P.statusQuo,
                        shock: i === 2 ? { floodW5: 0.85 } : {},
                        camera: i === 2 ? "W5" : "City",
                        year: i === 2 ? 3 : 5,
                        lens: i === 2 ? "flood" : "traffic",
                        playing: false,
                      })
                    }
                  >
                    {["Status quo", "Sandbox", "Crisis"][i]}
                  </button>
                ))}
              </div>
              <div className="telemetry">
                {["GDP", "Debt", "Youth UR", "Mood"].map((n, i) => {
                  const d =
                    [
                      now.GDP / base[year].GDP - 1,
                      now.debt / base[year].debt - 1,
                      now.U_youth - base[year].U_youth,
                      (now.CSI - base[year].CSI) / 100,
                    ][i] * 100;
                  return (
                    <div key={n}>
                      <small>
                        {n}{" "}
                        <b
                          style={{
                            color:
                              d * [1, -1, -1, 1][i] >= 0
                                ? "#317557"
                                : "#ab4732",
                          }}
                        >
                          {signed(d)}
                          {i < 2 ? "%" : " pt"}
                        </b>
                      </small>
                      {
                        [
                          money(now.GDP),
                          money(now.debt),
                          (now.U_youth * 100).toFixed(2) + "%",
                          now.CSI.toFixed(1),
                        ][i]
                      }
                    </div>
                  );
                })}
              </div>
              <div className="row cams">
                <Camera />
                {["City", "Site A", "Site B", "W5", "W4"].map((c) => (
                  <button
                    key={c}
                    className={camera === c ? "on" : ""}
                    onClick={() => set({ camera: c })}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                <button
                  id="math-rag-toggle"
                  aria-controls="math-rag"
                  aria-expanded={drawer === "math"}
                  onClick={() =>
                    set({ drawer: drawer === "math" ? "" : "math" })
                  }
                  className="flex items-center gap-1 rounded-full border border-[#1E4D3B]/25 bg-[#F5F3EE] px-2.5 py-2 font-semibold text-[#1E4D3B] hover:bg-emerald-50 aria-expanded:bg-[#1E4D3B] aria-expanded:text-white"
                >
                  <Sigma aria-hidden /> Math &amp; RAG
                </button>
                <button
                  className="cta"
                  onClick={() => set({ drawer: "audit", playing: false })}
                >
                  <Sparkles />
                  Audit with AI
                </button>
              </div>
            </>
          )}
        </header>
        <div className="fine">{disclaimer}</div>
        <div className="stage relative">
          {!intro && <LeftControlRail />}
          <section
            className="viewport @container"
            style={{
              background: `radial-gradient(ellipse at center, ${themeMeta.palette.bgRadial}, transparent 75%), radial-gradient(${themeMeta.palette.bgDot} 0.7px, transparent 1px) 0 0/17px 17px`,
            }}
          >
            <World
              snap={beat < 5 ? opening : snap}
              camera={intro ? beats[beat][3] : camera}
              theme={theme}
              expanded
            />
            {intro ? (
              <article className="world-intro-card">
                <div className="world-intro-top">
                  <span className="world-intro-kicker">
                    <i aria-hidden="true" />
                    Chapter {beats[beat][0]} / 04
                  </span>
                  <ThemeSelector compact />
                </div>
                <div className="world-intro-body">
                  <h2>{beat === 0 ? themeMeta.name : beats[beat][1]}</h2>
                  <p>
                    {beat === 0
                      ? `Meet ${base[0].pop.toLocaleString("en-IN")} residents in a city with ${money(base[0].GDP)} GDP and ${money(base[0].R_mun)} annual revenue.`
                      : beats[beat][2]}
                  </p>
                </div>
                <div className="world-intro-actions">
                  <button
                    type="button"
                    className="world-intro-next"
                    onClick={() => B(beat + 1)}
                  >
                    {beat === beats.length - 1 ? "Enter Cockpit →" : "Continue →"}
                  </button>
                  <button
                    type="button"
                    className="world-intro-skip"
                    onClick={() => B(beats.length)}
                  >
                    Skip to Cockpit
                  </button>
                </div>
              </article>
            ) : (
              <>
                <div className="maptitle">
                  {themeMeta.name} <small> · Year {year}</small>
                </div>
                <LiveMetrics />
                <ThemeSelector />
                <span
                  className={
                    "gate " +
                    (audit.alignment.preGadStatus === "BLOCKED_CLASH"
                      ? "bad"
                      : "good")
                  }
                >
                  Pre-GAD · {audit.alignment.preGadStatus.replaceAll("_", " ")}
                </span>
                <ChoroplethMinimap />
                <div className="ticker">
                  {now.T_comm.toFixed(1)} min avg commute　/　
                  {Math.round(now.pop).toLocaleString("en-IN")} residents　/　
                  {money(now.R_mun)} revenue
                </div>
              </>
            )}
          </section>
          {!intro && (
            <div className="right">
              <GuardrailPanel />
              <TemporalPainPoints />
            </div>
          )}
          {drawer === "math" && <MathRagDrawer />}
        </div>
        {!intro && <TimelineDock />}
        {drawer && drawer !== "math" && <AiPartnerSidebar />}
      </main>
      {!intro && <MoneyHumanLedger />}
    </>
  );
}
export default function Page() {
  return (
    <CityProvider>
      <Cockpit />
    </CityProvider>
  );
}
