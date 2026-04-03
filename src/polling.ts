import type { GoogleGenAI } from "@google/genai";

export async function pollOperation(
  ai: GoogleGenAI,
  operation: any,
  opts?: { maxWaitMs?: number; initialIntervalMs?: number }
): Promise<any> {
  const maxWait = opts?.maxWaitMs ?? 120_000;
  let interval = opts?.initialIntervalMs ?? 1000;
  const start = Date.now();

  while (!operation.done) {
    if (Date.now() - start > maxWait) {
      throw new Error(
        `Operation timed out after ${maxWait / 1000}s. Operation name: ${operation.name}`
      );
    }
    await new Promise((r) => setTimeout(r, interval));
    interval = Math.min(interval * 2, 10_000);
    operation = await ai.operations.get({ operation });
  }

  if (operation.error) {
    throw new Error(`Operation failed: ${JSON.stringify(operation.error)}`);
  }
  return operation;
}
