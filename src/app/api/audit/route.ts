import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AiAuditDraftSchema,
  buildDeterministicFallbackMemo,
  compileZeroHallucinationMemo,
  type AiAuditMemo,
} from "@/lib/ai/validate";
import { peakCashDeficit, evaluateGuardrails } from "@/lib/engine/guardrails";
import { getTemporalPainPoints } from "@/lib/engine/painPoints";
import { PRESET_POLICIES, runSimulation } from "@/lib/engine/simulate";
import type { PolicyVector, ShockEvent } from "@/lib/engine/types";
import { assignTrafficNetwork } from "@/lib/network/assign";
import { retrievePolicyChunks } from "@/lib/rag/ragRetriever";

const AuditRequestSchema = z.object({
  workflow: z.enum([
    "diagnose_pain_point",
    "auto_recommend",
    "stress_test_proposal",
  ]),
  focusPainPointId: z.string().max(100).optional(),
  customProposalText: z.string().max(400).optional(),
  activeYear: z.number().int().min(0).max(10).default(5),
  policy: z.object({
    bridgeSite: z.enum(["none", "siteA", "siteB"]),
    bridgeW3W2: z.boolean(),
    widenW2Exit: z.boolean(),
    youthCounselingCr: z.number().min(0).max(50),
    opexRatio: z.number().min(0).max(0.25),
    floodDrainCr: z.number().min(0).max(50),
    extraCapexCr: z.number().min(0).max(200),
    taxComplianceBoost: z.number().min(0).max(0.25),
    popGrowth: z.number().min(-0.02).max(0.06),
    capGrantShare: z.number().min(0).max(0.75),
  }),
  shocks: z
    .record(
      z.string().regex(/^(?:[0-9]|10)$/),
      z.object({
        floodW5: z.number().min(0).max(1).optional(),
        factoryW2: z.number().min(0).max(0.3).optional(),
        migrationW6: z.number().min(0).max(0.25).optional(),
      }),
    )
    .default({}),
});

const auditCache = new Map<
  string,
  { memo: AiAuditMemo; facts: Record<string, string>; ragIds: string[] }
