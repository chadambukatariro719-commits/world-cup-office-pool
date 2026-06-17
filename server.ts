import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;

app.use(express.json());

// In-Memory & File-system Persisted Data Structures
interface Match {
  id: string;
  homeTeam: string;
  awayTeam: string;
  status: "scheduled" | "live" | "completed";
  homeScore: number;
  awayScore: number;
  scorer: string; // Resolves goalscorer prediction
  homePlayers: string[];
  awayPlayers: string[];
  date: string;
  odds: { home: number; draw: number; away: number };
}

interface User {
  id: string;
  nickname: string;
  points: number;
  correctWinners: number;
  correctScores: number;
  correctScorers: number;
  avatar: string;
  createdAt: string;
}

interface Bet {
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

interface ChatMessage {
  id: string;
  nickname: string;
  text: string;
  timestamp: string;
}

// Initial Standard FIFA World Cup Matches
const DEFAULT_MATCHES: Match[] = [
  {
    id: "m_1",
    homeTeam: "Argentina",
    awayTeam: "France",
    status: "live",
    homeScore: 2,
    awayScore: 2,
    scorer: "Messi",
    homePlayers: ["Messi", "Alvarez", "Di Maria", "Mac Allister", "Fernandez"],
    awayPlayers: ["Mbappe", "Griezmann", "Giroud", "Dembele", "Tchouameni"],
    date: "Live Now - 76'",
    odds: { home: 2.1, draw: 3.2, away: 2.8 },
  },
  {
    id: "m_2",
    homeTeam: "Brazil",
    awayTeam: "Croatia",
    status: "scheduled",
    homeScore: 0,
    awayScore: 0,
    scorer: "",
    homePlayers: ["Neymar", "Vinicius Jr", "Rodrygo", "Richarlison", "Casemiro"],
    awayPlayers: ["Modric", "Perisic", "Kramaric", "Kovacic", "Pasalic"],
    date: "Scheduled - Today, 19:00",
    odds: { home: 1.65, draw: 3.8, away: 5.5 },
  },
  {
    id: "m_3",
    homeTeam: "England",
    awayTeam: "Germany",
    status: "scheduled",
    homeScore: 0,
    awayScore: 0,
    scorer: "",
    homePlayers: ["Kane", "Bellingham", "Saka", "Foden", "Rashford"],
    awayPlayers: ["Musiala", "Havertz", "Fullkrug", "Sane", "Gundogan"],
    date: "Scheduled - Tomorrow, 14:00",
    odds: { home: 2.2, draw: 3.1, away: 2.9 },
  },
  {
    id: "m_4",
    homeTeam: "Spain",
    awayTeam: "Portugal",
    status: "scheduled",
    homeScore: 0,
    awayScore: 0,
    scorer: "",
    homePlayers: ["Morata", "Yamal", "Williams", "Olmo", "Pedri"],
    awayPlayers: ["Ronaldo", "Bruno Fernandes", "Leao", "Felix", "Bernardo Silva"],
    date: "Scheduled - Tomorrow, 20:00",
    odds: { home: 2.3, draw: 3.1, away: 2.7 },
  },
  {
    id: "m_5",
    homeTeam: "Netherlands",
    awayTeam: "Uruguay",
    status: "scheduled",
    homeScore: 0,
    awayScore: 0,
    scorer: "",
    homePlayers: ["Depay", "Gakpo", "Simons", "Weghorst", "De Jong"],
    awayPlayers: ["Nunez", "Suarez", "Valverde", "Bentancur", "Pellistri"],
    date: "Scheduled - June 19, 15:00",
    odds: { home: 1.95, draw: 3.3, away: 3.4 },
  },
  {
    id: "m_6",
    homeTeam: "Ghana",
    awayTeam: "Morocco",
    status: "scheduled",
    homeScore: 0,
    awayScore: 0,
    scorer: "",
    homePlayers: ["Kudus", "J. Ayew", "Williams", "Partey", "Bukari"],
    awayPlayers: ["En-Nesyri", "Ziyech", "Boufal", "Hakimi", "Ounahi"],
    date: "Scheduled - June 19, 21:00",
    odds: { home: 3.8, draw: 3.2, away: 1.85 },
  },
  {
    id: "m_7",
    homeTeam: "Japan",
    awayTeam: "Germany",
    status: "completed",
    homeScore: 2,
    awayScore: 1,
    scorer: "Mitoma",
    homePlayers: ["Mitoma", "Minamino", "Doan", "Asano", "Kubo"],
    awayPlayers: ["Musiala", "Havertz", "Fullkrug", "Sane", "Gundogan"],
    date: "Completed",
    odds: { home: 4.8, draw: 3.6, away: 1.55 },
  },
];

const DB_FILE = path.join(process.cwd(), "data_db.json");

interface DatabaseSchema {
  matches: Match[];
  users: User[];
  bets: Bet[];
  messages: ChatMessage[];
}

let dbState: DatabaseSchema = {
  matches: DEFAULT_MATCHES,
  users: [],
  bets: [],
  messages: [
    {
      id: "welcome_msg",
      nickname: "Lobby Bot ⚽",
      text: "Welcome to the World Cup Multi-User Betting Hub! Enter your nickname to start prediction battles!",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }
  ],
};

// Database Read/Write Utility
function loadDatabase() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
      // Validate structure to make sure we don't load corrupt state
      if (parsed && Array.isArray(parsed.matches) && Array.isArray(parsed.users) && Array.isArray(parsed.bets)) {
        dbState = parsed;
        console.log("Database state loaded successfully.");
        return;
      }
    }
    // If not exists or invalid, save default
    saveDatabase();
  } catch (error) {
    console.error("Failed to load local DB file, using in-memory state:", error);
  }
}

