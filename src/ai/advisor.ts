/**
 * AI Advisor provider layer.
 *
 * - "canned" (default): offline, data-grounded answers from ./canned.ts. Works with no network.
 * - "anthropic": calls the Anthropic Messages API (Claude Opus 5.5) with the mock-data snapshot
 *   as cached system context. Enable with VITE_ADVISOR_PROVIDER=anthropic and VITE_ANTHROPIC_API_KEY.
 *
 * The SDK is loaded with a dynamic import so the offline demo bundle never includes it.
 * NOTE: calling the API straight from the browser exposes the key to anyone using the page.
 * That is acceptable for a local demo only; in production route this through a server-side proxy.
 */
import type { Alert, Campaign } from "@/data/types";
import { cannedAnswer, type AdvisorAnswer } from "./canned";
import { buildDataContext } from "./context";

export type { AdvisorAnswer };

export interface AdvisorTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AdvisorProvider {
  name: "canned" | "anthropic";
  answer(question: string, history: AdvisorTurn[], data: { upcoming: Campaign[]; alerts: Alert[]}): Promise<AdvisorAnswer>;
}

const SYSTEM_PROMPT = `You are PromoIQ Advisor, an AI promotion-optimisation analyst for Spectrum Residential Internet (Charter Communications), built by Nagarro.
Scope: NEW-CUSTOMER ACQUISITION only. The single business objective is to increase connections: broadband growth through new customer acquisition; recommend standard Spectrum plans and promotional offers by market and ZIP code, not per-customer personalization (no churn, retention or price roll-off advice). Use telecom terms. Currency is US dollars.
Ground every number in the JSON data snapshot provided. Never invent figures that are not derivable from it. All data is fictional demo data.
Format every answer as:
1. A bold one-sentence recommendation.
2. A short rationale (2-4 bullets) citing alerts, past campaign results and guardrails.
3. "**Alternative:**" with one alternative.
4. A final line exactly in the form "Confidence: NN%".
A person must approve every recommendation; never claim you have applied anything.`;

export const cannedProvider: AdvisorProvider = {
  name: "canned",
  async answer(question, _history, data) {
    await new Promise((r) => setTimeout(r, 650));
    return cannedAnswer(question, data.upcoming, data.alerts);
  },
};

export function anthropicProvider(apiKey: string): AdvisorProvider {
  return {
    name: "anthropic",
    async answer(question, history, data) {
      const { default: Anthropic } = await import("@anthropic-ai/sdk");
      const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
      try {
        const response = await client.beta.messages.create({
          model: "claude-opus-5-5",
          max_tokens: 16000,
          output_config: { effort: "medium" },
          // Server-side refusal fallback: on a policy decline the API re-runs the request on a fallback model.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: [
            { type: "text", text: SYSTEM_PROMPT },
            {
              type: "text",
              text: `DATA SNAPSHOT (JSON):\n${JSON.stringify(buildDataContext(data.upcoming, data.alerts))}`,
              cache_control: { type: "ephemeral" },
            },
          ],
          messages: [
            ...history.map((t) => ({ role: t.role, content: t.text })),
            { role: "user" as const, content: question },
          ],
        });
        if (response.stop_reason === "refusal") {
          return { text: "**I can't help with that request.** Try asking about offers, markets or campaign performance.", confidence: 0 };
        }
        const text = response.content
          .filter((b): b is Extract<typeof b, { type: "text" }> => b.type === "text")
          .map((b) => b.text)
          .join("\n")
          .trim();
        const m = text.match(/Confidence:\s*(\d{1,3})%\s*$/i);
        return {
          text: m ? text.slice(0, m.index).trim() : text,
          confidence: m ? Number(m[1]) / 100 : 0.75,
        };
      } catch (err) {
        // Keep the demo usable: fall back to the offline answer and say why.
        const reason =
          err instanceof Anthropic.AuthenticationError
            ? "the API key was rejected"
            : err instanceof Anthropic.RateLimitError
              ? "the API is rate-limited"
              : err instanceof Anthropic.APIError
                ? `the API returned ${err.status}`
                : "the API could not be reached";
        const offline = cannedAnswer(question, data.upcoming, data.alerts);
        return { ...offline, text: `${offline.text}\n\n_Offline answer shown because ${reason}._` };
      }
    },
  };
}

export function getAdvisorProvider(): AdvisorProvider {
  const key = import.meta.env.VITE_ANTHROPIC_API_KEY;
  if (import.meta.env.VITE_ADVISOR_PROVIDER === "anthropic" && key) return anthropicProvider(key);
  return cannedProvider;
}
