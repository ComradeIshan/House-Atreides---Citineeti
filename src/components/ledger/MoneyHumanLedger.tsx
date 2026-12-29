import { useState, useMemo } from "react";
import { base, capex, optimal, money, useCity } from "../CityProvider";
import { runRobustnessGrid } from "@/lib/engine/simulate";
export default function MoneyHumanLedger() {
  const { policy: p, history } = useCity(),
    [market, M] = useState(50),
    [bond, B] = useState(100),
    [jobs, J] = useState(2000);
  const test = useMemo(() => runRobustnessGrid(p), [p]);
  const capital =
    (p.bridgeW3W2 ? 52 : 0) + (p.widenW2Exit ? 18 : 0) + p.floodDrainCr * 2;
  return (
    <section id="ledger">
      <div className="row">
        <small>Malwa-Nagar / Year 10</small>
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
              {[base, capex, optimal, history].map((h, i) => (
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
            +₹4,665.0 Cr <small>+55.0%</small>
          </h2>
          <p>
            Your policy passes {test.wins} of 18 stress scenarios across growth,
            cost and flooding. Lowest GDP • {money(test.minYear10GdpCr)}
          </p>
        </article>
        <article className="card">
          <h3>Rupees to livelihoods</h3>
          <p>Optimal plan vs CapEx only</p>
          <h2>₹398.9 Cr</h2>Debt avoided, equivalent to about 160 urban health
          centres at ₹2.5 Cr each or 100 schools at ₹4 Cr each.
          <p>
            <b>87.0% less peak flood loss</b> than baseline under the Year 3
            monsoon test. Around 7,700 households live in the exposed area.
          </p>
          <p>
            <b>44.7% lower freight cost</b> from Year 0. The index falls from
            118.0 to 65.3.
          </p>
          <p>
            <b>3,830 more young workers</b> in a fixed cohort of one lakh as
            unemployment falls from 15.80% to 11.97%.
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
            Potential MP Kayakalp 2.0 support ≈ ₹10 Cr. Check 16th FC basic,
            performance (≥5% own revenue growth) and urbanisation grants.
            Estimates exclude stacking and do not change your budget.
          </p>
          <b className="bad">
            Wastewater grant excluded · requires 10–40 lakh people.
          </b>
        </article>
      </div>
    </section>
  );
}
