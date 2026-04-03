import { getClient } from "../client.js";
import { parseGroundedResponse, formatAskResult } from "../citations.js";

export async function ask(
  storeNames: string[],
  question: string,
  model: string = "gemini-2.5-flash"
): Promise<string> {
  if (storeNames.length === 0) {
    throw new Error("At least one store_name is required.");
  }
  if (!question.trim()) {
    throw new Error("Question cannot be empty.");
  }

  const ai = getClient();

  const response = await ai.models.generateContent({
    model,
    contents: question,
    config: {
      tools: [
        {
          fileSearch: {
            fileSearchStoreNames: storeNames,
          },
        },
      ],
    },
  });

  const result = parseGroundedResponse(response, model, storeNames);
  return formatAskResult(result);
}