>();

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = AuditRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid audit payload", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { policy, shocks, workflow, focusPainPointId, activeYear } =
      parsed.data;
    const numericShocks: Record<number, ShockEvent> = {};
    for (const [k, v] of Object.entries(shocks)) numericShocks[Number(k)] = v;

    // 1. Recompute deterministically on server (zero trust in
    //client numbers)
    const statusQuoHist = runSimulation(
      PRESET_POLICIES.statusQuo,
      numericShocks,
      10,
    );
    const scenHist = runSimulation(policy as PolicyVector, numericShocks, 10);
    const guardrails = evaluateGuardrails(scenHist, policy as PolicyVector);
    const painPoints = getTemporalPainPoints(
      scenHist,
      policy as PolicyVector,
      activeYear,
      3,
    );
    const net = assignTrafficNetwork({
      bridgeSite: policy.bridgeSite,
      bridgeOperational:
        guardrails.alignment.preGadStatus !== "BLOCKED_CLASH" &&
        (policy.bridgeSite !== "none" || policy.bridgeW3W2) &&
        activeYear >= (policy.bridgeSite === "siteB" ? 4 : 3),
      widenW2Exit: policy.widenW2Exit && activeYear >= 2,
      populationRatio: scenHist[activeYear].pop / 240000,
      effectiveFloodSeverity:
        (numericShocks[activeYear]?.floodW5 ?? 0) *
        (policy.floodDrainCr > 0 && activeYear >= 2 ? 0.28 : 1),
      assetHealth: scenHist[activeYear].H_infra,
    });

    // 2. Deterministic RAG retrieval with population-tier
    //enforcement (2.4 lakh)
    const triggerTags = [
      ...guardrails.rules.filter((r) => r.status === "FAIL").map((r) => r.code),
      ...painPoints.map((p) => p.id),
      "W5_MONSOON_EXPOSURE",
      ...(focusPainPointId ? [focusPainPointId] : []),
      ...(policy.taxComplianceBoost > 0 ? ["GIS_TAX"] : []),
      ...(guardrails.overallPass ? ["OPTIMAL_BUNDLE"] : []),
    ];
    const rag = retrievePolicyChunks({
      cityPopulationLakhs: 2.4,
      triggerTags,
      maxChunks: 5,
    });

    // 3. Build immutable Facts Dictionary for {{factId}}
    //compilation
    const y10 = scenHist[10];
    const sq10 = statusQuoHist[10];
    const peakDef = peakCashDeficit(scenHist);
    const gdpDelta = y10.GDP - sq10.GDP;

    const facts: Record<string, string> = {
      "city.popLakhs": "2.4 lakh",
      "scenario.y10GdpCr": `₹${y10.GDP.toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Cr`,
      "scenario.y10DebtCr": `₹${y10.debt.toFixed(1)} Cr`,
      "scenario.y10Csi": `${y10.CSI.toFixed(1)}/100`,
      "scenario.y10Hinfra": `${y10.H_infra.toFixed(1)}/100`,
      "scenario.y10BacklogCr": `₹${y10.backlog.toFixed(1)} Cr`,
      "scenario.y10YouthUr": `${(y10.U_youth * 100).toFixed(2)}%`,
      "scenario.y10Kskill": y10.K_skill.toFixed(3),
      "scenario.y10Freight": y10.C_freight.toFixed(1),
      "scenario.y10RevenueCr": `₹${y10.R_mun.toFixed(1)} Cr/yr`,
      "scenario.peakDeficitPct": `${(peakDef * 100).toFixed(1)}%`,
      "delta.gdpVsStatusQuoCr": `${
        gdpDelta >= 0 ? "+" : ""
      }₹${gdpDelta.toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Cr`,
      "network.w3ToW2Min": `${net.w3ToW2Min.toFixed(2)} min`,
      "network.w2ExitVc": `${(net.w2ToW1NominalVc * 100).toFixed(0)}% V/C`,
      "guardrail.opexObserved": `${(policy.opexRatio * 100).toFixed(1)}%`,
      "guardrail.preGadStatus": guardrails.alignment.preGadStatus,
      "rag.eligibleSchemes":
        rag.eligibleChunks.map((c) => c.authority).join(", ") ||
        "Basic ULB Grants",
      "rag.excludedSummary":
        rag.excludedIneligibleNotes[0] ??
        "10–40 lakh metro-only wastewater grants excluded",
    };

    const expectedVerdict: AiAuditMemo["verdict"] = guardrails.overallPass
      ? "APPROVE_OPTIMAL"
      : guardrails.rules.some(
            (r) => r.status === "FAIL" && r.severity === "critical",
          )
        ? "REJECT_MISALLOCATION"
        : "CONDITIONAL_APPROVE";

    const cacheKey = crypto
      .createHash("sha256")
      .update(
        JSON.stringify({
          workflow,
          focusPainPointId,
          activeYear,
          input: parsed.data,
          facts,
          expectedVerdict,
        }),
      )
      .digest("hex");

    const cached = auditCache.get(cacheKey);
    if (cached) {
      return NextResponse.json({
        source: "cache",
        recommendedOptimalPolicy:
          workflow === "auto_recommend" ? PRESET_POLICIES.optimal : undefined,
        memo: cached.memo,
        facts: cached.facts,
        ragChunks: rag.eligibleChunks,
        excludedSchemes: rag.excludedIneligibleNotes,
      });
    }

    // 4. Optional LLM synthesis constrained by {{factId}} token
    //protocol
    let finalMemo: AiAuditMemo | null = null;
    let source: "llm_verified" | "deterministic_fallback" =
      "deterministic_fallback";

    if (process.env.LLM_API_KEY && process.env.LLM_API_URL) {
      try {
        const systemPrompt = [
          JSON.stringify(z.toJSONSchema(AiAuditDraftSchema)),
          "You are CitiNeeti's AI Senior Partner for Indian urban governance.",
          "HARD RULE: NEVER output any digit (0-9) or number word (one, two, crore, percent, etc.) except whitelisted ward/IRC codes.",
          `ONLY reference numeric metrics via these exact tokens:
${Object.keys(facts)
  .map((k) => `{{${k}}}`)
  .join(", ")}.`,
          `Return valid JSON matching the audit schema with verdict
= "${expectedVerdict}".`,
        ].join(" ");

        const llmRes = await fetch(process.env.LLM_API_URL, {
          method: "POST",
          signal: AbortSignal.timeout(8000),
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.LLM_API_KEY}`,
          },
          body: JSON.stringify({
            model: process.env.LLM_MODEL ?? "gpt-4o-mini",
            temperature: 0.2,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              {
                role: "user",
                content: JSON.stringify({
                  workflow,
                  focusPainPointId,
                  proposal: parsed.data.customProposalText,
                  guardrails: guardrails.rules.map((r) => ({
                    id: r.ruleId,
                    status: r.status,
                    code: r.code,
                  })),
                  ragContext: rag.eligibleChunks.map((c) => ({
                    authority: c.authority,
                    title: c.title,
                    summary: c.summary,
                  })),
                }),
              },
            ],
          }),
        });

        if (llmRes.ok) {
          const llmJson = await llmRes.json();
          const content = JSON.parse(
            llmJson.choices?.[0]?.message?.content ?? "{}",
          );
          const validated = compileZeroHallucinationMemo(
            content,
            facts,
            expectedVerdict,
          );
          if (validated.valid && validated.compiled) {
            finalMemo = validated.compiled;
            source = "llm_verified";
          }
        }
      } catch {
        // Silent graceful degradation to verified deterministic
        //  memo
      }
    }

    if (!finalMemo) {
      finalMemo = buildDeterministicFallbackMemo(facts, expectedVerdict);
    }

    if (auditCache.size >= 128)
      auditCache.delete(auditCache.keys().next().value!);
    auditCache.set(cacheKey, {
      memo: finalMemo,
      facts,
      ragIds: rag.eligibleChunks.map((c) => c.id),
    });
    return NextResponse.json({
      source,
      memo: finalMemo,
      facts,
      ragChunks: rag.eligibleChunks,
      excludedSchemes: rag.excludedIneligibleNotes,
      recommendedOptimalPolicy:
        workflow === "auto_recommend" ? PRESET_POLICIES.optimal : undefined,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Audit engine failure",
        message: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
