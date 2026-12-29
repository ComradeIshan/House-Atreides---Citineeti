import { useState, useMemo } from "react";
import { money, useCity } from "../CityProvider";
import { runRobustnessGrid } from "@/lib/engine/simulate";
export default function MoneyHumanLedger() {
  const { policy: p, history, mapId, profile, mapBase, mapCapex, mapOptimal } = useCity(),
    [market, M] = useState(50),
    [bond, B] = useState(100),
    [jobs, J] = useState(2000);
  const test = useMemo(() => runRobustnessGrid(p, mapId), [p, mapId]);
  const eco = profile.economy;
  const capital =
    (p.bridgeW3W2 ? eco.bridgeCostPerYr * 2 : 0) +
    (p.widenW2Exit ? eco.widenCost : 0) +
    p.floodDrainCr * 2;
  const gdpGain = mapOptimal[10].GDP - mapBase[10].GDP;
  const gdpGainPct = (gdpGain / Math.max(1, mapBase[10].GDP)) * 100;
  const debtAvoided = mapCapex[10].debt - mapOptimal[10].debt;
  const freightDropPct =
    ((profile.baseline.C_freight - mapOptimal[10].C_freight) /
      Math.max(1, profile.baseline.C_freight)) *
    100;
  const popLakhs = profile.baseline.pop / 100000;
  const urDropJobs = Math.round(
    (profile.baseline.U_youth - mapOptimal[10].U_youth) * 100000,
  );
  return (
    <section id="ledger">
      <div className="row">
        <small>{profile.name} ({profile.region}) / Year 10</small>
        <a href="#world">Back to city ↑</a>
      </div>
      <h2>Money & human impact</h2>
      <div className="columns">
        <article className="card">
          <h3>Three-way financial showdown</h3>
          <table>
            <thead>
              <tr>
                <th>Plan</th>
                <th>GDP · Cr</th>
                <th>Debt · Cr</th>
                <th>Roads</th>
                <th>Mood</th>
              </tr>
            </thead>
            <tbody>
              {[mapBase, mapCapex, mapOptimal, history].map((h, i) => (
                <tr key={i}>
                  <td>
                    {["Status quo", "CapEx only", "Optimal", "Your plan"][i]}
                  </td>
                  {[h[10].GDP, h[10].debt, h[10].H_infra, h[10].CSI].map(
                    (v, j) => (
                      <td key={j}>
                        {v.toLocaleString("en-IN", {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <p>Optimal GDP gain over status quo</p>
          <h2>
            +{money(gdpGain)} <small>+{gdpGainPct.toFixed(1)}%</small>
          </h2>
          <p>
            Your policy passes {test.wins} of 18 stress scenarios across growth,
            cost and shock. Lowest GDP • {money(test.minYear10GdpCr)}
          </p>
        </article>
        <article className="card">
          <h3>Rupees to livelihoods</h3>
          <p>Optimal plan vs CapEx only</p>
          <h2>{money(debtAvoided)}</h2>Debt avoided, equivalent to about{" "}
          {Math.round(Math.max(0, debtAvoided) / 2.5)} urban health centres at
          ₹2.5 Cr each or {Math.round(Math.max(0, debtAvoided) / 4)} schools at
          ₹4 Cr each.
          <p>
            <b>{profile.guidelines.floodLabel}</b> — {profile.guidelines.floodRiskNote}.
          </p>
          <p>
            <b>{freightDropPct.toFixed(1)}% lower freight cost</b> from Year 0.
            The index moves from {profile.baseline.C_freight.toFixed(1)} to{" "}
            {mapOptimal[10].C_freight.toFixed(1)}.
          </p>
          <p>
            <b>{Math.max(0, urDropJobs).toLocaleString("en-IN")} more young workers</b>{" "}
            per lakh as unemployment shifts from{" "}
            {(profile.baseline.U_youth * 100).toFixed(2)}% to{" "}
            {(mapOptimal[10].U_youth * 100).toFixed(2)}%.
          </p>
        </article>
        <article className="card">
          <h3>Scheme co-financing</h3>
          <p>Strategic capital • {money(capital)}</p>
          <label>
            Market share {market}% · UCF{" "}
            {money(market >= 50 ? capital * 0.25 : 0)}
            <input
              type="range"
              value={market}
              onChange={(e) => M(+e.target.value)}
            />
          </label>
          <label>
            First bond ₹{bond} Cr · AMRUT 2.0 {money(bond * 0.13)}
            <input
              type="range"
              value={bond}
              onChange={(e) => B(+e.target.value)}
            />
          </label>
          <label>
            {jobs} apprentices · NAPS {money(jobs * 0.0018)}/yr
            <input
              type="range"
              max={3000}
              step={100}
              value={jobs}
              onChange={(e) => J(+e.target.value)}
            />
          </label>
          <p>
            Active guidelines: <b>{profile.guidelines.schemesTag}</b>. O&amp;M
            standard: <b>{profile.guidelines.omStandard}</b> (≥{" "}
            {profile.guidelines.omFloorLabel}).
          </p>
          <b className="bad">
            City population: {popLakhs.toFixed(2)} lakh · 10–40 lakh metro wastewater grant excluded.
          </b>
        </article>
      </div>
    </section>
  );
}
