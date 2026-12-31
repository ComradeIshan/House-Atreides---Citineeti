import { useEffect, useState } from "react";
import { BookOpen, Sigma, X } from "lucide-react";
import { INDIAN_BPR_ALPHA, INDIAN_BPR_BETA } from "@/lib/network/dijkstra";
import { retrievePolicyChunks } from "@/lib/rag/ragRetriever";
import corpus from "@/data/policyCorpus.json";
import { useCity } from "../CityProvider";
import { THEME_META } from "../world/themes";

const metrics = [
  ["T_comm", "Commute (min)", 2],
  ["C_freight", "Freight index", 2],
  ["rho_cap", "Network load", 4],
  ["H_infra", "Road health", 2],
  ["D_fisc", "Fiscal deficit", 4],
  ["CSI", "Citizen mood", 2],
  ["M_risk", "Out-migration risk", 4],
] as const;

function MathTrace() {
  const {
    activeHistory: [initial],
    now,
    activeYear,
    policy,
    audit,
  } = useCity();
  const { curveRadiusM, minRequiredRadiusM } = audit.alignment;
  return (
    <>
      <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 tabular-nums">
        <div className="contents text-right text-[11px] text-stone-500">
          <div className="text-left">Kernel</div>
          <div>Y0</div>
          <div>Y{activeYear}</div>
          <div>Δ</div>
        </div>
        {metrics.map(([key, label, digits]) => {
          const delta = now[key] - initial[key];
          const change = Number(delta.toFixed(digits));
          return (
            <div key={key} className="contents">
              <div className="py-1 leading-tight">
                <b>{key === "rho_cap" ? "V/C" : key}</b>
                <div className="text-[10px] text-stone-500">{label}</div>
              </div>
              <div
                className="text-right text-stone-500"
                title={String(initial[key])}
              >
                {initial[key].toFixed(digits)}
              </div>
              <b className="text-right text-[#1E4D3B]" title={String(now[key])}>
                {now[key].toFixed(digits)}
              </b>
              <div className="text-right" title={String(delta)}>
                {change > 0 ? "+" : ""}
                {change.toFixed(digits)}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 rounded-xl border border-stone-200 bg-white/70 p-3 text-[11px] leading-relaxed">
        <b>Model formulas</b>
        <p>
          BPR · t = t₀[1 + α(V/C<sub>eff</sub>)<sup>β</sup>] · α=
          {INDIAN_BPR_ALPHA}, β=
          {INDIAN_BPR_BETA}
        </p>
        <p>
          KT · losses = −λ|Δ|<sup>0.88</sup> · λ=2.25
        </p>
        <p>
          IRC:86-2018 · R<sub>min</sub> = V² / [127(e + 0.15)], rounded up to 5
          m.
        </p>
        <b>
          R<sub>min</sub> {minRequiredRadiusM} m ·{" "}
          {curveRadiusM === null ? "No bridge" : `R = ${curveRadiusM} m`}
        </b>
        <p>IRC:130-2020 · O&amp;M floor ≥ 12% of assets</p>
        <b>
          Selected O&amp;M {(policy.opexRatio * 100).toFixed(1)}% · Fiscal
          deficit {(now.D_fisc * 100).toFixed(2)}%
        </b>
      </div>
    </>
  );
}

function PolicyCitations() {
  const { audit, pain, now, policy } = useCity();
  // Keep the complete tier screen visible even when a scheme has no active trigger.
  const query = {
    cityPopulationLakhs: now.pop / 100000,
    maxChunks: corpus.length,
  };
  const { eligibleChunks, excludedIneligibleNotes } = retrievePolicyChunks({
    ...query,
    triggerTags: [],
  });
  const matches = retrievePolicyChunks({
    ...query,
    triggerTags: [
      ...audit.rules
        .filter((rule) => rule.status === "FAIL")
        .map((rule) => rule.code),
      ...pain.map((item) => item.id),
      "W5_MONSOON_EXPOSURE",
      ...(audit.overallPass ? ["OPTIMAL_BUNDLE"] : []),
      ...(policy.bridgeSite === "siteB" ? ["SITE_B"] : []),
      ...(policy.taxComplianceBoost > 0 ? ["GIS_TAX"] : []),
      ...(policy.youthCounselingCr > 0 ? ["W4_YOUTH_JOBLESSNESS"] : []),
      ...(now.backlog > 0 ? ["MAINTENANCE_BACKLOG"] : []),
    ],
  }).eligibleChunks;
  const activeIds = new Set(matches.map((chunk) => chunk.id));
  const ordered = [
    ...matches,
    ...eligibleChunks.filter((chunk) => !activeIds.has(chunk.id)),
  ];
  return (
    <div className="space-y-2">
      <b>
        {eligibleChunks.length} eligible by population ·{" "}
        {query.cityPopulationLakhs.toFixed(1)} lakh
      </b>
      {excludedIneligibleNotes.map((note) => (
        <div
          key={note}
          className="rounded-lg border border-dashed border-stone-300 bg-stone-100/80 p-2 text-[11px] text-stone-600"
        >
          <b className="rounded bg-stone-200 px-1.5 py-0.5">
            Excluded (Ineligible Tier)
          </b>
          <p className="mt-1">
            {note
              .replace(/^EXCLUDED \[.*? — /, "")
              .replace(/ \([^)]*\)\]:/, " ·")}
          </p>
        </div>
      ))}
      {ordered.map((chunk) => (
        <details
          key={chunk.id}
          className="rounded-lg border border-[#1E4D3B]/10 bg-white/80 p-2.5"
        >
          <summary className="text-[#1E4D3B]">
            {chunk.authority}
            {activeIds.has(chunk.id) && (
              <small className="ml-1 rounded bg-emerald-50 px-1 text-emerald-800">
                Active match
              </small>
            )}
          </summary>
          <p className="mt-2 font-semibold">{chunk.title}</p>
          <p className="mt-1 leading-relaxed">{chunk.summary}</p>
          <small>{chunk.id}</small>
        </details>
      ))}
    </div>
  );
}

export default function MathRagDrawer() {
  const { theme, mode, activeYear, set } = useCity();
  const [citations, showCitations] = useState(false);
  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) {
        set({ drawer: "" });
        document.getElementById("math-rag-toggle")?.focus();
      }
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [set]);
  return (
    <aside
      id="math-rag"
      aria-label="Math and RAG"
      className="absolute inset-y-0 right-0 z-10 flex w-[min(364px,100%)] flex-col overflow-hidden rounded-2xl border border-[#1E4D3B]/15 bg-[#F5F3EE]/95 text-xs shadow-xl backdrop-blur-xl max-[850px]:fixed max-[850px]:inset-x-2 max-[850px]:top-auto max-[850px]:bottom-2 max-[850px]:h-[46dvh] max-[850px]:w-auto"
    >
      <div className="border-b border-stone-200 p-3">
        <div className="flex items-center justify-between">
          <h3>Math &amp; RAG</h3>
          <button
            aria-label="Close Math and RAG"
            className="rounded-full p-1 hover:bg-white"
            onClick={() => set({ drawer: "" })}
          >
            <X />
          </button>
        </div>
        <div className="mb-2 text-stone-600">
          {THEME_META[theme].name} ·{" "}
          {mode === "status_quo"
            ? "Status quo"
            : mode === "crisis"
              ? "Crisis"
              : "Sandbox"}{" "}
          · Year {activeYear}
        </div>
        <div className="flex rounded-xl bg-stone-200/70 p-1">
          {[false, true].map((rag) => (
            <button
              key={String(rag)}
              aria-pressed={citations === rag}
              onClick={() => showCitations(rag)}
              className="flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] aria-pressed:bg-[#1E4D3B] aria-pressed:text-white"
            >
              {rag ? (
                <>
                  <BookOpen />
                  Policy citations
                </>
              ) : (
                <>
                  <Sigma />
                  Live math trace
                </>
              )}
            </button>
          ))}
        </div>
      </div>
      <div
        key={String(citations)}
        className="min-h-0 overflow-y-auto overscroll-contain p-3"
      >
        {citations ? <PolicyCitations /> : <MathTrace />}
      </div>
    </aside>
  );
}
