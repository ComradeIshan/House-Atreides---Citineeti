"use client";
import { useEffect, useMemo, useState } from "react";
import { Sparkles, Camera } from "lucide-react";
import CityProvider, { useCity, money } from "@/components/CityProvider";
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

function Cockpit() {
  const [beat, B] = useState(0),
    intro = beat < 6;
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
    profile,
    mapId,
    mapBase,
  } = useCity();
  const themeMeta = THEME_META[theme];
  const opening = useMemo(
    () =>
      buildCityRenderSnapshot(
        mapBase[0],
        profile.presets.statusQuo,
        "traffic",
        {},
        mapId,
      ),
    [mapBase, profile, mapId],
  );
  const beats = useMemo(
    () => [
      [
        "01",
        profile.name,
        `Meet ${(profile.baseline.pop / 100000).toFixed(2)} lakh residents in ${profile.region} with ${money(profile.baseline.GDP)} GDP and ${money(profile.baseline.R_mun)} annual revenue.`,
        "City",
      ],
      [
        "02",
        "The crossing separating W3 & W2",
        `${profile.painLabels.W3_W2_FREIGHT_DETOUR.title}. Compare Site A (compliant) vs Site B (ROW clash).`,
        "Site A",
      ],
      [
        "02",
        "Youth skills & local jobs",
        `Youth unemployment starts at ${(profile.baseline.U_youth * 100).toFixed(1)}%. ${profile.painLabels.W4_YOUTH_JOBLESSNESS.action}.`,
        "W4",
      ],
      [
        "02",
        profile.guidelines.floodLabel,
        `${profile.guidelines.floodRiskNote}. ${profile.painLabels.W5_MONSOON_EXPOSURE.action}.`,
        "W5",
      ],
      [
        "03",
        profile.guidelines.preGadLabel,
        `${profile.guidelines.preGadRuleNote}Check clearance, maintenance (${profile.guidelines.omStandard}) and 10-year debt.`,
        "Site B",
      ],
      [
        "04",
        `Your annual budget is ₹${profile.guidelines.budgetCapCr} Cr`,
        `Switch maps anytime — each city has its own scattered wards, economy, constraints, and guidelines.`,
        "City",
      ],
    ],
    [profile],
  );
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
          {intro ? (
            <button className="cta" onClick={() => B(6)}>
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
                        policy: {
                          ...(i
                            ? profile.presets.optimal
                            : profile.presets.statusQuo),
                        },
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
                      now.GDP / mapBase[year].GDP - 1,
                      now.debt / mapBase[year].debt - 1,
                      now.U_youth - mapBase[year].U_youth,
                      (now.CSI - mapBase[year].CSI) / 100,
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
                          {d > 0 ? "+" : ""}
                          {d.toFixed(1)}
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
              <button
                className="cta"
                onClick={() => set({ drawer: "audit", playing: false })}
              >
                <Sparkles />
                Audit with AI
              </button>
            </>
          )}
        </header>
        <div className="fine">{profile.disclaimer}</div>
        <div className="stage">
          {!intro && <LeftControlRail />}
          <section
            className="viewport"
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
              <article className="card caption">
                <div className="caption-top">
                  <small>Chapter {beats[beat][0]} / 04</small>
                  <ThemeSelector compact />
                </div>
                <h2>{beats[beat][1]}</h2>
                <p>{beats[beat][2]}</p>
                <button onClick={() => B(beat + 1)}>Continue →</button>
              </article>
            ) : (
              <>
                <div className="maptitle">
                  {profile.name} <small> · Year {year} · {themeMeta.name}</small>
                </div>
                <ThemeSelector />
                <span
                  className={
                    "gate " +
                    (audit.alignment.preGadStatus === "BLOCKED_CLASH"
                      ? "bad"
                      : "good")
                  }
                >
                  {profile.guidelines.preGadLabel.split(" ")[0]} ·{" "}
                  {audit.alignment.preGadStatus.replaceAll("_", " ")}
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
        </div>
        {!intro && <TimelineDock />}
        {drawer && <AiPartnerSidebar />}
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
