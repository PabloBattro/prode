import { Round, PredictionBreakdown, POINTS_TABLE } from "@/types";

interface Prediction {
  home_score: number;
  away_score: number;
}

interface Result {
  home_score: number;
  away_score: number;
  winner: "home" | "away" | "draw"; // winner after ET/penalties if applicable
}

interface ScoreResult {
  points: number;
  breakdown: PredictionBreakdown;
}

function getResultWinner(home: number, away: number): "home" | "away" | "draw" {
  if (home > away) return "home";
  if (away > home) return "away";
  return "draw";
}

export function calculatePoints(
  prediction: Prediction,
  result: Result,
  round: Round
): ScoreResult {
  const table = POINTS_TABLE[round];

  const isExact =
    prediction.home_score === result.home_score &&
    prediction.away_score === result.away_score;

  if (isExact) {
    return { points: table.exact, breakdown: "exact" };
  }

  // For result: in knockout rounds, use the authoritative winner (accounts for penalties)
  // In group stage, derive winner from score
  const predictedWinner = getResultWinner(prediction.home_score, prediction.away_score);
  const actualWinner = result.winner;

  const isCorrectResult = predictedWinner === actualWinner;

  if (isCorrectResult) {
    return { points: table.result, breakdown: "result" };
  }

  return { points: 0, breakdown: "zero" };
}
