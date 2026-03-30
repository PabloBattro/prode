import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

export async function getMatchTake(
  homeTeam: string,
  awayTeam: string,
  currentPrediction: { home: number; away: number }
): Promise<string> {
  const message = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 150,
    messages: [
      {
        role: "user",
        content: `World Cup match: ${homeTeam} vs ${awayTeam}.
Current prediction: ${homeTeam} ${currentPrediction.home}-${currentPrediction.away} ${awayTeam}.

Give a 2-sentence analyst take on this prediction. Be direct, no disclaimers. Max 40 words total.`,
      },
    ],
  });

  const content = message.content[0];
  if (content.type !== "text") return "";
  return content.text;
}
