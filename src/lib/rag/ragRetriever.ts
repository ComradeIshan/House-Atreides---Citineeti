import corpusData from "../../data/policyCorpus.json";
import type { RagChunk } from "../engine/types";

export interface RagQuery {
  cityPopulationLakhs: number;
  triggerTags: string[];
  maxChunks?: number;
}

export interface RagRetrievalResult {
  eligibleChunks: RagChunk[];
  excludedIneligibleNotes: string[];
}

export function retrievePolicyChunks(query: RagQuery): RagRetrievalResult {
  const corpus = corpusData as RagChunk[];
  const tagSet = new Set(query.triggerTags);
  const eligible: Array<{ chunk: RagChunk; score: number }> = [];
  const excludedIneligibleNotes: string[] = [];
  for (const chunk of corpus) {
    const overlap = chunk.triggers.filter((t) => tagSet.has(t)).length;
    if (overlap === 0 && tagSet.size > 0) continue;

    const popEligible =
      query.cityPopulationLakhs >= chunk.minPopLakhs &&
      query.cityPopulationLakhs <= chunk.maxPopLakhs;

    if (!popEligible) {
      excludedIneligibleNotes.push(
        `EXCLUDED [${chunk.id} — ${chunk.title}]: Requires
 ${chunk.minPopLakhs}–${chunk.maxPopLakhs} lakh population;
 Malwa-Nagar is ${query.cityPopulationLakhs.toFixed(1)} lakh.`,
      );
      continue;
    }

    eligible.push({
      chunk,
      score: overlap + (chunk.domain === "ENGINEERING_CODE" ? 0.5 : 0),
    });
  }

  eligible.sort((a, b) => b.score - a.score);
  return {
    eligibleChunks: eligible.slice(0, query.maxChunks ?? 5).map((e) => e.chunk),
    excludedIneligibleNotes,
  };
}
