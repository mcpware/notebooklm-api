// Citation parsing — the crown jewel of this MCP server.
// Parses Gemini File Search groundingMetadata into structured citations
// with inline [1], [2] markers in the answer text.

import type {
  GroundingChunk,
  GroundingSupport,
  GroundingMetadata,
  Citation,
  AskResult,
} from "./types.js";

/**
 * Parse a Gemini generateContent response into a structured AskResult
 * with inline citation markers and a citation list.
 */
export function parseGroundedResponse(
  response: any,
  model: string,
  storeNames: string[]
): AskResult {
  const candidate = response.candidates?.[0];
  if (!candidate?.content?.parts) {
    return {
      answer: "No response generated.",
      citations: [],
      raw_answer: "",
      model,
      stores_searched: storeNames,
    };
  }

  // Step 1: Extract raw answer text
  const rawAnswer = candidate.content.parts
    .filter((p: any) => p.text)
    .map((p: any) => p.text)
    .join("");

  const metadata: GroundingMetadata | undefined = candidate.groundingMetadata;
  const chunks: GroundingChunk[] = metadata?.groundingChunks ?? [];
  const supports: GroundingSupport[] = metadata?.groundingSupports ?? [];

  // No grounding metadata — return raw answer
  if (chunks.length === 0) {
    return {
      answer: rawAnswer,
      citations: [],
      raw_answer: rawAnswer,
      model,
      stores_searched: storeNames,
    };
  }

  // Step 2: Build citation list from unique chunks
  const referencedIndices = new Set<number>();
  for (const support of supports) {
    for (const idx of support.groundingChunkIndices) {
      referencedIndices.add(idx);
    }
  }

  const chunkToCitation = new Map<number, number>();
  const citations: Citation[] = [];
  let citNum = 1;

  for (const chunkIdx of [...referencedIndices].sort((a, b) => a - b)) {
    if (chunkIdx >= chunks.length) continue;
    const chunk = chunks[chunkIdx];
    if (!chunk?.retrievedContext) continue;

    chunkToCitation.set(chunkIdx, citNum);
    citations.push({
      index: citNum,
      document: chunk.retrievedContext.title ?? "Unknown",
      passage: chunk.retrievedContext.text ?? "",
      confidence: undefined,
    });
    citNum++;
  }

  // If chunks exist but no supports, list citations without inline markers
  if (supports.length === 0) {
    return {
      answer: rawAnswer,
      citations,
      raw_answer: rawAnswer,
      model,
      stores_searched: storeNames,
    };
  }

  // Step 3: Insert inline markers from end to start (preserves indices)
  const sortedSupports = [...supports].sort(
    (a, b) => b.segment.startIndex - a.segment.startIndex
  );

  let markedAnswer = rawAnswer;

  for (const support of sortedSupports) {
    const markers = support.groundingChunkIndices
      .map((idx) => chunkToCitation.get(idx))
      .filter((n): n is number => n !== undefined)
      .map((n) => `[${n}]`);

    if (markers.length === 0) continue;

    // Find next word boundary or sentence end after endIndex
    let insertPos = Math.min(support.segment.endIndex, markedAnswer.length);
    while (
      insertPos < markedAnswer.length &&
      markedAnswer[insertPos] !== " " &&
      markedAnswer[insertPos] !== "." &&
      markedAnswer[insertPos] !== "\n"
    ) {
      insertPos++;
    }
    const markerStr = " " + markers.join("");

    markedAnswer =
      markedAnswer.slice(0, insertPos) +
      markerStr +
      markedAnswer.slice(insertPos);

    // Update confidence (take max per citation)
    for (let i = 0; i < support.groundingChunkIndices.length; i++) {
      const cn = chunkToCitation.get(support.groundingChunkIndices[i]);
      const score = support.confidenceScores?.[i];
      if (cn && score !== undefined) {
        const cit = citations.find((c) => c.index === cn);
        if (cit) {
          cit.confidence = Math.max(cit.confidence ?? 0, score);
        }
      }
    }
  }

  return {
    answer: markedAnswer,
    citations,
    raw_answer: rawAnswer,
    model,
    stores_searched: storeNames,
  };
}

/**
 * Format an AskResult into a human-readable string for MCP tool output.
 */
export function formatAskResult(result: AskResult): string {
  let output = result.answer + "\n";

  if (result.citations.length > 0) {
    output += "\n---\nCitations:\n";
    for (const cit of result.citations) {
      const conf =
        cit.confidence !== undefined
          ? ` (confidence: ${(cit.confidence * 100).toFixed(0)}%)`
          : "";
      const passage =
        cit.passage.length > 200
          ? cit.passage.slice(0, 200) + "..."
          : cit.passage;
      output += `[${cit.index}] ${cit.document}: "${passage}"${conf}\n`;
    }
  } else {
    output += "\n(No source passages found for this answer.)";
  }

  return output;
}
