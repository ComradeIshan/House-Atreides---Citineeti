import {
  BarChart,
  Bar,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useState, useMemo } from "react";
import { THEME_META } from "../world/themes";
import { percent, signed } from "../cockpit/analytics";
import { money, useCity } from "../CityProvider";
import { runRobustnessGrid } from "@/lib/engine/simulate";
const plans = ["Status-Quo", "CapEx-Only", "Current Policy"];
const colors = ["#94A3B8", "#B45309", "#1E4D3B"];
function OutcomeCharts() {
  const {
    history,
    statusQuoHistory: base,
    capexOnlyHistory: capex,
  } = useCity();
  const data = (["GDP", "debt", "CSI"] as const).map((key) => {
    const values = [base, capex, history].map((h) => h[10][key]);
    const max = Math.max(...values);
    return {
      metric: { GDP: "GDP", debt: "Debt", CSI: "Citizen mood" }[key],
      values,
      scaled: values.map((v) => (100 * v) / max),
    };
  });
  const revenue = history[10].R_mun;
  const borrowing = Math.max(0, history[10].debt - history[9].debt);
  const share = (100 * borrowing) / (revenue + borrowing);
  return (
    <div className="mb-4 grid gap-4 md:grid-cols-[1.4fr_1fr]">
      <article className="card min-w-0 p-5">
        <h3>Year 10 outcomes</h3>
        <p>Each group’s highest value is 100%. Lower debt is better.</p>
        <div className="flex flex-wrap gap-4 text-xs">
          {plans.map((plan, i) => (
            <b key={plan}>
              <i
                className="mr-1 inline-block size-2 rounded-sm"
                style={{ background: colors[i] }}
              />
              {plan}
            </b>
          ))}
        </div>
        <ResponsiveContainer width="100%" height={170} minWidth={1}>
          <BarChart
            data={data}
            margin={{ top: 14, right: 0, left: 0, bottom: 0 }}
          >
            <XAxis
              dataKey="metric"
              axisLine={false}
              tickLine={false}
              fontSize={12}
            />
            <YAxis hide domain={[0, 100]} />
            <Tooltip
              cursor={{ fill: "#F5F3EE" }}
              content={({ active, payload }) => {
                const row = payload?.[0]?.payload;
                return active && row ? (
                  <div className="rounded-lg bg-white p-3 text-xs shadow-md">
                    <b>{row.metric}</b>
                    {plans.map((name, i) => (
                      <div key={name}>
                        {name} ·{" "}
                        {row.metric === "Citizen mood"
                          ? row.values[i].toFixed(1) + " / 100"
                          : money(row.values[i])}
                      </div>
                    ))}
                  </div>
                ) : null;
              }}
            />
            {plans.map((plan, i) => (
              <Bar
                key={plan}
                name={plan}
                dataKey={`scaled[${i}]`}
                fill={colors[i]}
                maxBarSize={38}
                radius={[5, 5, 0, 0]}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </article>
      <article className="card min-w-0 p-5">
        <h3>Year 10 funding mix</h3>
        <p>Current Policy · {money(revenue + borrowing)} total</p>
        <div className="my-5 flex h-5 overflow-hidden rounded-full" aria-hidden>
          <div className="bg-[#1E4D3B]" style={{ width: 100 - share + "%" }} />
          <div className="bg-[#B45309]" style={{ width: share + "%" }} />
        </div>
        <div className="flex flex-wrap justify-between gap-1 text-[#1E4D3B]">
          Own-source revenue + grants{" "}
          <b>
            {money(revenue)} · {(100 - share).toFixed(1)}%
          </b>
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-1 text-[#B45309]">
          Deficit / debt{" "}
          <b>
            {money(borrowing)} · {share.toFixed(1)}%
          </b>
        </div>
        <p>Debt funding counts only new borrowing since Year 9.</p>
      </article>
    </div>
  );
}
export default function MoneyHumanLedger() {
  const {
      policy: p,
      history,
      statusQuoHistory: base,
      capexOnlyHistory: capex,
      optimalHistory: optimal,
      theme,
      floodChange,
    } = useCity(),
    [market, M] = useState(50),
    [bond, B] = useState(100),
    [jobs, J] = useState(2000);
  const test = useMemo(() => runRobustnessGrid(p), [p]);
  const end = history[10],
    saved = capex[10].debt - end.debt;
  const workers = Math.round((base[10].U_youth - end.U_youth) * 100000);
  const gain = optimal[10].GDP - base[10].GDP;
  const capital =
    (p.bridgeW3W2 ? 52 : 0) + (p.widenW2Exit ? 18 : 0) + p.floodDrainCr * 2;
  return (
    <section id="ledger">
      <div className="row">
        <small>{THEME_META[theme].name} / Year 10</small>
        <a href="#world">Back to city ↑</a>
      </div>
      <h2>Money & human impact</h2>
      <OutcomeCharts />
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
            {gain > 0 ? "+" : ""}
            {money(gain)}{" "}
            <small>{percent(optimal[10].GDP, base[10].GDP)}</small>
          </h2>
          <p>
            Your policy passes {test.wins} of 18 stress scenarios across growth,
            cost and flooding. Lowest GDP • {money(test.minYear10GdpCr)}
          </p>
        </article>
        <article className="card">
          <h3>Rupees to livelihoods</h3>
          <p>Current policy vs CapEx only</p>
          <h2>{money(Math.abs(saved))}</h2>
          {saved >= 0 ? "Debt avoided" : "Additional debt"}, equivalent to about{" "}
          {Math.round(Math.abs(saved) / 2.5)} urban health centres at ₹2.5 Cr
          each or {Math.round(Math.abs(saved) / 4)} schools at ₹4 Cr each.
          <p>
            <b>
              Peak flood loss vs baseline ·{" "}
              {floodChange === null
                ? "No flood"
                : signed(floodChange * 100) + "%"}
            </b>{" "}
            under the Year 3 monsoon test.
          </p>
          <p>
            <b>
              Freight index · {percent(end.C_freight, history[0].C_freight)}
            </b>{" "}
            from Year 0 ({history[0].C_freight.toFixed(1)} →{" "}
            {end.C_freight.toFixed(1)}).
          </p>
          <p>
            <b>
              {Math.abs(workers).toLocaleString("en-IN")}{" "}
              {workers < 0 ? "fewer" : "more"} young workers
            </b>{" "}
            vs baseline in a fixed cohort of one lakh. Youth unemployment ·{" "}
            {(base[10].U_youth * 100).toFixed(2)}% baseline,{" "}
            {(end.U_youth * 100).toFixed(2)}% current.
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
