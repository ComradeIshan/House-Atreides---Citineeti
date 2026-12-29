import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { useCity } from "../CityProvider";
import type { AiAuditMemo } from "@/lib/ai/validate";
import type { RagChunk } from "@/lib/engine/types";
import { PRESET_POLICIES as P } from "@/lib/engine/simulate";
type Result = {
  source: string;
  memo: AiAuditMemo;
  ragChunks: RagChunk[];
  excludedSchemes: string[];
};
export default function AiPartnerSidebar() {
  const { drawer, set, policy, shocks, year, pain } = useCity();
  const [tab, T] = useState(drawer === "audit" ? 1 : 0),
    [text, V] = useState(""),
    [cost, C] = useState(policy.extraCapexCr),
    [proposal, A] = useState<string | null>(null),
    [result, R] = useState<Result>(),
    [err, E] = useState(false);
  const focus = pain.find((p) => p.id === drawer) ?? pain[0];
  useEffect(() => {
    R(undefined);
    E(false);
    if (tab === 2 && proposal === null) return;
    const ctl = new AbortController();
    fetch("/api/audit", {
      method: "POST",
      signal: ctl.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workflow: [
          "diagnose_pain_point",
          "auto_recommend",
          "stress_test_proposal",
        ][tab],
        activeYear: year,
        policy: tab === 2 ? { ...policy, extraCapexCr: cost } : policy,
        shocks,
        focusPainPointId: focus.id,
        customProposalText: proposal ?? "",
      }),
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(R)
      .catch(() => {
        if (!ctl.signal.aborted) E(true);
      });
    return () => ctl.abort();
  }, [tab, proposal, focus.id, year, policy, shocks]);
  const close = () => set({ drawer: "" });
  return (
    <div className="shade" onClick={close}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={close} aria-label="Close">
          <X />
        </button>
        <h2>AI Senior Partner</h2>
        <div className="tabs row">
          {["Diagnose", "Recommend", "Stress test"].map((x, i) => (
            <button
              key={x}
              onClick={() => {
                T(i);
                A(null);
              }}
              className={i === tab ? "on" : ""}
            >
              {x}
            </button>
          ))}
        </div>
        {!tab && (
          <p>
            <b>{focus.title}</b>
            <br />
            {focus.metricSnapshot}
            <br />
            {focus.recommendedActionTag}
          </p>
        )}
        {tab === 1 && (
          <p>
            The optimal plan pairs Site A with a wider exit, 12.5% maintenance,
            GIS tax, ₹14 Cr drainage and ₹12 Cr youth support. The verdict below
            assesses your current plan.
          </p>
        )}
        {tab === 2 && (
          <section>
            <label>
              Proposed annual roads spend · ₹{cost} Cr
              <input
                type="range"
                min={0}
                max={150}
                value={cost}
                onChange={(e) => {
                  C(+e.target.value);
                  A(null);
                }}
              />
            </label>
            <textarea
              placeholder="Proposal context for optional LLM"
              maxLength={400}
              value={text}
              onChange={(e) => {
                V(e.target.value);
                A(null);
              }}
            />
            <small>
              Local calculations use the slider and active city settings.
            </small>
            <button className="cta" onClick={() => A(text)}>
              Run stress test
            </button>
          </section>
        )}
        {result ? (
          <>
            <small>{result.source.replaceAll("_", " ")}</small>
            <h3>{result.memo.verdict.replaceAll("_", " ")}</h3>
            <p>{result.memo.executiveSummary}</p>
            <button
              className="cta"
              onClick={() =>
                set({
                  policy: P.optimal,
                  mode: "sandbox",
                  drawer: "",
                  year: 5,
                  camera: "City",
                  lens: "traffic",
                })
              }
            >
              Apply Optimal →
            </button>
            {Object.entries({
              "Blind spots": result.memo.secondOrderBlindSpots,
              "Companion reforms": result.memo.companionReforms,
              "Scheme eligibility": result.memo.schemeEligibilityNotes,
              "Simulated voices": Object.values(
                result.memo.citizenArchetypeReactions,
              ),
            }).map(([key, values]) => (
              <section key={key}>
                <h3>{key}</h3>
                {values.map((v, i) => (
                  <p key={i}>{v}</p>
                ))}
              </section>
            ))}
            <h3>Policy sources</h3>
            {result.ragChunks.map((c) => (
              <details key={c.id}>
                <summary>{c.title}</summary>
                {c.authority} · {c.summary}
              </details>
            ))}
          </>
        ) : err ? (
          "Audit unavailable. Please retry."
        ) : tab !== 2 || proposal !== null ? (
          "Checking policy…"
        ) : null}
      </aside>
    </div>
  );
}
