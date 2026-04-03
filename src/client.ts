import { GoogleGenAI } from "@google/genai";

let instance: GoogleGenAI | null = null;

export function getClient(): GoogleGenAI {
  if (!instance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("Missing required environment variable: GEMINI_API_KEY");
    }
    instance = new GoogleGenAI({ apiKey });
  }
  return instance;
}
