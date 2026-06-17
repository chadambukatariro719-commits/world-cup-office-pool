import React, { useState, useEffect, useRef } from "react";
import { 
  Trophy, 
  Users, 
  MessageSquare, 
  Settings, 
  Play, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Calendar, 
  Share2, 
  LogOut, 
  TrendingUp, 
  Plus, 
  Minus, 
  RefreshCcw, 
  Sparkles, 
  Clock, 
  User, 
  Check, 
  Send,
  Zap,
  ChevronRight,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Match, User as LeagueUser, Bet, ChatMessage, ServerState } from "./types";

export default function App() {
  // Authentication / Profile State
  const [currentUser, setCurrentUser] = useState<LeagueUser | null>(() => {
    const saved = localStorage.getItem("fifa_bet_user");
    return saved ? JSON.parse(saved) : null;
  });
  
  const [nicknameInput, setNicknameInput] = useState("");
  const [loginError, setLoginError] = useState("");
  
  // Real-time sync states from Backend
  const [state, setState] = useState<ServerState>({
    matches: [],
    users: [],
    bets: [],
    messages: []
  });
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  
  // Tab Navigation: 'matches' | 'bets' | 'lobby' | 'simulator'
  const [activeTab, setActiveTab] = useState<"matches" | "bets" | "lobby" | "simulator">("matches");
  
  // Betting and Modals
  const [selectedMatchForBet, setSelectedMatchForBet] = useState<Match | null>(null);
  const [betWinner, setBetWinner] = useState<"home" | "away" | "draw">("home");
  const [betHomeScore, setBetHomeScore] = useState<number>(1);
  const [betAwayScore, setBetAwayScore] = useState<number>(0);
  const [betScorer, setBetScorer] = useState<string>("");
  const [betSubmitLoading, setBetSubmitLoading] = useState(false);
  const [betSuccessMsg, setBetSuccessMsg] = useState("");

  // Viewing another opponent's bets details
  const [selectedPeerUser, setSelectedPeerUser] = useState<LeagueUser | null>(null);

  // Lobby Chat state
  const [chatMessageText, setChatMessageText] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Simulator Inputs state
  const [simHomeScore, setSimHomeScore] = useState<{ [matchId: string]: number }>({});
  const [simAwayScore, setSimAwayScore] = useState<{ [matchId: string]: number }>({});
  const [simScorer, setSimScorer] = useState<{ [matchId: string]: string }>({});

  // Sync state with server
  const fetchServerState = async (showPulse = false) => {
    if (showPulse) setSyncing(true);
    try {
      const response = await fetch("/api/state");
      if (response.ok) {
        const data: ServerState = await response.json();
        
        // Standings are computed & sorted server-side, maintain order
        setState(data);
        
        // If current logged-in user is present, sync up points or values
        if (currentUser) {
          const syncedUser = data.users.find((u) => u.id === currentUser.id);
          if (syncedUser) {
            setCurrentUser(syncedUser);
            localStorage.setItem("fifa_bet_user", JSON.stringify(syncedUser));
          }
        }
      }
    } catch (error) {
      console.error("Lobby connection offline. Retrying...", error);
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  // Poll state every 3 seconds for multiplayer updates
  useEffect(() => {
    fetchServerState();
    const interval = setInterval(() => {
      fetchServerState();
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Always scroll chat to bottom when chat updates or tab opens
  useEffect(() => {
    if (activeTab === "lobby" || state.messages.length > 0) {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [state.messages, activeTab]);

  // Join handler
  const handleJoinLeague = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nicknameInput.trim()) {
      setLoginError("Please enter a valid nickname");
      return;
    }
    
    setLoginError("");
    try {
      const response = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname: nicknameInput.trim() }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setCurrentUser(data.user);
          localStorage.setItem("fifa_bet_user", JSON.stringify(data.user));
          setNicknameInput("");
          fetchServerState();
        } else {
          setLoginError(data.error || "Join failed");
        }
      } else {
        setLoginError("Server rejected registration. Try another nickname.");
      }
    } catch (err) {
      setLoginError("Offline mode: Server did not respond.");
    }
  };

  // Log out current user
  const handleLogout = () => {
    if (confirm("Are you sure you want to log out? Your account status remains in the shared league.")) {
      localStorage.removeItem("fifa_bet_user");
      setCurrentUser(null);
    }
  };

  // Open Betting interface for a match and set pre-filled parameters or existing prediction
  const prepareBettingModal = (match: Match) => {
    const existingBet = state.bets.find(
      (b) => b.userId === currentUser?.id && b.matchId === match.id
    );

    setSelectedMatchForBet(match);
    setBetSuccessMsg("");
    
    if (existingBet) {
      setBetWinner(existingBet.predictedWinner);
      setBetHomeScore(existingBet.predictedHomeScore);
      setBetAwayScore(existingBet.predictedAwayScore);
      setBetScorer(existingBet.predictedScorer);
    } else {
      // Default predictions based on odds or neutral
      setBetWinner("home");
      setBetHomeScore(1);
      setBetAwayScore(0);
      setBetScorer(match.homePlayers[0] || "");
    }
  };

  // Submit Prediction
  const handleSubmitBet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedMatchForBet) return;

    setBetSubmitLoading(true);
    setBetSuccessMsg("");

    try {
      const response = await fetch("/api/bet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          matchId: selectedMatchForBet.id,
          predictedWinner: betWinner,
          predictedHomeScore: betHomeScore,
          predictedAwayScore: betAwayScore,
          predictedScorer: betScorer,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setBetSuccessMsg("Prediction secured perfectly on the server!");
          fetchServerState();
          setTimeout(() => {
            setSelectedMatchForBet(null);
          }, 1500);
        }
      } else {
        alert("Bet submission failed.");
      }
    } catch (err) {
      alert("Submission error. Please try again.");
    } finally {
      setBetSubmitLoading(false);
    }
  };

  // Chat message submit handler
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !chatMessageText.trim()) return;

    const originalText = chatMessageText;
    setChatMessageText(""); // Instant UI responsive clear

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nickname: currentUser.nickname,
          text: originalText.trim(),
        }),
      });
      if (response.ok) {
        fetchServerState();
      }
    } catch (err) {
      console.error("Failed to post chat message", err);
    }
  };

  // Copy lobby link to share with friends
  const handleShareApp = () => {
    const inviteLink = window.location.href;
    navigator.clipboard.writeText(inviteLink).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    });
  };

  // Reset entire LeagueStandby state (Demo / Start Fresh option)
  const handleResetLeague = async () => {
    if (confirm("🚨 WARNING: This will clear ALL users standing points, registers nickname, chat database, and predictions. Are you sure you want to reset everything?")) {
      try {
        const res = await fetch("/api/reset", { method: "POST" });
        if (res.ok) {
          localStorage.removeItem("fifa_bet_user");
          setCurrentUser(null);
          fetchServerState();
          alert("League database reset to factory standards.");
        }
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Live Simulation Trigger - Real-time match scores increments
  const handleSimulateScoreUpdate = async (matchId: string, hScore: number, aScore: number, status: "live" | "completed") => {
    try {
      const response = await fetch("/api/simulate-score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId,
          homeScore: hScore,
          awayScore: aScore,
          status,
        }),
      });
      if (response.ok) {
        fetchServerState();
      }
    } catch (error) {
      console.error(error);
    }
  };

  // Hard Match Resolution (Declaring Full Time and Scoring all Predictors!)
  const handleResolveMatchResult = async (matchId: string, m: Match) => {
    const hScore = simHomeScore[matchId] !== undefined ? simHomeScore[matchId] : m.homeScore;
    const aScore = simAwayScore[matchId] !== undefined ? simAwayScore[matchId] : m.awayScore;
    const goalscorer = simScorer[matchId] || m.homePlayers[0] || "None";

    try {
      const response = await fetch("/api/resolve-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId,
          homeScore: hScore,
          awayScore: aScore,
          scorer: goalscorer,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        alert(`🏆 Match Resolved! Final Score: ${m.homeTeam} ${hScore} - ${aScore} ${m.awayTeam}.\nScorer: ${goalscorer}\nResponded bets: ${data.affectedBetsCount}`);
        fetchServerState();
      }
    } catch (error) {
      alert("Resolution error.");
    }
  };

  // Get active prediction for a specific match and current user
  const getUserPredictionText = (matchId: string) => {
    const activeBet = state.bets.find((b) => b.userId === currentUser?.id && b.matchId === matchId);
    if (!activeBet) return null;
    return activeBet;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center text-slate-100">
        <Trophy className="w-16 h-16 text-emerald-400 animate-bounce mb-3" />
        <h2 className="text-xl font-display font-semibold text-white tracking-wide">
          BOOTING FIFA WORLD CUP LOBBY
        </h2>
        <p className="text-xs text-emerald-400 font-mono mt-1">Syncing server state databases...</p>
      </div>
    );
  }

  // LOGIN SCREEN (User not authorized yet)
  if (!currentUser) {
    return (
      <div className="min-h-screen relative flex items-center justify-center px-4 py-16 bg-slate-950 text-slate-100 overflow-hidden">
        {/* Abstract soccer pitch grid decorative background */}
        <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-500/5 rounded-full mix-blend-screen filter blur-3xl opacity-20" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-slate-800/10 rounded-full mix-blend-screen filter blur-3xl opacity-10" />

        <div className="max-w-md w-full relative z-10">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-8 backdrop-blur"
          >
            <div className="text-center mb-8">
              <div className="inline-flex bg-slate-800 p-3 rounded-2xl border border-slate-705 mb-3 shadow-inner">
                <Trophy className="w-10 h-10 text-emerald-400" />
              </div>
              <h1 className="text-3xl font-display font-bold text-white tracking-tight uppercase">
                FIFA World Cup
              </h1>
              <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1 rounded-full font-mono font-medium tracking-widest uppercase inline-block mt-2">
                🏆 Multi-User Betting Hub
              </span>
              <p className="text-sm text-slate-400 mt-3 font-sans">
                Predict live match winners, secure exact score lines, guess star goalscorers, and outpoint friends in real-time.
              </p>
            </div>

            <form onSubmit={handleJoinLeague} className="space-y-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-slate-400 font-mono mb-2">
                  Player Nickname
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-550 font-mono text-sm font-bold">
                    @
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    placeholder="e.g. Goalscorer99, MessiFan"
                    value={nicknameInput}
                    onChange={(e) => setNicknameInput(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 focus:border-emerald-500 rounded-xl py-3 pl-8 pr-4 text-white placeholder-slate-600 font-medium focus:ring-1 focus:ring-emerald-505 outline-none transition-all"
                  />
                </div>
                <p className="text-[10px] text-slate-500 font-mono mt-1">Maximum 20 characters.</p>
              </div>

              {loginError && (
                <div className="p-3 bg-red-950/50 border border-red-500/30 rounded-xl flex items-center gap-2 text-xs text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-emerald-500 text-slate-950 hover:bg-emerald-400 active:scale-95 font-display font-bold py-3 px-4 rounded-xl shadow-lg border border-emerald-400/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-slate-950 text-slate-950" />
                <span>Enter Betting Arena</span>
              </button>
            </form>

            <div className="mt-8 border-t border-slate-800 pt-6">
              <h3 className="text-xs uppercase font-mono tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Active Players in Lobby ({state.users.length})</span>
              </h3>
              
              {state.users.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No one in the league yet. Be the first to register!</p>
              ) : (
                <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto pr-1">
                  {state.users.map((u) => (
                    <div 
                      key={u.id}
                      className="inline-flex items-center gap-1 bg-slate-800 border border-slate-700 px-2.5 py-1 rounded-full text-xs text-slate-300"
                    >
                      <img src={u.avatar} alt="avatar" className="w-4 h-4 rounded-full bg-slate-950" />
                      <span>{u.nickname}</span>
                      <span className="font-mono text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 rounded">{u.points} pts</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>

          {/* Social Proof */}
          <div className="text-center mt-6">
            <p className="text-xs text-slate-500 font-sans">
              To host other users click enter, then copy the shared browser URL and send it to them! Both of you can register and bet in real-time.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // DESKTOP LAYOUT (Main Application Board)
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans select-none pb-8">
      {/* Dynamic Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 shadow-xl">
        <div className="max-w-[1400px] mx-auto px-6 py-4 flex items-center justify-between">
          
          {/* Logo Brand area */}
          <div className="flex items-center gap-3">
            <div className="bg-emerald-500 p-2.5 rounded-xl flex items-center justify-center shadow-lg">
              <Trophy className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-display font-medium text-white tracking-tight uppercase leading-none">
                  FIFA World Cup
                </h1>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono uppercase tracking-widest font-bold">
                  Multiplier Bets
                </span>
              </div>
              <p className="text-xs text-slate-400 font-sans tracking-wide mt-0.5">Desktop Prediction Arena</p>
            </div>
          </div>

          {/* Player stats box & actions */}
          <div className="flex items-center gap-4">
            
            {/* Live syncing feedback pill */}
            <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded bg-slate-950 border border-slate-800 font-mono text-[11px] text-emerald-400">
              <span className={`w-2 h-2 rounded-full ${syncing ? 'bg-amber-400 animate-ping' : 'bg-emerald-500'}`} />
              <span>{syncing ? "Syncing..." : "Live Connection"}</span>
            </div>

            {/* Current user scorecard */}
            <div className="bg-slate-900 p-1.5 px-3 rounded-xl border border-slate-850 flex items-center gap-3 shadow-inner">
              <img src={currentUser.avatar} alt="Active user avatar" className="w-8 h-8 rounded-lg bg-slate-950 border border-emerald-500/20" />
              <div className="text-left">
                <div className="text-[10px] uppercase font-mono tracking-wider text-slate-400">Logged in, Welcome</div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  @{currentUser.nickname}
                  <span className="bg-emerald-500/10 text-emerald-400 text-[10px] px-1.5 py-0.5 rounded font-bold font-mono border border-emerald-500/25">
                    Rank #{state.users.findIndex(u => u.id === currentUser.id) + 1}
                  </span>
                </div>
              </div>
              <div className="border-l border-slate-700 pl-3 py-0.5">
                <div className="text-[10px] uppercase font-mono tracking-wider text-emerald-400">My Points</div>
                <div className="text-sm font-display font-bold text-white">{currentUser.points} <span className="text-xs font-sans text-slate-400 font-normal">pts</span></div>
              </div>
            </div>

            {/* Share app button */}
            <div className="relative">
              <button 
                onClick={handleShareApp}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white p-2.5 rounded-xl border border-slate-700 flex items-center gap-2 text-xs font-semibold tracking-wide transition-all active:scale-95 cursor-pointer shadow"
                title="Copy shared link to send to matches peers"
              >
                <Share2 className="w-4 h-4 text-slate-350" />
                <span className="hidden sm:inline">Invite Friends</span>
              </button>

              {/* Toast response */}
              <AnimatePresence>
                {copiedLink && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10 }}
                    style={{ x: "-50%" }}
                    className="absolute top-12 left-1/2 w-48 bg-emerald-500 text-slate-950 font-semibold text-center py-2 px-3 rounded-lg shadow-2xl text-xs z-50 border border-emerald-400"
                  >
                    🚀 Link copied to clipboard!
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Sign out */}
            <button
              onClick={handleLogout}
              className="p-2.5 bg-slate-950 hover:bg-red-950/40 hover:text-red-400 border border-slate-800 text-slate-400 rounded-xl transition-all active:scale-95 cursor-pointer"
              title="Log Out Profile"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>

        </div>
      </header>

      {/* Main Grid: Left standings sidebar - Right tabs and controls content */}
      <main className="max-w-[1400px] w-full mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start flex-1">
        
        {/* LEFT COLUMN: STANDINGS AND SCORE RULES (span 4) */}
        <section className="lg:col-span-4 space-y-6 flex flex-col">          {/* Standing Leaderboard */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400" />
                <h2 className="font-display font-semibold text-white tracking-wide uppercase text-sm">
                  LEAGUE STANDINGS
                </h2>
              </div>
              <span className="text-[10px] font-mono bg-slate-800 text-emerald-400 py-1 px-2.5 rounded-full font-bold border border-slate-700">
                {state.users.length} Active
              </span>
            </div>

            {state.users.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 italic">
                No players registered yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {state.users.map((u, index) => {
                  const isSelf = u.id === currentUser?.id;
                  const rank = index + 1;
                  return (
                    <motion.div 
                      key={u.id}
                      whileHover={{ scale: 1.01 }}
                      onClick={() => setSelectedPeerUser(u)}
                      className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelf 
                          ? "bg-emerald-500/10 border-emerald-500/20 shadow-md" 
                          : "bg-slate-800/40 border-slate-800 hover:bg-slate-800/80"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {/* Rank Badge */}
                        <div className={`w-6 h-6 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                          rank === 1 ? 'bg-emerald-500 text-slate-950' :
                          rank === 2 ? 'bg-slate-300 text-slate-950' :
                          rank === 3 ? 'bg-amber-655 text-white bg-amber-700' :
                          'bg-slate-950 text-slate-400 border border-slate-800'
                        }`}>
                          {rank}
                        </div>
                        
                        <img src={u.avatar} alt="User pixel avatar" className="w-8 h-8 rounded-full bg-slate-950 shrink-0 border border-slate-800" />
                        
                        <div className="text-left min-w-0">
                          <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                            {u.nickname}
                            {isSelf && <span className="text-[9px] px-1 bg-emerald-500 text-slate-950 rounded font-mono font-bold">YOU</span>}
                          </div>
                          
                          {/* Stats mini badge */}
                          <div className="text-[9px] font-mono text-slate-400 flex items-center gap-1.5">
                            <span>W:{u.correctWinners}</span>
                            <span>•</span>
                            <span>S:{u.correctScores}</span>
                            <span>•</span>
                            <span>B:{u.correctScorers}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right point representation */}
                      <div className="text-right pl-2">
                        <div className="text-sm font-display font-bold text-white pr-1">
                          {u.points} <span className="text-[10.5px] font-sans font-normal text-emerald-400">pts</span>
                        </div>
                        <span className="text-[8.5px] font-mono text-slate-500 hover:underline">Click to view bets</span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
            
            {/* Quick action detail prompt */}
            <p className="text-[10px] text-slate-405 leading-relaxed mt-4 bg-slate-950 p-2.5 rounded-lg border border-slate-800">
              💡 **Want to compare predictions?** Click on any friend's name in the standings above to view active/past predictions instantly!
            </p>
          </div>

          {/* Scoring Rules Guide */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
            <h3 className="font-display font-semibold text-white tracking-wide uppercase text-xs mb-3 flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" />
              <span>SCORING & BONUS RULES</span>
            </h3>
            
            <div className="space-y-3.5 text-xs">
              <div className="flex gap-2.5 items-start">
                <div className="bg-slate-800 text-emerald-400 border border-slate-700 font-mono font-bold w-5 h-5 rounded flex items-center justify-center shrink-0">
                  +1
                </div>
                <div>
                  <div className="font-semibold text-white">Correct Match Selection (Base Predict)</div>
                  <p className="text-slate-450 text-[11px] mt-0.5">Guess the correct team status (Winner or Draw) of any full-time solved match.</p>
                </div>
              </div>

              <div className="flex gap-2.5 items-start">
                <div className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono font-bold w-5 h-5 rounded flex items-center justify-center shrink-0">
                  +1
                </div>
                <div>
                  <div className="font-semibold text-emerald-405 flex items-center gap-1">
                    Correct Score Line (Bonus) <Sparkles className="w-3 h-3 text-emerald-450" />
                  </div>
                  <p className="text-slate-450 text-[11px] mt-0.5">Correctly guess the precise score of both teams (e.g. predicting 2-1 and match ends 2-1).</p>
                </div>
              </div>

              <div className="flex gap-2.5 items-start">
                <div className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono font-bold w-5 h-5 rounded flex items-center justify-center shrink-0">
                  +1
                </div>
                <div>
                  <div className="font-semibold text-emerald-400">Star Goalscorer Pick (Bonus)</div>
                  <p className="text-slate-450 text-[11px] mt-0.5">Guess a star player in either country who will log at least 1 goal during simulated full-time.</p>
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3">
                <p className="text-[10.5px] font-mono text-slate-500">
                  💡 Single match max points = **3 points**! Secure predictions on all matches to climb standings.
                </p>
              </div>
            </div>
          </div>

          {/* Reset League Utility block */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-md">
            <div>
              <div className="text-xs font-semibold text-white">Debug & Play Again</div>
              <p className="text-[10px] text-slate-500">Clears current database memory</p>
            </div>
            <button
              onClick={handleResetLeague}
              className="bg-transparent text-slate-400 hover:text-red-400 hover:bg-slate-800/50 p-2 rounded-lg font-mono text-xs transition duration-200 border border-slate-800 cursor-pointer"
            >
              Reset Lobby
            </button>
          </div>

        </section>

        {/* RIGHT COLUMN: MAIN PANEL TABS CONTAINER (span 8) */}
        <section className="lg:col-span-8 space-y-6">
          
          {/* Primary Navigation Tabs */}
          <div className="bg-slate-900 p-1.5 rounded-2xl border border-slate-800 flex flex-wrap gap-1 shadow-md">
            
            <button
              onClick={() => setActiveTab("matches")}
              className={`flex-1 min-w-[120px] py-3.5 px-4 rounded-xl font-display text-sm font-semibold tracking-wide transition-all duration-250 flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === "matches"
                  ? "bg-emerald-500 text-slate-950 font-bold shadow-lg"
                  : "text-slate-405 hover:bg-slate-800 hover:text-slate-200"
              }`}
            >
              <Trophy className="w-4 h-4 shrink-0" />
              <span>Matches & Predict</span>
            </button>

            <button
              onClick={() => setActiveTab("bets")}
              className={`flex-1 min-w-[120px] py-3.5 px-4 rounded-xl font-display text-sm font-semibold tracking-wide transition-all duration-250 flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === "bets"
                  ? "bg-emerald-500 text-slate-950 font-bold shadow-lg"
                  : "text-slate-405 hover:bg-slate-800 hover:text-slate-205"
              }`}
            >
              <Clock className="w-4 h-4 shrink-0" />
              <span>My Betting Slip ({state.bets.filter(b => b.userId === currentUser.id).length})</span>
            </button>

            <button
              onClick={() => setActiveTab("lobby")}
              className={`flex-1 min-w-[120px] py-3.5 px-4 rounded-xl font-display text-sm font-semibold tracking-wide transition-all duration-250 flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === "lobby"
                  ? "bg-emerald-500 text-slate-950 font-bold shadow-lg"
                  : "text-slate-405 hover:bg-slate-800 hover:text-slate-205"
              }`}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>Banter Room ({state.messages.length})</span>
            </button>

            <button
              onClick={() => {
                setActiveTab("simulator");
                // Precompile quick simulator maps
                const hScoreMap: { [id: string]: number } = {};
                const aScoreMap: { [id: string]: number } = {};
                const scorerMap: { [id: string]: string } = {};
                state.matches.forEach(m => {
                  hScoreMap[m.id] = m.homeScore;
                  aScoreMap[m.id] = m.awayScore;
                  scorerMap[m.id] = m.scorer || m.homePlayers[0];
                });
                setSimHomeScore(hScoreMap);
                setSimAwayScore(aScoreMap);
                setSimScorer(scorerMap);
              }}
              className={`flex-1 min-w-[120px] py-3.5 px-4 rounded-xl font-display text-sm font-semibold tracking-wide transition-all duration-250 flex items-center justify-center gap-2 cursor-pointer ${
                activeTab === "simulator"
                  ? "bg-emerald-500 text-slate-950 font-bold shadow-lg"
                  : "text-slate-405 hover:bg-slate-800 hover:text-slate-205"
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span>Fixture Simulator</span>
            </button>

          </div>

          {/* ACTIVE TAB CONTENT */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl min-h-[500px]">
            
            {/* TAB 1: MATCH CARDS WITH ODDS */}
            {activeTab === "matches" && (
              <div className="space-y-6">
                
                <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                  <div>
                    <h2 className="text-xl font-display font-medium text-white">WORLD CUP SCHEDULE</h2>
                    <p className="text-xs text-slate-400">Place predictions on scheduled matches. Live values reflect ongoing simulation streams.</p>
                  </div>
                  
                  <button 
                    onClick={() => fetchServerState(true)}
                    className="p-1 px-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-[11px] font-mono text-slate-300 flex items-center gap-1 cursor-pointer transition"
                  >
                    <RefreshCcw className="w-3 h-3 animate-spin-fast" />
                    <span>Poll Refresh</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {state.matches.map((match) => {
                    const myPrediction = getUserPredictionText(match.id);
                    const isClosed = match.status === "completed";
                    
                    return (
                      <motion.div
                        key={match.id}
                        layoutId={`card_${match.id}`}
                        className={`border rounded-2xl p-4 transition-all flex flex-col justify-between ${
                          isClosed 
                            ? "bg-slate-950/80 border-slate-900 opacity-90"
                            : "bg-slate-805/35 border-slate-800 hover:border-emerald-500/30"
                        }`}
                      >
                        {/* Upper status strip */}
                        <div className="flex justify-between items-center mb-4">
                          <span className={`text-[9.5px] uppercase font-mono px-2 py-0.5 rounded font-bold tracking-wider ${
                            match.status === "live" ? "bg-red-500 text-white animate-pulse" :
                            match.status === "completed" ? "bg-slate-950 text-slate-500 border border-slate-900" :
                            "bg-slate-800 text-emerald-450 border border-slate-755"
                          }`}>
                            {match.status === "live" ? "● LIVE MATCH" : match.status === "completed" ? "FT" : match.date}
                          </span>
                          
                          {/* Odds indicator badge */}
                          <span className="text-[10px] font-mono text-emerald-400">
                            Multiplier W/D/L: {match.odds.home} / {match.odds.draw} / {match.odds.away}
                          </span>
                        </div>

                        {/* Match presentation: Crests & Center score */}
                        <div className="grid grid-cols-3 items-center py-2.5 bg-slate-950/40 rounded-xl px-2 mb-3">
                          
                          {/* Home Country */}
                          <div className="text-center">
                            <span className="inline-block text-xl mb-1.5 shadow animate-pulse">⚽</span>
                            <div className="text-xs font-bold text-white truncate px-1">{match.homeTeam}</div>
                          </div>

                          {/* Scores / VS */}
                          <div className="text-center">
                            {match.status !== "scheduled" ? (
                              <div className="text-2xl font-display font-black text-white tracking-widest bg-slate-950 rounded-lg py-1 px-2.5 inline-block border border-slate-805">
                                {match.homeScore} - {match.awayScore}
                              </div>
                            ) : (
                              <div className="text-xs font-mono tracking-widest text-emerald-400 border border-slate-800 py-1.5 px-3 rounded bg-slate-950 inline-block font-bold">
                                VS
                              </div>
                            )}
                          </div>

                          {/* Away Country */}
                          <div className="text-center">
                            <span className="inline-block text-xl mb-1.5 shadow animate-pulse">⚽</span>
                            <div className="text-xs font-bold text-white truncate px-1">{match.awayTeam}</div>
                          </div>

                        </div>

                        {/* Goalscorer and details footer if finished */}
                        {isClosed && (
                          <div className="text-center bg-slate-950 py-1.5 px-3 rounded-lg border border-slate-850/60 mb-3 block">
                            <p className="text-[10.5px] font-mono text-emerald-400">
                              ⚽ Scorers: <span className="text-white font-bold">{match.scorer || "None"}</span>
                            </p>
                          </div>
                        )}

                        {/* User prediction response display */}
                        <div className="mt-2 pt-3 border-t border-slate-800">
                          {myPrediction ? (
                            <div className="bg-slate-800/40 p-2.5 rounded-xl border border-slate-700/60 text-left">
                              <div className="flex justify-between items-center w-full">
                                <span className="text-[9px] uppercase font-mono tracking-wider text-slate-400">Your Prediction Slip</span>
                                
                                {isClosed ? (
                                  <div className="flex items-center gap-1 font-mono text-[9.5px]">
                                    {myPrediction.pointsEarned > 0 ? (
                                      <span className="text-emerald-400 bg-emerald-500/10 px-1.5 border border-emerald-500/20 py-0.5 rounded font-bold">
                                        Won +{myPrediction.pointsEarned} pts!
                                      </span>
                                    ) : (
                                      <span className="text-slate-400 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-900">
                                        No pts earned
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[9.5px] text-emerald-400 font-mono italic">Awaiting resolution...</span>
                                )}
                              </div>

                              <div className="grid grid-cols-2 gap-2 mt-2 font-sans text-xs">
                                <div>
                                  <span className="text-slate-400 text-[10px]">Prediction Pick: </span>
                                  <span className="font-semibold text-emerald-400 uppercase">
                                    {myPrediction.predictedWinner === "home" ? `${match.homeTeam} Win` :
                                     myPrediction.predictedWinner === "away" ? `${match.awayTeam} Win` : "Draw Decision"}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-slate-400 text-[10px]">Predicted Score: </span>
                                  <span className="font-semibold text-white font-mono">{myPrediction.predictedHomeScore} - {myPrediction.predictedAwayScore}</span>
                                </div>
                                <div className="col-span-2">
                                  <span className="text-slate-400 text-[10px]">Goalscorer Star: </span>
                                  <span className="font-mono text-xs text-emerald-400 font-semibold">{myPrediction.predictedScorer}</span>
                                </div>
                              </div>

                              {/* Correct checks in history highlights */}
                              {isClosed && (
                                <div className="mt-2.5 flex flex-wrap gap-1 border-t border-slate-805 pt-2 text-[9.5px] font-mono">
                                  <span className={`px-1.5 py-0.5 rounded flex items-center gap-0.5 border ${
                                    myPrediction.wonWinner ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400" : "bg-slate-850 border-slate-800 text-slate-500"
                                  }`}>
                                    {myPrediction.wonWinner ? "✓ Outcome (1pt)" : "✗ Outcome"}
                                  </span>
                                  <span className={`px-1.5 py-0.5 rounded flex items-center gap-0.5 border ${
                                    myPrediction.wonScore ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400" : "bg-slate-850 border-slate-800 text-slate-500"
                                  }`}>
                                    {myPrediction.wonScore ? "✓ Score Bonus (+1pt)" : "✗ Score Bonus"}
                                  </span>
                                  <span className={`px-1.5 py-0.5 rounded flex items-center gap-0.5 border ${
                                    myPrediction.wonScorer ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400" : "bg-slate-850 border-slate-800 text-slate-500"
                                  }`}>
                                    {myPrediction.wonScorer ? "✓ Scorer Bonus (+1pt)" : "✗ Scorer Bonus"}
                                  </span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="bg-slate-950 p-2 text-center rounded-xl border border-slate-805 text-[11px] text-slate-500 italic font-mono">
                              No prediction filed on this match yet.
                            </div>
                          )}

                          {!isClosed && (
                            <button
                              onClick={() => prepareBettingModal(match)}
                              className="w-full bg-slate-800 hover:bg-slate-700 text-white font-medium py-2.5 px-3 rounded-xl border border-slate-735 hover:border-emerald-500/30 transition text-xs mt-3 select-none flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-yellow-500" />
                              <span>{myPrediction ? "Update/Edit Slip Prediction" : "Lock in Prediction"}</span>
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: MY BETS HISTORIES */}
            {activeTab === "bets" && (
              <div className="space-y-6">
                <div className="pb-4 border-b border-slate-800">
                  <h2 className="text-xl font-display font-medium text-white">YOUR BETTING SLIP</h2>
                  <p className="text-xs text-slate-400">Total predictions logged by you in current lobby.</p>
                </div>

                {state.bets.filter(b => b.userId === currentUser.id).length === 0 ? (
                  <div className="py-16 text-center">
                    <AlertCircle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                    <p className="text-sm text-slate-400 italic">You don't have any active prediction slips yet.</p>
                    <button
                      onClick={() => setActiveTab("matches")}
                      className="bg-emerald-505 bg-emerald-500 text-slate-950 text-xs font-bold px-4 py-2.5 rounded-xl mt-4 max-w-xs mx-auto block hover:bg-emerald-450 transition"
                    >
                      Browse Upcoming Fixtures
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {state.bets
                      .filter(b => b.userId === currentUser.id)
                      .map((bet) => {
                        const targetMatch = state.matches.find(m => m.id === bet.matchId);
                        if (!targetMatch) return null;
                        
                        return (
                          <div 
                            key={bet.id}
                            className={`p-4 rounded-2xl border ${
                              bet.status === "resolved" 
                                ? "bg-slate-950 border-slate-805"
                                : "bg-slate-850/40 border-slate-750"
                            }`}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-800 mb-3.5">
                              <div>
                                <div className="text-xs font-bold text-white uppercase tracking-wide flex items-center gap-1.5">
                                  {targetMatch.homeTeam} vs {targetMatch.awayTeam}
                                  {bet.status === "resolved" && (
                                    <span className="bg-slate-800 text-emerald-400 border border-slate-705 text-[9px] px-1.5 py-0.5 rounded font-mono font-bold">
                                      FT: {targetMatch.homeScore} - {targetMatch.awayScore}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] font-mono text-slate-450 mt-1 block">Predicted on {new Date(bet.createdAt).toLocaleDateString()}</span>
                              </div>

                              <div className="flex items-center gap-1 bg-slate-950 px-2.5 py-1 rounded-full border border-slate-805">
                                <span className={`w-1.5 h-1.5 rounded-full ${bet.status === 'resolved' ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`} />
                                <span className="text-[11px] font-mono uppercase font-bold text-slate-300">
                                  {bet.status === "resolved" ? `RESOLVED: +${bet.pointsEarned} PTS` : "PENDING SCHEDULE"}
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs text-left">
                              <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-800">
                                <div className="text-slate-500 text-[10px] uppercase font-mono tracking-wider">Outright Pick</div>
                                <div className="text-white font-bold mt-0.5 uppercase">
                                  {bet.predictedWinner === "home" ? `${targetMatch.homeTeam} Win` :
                                   bet.predictedWinner === "away" ? `${targetMatch.awayTeam} Win` : "Match Draw"}
                                </div>
                                {bet.status === "resolved" && (
                                  <div className="mt-1">
                                    {bet.wonWinner ? (
                                      <span className="text-emerald-400 text-[10px] font-mono flex items-center gap-0.5 font-bold">✓ Outcome Correct (+1 pt)</span>
                                    ) : (
                                      <span className="text-red-405 text-red-400 text-[10px] font-mono flex items-center gap-0.5">✗ Incorrect Pick</span>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-800">
                                <div className="text-slate-505 text-slate-500 text-[10px] uppercase font-mono tracking-wider">Exact Score Predicted</div>
                                <div className="text-white font-bold font-mono mt-0.5">
                                  {bet.predictedHomeScore} - {bet.predictedAwayScore}
                                </div>
                                {bet.status === "resolved" && (
                                  <div className="mt-1">
                                    {bet.wonScore ? (
                                      <span className="text-emerald-400 text-[10px] font-mono flex items-center gap-0.5 font-bold">✓ Correct Score (+1 pt)</span>
                                    ) : (
                                      <span className="text-red-405 text-red-400 text-[10px] font-mono flex items-center gap-0.5">✗ Incorrect Score</span>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-800">
                                <div className="text-slate-505 text-slate-500 text-[10px] uppercase font-mono tracking-wider">Target Goalscorer Pick</div>
                                <div className="text-emerald-400 font-bold font-mono mt-0.5">
                                  {bet.predictedScorer}
                                </div>
                                {bet.status === "resolved" && (
                                  <div className="mt-1">
                                    {bet.wonScorer ? (
                                      <span className="text-emerald-400 text-[10px] font-mono flex items-center gap-0.5 font-bold">✓ Scored Scorer (+1 pt)</span>
                                    ) : (
                                      <span className="text-red-405 text-red-400 text-[10px] font-mono flex items-center gap-0.5">✗ Incorrect scorer</span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: SOCIAL BANTER CHAT LOBBY */}
            {activeTab === "lobby" && (
              <div className="space-y-4 flex flex-col justify-between min-h-[480px]">
                <div className="pb-3 border-b border-slate-800">
                  <h2 className="text-xl font-display font-medium text-white flex items-center gap-2">
                    <MessageSquare className="text-emerald-400 w-5 h-5 shrink-0" />
                    <span>SOCIAL LOBBY CHAT</span>
                  </h2>
                  <p className="text-xs text-slate-400">Discuss matches, compare multiplier predictions, or trigger some friendly football banter!</p>
                </div>

                {/* Messages Panel */}
                <div className="bg-slate-950 rounded-2xl border border-slate-850 p-4 h-[320px] overflow-y-auto space-y-3.5">
                  {state.messages.map((msg) => {
                    const isSystem = msg.nickname.includes("🏆") || msg.nickname.includes("Bot");
                    const isSelf = msg.nickname.toLowerCase() === currentUser?.nickname?.toLowerCase();
                    
                    return (
                      <div 
                        key={msg.id}
                        className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className={`text-[10px] font-mono font-bold ${
                            isSystem ? 'text-emerald-400' : isSelf ? 'text-emerald-400' : 'text-zinc-500'
                          }`}>
                            {msg.nickname}
                          </span>
                          <span className="text-[8.5px] font-mono text-zinc-655 text-zinc-600">{msg.timestamp}</span>
                        </div>
                        
                        <div className={`p-2.5 px-3.5 rounded-xl max-w-sm text-xs leading-relaxed ${
                          isSystem 
                            ? "bg-slate-900 border border-slate-800 border-l-2 border-l-emerald-500 italic text-emerald-400"
                            : isSelf 
                              ? "bg-emerald-500 text-slate-950 font-semibold rounded-tr-none text-right"
                              : "bg-slate-800 text-slate-200 rounded-tl-none border border-slate-755"
                        }`}>
                          {msg.text}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                {/* Send action bar */}
                <form onSubmit={handleSendChat} className="flex gap-2">
                  <input
                    type="text"
                    required
                    maxLength={150}
                    placeholder="Enter football banter or prediction talk..."
                    value={chatMessageText}
                    onChange={(e) => setChatMessageText(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-4 py-3 text-xs text-white placeholder-slate-705 outline-none transition"
                  />
                  <button
                    type="submit"
                    className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-4 rounded-xl font-bold flex items-center justify-center cursor-pointer transition active:scale-95"
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </form>

                <p className="text-[10px] text-slate-500 font-mono text-center">
                  ⚽ Players logged into this applet from any computer will see standing ranks and comments update in real-time.
                </p>
              </div>
            )}

            {/* TAB 4: FIXTURES SIMULATOR / CONTROLLER */}
            {activeTab === "simulator" && (
              <div className="space-y-6">
                <div className="pb-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-display font-medium text-white flex items-center gap-2">
                      <Settings className="w-5 h-5 text-emerald-400" />
                      <span>FIXTURE INTEGRATOR & SIMULATOR</span>
                    </h2>
                    <p className="text-xs text-slate-400">Set scores, transition match state, choose final goalscorer, and resolve predictions to trigger standing calculations!</p>
                  </div>
                </div>

                <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 inline-flex items-start gap-2.5 mb-2.5">
                  <Info className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-350 leading-relaxed">
                    💡 **Testing Multi-User Scoring Playbook:** Enter scores and select players to submit! Simulating a match to **Completed / Full Time** immediately resolves users predictions, updates points on the left standings, and displays notifications in the chat box!
                  </p>
                </div>

                <div className="space-y-4">
                  {state.matches.map((match) => {
                    const hScore = simHomeScore[match.id] !== undefined ? simHomeScore[match.id] : match.homeScore;
                    const aScore = simAwayScore[match.id] !== undefined ? simAwayScore[match.id] : match.awayScore;
                    const predictedScorerName = simScorer[match.id] || match.homePlayers[0];
                    const isCompleted = match.status === "completed";

                    return (
                      <div 
                        key={match.id}
                        className={`p-5 rounded-2xl border ${
                          isCompleted 
                            ? "bg-slate-950 border-slate-900 opacity-75"
                            : "bg-slate-850/40 border-slate-850"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                          <div>
                            <span className="text-[10px] bg-slate-900 border border-slate-800 text-emerald-400 px-2 py-0.5 rounded font-mono font-bold tracking-wide uppercase">
                              MATCH ID: {match.id} ({match.status.toUpperCase()})
                            </span>
                            <h3 className="text-sm font-bold text-white mt-1 uppercase">
                              {match.homeTeam} vs {match.awayTeam}
                            </h3>
                          </div>

                          <div className="flex gap-2">
                            {/* Live updates simulation if not closed */}
                            {!isCompleted && (
                              <>
                                <button
                                  onClick={() => handleSimulateScoreUpdate(match.id, Math.max(0, match.homeScore - 1), match.awayScore, "live")}
                                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-[9px] font-mono text-slate-300 cursor-pointer"
                                  title="Reduce home team score"
                                >
                                  H. -1
                                </button>
                                <button
                                  onClick={() => handleSimulateScoreUpdate(match.id, match.homeScore + 1, match.awayScore, "live")}
                                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-[9px] font-mono text-slate-300 cursor-pointer"
                                  title="Increase home team score"
                                >
                                  H. +1
                                </button>
                                <button
                                  onClick={() => handleSimulateScoreUpdate(match.id, match.homeScore, Math.max(0, match.awayScore - 1), "live")}
                                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-[9px] font-mono text-slate-300 cursor-pointer"
                                  title="Reduce away team score"
                                >
                                  A. -1
                                </button>
                                <button
                                  onClick={() => handleSimulateScoreUpdate(match.id, match.homeScore, match.awayScore + 1, "live")}
                                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded text-[9px] font-mono text-slate-300 cursor-pointer"
                                  title="Increase away score"
                                >
                                  A. +1
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Interactive result simulator sliders */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                          
                          {/* Home Score Input */}
                          <div>
                            <label className="block text-[10px] text-slate-450 uppercase font-mono mb-1">
                              {match.homeTeam} Score
                            </label>
                            <input
                              type="number"
                              disabled={isCompleted}
                              min={0}
                              max={9}
                              value={hScore}
                              onChange={(e) => setSimHomeScore({ ...simHomeScore, [match.id]: parseInt(e.target.value) || 0 })}
                              className="w-full bg-slate-950 border border-slate-850 focus:border-emerald-500 disabled:opacity-50 text-white rounded-lg py-2 px-3 font-mono text-sm uppercase outline-none"
                            />
                          </div>

                          {/* Away Score Input */}
                          <div>
                            <label className="block text-[10px] text-slate-450 uppercase font-mono mb-1">
                              {match.awayTeam} Score
                            </label>
                            <input
                              type="number"
                              disabled={isCompleted}
                              min={0}
                              max={9}
                              value={aScore}
                              onChange={(e) => setSimAwayScore({ ...simAwayScore, [match.id]: parseInt(e.target.value) || 0 })}
                              className="w-full bg-slate-950 border border-slate-850 focus:border-emerald-500 disabled:opacity-50 text-white rounded-lg py-2 px-3 font-mono text-sm uppercase outline-none"
                            />
                          </div>

                          {/* Goalscorer Selection */}
                          <div>
                            <label className="block text-[10px] text-slate-450 uppercase font-mono mb-1">
                              Star Goalscorer (Simulated)
                            </label>
                            <select
                              disabled={isCompleted}
                              value={predictedScorerName}
                              onChange={(e) => setSimScorer({ ...simScorer, [match.id]: e.target.value })}
                              className="w-full bg-slate-950 border border-slate-850 focus:border-emerald-500 disabled:opacity-50 text-xs text-white rounded-lg py-2.5 px-3 uppercase outline-none font-mono"
                            >
                              <optgroup label={`${match.homeTeam} Stars`}>
                                {match.homePlayers.map(p => <option key={p} value={p}>{p}</option>)}
                              </optgroup>
                              <optgroup label={`${match.awayTeam} Stars`}>
                                {match.awayPlayers.map(p => <option key={p} value={p}>{p}</option>)}
                              </optgroup>
                            </select>
                          </div>

                          {/* Submit simulation results */}
                          <div className="pt-4 md:pt-0">
                            {isCompleted ? (
                              <div className="bg-slate-950 p-3 rounded-xl text-center border border-slate-900 text-emerald-450 text-[11px] font-mono flex items-center justify-center gap-1.5 font-bold">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>Resolved & Solved</span>
                              </div>
                            ) : (
                              <button
                                onClick={() => handleResolveMatchResult(match.id, match)}
                                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-semibold text-xs tracking-wider py-3.5 px-4 rounded-xl flex items-center justify-center gap-1.5 hover:shadow-lg transition cursor-pointer select-none"
                              >
                                <span>Finalize Match FT</span>
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>

        </section>

      </main>

      {/* PEER USER PREDICTIONS MODAL DETAILS DETAILS */}
      <AnimatePresence>
        {selectedPeerUser && (
          <div className="fixed inset-0 bg-black/75 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-905 bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl relative"
            >
              <button 
                onClick={() => setSelectedPeerUser(null)}
                className="absolute top-4 right-4 text-emerald-400 hover:text-white p-2 text-sm bg-slate-800 rounded-full border border-slate-700 cursor-pointer font-bold font-mono"
              >
                ✕
              </button>

              <div className="text-center mb-6">
                <img src={selectedPeerUser.avatar} alt="Peer Avatar" className="w-16 h-16 rounded-full bg-slate-950 mx-auto border border-slate-800 shadow-md" />
                <h3 className="text-lg font-display font-medium text-white mt-3">@{selectedPeerUser.nickname}'s Betting Slate</h3>
                <span className="text-xs text-slate-400 font-mono mt-1 block">Roster Stats: {selectedPeerUser.points} points accumulated</span>
                
                <div className="flex justify-center gap-3 mt-3 text-[10px] font-mono text-slate-400">
                  <div className="bg-slate-950 py-1.5 px-3 border border-slate-850 rounded-lg">WINS: <span className="text-emerald-400 font-bold">{selectedPeerUser.correctWinners}</span></div>
                  <div className="bg-slate-950 py-1.5 px-3 border border-slate-850 rounded-lg">SCORES: <span className="text-emerald-400 font-bold">{selectedPeerUser.correctScores}</span></div>
                  <div className="bg-slate-950 py-1.5 px-3 border border-slate-850 rounded-lg">SCORERS: <span className="text-emerald-400 font-bold">{selectedPeerUser.correctScorers}</span></div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs uppercase font-mono border-b border-slate-800 pb-2 text-slate-400">Predicted Slip breakdown ({state.bets.filter(b => b.userId === selectedPeerUser.id).length})</h4>
                
                {state.bets.filter(b => b.userId === selectedPeerUser.id).length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4 italic">No predictions on file for this user.</p>
                ) : (
                  state.bets
                    .filter(b => b.userId === selectedPeerUser.id)
                    .map((bet) => {
                      const matchInfo = state.matches.find(m => m.id === bet.matchId);
                      if (!matchInfo) return null;

                      return (
                        <div key={bet.id} className="bg-slate-950/60 border border-slate-850 p-3.5 rounded-xl text-left text-xs">
                          <div className="flex justify-between items-center text-[11px] font-bold text-white uppercase">
                            <span>{matchInfo.homeTeam} vs {matchInfo.awayTeam}</span>
                            <span className="text-[10px] font-mono text-emerald-400">
                              {bet.status === "resolved" ? `WON +${bet.pointsEarned} PTS` : "Pending"}
                            </span>
                          </div>
                          
                          <div className="grid grid-cols-3 gap-2 mt-2 font-mono text-[10.5px]">
                            <div className="bg-slate-900/60 p-1.5 rounded">
                              <span className="text-[8.5px] block text-slate-500">WINNER</span>
                              <span className="text-emerald-400 uppercase font-bold">{bet.predictedWinner === 'home' ? 'Home' : bet.predictedWinner === 'away' ? 'Away' : 'Draw'}</span>
                            </div>
                            <div className="bg-slate-900/60 p-1.5 rounded">
                              <span className="text-[8.5px] block text-slate-500">SCORE</span>
                              <span className="text-white font-bold">{bet.predictedHomeScore} - {bet.predictedAwayScore}</span>
                            </div>
                            <div className="bg-slate-900/60 p-1.5 rounded select-none">
                              <span className="text-[8.5px] block text-slate-500">SCORER</span>
                              <span className="text-emerald-400 truncate font-bold">{bet.predictedScorer}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ACTIVE USER PREDICTION SLIP SELECTION MODAL */}
      <AnimatePresence>
        {selectedMatchForBet && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-md w-full relative shadow-2xl text-left"
            >
              <button 
                onClick={() => setSelectedMatchForBet(null)}
                className="absolute top-4 right-4 text-emerald-400 hover:text-white p-2 text-sm bg-slate-800 rounded-full border border-slate-700 cursor-pointer font-bold font-mono"
              >
                ✕
              </button>

              <div className="mb-4">
                <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-1 rounded font-mono font-bold tracking-wide uppercase">
                  Prediction Placement Set
                </span>
                <h3 className="text-lg font-display font-medium text-white tracking-wide uppercase mt-2">
                  {selectedMatchForBet.homeTeam} vs {selectedMatchForBet.awayTeam}
                </h3>
                <p className="text-xs text-slate-400 mt-1">Predicted multiplier odds: Home {selectedMatchForBet.odds.home}x | Draw {selectedMatchForBet.odds.draw}x | Away {selectedMatchForBet.odds.away}x</p>
              </div>

              <form onSubmit={handleSubmitBet} className="space-y-4">
                
                {/* Winner Toggle */}
                <div>
                  <label className="block text-[10.5px] uppercase font-mono tracking-wide text-slate-450 mb-2">
                    Predicted Full-Time Outcome
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setBetWinner("home")}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold uppercase text-center transition cursor-pointer select-none ${
                        betWinner === "home" 
                          ? "bg-emerald-500 text-slate-950 border-emerald-500" 
                          : "bg-slate-950 text-slate-300 border-slate-850 hover:bg-slate-900"
                      }`}
                    >
                      {selectedMatchForBet.homeTeam} Win
                    </button>
                    <button
                      type="button"
                      onClick={() => setBetWinner("draw")}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold uppercase text-center transition cursor-pointer select-none ${
                        betWinner === "draw" 
                          ? "bg-emerald-500 text-slate-950 border-emerald-500" 
                          : "bg-slate-950 text-slate-300 border-slate-850 hover:bg-slate-900"
                      }`}
                    >
                      Draw Match
                    </button>
                    <button
                      type="button"
                      onClick={() => setBetWinner("away")}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-semibold uppercase text-center transition cursor-pointer select-none ${
                        betWinner === "away" 
                          ? "bg-emerald-500 text-slate-950 border-emerald-500" 
                          : "bg-slate-950 text-slate-300 border-slate-850 hover:bg-slate-900"
                      }`}
                    >
                      {selectedMatchForBet.awayTeam} Win
                    </button>
                  </div>
                </div>

                {/* Score Predictions Multipliers */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] text-slate-450 uppercase font-mono mb-2">
                      {selectedMatchForBet.homeTeam} Predicted Score
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button 
                        type="button"
                        onClick={() => setBetHomeScore(Math.max(0, betHomeScore - 1))}
                        className="bg-slate-800 text-slate-200 hover:bg-slate-705 p-2 rounded-lg border border-slate-700 cursor-pointer font-bold select-none h-9 w-9 flex items-center justify-center text-sm"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={9}
                        value={betHomeScore}
                        onChange={(e) => setBetHomeScore(Math.max(0, parseInt(e.target.value) || 0))}
                        className="w-full text-center bg-slate-950 text-white font-mono rounded-lg border border-slate-850 py-1.5 focus:border-emerald-500 outline-none"
                      />
                      <button 
                        type="button"
                        onClick={() => setBetHomeScore(betHomeScore + 1)}
                        className="bg-slate-800 text-slate-200 hover:bg-slate-705 p-2 rounded-lg border border-slate-700 cursor-pointer font-bold select-none h-9 w-9 flex items-center justify-center text-sm"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10.5px] text-slate-450 uppercase font-mono mb-2">
                      {selectedMatchForBet.awayTeam} Predicted Score
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button 
                        type="button"
                        onClick={() => setBetAwayScore(Math.max(0, betAwayScore - 1))}
                        className="bg-slate-800 text-slate-200 hover:bg-slate-705 p-2 rounded-lg border border-slate-700 cursor-pointer font-bold select-none h-9 w-9 flex items-center justify-center text-sm"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={9}
                        value={betAwayScore}
                        onChange={(e) => setBetAwayScore(Math.max(0, parseInt(e.target.value) || 0))}
                        className="w-full text-center bg-slate-950 text-white font-mono rounded-lg border border-slate-850 py-1.5 focus:border-emerald-500 outline-none"
                      />
                      <button 
                        type="button"
                        onClick={() => setBetAwayScore(betAwayScore + 1)}
                        className="bg-slate-800 text-slate-200 hover:bg-slate-705 p-2 rounded-lg border border-slate-700 cursor-pointer font-bold select-none h-9 w-9 flex items-center justify-center text-sm"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Scorer Star Dropdown */}
                <div>
                  <label className="block text-[10.5px] uppercase font-mono tracking-wide text-slate-450 mb-2">
                    Star Goalscorer Prediction (+1 bonus points)
                  </label>
                  <select
                    value={betScorer}
                    onChange={(e) => setBetScorer(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 focus:border-emerald-500 py-3 px-3 rounded-xl text-xs font-semibold text-white outline-none font-mono"
                  >
                    <option value="">-- Choose star scorer --</option>
                    <optgroup label={`${selectedMatchForBet.homeTeam} Rosters`}>
                      {selectedMatchForBet.homePlayers.map(p => <option key={p} value={p}>{p}</option>)}
                    </optgroup>
                    <optgroup label={`${selectedMatchForBet.awayTeam} Rosters`}>
                      {selectedMatchForBet.awayPlayers.map(p => <option key={p} value={p}>{p}</option>)}
                    </optgroup>
                  </select>
                </div>

                {/* Submitting Status */}
                {betSuccessMsg && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-center text-xs text-emerald-400 font-mono">
                    🎉 {betSuccessMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={betSubmitLoading}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs uppercase tracking-wider py-4 px-4 rounded-xl shadow-lg border border-emerald-400/20 flex items-center justify-center gap-2 select-none hover:shadow-emerald-500/10 active:scale-95 transition cursor-pointer"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{betSubmitLoading ? "Submitting prediction..." : "Lock in My Prediction Slip"}</span>
                </button>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
