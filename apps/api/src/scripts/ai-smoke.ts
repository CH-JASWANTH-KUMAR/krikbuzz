import { GoogleGenAI } from "@google/genai";
import { loadEnv } from "../config/env.js";
import { classifyGeminiError } from "../modules/ai/provider.js";

async function main() {
  const env = loadEnv();
  const hasKey = Boolean(env.GEMINI_API_KEY?.trim());
  const model = env.GEMINI_MODEL;

  console.log(`Gemini key configured: ${hasKey ? "yes" : "no"}`);
  console.log(`Configured model: ${model}`);

  if (!hasKey) {
    console.error("FAIL: GEMINI_API_KEY is not set.");
    process.exitCode = 1;
    return;
  }

  const startedAt = Date.now();
  try {
    const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY! });
    const response = await client.models.generateContent({
      model,
      contents: "Reply with exactly: OK",
    });
    const text = (response.text ?? "").trim();
    const elapsedMs = Date.now() - startedAt;

    if (!text) {
      console.error(`FAIL: Empty response from ${model} (${elapsedMs}ms).`);
      process.exitCode = 1;
      return;
    }

    console.log(`PASS: model=${model} status=200 elapsedMs=${elapsedMs} preview=${JSON.stringify(text.slice(0, 40))}`);
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    const classified = classifyGeminiError(err);
    console.error(
      `FAIL: model=${model} category=${classified.category} status=${classified.status ?? "none"} retryable=${classified.retryable} elapsedMs=${elapsedMs} message=${classified.message}`,
    );
    process.exitCode = 1;
  }
}

void main();
