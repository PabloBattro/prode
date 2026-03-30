import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

interface StandingsContext {
  userRank: number;
  totalUsers: number;
  userPoints: number;
  leaderPoints: number;
  thirdPlacePoints: number;
  remainingMatches: number;
  maxPointsRemaining: number;
}

export async function explainStandings(ctx: StandingsContext): Promise<string> {
  const gap = ctx.thirdPlacePoints - ctx.userPoints;
  const alreadyPrize = ctx.userRank <= 3;

  const message = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 200,
    messages: [
      {
        role: "user",
        content: `World Cup prode standings:
- User: rank ${ctx.userRank} of ${ctx.totalUsers}, ${ctx.userPoints} points
- Leader: ${ctx.leaderPoints} points
- 3rd place (prize cutoff): ${ctx.thirdPlacePoints} points
- Gap to top 3: ${gap > 0 ? `${gap} points behind` : "already in prize positions"}
- Remaining matches: ${ctx.remainingMatches} (max ${ctx.maxPointsRemaining} points still available)

In 2-3 sentences, tell the user what they need to do to ${alreadyPrize ? "protect their prize position" : "reach a prize position (top 3)"}. Be specific and honest about whether it's realistic. No fluff.`,
      },
    ],
  });

  const content = message.content[0];
  if (content.type !== "text") return "";
  return content.text;
}
