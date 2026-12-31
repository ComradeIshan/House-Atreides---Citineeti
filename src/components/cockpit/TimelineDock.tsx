import { useId, useRef, useState } from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  ReferenceLine,
  ReferenceDot,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Play,
  Pause,
  X,
  HeartPulse,
  ShieldCheck,
  Users,
  Truck,
  Waves,
  ArrowRight,
} from "lucide-react";
import { percent, signed } from "./analytics";
import { useCity, money } from "../CityProvider";

const labels = {
  GDP: "City GDP",
  debt: "Municipal debt",
  CSI: "Citizen mood",
  H_infra: "Road health",
};
const green = "#1E4D3B",
  amber = "#D97706",
  red = "#BE123C";
function Gauge({ value }: { value: number }) {
  return (
    <svg aria-hidden viewBox="0 0 60 34" style={{ width: 36, height: 20 }}>
      <path
        d="M4 30 A26 26 0 0 1 56 30"
        stroke="#E2E4DF"
        strokeWidth="6"
        fill="none"
      />
      <path
        d="M4 30 A26 26 0 0 1 56 30"
        stroke={green}
        strokeWidth="6"
        fill="none"
        pathLength="100"
        strokeDasharray={`${value} 100`}
        className="transition-all duration-300"
      />
      <path
        d="M30 27 L8 30 L30 33 Z"
        fill={green}
        style={{
          transformOrigin: "30px 30px",
          transform: `rotate(${value * 1.8}deg)`,
          transition: "transform 300ms",
        }}
      />
      <circle cx="30" cy="30" r="3" fill={green} />
    </svg>
  );
}
function Spark({ k }: { k: keyof typeof labels }) {
  const {
    now,
    activeHistory: history,
    activeYear: year,
    statusQuoHistory: base,
    capexOnlyHistory: capex,
  } = useCity();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const saved = capex[year].debt - now.debt;
  const isMoney = k === "GDP" || k === "debt";
  const [badge, tone] = {
    GDP: [
      percent(now.GDP, base[year].GDP) + " vs SQ",
      now.GDP >= base[year].GDP ? green : red,
    ],
    debt: [
      saved > 0
        ? money(saved) + " saved"
        : saved < 0
          ? "+" + money(-saved)
          : money(0) + " vs CapEx",
      saved < 0 ? red : green,
    ],
    CSI:
      now.CSI >= 70
        ? ["Thriving", green]
        : now.CSI >= 48
          ? ["Stable", amber]
          : ["At Risk", "#BE123C"],
    H_infra:
      now.backlog > 0
        ? [money(now.backlog) + " gap", "#BE123C"]
        : ["₹0 backlog", green],
  }[k];
  const data = history.map((row, i) => ({
    year: i,
    current: row[k],
    sq: base[i][k],
    capital: capex[i][k],
  }));
  function plot(large: boolean) {
    const showCapital = large || k === "debt" || k === "H_infra";
    const values = data.flatMap((r) =>
      showCapital ? [r.current, r.sq, r.capital] : [r.current, r.sq],
    );
    const domain = isMoney
      ? [Math.min(...values), Math.max(...values)]
      : [0, 100];
    return (
      <ResponsiveContainer width="100%" height={large ? 280 : 56} minWidth={1}>
        <ComposedChart
          data={data}
          accessibilityLayer={large}
          margin={
            large
              ? { top: 30, right: 18, left: 10, bottom: 0 }
              : { top: 6, right: 6, left: 6, bottom: 6 }
          }
        >
          {!large && (
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop stopColor={green} stopOpacity={0.27} />
                <stop offset="100%" stopColor={green} stopOpacity={0.02} />
              </linearGradient>
            </defs>
          )}
          <XAxis
            hide={!large}
            dataKey="year"
            scale="point"
            interval={1}
            tickFormatter={(v) => "Y" + v}
            tickLine={false}
          />
          <YAxis
            hide={!large}
            domain={domain}
            allowDataOverflow
            width={56}
            tick={{ fontSize: 11, fill: "#53645C" }}
            tickFormatter={(value: number) => {
              if (!isMoney) return Math.round(value).toString();
              return value >= 1000
                ? "₹" + (value / 1000).toFixed(1) + "k"
                : "₹" + Math.round(value).toLocaleString("en-IN");
            }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={false}
            isAnimationActive={false}
            position={large ? undefined : { y: -35, x: 0 }}
            allowEscapeViewBox={{ y: true }}
            content={({ active, payload }) => {
              const row = data[payload?.[0]?.payload?.year];
              if (!active || !row) return null;
              const fmt = (n: number) =>
                isMoney ? money(n) : n.toFixed(1) + " / 100";
              return (
                <div
                  className={`rounded-lg border border-stone-200 bg-white tabular-nums shadow-sm ${large ? "p-3 text-xs leading-5" : "px-2 py-1 text-[10px] leading-tight"}`}
                >
                  <b>
                    Y{row.year} · {large ? "Current Policy" : "Policy"}{" "}
                    {fmt(row.current)}
                  </b>
                  <div>
                    {large ? "Status-Quo" : "SQ"} {fmt(row.sq)}
                  </div>
                  <div>CapEx-Only {fmt(row.capital)}</div>
                </div>
              );
            }}
          />
          {!large && (
            <Area
              dataKey="current"
              type="monotone"
              stroke="none"
              activeDot={false}
              fill={`url(#${id})`}
              fillOpacity={1}
              isAnimationActive={false}
            />
          )}
          <Line
            dataKey="sq"
            type="monotone"
            stroke="#94A3B8"
            strokeDasharray="3 3"
            strokeWidth={1.15}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
          {showCapital && (
            <Line
              dataKey="capital"
              type="monotone"
              stroke={amber}
              strokeDasharray="1 3"
              strokeLinecap="round"
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />
          )}
          <Line
            dataKey="current"
            type="monotone"
            stroke={green}
            strokeWidth={large ? 2.3 : 1.8}
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
          {large ? (
            <ReferenceLine
              x={5}
              stroke={amber}
              strokeDasharray="3 3"
              label={{ value: "Y5 cliff", position: "top", fill: amber }}
            />
          ) : (
            <ReferenceLine
              x={year}
              stroke={green}
              strokeDasharray="2 2"
              shape={({ x1, y1, y2 }) => (
                <line
                  x1={0}
                  x2={0}
                  y1={y1}
                  y2={y2}
                  stroke={green}
                  strokeDasharray="2 2"
                  style={{
                    transform: `translateX(${x1}px)`,
                    transition: "transform 200ms",
                  }}
                />
              )}
            />
          )}
          <ReferenceDot
            x={year}
            y={now[k]}
            r={4}
            fill={green}
            stroke="white"
            strokeWidth={1.4}
            style={{
              transition: "cx 200ms ease, cy 200ms ease",
              filter: "drop-shadow(0 0 3px " + green + "80)",
            }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    );
  }
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="spark relative px-2! text-left hover:bg-[#F5F3EE]"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        <div className="flex items-center justify-between gap-x-1">
          <small>{labels[k]}</small>
          <b
            className="shrink-0 rounded-md px-1.5 py-0.5 text-[clamp(9px,0.72vw,11px)] font-semibold"
            title={k === "debt" && saved !== 0 ? badge + " vs CapEx" : badge}
            style={{
              color: tone,
              backgroundColor: tone === green ? "#E0F1E7" : tone + "15",
            }}
          >
            {badge}
            {k === "debt" && saved !== 0 && (
              <span className="inline! max-[1260px]:hidden!"> vs CapEx</span>
            )}
          </b>
        </div>
        <div className="flex min-h-[20px] items-center justify-between">
          <strong>
            {isMoney ? money(now[k]) : now[k].toFixed(1) + " / 100"}
          </strong>
          {!isMoney && <Gauge value={now[k]} />}
        </div>
        <div className="h-[56px] w-full min-w-0">{plot(false)}</div>
        <div className="grid grid-cols-3 text-center text-[9px] font-normal leading-tight text-stone-600">
          <div className="text-left">Y0</div>
          <div className="whitespace-nowrap">Y{year}</div>
          <div className="text-right">Y10</div>
        </div>
      </button>
      <dialog
        ref={dialog}
        aria-label={labels[k] + " comparison"}
        onClose={() => setOpen(false)}
        className="m-auto w-[min(94vw,660px)] rounded-2xl bg-[#F5F3EE] p-5 text-xs shadow-xl backdrop:bg-black/30"
      >
        <div className="flex items-center justify-between">
          <b className="text-lg text-[#1E4D3B]">
            {labels[k]} · {isMoney ? "₹ Cr" : "out of 100"}
          </b>
          <button
            aria-label="Close comparison"
            className="p-2"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="flex flex-wrap gap-4 py-2">
          <b className="text-slate-600">┄ Status-Quo</b>
          <b style={{ color: amber }}>⋯ CapEx-Only</b>
          <b style={{ color: green }}>━ Current Policy</b>
        </div>
        {open && plot(true)}
      </dialog>
    </>
  );
}
function impactTone(delta: number) {
  return delta > 0
    ? "bg-[#E0F1E7] text-[#1E4D3B]"
    : delta < 0
      ? "bg-amber-50 text-amber-800"
      : "bg-slate-100 text-slate-600";
}
export default function TimelineDock() {
  const {
    activeYear: year,
    set,
    now,
    statusQuoHistory: base,
    capexOnlyHistory: capex,
    floodChange,
    playing,
  } = useCity();
  const avoided = capex[year].debt - now.debt;
  const jobs = Math.round((base[year].U_youth - now.U_youth) * 100000);
  const freight = base[0].C_freight;
  return (
    <footer className="card">
      <div className="charts">
        <section>
          <button
            className="on play"
            aria-label={playing ? "Pause" : "Play"}
            onClick={() =>
              set({ playing: !playing, year: year === 10 ? 0 : year })
            }
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <div>
            <span>
              <b>
                FY {2026 + year}–{27 + year}
              </b>{" "}
              Year {year} / 10
            </span>
            <input
              aria-label="Simulation year"
              type="range"
              min={0}
              max={10}
              value={year}
              onChange={(e) => set({ year: +e.target.value, playing: false })}
            />
            <span>
              <small>Y0</small>
              <small>Y5 cliff</small>
              <small>Y10</small>
            </span>
          </div>
        </section>
        {(["GDP", "debt", "CSI", "H_infra"] as const).map((k) => (
          <Spark key={k} k={k} />
        ))}
      </div>
      <div className="impact flex-nowrap! gap-2 text-[clamp(10px,0.88vw,13px)]! overflow-x-auto whitespace-nowrap tabular-nums [&_span]:inline-flex [&_span]:items-center [&_span]:gap-1.5 [&_span_b]:rounded-md [&_span_b]:px-1.5 [&_span_b]:py-0.5 [&_span_svg]:text-[#1E4D3B] [&_svg]:size-3.5!">
        <b className="inline-flex items-center gap-1.5">
          <HeartPulse className="text-[#1E4D3B]" />
          Human impact
        </b>
        <span title="Debt avoided vs CapEx-Only">
          <ShieldCheck />
          Debt avoided <b className={impactTone(avoided)}>{money(avoided)}</b>
        </span>
        <span title="Youth jobs vs Status-Quo">
          <Users />
          Youth jobs{" "}
          <b className={impactTone(jobs)}>
            {jobs > 0 ? "+" : ""}
            {jobs.toLocaleString("en-IN")}
          </b>
        </span>
        <span
          title={
            floodChange === null
              ? "No Year 3 flood loss to compare"
              : "Peak GDP loss under Year 3 flood vs Status-Quo · negative means less loss"
          }
        >
          <Waves />
          Flood loss{" "}
          <b className={impactTone(-(floodChange ?? 0))}>
            {floodChange === null ? "—" : signed(floodChange * 100) + "%"}
          </b>
        </span>
        <span title="Freight index • change from Year 0">
          <Truck />
          Freight index{" "}
          <b className={impactTone(freight - now.C_freight)}>
            {now.C_freight.toFixed(1)} ({percent(now.C_freight, freight)} vs Y0)
          </b>
        </span>
        <a
          className="inline-flex items-center gap-1 rounded-md bg-[#1E4D3B] px-2 py-1 text-white! hover:bg-[#29664e]"
          href="#ledger"
        >
          Impact ledger <ArrowRight />
        </a>
      </div>
    </footer>
  );
}
