import { ShieldCheck } from "lucide-react";
import { useCity } from "../CityProvider";
export default function GuardrailPanel() {
  const { audit: a, profile } = useCity();
  const g = profile.guidelines;
  return (
    <aside className="card guards">
      <h3>
        <ShieldCheck />
        Guardrails{" "}
        <small>{a.rules.filter((r) => r.status === "PASS").length} / 5</small>
      </h3>
      {a.rules.map((r, i) => (
        <details key={r.ruleId}>
          <summary>
            <span>
              <b>
                {r.ruleId} ·{" "}
                {
                  [
                    "Annual cap",
                    "Maintenance",
                    "Fiscal deficit",
                    "Ward equity",
                    "Alignment",
                  ][i]
                }
              </b>
              <em className={r.status === "FAIL" ? "bad" : "good"}>
                {r.status}
              </em>
            </span>
            <small>
              {r.observedValue} ·{" "}
              {r.thresholdLabel
                .replace(" of R_mun", "")
                .replace(" & 0 ROW Clashes", "")}
            </small>
          </summary>
          <p>
            {i === 4 && g.preGadRuleNote}
            {r.message} {r.status === "FAIL" && r.remediationHint}
          </p>
        </details>
      ))}
      {[a.spilloverWarning, a.floodExclusionWarning].map(
        (w, i) =>
          w.triggered && (
            <p className="bad" key={i}>
              {w.message}
            </p>
          ),
      )}
    </aside>
  );
}
