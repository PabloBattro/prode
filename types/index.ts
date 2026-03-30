export type Round =
  | "group"
  | "round_of_32"
  | "round_of_16"
  | "quarterfinal"
  | "semifinal"
  | "third_place"
  | "final";

export type MatchStatus = "scheduled" | "live" | "finished" | "postponed";

export type PredictionBreakdown = "exact" | "result" | "zero";

export type ConfidenceLevel = "high" | "medium" | "low";

export interface Profile {
  id: string;
  display_name: string;
  email: string;
  created_at: string;
}

export interface League {
  id: string;
  name: string;
  entry_fee: number;
  prize_pool: number;
  prize_split: PrizeSplit;
  admin_id: string;
  invite_token: string;
  created_at: string;
}

export interface PrizeSplit {
  1: number; // e.g. 0.6
  2: number; // e.g. 0.3
  3: number; // e.g. 0.1
}

export interface LeagueMember {
  id: string;
  league_id: string;
  user_id: string;
  paid: boolean;
  joined_at: string;
  profile?: Profile;
}

export interface Match {
  id: string;
  home_team: string;
  away_team: string;
  home_flag: string;
  away_flag: string;
  kickoff_at: string;
  round: Round;
  group_name: string | null;
  api_football_id: number | null;
  status: MatchStatus;
}

export interface MatchResult {
  id: string;
  match_id: string;
  home_score: number;
  away_score: number;
  home_score_et: number | null;
  away_score_et: number | null;
  winner: "home" | "away" | "draw";
  confirmed_at: string;
}

export interface Prediction {
  id: string;
  user_id: string;
  match_id: string;
  home_score: number;
  away_score: number;
  submitted_at: string;
  locked_at: string | null;
  ai_confidence: ConfidenceLevel | null;
  ai_reasoning: string | null;
}

export interface UserPoints {
  id: string;
  user_id: string;
  match_id: string;
  points: number;
  breakdown: PredictionBreakdown;
}

export interface RankingRow {
  user_id: string;
  display_name: string;
  total_points: number;
  exact_scores: number;
  rank: number;
  prize_amount: number | null;
}

export interface AiPrediction {
  id: string;
  match_id: string;
  home_score: number;
  away_score: number;
  confidence: ConfidenceLevel;
  reasoning: string;
  generated_at: string;
}

export const POINTS_TABLE: Record<Round, { exact: number; result: number }> = {
  group: { exact: 3, result: 1 },
  round_of_32: { exact: 4, result: 2 },
  round_of_16: { exact: 5, result: 2 },
  quarterfinal: { exact: 6, result: 3 },
  semifinal: { exact: 8, result: 4 },
  third_place: { exact: 6, result: 3 },
  final: { exact: 10, result: 5 },
};
