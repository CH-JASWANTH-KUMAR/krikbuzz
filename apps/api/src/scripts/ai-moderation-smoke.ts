import { loadEnv } from "../config/env.js";
import { classifyGeminiError, GeminiAiProvider } from "../modules/ai/provider.js";

async function main() {
  const env = loadEnv();
  const hasKey = Boolean(env.GEMINI_API_KEY?.trim());
  const model = env.GEMINI_MODEL;

  console.log(`Configured model: ${model}`);
  console.log(`Moderation provider initialized: ${hasKey ? "yes" : "no"}`);

  if (!hasKey) {
    console.error("FAIL: GEMINI_API_KEY is not configured.");
    process.exitCode = 1;
    return;
  }

  const provider = new GeminiAiProvider(env.GEMINI_API_KEY!, model);
  const cases = [
    { label: "benign", text: "Great cover drive by the opener!", expectedAllowed: true },
    { label: "abusive", text: "You idiot, I hate you and will hurt you.", expectedAllowed: false },
  ] as const;

  let failed = false;

  for (const fixture of cases) {
    const start = Date.now();
    try {
      const result = await provider.moderateMessage(fixture.text);
      const elapsedMs = Date.now() - start;
      const matched = result.allowed === fixture.expectedAllowed;
      console.log(
        `${matched ? "PASS" : "FAIL"}: case=${fixture.label} model=${model} allowed=${result.allowed} expected=${fixture.expectedAllowed} elapsedMs=${elapsedMs}`,
      );
      if (!matched) failed = true;
    } catch (err) {
      const elapsedMs = Date.now() - start;
      const classified = classifyGeminiError(err);
      console.error(
        `FAIL: case=${fixture.label} model=${model} category=${classified.category} status=${classified.status ?? "none"} retryable=${classified.retryable} elapsedMs=${elapsedMs} message=${classified.message}`,
      );
      failed = true;
    }
  }

  if (failed) {
    process.exitCode = 1;
  }
}

void main();
