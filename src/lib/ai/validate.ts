import { z } from "zod";

export const AiAuditDraftSchema = z.object({
  verdict: z.enum([
    "APPROVE_OPTIMAL",
    "CONDITIONAL_APPROVE",
    "REJECT_MISALLOCATION",
  ]),
  executiveSummary: z.string().min(20).max(600),
  secondOrderBlindSpots: z.array(z.string().min(10)).min(1).max(4),
  companionReforms: z.array(z.string().min(10)).min(1).max(4),
  schemeEligibilityNotes: z.array(z.string().min(10)).min(1).max(4),
  citizenArchetypeReactions: z.object({
    w3MandiTrader: z.string().min(10).max(260),
    w4Graduate: z.string().min(10).max(260),
    w5DailyWageWorker: z.string().min(10).max(260),
  }),
});

export type AiAuditMemo = z.infer<typeof AiAuditDraftSchema>;

const RAW_DIGIT_REGEX = /\p{Nd}/u;
const NUMBER_WORD_REGEX =
  /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|crore|million|billion|percent)\b/i;
const TOKEN_REGEX = /\{\{([a-zA-Z0-9_.]+)\}\}/g;
/** Narrow allowlist strictly for ward and statutory proper-noun
codes (never quantities) */
const ALLOWED_STATUTORY_CODES =
  /\b(?:W[1-6]|IRC:86-2018|IRC:130-2020|AMRUT 2\.0|16th FC|Kayakalp 2\.0|e-NagarPalika 2\.0|ABPAS 3\.0)\b/g;

export interface ValidationResult {
  valid: boolean;
  compiled?: AiAuditMemo;
  errors: string[];
}

function validateAndCompileText(
  raw: string,
  facts: Record<string, string>,
  fieldPath: string,
  errors: string[],
): string {
  // 1. Strip verified {{factId}} tokens and whitelisted statutory
  //code identifiers before checking digits
  const unknownTokens: string[] = [];
  const withoutTokens = raw.replace(TOKEN_REGEX, (_match, key: string) => {
    if (!Object.hasOwn(facts, key)) {
      unknownTokens.push(key);
    }
    return " ";
  });
  const stripped = withoutTokens.replace(ALLOWED_STATUTORY_CODES, " ");
  if (/[{}]/.test(stripped)) errors.push("Malformed token");

  if (unknownTokens.length > 0) {
    errors.push(`${fieldPath}: unknown fact token(s)
${unknownTokens.join(", ")}`);
  }
  if (RAW_DIGIT_REGEX.test(stripped)) {
    errors.push(`${fieldPath}: contains forbidden raw digit outside
{{factId}} token.`);
  }
  if (NUMBER_WORD_REGEX.test(stripped)) {
    errors.push(`${fieldPath}: contains forbidden number word
outside {{factId}} token.`);
  }

  // 2. Inject exact deterministic engine values into every
  //verified token
  return raw.replace(
    TOKEN_REGEX,
    (_match, key: string) => facts[key] ?? `[MISSING:${key}]`,
  );
}