function saveDatabase() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(dbState, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to record state to JSON database file:", err);
  }
}

// Initial Data Load
loadDatabase();

// ---------------- SERVER ENDPOINTS -----------------

// API: Get entire state
app.get("/api/state", (req, res) => {
  res.json(dbState);
});

// API: Join or identify user via nickname
app.post("/api/join", (req, res) => {
  const { nickname } = req.body;
  if (!nickname || typeof nickname !== "string" || nickname.trim() === "") {
    return res.status(400).json({ error: "Nickname is required" });
  }

  const cleanNickname = nickname.trim().substring(0, 20);
  
  // Find existing user or create a new one
  let user = dbState.users.find(
    (u) => u.nickname.toLowerCase() === cleanNickname.toLowerCase()
  );

  if (!user) {
    user = {
      id: `u_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      nickname: cleanNickname,
      points: 0,
      correctWinners: 0,
      correctScores: 0,
      correctScorers: 0,
      avatar: `https://api.dicebear.com/7.x/pixel-art/svg?seed=${encodeURIComponent(cleanNickname)}`,
      createdAt: new Date().toISOString(),
    };
    dbState.users.push(user);
    
    // Welcome message in Chat
    dbState.messages.push({
      id: `msg_${Date.now()}`,
      nickname: "Lobby Bot ⚽",
      text: `🎉 Player "${cleanNickname}" has joined the betting league!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });

    saveDatabase();
  }

  res.json({ user, success: true });
});

// API: Post a bet prediction
app.post("/api/bet", (req, res) => {
  const {
    userId,
    matchId,
    predictedWinner, // "home" | "away" | "draw"
    predictedHomeScore,
    predictedAwayScore,
    predictedScorer,
  } = req.body;

  // Validate users & match
  const user = dbState.users.find((u) => u.id === userId);
  if (!user) return res.status(404).json({ error: "User not found" });

  const match = dbState.matches.find((m) => m.id === matchId);
  if (!match) return res.status(404).json({ error: "Match not found" });

  if (match.status === "completed") {
    return res.status(400).json({ error: "Cannot bet on completed matches!" });
  }

  // Check if user already placed a bet on this match
  let existingBetIndex = dbState.bets.findIndex(
    (b) => b.userId === userId && b.matchId === matchId
  );

  const betData: Bet = {
    id: existingBetIndex >= 0 ? dbState.bets[existingBetIndex].id : `b_${Date.now()}`,
    userId,
    matchId,
    predictedWinner,
    predictedHomeScore: parseInt(predictedHomeScore) || 0,
    predictedAwayScore: parseInt(predictedAwayScore) || 0,
    predictedScorer: predictedScorer || "",
    status: "pending",
    pointsEarned: 0,
    wonWinner: false,
    wonScore: false,
    wonScorer: false,
    createdAt: new Date().toISOString(),
  };

  if (existingBetIndex >= 0) {
    dbState.bets[existingBetIndex] = betData;
  } else {
    dbState.bets.push(betData);
  }

  saveDatabase();
  res.json({ success: true, bet: betData, matches: dbState.matches });
});

// API: Post Chat/Banter message
app.post("/api/chat", (req, res) => {
  const { nickname, text } = req.body;
  if (!nickname || !text || text.trim() === "") {
    return res.status(400).json({ error: "Invalid text or nickname" });
  }

  const message: ChatMessage = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    nickname: nickname.trim().substring(0, 20),
    text: text.trim().substring(0, 150),
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };

  dbState.messages.push(message);
  // Cap chat messages log to 80
  if (dbState.messages.length > 80) {
    dbState.messages.shift();
  }

  saveDatabase();
  res.json({ success: true, message });
});

// API: Change match live stats during live progression simulation
app.post("/api/simulate-score", (req, res) => {
  const { matchId, homeScore, awayScore, status } = req.body;
  const match = dbState.matches.find((m) => m.id === matchId);
  if (!match) return res.status(404).json({ error: "Match not found" });

  match.homeScore = parseInt(homeScore) ?? match.homeScore;
  match.awayScore = parseInt(awayScore) ?? match.awayScore;
  match.status = status || match.status;

  if (match.status === "live") {
    match.date = `Live - ${Math.floor(Math.random() * 30 + 60)}'`;
  }

  saveDatabase();
  res.json({ success: true, match });
});

// API: Resolve a Match (manually/by simulator)
// Recalculates all points for any pending bets on this match
app.post("/api/resolve-match", (req, res) => {
  const { matchId, homeScore, awayScore, scorer } = req.body;

  const match = dbState.matches.find((m) => m.id === matchId);
  if (!match) return res.status(404).json({ error: "Match not found" });

  const hScore = parseInt(homeScore) || 0;
  const aScore = parseInt(awayScore) || 0;
  const finalScorer = scorer || "";

  match.homeScore = hScore;
  match.awayScore = aScore;
  match.scorer = finalScorer;
  match.status = "completed";
  match.date = "Completed (FT)";

  // Determine actual match outcome
  let actualOutcome: "home" | "away" | "draw" = "draw";
  if (hScore > aScore) actualOutcome = "home";
  else if (aScore > hScore) actualOutcome = "away";

  // Scan all bets for this match and update scores
  let affectedBetsCount = 0;
  dbState.bets.forEach((bet) => {
    if (bet.matchId === matchId) {
      bet.status = "resolved";

      // 1. Correct Match outcome (winner/draw prediction)
      const wonWinner = bet.predictedWinner === actualOutcome;
      // 2. Correct score line bonus (+1 point)
      const wonScore = bet.predictedHomeScore === hScore && bet.predictedAwayScore === aScore;
      // 3. Guessed scorer bonus (+1 point)
      const wonScorer = bet.predictedScorer?.toLowerCase() === finalScorer?.toLowerCase() && finalScorer !== "";

      // Point sums
      let pointsEarned = 0;
      if (wonWinner) pointsEarned += 1;
      if (wonScore) pointsEarned += 1;
      if (wonScorer) pointsEarned += 1;

      bet.wonWinner = wonWinner;
      bet.wonScore = wonScore;
      bet.wonScorer = wonScorer;
      bet.pointsEarned = pointsEarned;

      affectedBetsCount++;

      // Apply points & updates directly to the User profile
      const user = dbState.users.find((u) => u.id === bet.userId);
      if (user) {
        if (wonWinner) user.correctWinners += 1;
        if (wonScore) user.correctScores += 1;
        if (wonScorer) user.correctScorers += 1;
        user.points += pointsEarned;
      }
    }
  });

  // Put announcement in Lobby Chat
  dbState.messages.push({
    id: `msg_res_${Date.now()}`,
    nickname: "🏆 Match Center",
    text: `FT: ${match.homeTeam} ${hScore} - ${aScore} ${match.awayTeam}. scorer: ${finalScorer || "None"}. Bets resolved! leaderboard updated.`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });

  // Order leaderboards
  dbState.users.sort((a, b) => b.points - a.points || b.correctWinners - a.correctWinners);

  saveDatabase();
  res.json({ success: true, match, affectedBetsCount });
});

// API: Reset whole state (useful to debug & replay)
app.post("/api/reset", (req, res) => {
  dbState = {
    matches: JSON.parse(JSON.stringify(DEFAULT_MATCHES)), // clone
    users: [],
    bets: [],
    messages: [
      {
        id: `msg_reset_${Date.now()}`,
        nickname: "Lobby Bot ⚽",
        text: "⚽ The betting lobby has been reset! All players, scores, and mock bets statistics are starting fresh.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
    ]
  };
  saveDatabase();
  res.json({ success: true });
});

// Handle Vite middleware & Static Content
async function initializeServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FIFA World Cup Betting server running on http://localhost:${PORT}`);
  });
}

initializeServer().catch((error) => {
  console.error("Failed to start Node/Express server:", error);
});
