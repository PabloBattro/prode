import Anthropic from "@anthropic-ai/sdk";
import { Match, ConfidenceLevel } from "@/types";

const client = new Anthropic();

interface AiPredictionResult {
  match_id: string;
  home_score: number;
  away_score: number;
  confidence: ConfidenceLevel;
  reasoning: string;
}

export async function generatePredictions(
  matches: Pick<Match, "id" | "home_team" | "away_team" | "round" | "group_name">[]
): Promise<AiPredictionResult[]> {
  const matchList = matches
    .map((m, i) => `${i + 1}. [${m.id}] ${m.home_team} vs ${m.away_team} (${m.round}${m.group_name ? `, Group ${m.group_name}` : ""})`)
    .join("\n");

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: `You are a football analyst predicting FIFA World Cup 2026 matches.

For each match below, predict the final score. For knockout matches, predict the score after 90 minutes (or 120 if it goes to ET).

Base predictions on: FIFA world rankings, recent international form (last 12 months), head-to-head records, tournament history, home continent advantage.

Be decisive. Pick a winner for every match. Do not hedge.

Matches:
${matchList}

Return ONLY a JSON array, no other text:
[
  {
    "match_id": "<exact id from above>",
    "home_score": <integer>,
    "away_score": <integer>,
    "confidence": "<high|medium|low>",
    "reasoning": "<one sentence, max 15 words>"
  }
]

Confidence guide:
- high: strong favorite, consistent form, clear skill gap
- medium: competitive match, recent form advantage
- low: toss-up, unpredictable teams, or limited data`,
      },
    ],
  });

  const content = message.content[0];
  if (content.type !== "text") throw new Error("Unexpected response type");

  const jsonMatch = content.text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error("No JSON array found in response");

  return JSON.parse(jsonMatch[0]) as AiPredictionResult[];
}
