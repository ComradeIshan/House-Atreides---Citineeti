import { Clock3, TrendingUp, Truck } from "lucide-react";
import { useCity, money } from "../CityProvider";
import { allocation, percent } from "./analytics";

const metrics = [
  ["Commute", "T_comm", Clock3],
  ["Revenue", "R_mun", TrendingUp],
  ["Freight", "C_freight", Truck],
] as const;
export function LiveMetrics() {
  const {
    now,
    statusQuoHistory: [start],
  } = useCity();
  return (
    <div className="absolute top-[102px] left-2 z-[3] flex max-w-[96%] gap-1 text-[10px] tabular-nums @min-[670px]:left-auto @min-[670px]:right-[158px] @min-[670px]:top-1 @min-[820px]:gap-2 @min-[820px]:text-[11px]">
      {metrics.map(([label, key, Icon]) => {
        const change = now[key] - start[key];
        const good = key === "R_mun" ? change > 0 : change < 0;
        const delta = percent(now[key], start[key]);
        return (
          <div
            key={key}
            title={label + " vs Year 0 · " + delta}
            className="flex items-center gap-1 rounded-lg border border-[#e2ddd3] bg-white/75 px-1 py-1 leading-tight shadow-sm backdrop-blur-sm @min-[790px]:px-2"
          >
            <Icon className="text-[#1E4D3B] size-3! @min-[755px]:size-4!" />
            <div>
              {label}
              <div className="whitespace-nowrap font-bold">
                {key === "R_mun"
                  ? money(now[key])
                  : now[key].toFixed(1) + (key === "T_comm" ? " min" : "")}{" "}
                <b
                  className={`rounded px-0.5 font-medium ${!change ? "text-slate-600 bg-slate-100" : good ? "text-[#1E4D3B] bg-[#E0F1E7]" : "text-amber-800 bg-amber-100"}`}
                >
                  {change > 0 ? "↑" : change < 0 ? "↓" : "→"}
                  {delta.replace(/^[+-]/, "")}
                </b>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

const categories = ["O&M", "Roads", "Drainage", "Youth", "Strategic grants"];
const palette = ["#1E4D3B", "#29877B", "#329BB0", "#D99B38", "#697F8C"];
export function FundingBar() {
  const { history, policy } = useCity();
  const { gross, parts } = allocation(history, policy);
  return (
    <section title="Year 1 discretionary spending above baseline O&M. Roads include bridge and widening. Grant-funded shares are shown separately.">
      <div className="flex justify-between text-[.9em]">
        <b>Y1 gross allocation</b>
        {money(gross)}
      </div>
      <div className="my-1.5 flex h-3 overflow-hidden rounded-full bg-stone-100">
        {parts.map(({ amount, share, label }, i) => (
          <div
            key={categories[i]}
            title={
              categories[i] +
              " · " +
              money(amount) +
              " · " +
              (gross ? label : "—")
            }
            className="transition-[width] duration-300"
            style={{ width: share + "%", background: palette[i] }}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-2 gap-y-1 text-[.82em] leading-tight">
        {parts.map(({ label }, i) => (
          <div key={categories[i]}>
            <i
              className="mr-1 inline-block size-1.5 rounded-full"
              style={{ background: palette[i] }}
            />
            {categories[i]} {gross ? label : "—"}
          </div>
        ))}
      </div>
    </section>
  );
}
