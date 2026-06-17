export interface Match {
  id: string;
  homeTeam: string;
  awayTeam: string;
  status: "scheduled" | "live" | "completed";
  homeScore: number;
  awayScore: number;
  scorer: string;
  homePlayers: string[];
  awayPlayers: string[];
  date: string;
  odds: { home: number; draw: number; away: number };
}

export interface User {
  id: string;
  nickname: string;
  points: number;
  correctWinners: number;
  correctScores: number;
  correctScorers: number;
  avatar: string;
  createdAt: string;
}

export interface Bet {
  id: string;
  userId: string;
  matchId: string;
  predictedWinner: "home" | "away" | "draw";
  predictedHomeScore: number;
  predictedAwayScore: number;
  predictedScorer: string;
  status: "pending" | "resolved";
  pointsEarned: number;
  wonWinner: boolean;
  wonScore: boolean;
  wonScorer: boolean;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  nickname: string;
  text: string;
  timestamp: string;
}

export interface ServerState {
  matches: Match[];
  users: User[];
  bets: Bet[];
  messages: ChatMessage[];
}