export function compileZeroHallucinationMemo(
  draftUnknown: unknown,
  facts: Record<string, string>,
  expectedVerdict?: AiAuditMemo["verdict"],
): ValidationResult {
  const parsed = AiAuditDraftSchema.safeParse(draftUnknown);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map(
        (i) => `${i.path.join(".")}:
${i.message}`,
      ),
    };
  }

  const errors: string[] = [];
  const d = parsed.data;

  // Enforce deterministic directional verdict consistency
  if (expectedVerdict && d.verdict !== expectedVerdict) {
    errors.push(`verdict mismatch: LLM emitted ${d.verdict} but
engine requires ${expectedVerdict}.`);
  }

  const compiled: AiAuditMemo = {
    verdict: d.verdict,
    executiveSummary: validateAndCompileText(
      d.executiveSummary,
      facts,
      "executiveSummary",
      errors,
    ),
    secondOrderBlindSpots: d.secondOrderBlindSpots.map((s, i) =>
      validateAndCompileText(s, facts, `secondOrderBlindSpots[${i}]`, errors),
    ),
    companionReforms: d.companionReforms.map((s, i) =>
      validateAndCompileText(s, facts, `companionReforms[${i}]`, errors),
    ),
    schemeEligibilityNotes: d.schemeEligibilityNotes.map((s, i) =>
      validateAndCompileText(s, facts, `schemeEligibilityNotes[${i}]`, errors),
    ),
    citizenArchetypeReactions: {
      w3MandiTrader: validateAndCompileText(
        d.citizenArchetypeReactions.w3MandiTrader,
        facts,
        "citizenArchetypeReactions.w3MandiTrader",
        errors,
      ),
      w4Graduate: validateAndCompileText(
        d.citizenArchetypeReactions.w4Graduate,
        facts,
        "citizenArchetypeReactions.w4Graduate",
        errors,
      ),
      w5DailyWageWorker: validateAndCompileText(
        d.citizenArchetypeReactions.w5DailyWageWorker,
        facts,
        "citizenArchetypeReactions.w5DailyWageWorker",
        errors,
      ),
    },
  };

  return errors.length === 0
    ? { valid: true, compiled, errors: [] }
    : { valid: false, errors };
}

/** Deterministic offline fallback memo guaranteeing uninterrupted
demo uptime */
export function buildDeterministicFallbackMemo(
  facts: Record<string, string>,
  verdict: AiAuditMemo["verdict"],
): AiAuditMemo {
  const template: AiAuditMemo = {
    verdict,
    executiveSummary:
      "Under the audited allocation, local GDP reaches {{scenario.y10GdpCr}} by the terminal horizon while municipal debt settles at {{scenario.y10DebtCr}} and citizen sentiment moves to {{scenario.y10Csi}}. Relative to baseline status-quo drift, the plan generates a GDP delta of {{delta.gdpVsStatusQuoCr}} with peak deficit ratio at {{scenario.peakDeficitPct}}.",
    secondOrderBlindSpots: [
      "Transport assignment indicates Industrial Belt to Old Bazaar exit arterial load at {{network.w2ExitVc}} with direct Mandi-to-Mill travel time at {{network.w3ToW2Min}}.",
      "Asset health concludes at {{scenario.y10Hinfra}} alongside an unfunded maintenance backlog of {{scenario.y10BacklogCr}}.",
    ],
    companionReforms: [
      "Maintain recurring preventive O&M above the statutory lifecycle floor ({{guardrail.opexObserved}}) and enforce Pre-GAD alignment compliance ({{guardrail.preGadStatus}}).",
      "Deploy GIS property-tax digitization to safeguard municipal revenue buoyancy ({{scenario.y10RevenueCr}}) and youth skill alignment ({{scenario.y10YouthUr}}).",
    ],
    schemeEligibilityNotes: [
      "Eligible financing pathways verified for {{city.popLakhs}} population tier: {{rag.eligibleSchemes}}.",
      "Population-tier exclusion enforced: {{rag.excludedSummary}}.",
    ],
    citizenArchetypeReactions: {
      w3MandiTrader:
        "My perishable produce trip to the industrial mills now takes {{network.w3ToW2Min}}, shifting freight index to {{scenario.y10Freight}}.",
      w4Graduate:
        "Across the university cluster, youth unemployment moved to {{scenario.y10YouthUr}} as local skill alignment reached {{scenario.y10Kskill}}.",
      w5DailyWageWorker:
        "Riverside households track road health at {{scenario.y10Hinfra}} and overall citizen sentiment at {{scenario.y10Csi}}.",
    },
  };

  const res = compileZeroHallucinationMemo(template, facts, verdict);
  if (!res.valid || !res.compiled) {
    throw new Error(`Fallback template integrity failure:
 ${res.errors.join("; ")}`);
  }
  return res.compiled;
}
