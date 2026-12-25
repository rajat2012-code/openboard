export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Square = string; // e.g. 'e4'

export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder';

export type BoardThemeId =
  | 'green'
  | 'brown'
  | 'blue'
  | 'slate'
  | 'glass'
  | 'marble'
  | 'walnut'
  | 'sand'
  | 'purple'
  | 'coral'
  | 'tournament'
  | 'contrast'
  | 'emerald'
  | 'obsidian';

export type PieceSetId = 'staunton' | 'cburnett' | 'merida' | 'alpha' | 'neo' | 'blindfold';
export type SoundPackId = 'standard' | 'marble' | 'metal' | 'minimal' | 'retro';
export type UIThemeId = 'dark' | 'midnight' | 'light';
export type AnimationSpeed = 'none' | 'fast' | 'normal' | 'slow';
export type CoordinateMode = 'inside' | 'outside' | 'none';
export type MoveMethod = 'both' | 'drag' | 'click';

export interface AppSettings {
  boardTheme: BoardThemeId;
  pieceSet: PieceSetId;
  soundPack: SoundPackId;
  soundEnabled: boolean;
  volume: number; // 0..1
  uiTheme: UIThemeId;
  animationSpeed: AnimationSpeed;
  coordinates: CoordinateMode;
  moveMethod: MoveMethod;
  highlightLegalMoves: boolean;
  highlightLastMove: boolean;
  autoQueen: boolean;
  confirmResign: boolean;
  enablePremoves: boolean;
  showEvalBar: boolean;
  showCoachBubbles: boolean;
  showMoveBadges: boolean;
  showThreats: boolean;
  lowTimeWarning: boolean;
  arrowColor: string;
  flipOnTurnLocal: boolean;
}

export interface BoardTheme {
  id: BoardThemeId;
  name: string;
  light: string;
  dark: string;
  highlightLight: string;
  highlightDark: string;
  coordLight: string;
  coordDark: string;
  premoveLight: string;
  premoveDark: string;
  texture?: 'wood' | 'marble' | 'glass' | 'none';
}

export interface EvalScore {
  type: 'cp' | 'mate';
  value: number; // from White's perspective in centipawns or mate-in-N
}

export interface EngineLine {
  multipv: number;
  depth: number;
  score: EvalScore;
  pv: string[]; // UCI moves
  pvSan?: string[];
}

export interface ReviewedMove {
  ply: number; // 1-based half-move
  moveNumber: number;
  color: PieceColor;
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  classification: MoveClassification;
  evalBefore: EvalScore;
  evalAfter: EvalScore;
  winProbBefore: number; // 0..100 for side to move
  winProbAfter: number; // 0..100 for side to move
  winProbLoss: number;
  bestMoveUci: string;
  bestMoveSan: string;
  bestLineSan: string[];
  tags: string[]; // e.g., ['fork', 'hanging', 'opening']
  commentary: string;
  openingName?: string;
  eco?: string;
}

export interface PhaseGrades {
  opening: { accuracy: number; label: string };
  middlegame: { accuracy: number; label: string };
  endgame: { accuracy: number; label: string };
}

export interface GameReviewResult {
  id: string;
  createdAt: number;
  depth: number;
  whiteName: string;
  blackName: string;
  whiteRating?: number;
  blackRating?: number;
  result: string;
  pgn: string;
  openingName: string;
  eco: string;
  moves: ReviewedMove[];
  accuracy: { w: number; b: number };
  estimatedRating: { w: number; b: number };
  counts: {
    w: Record<MoveClassification, number>;
    b: Record<MoveClassification, number>;
  };
  phases: {
    w: PhaseGrades;
    b: PhaseGrades;
  };
  keyMoments: number[]; // ply indices
  summary: string;
}

export interface SavedGame {
  id: string;
  source: 'bot' | 'friend' | 'local' | 'chesscom' | 'pgn';
  date: number;
  whiteName: string;
  blackName: string;
  whiteRating?: number;
  blackRating?: number;
  userColor?: PieceColor;
  result: string; // '1-0' | '0-1' | '1/2-1/2' | '*'
  resultReason?: string;
  timeControl: string;
  pgn: string;
  openingName?: string;
  eco?: string;
  movesCount: number;
  reviewId?: string;
  accuracy?: { w: number; b: number };
  botId?: string;
  chesscomUrl?: string;
}

export type BotTier = 'coach' | 'beginner' | 'intermediate' | 'advanced' | 'master';
export type BotPlayMode = 'coach' | 'assisted' | 'friendly' | 'challenge';

export interface BotProfile {
  id: string;
  name: string;
  rating: number;
  tier: BotTier;
  title?: string;
  country: string;
  style: string;
  tagline: string;
  avatarBg: string;
  avatarAccent: string;
  avatarHair: string;
  avatarSkin: string;
  skillLevel: number; // 0..20 Stockfish skill
  depth: number;
  moveTimeMs: number;
  randomness: number; // 0..1 chance to choose suboptimal candidate
  preferredOpenings: string[];
  quips: {
    start: string[];
    capture: string[];
    check: string[];
    blunder: string[];
    brilliant: string[];
    win: string[];
    loss: string[];
    draw: string[];
  };
}

export interface ChessComProfile {
  username: string;
  name?: string;
  avatar?: string;
  title?: string;
  country?: string;
  followers?: number;
  joined?: number;
  last_online?: number;
  status?: string;
  url?: string;
  is_streamer?: boolean;
  league?: string;
}

export interface ChessComStatBlock {
  last?: { rating: number; date: number; rd?: number };
  best?: { rating: number; date: number; game?: string };
  record?: { win: number; loss: number; draw: number };
}

export interface ChessComStats {
  chess_rapid?: ChessComStatBlock;
  chess_blitz?: ChessComStatBlock;
  chess_bullet?: ChessComStatBlock;
  chess_daily?: ChessComStatBlock;
  tactics?: { highest?: { rating: number; date: number }; lowest?: { rating: number } };
  puzzle_rush?: { best?: { total_attempts: number; score: number } };
  lessons?: { highest?: { rating: number } };
}

export interface ChessComGame {
  url: string;
  pgn?: string;
  time_control: string;
  end_time: number;
  rated: boolean;
  time_class: string;
  rules: string;
  white: { rating: number; result: string; username: string };
  black: { rating: number; result: string; username: string };
  accuracies?: { white: number; black: number };
}

export interface ConnectedAccount {
  username: string;
  profile: ChessComProfile;
  stats: ChessComStats;
  archives: string[];
  recentGames: ChessComGame[];
  syncedAt: number;
}

export interface PuzzleItem {
  id: string;
  title: string;
  fen: string;
  solution: string[]; // UCI moves (player move, opp reply, player move, ...)
  rating: number;
  themes: string[];
  hint: string;
  explanation: string;
  source?: string;
}

export interface LessonStep {
  fen: string;
  instruction: string;
  hint: string;
  expectedMoves?: string[]; // UCI or SAN
  arrows?: { from: string; to: string; color?: string }[];
  highlights?: string[];
  successText: string;
  autoReply?: string; // UCI reply after success
}

export interface LessonItem {
  id: string;
  title: string;
  category: 'Basics' | 'Openings' | 'Tactics' | 'Strategy' | 'Endgames';
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  duration: string;
  description: string;
  steps: LessonStep[];
}

export interface EndgameDrill {
  id: string;
  title: string;
  category: 'Checkmates' | 'Pawn Endings' | 'Rook Endings' | 'Minor Pieces' | 'Queen Endings';
  difficulty: 'Easy' | 'Medium' | 'Hard';
  fen: string;
  goal: 'win' | 'draw';
  description: string;
  tip: string;
}

export interface OpeningEntry {
  eco: string;
  name: string;
  moves: string[]; // SAN moves
  fen: string;
  category: 'e4' | 'd4' | 'Flank' | 'Other';
  winRate: { w: number; d: number; b: number };
  idea: string;
}

export interface TrophyDef {
  id: string;
  name: string;
  description: string;
  category: 'Games' | 'Bots' | 'Review' | 'Puzzles' | 'Learning' | 'Special';
  icon: string;
  color: string;
  tier: 'bronze' | 'silver' | 'gold' | 'diamond';
}

export interface LocalProgress {
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  reviewsRun: number;
  brilliantsFound: number;
  greatsFound: number;
  botsDefeated: string[];
  challengeBotsDefeated: string[];
  puzzleRating: number;
  puzzlesSolved: number;
  puzzleStreak: number;
  bestPuzzleStreak: number;
  bestRush3m: number;
  bestRush5m: number;
  bestRushSurvival: number;
  lessonsCompleted: string[];
  endgamesCompleted: string[];
  visionBest: number;
  dailyStreak: number;
  lastActiveDate: string;
  unlockedTrophies: string[];
  activityMap: Record<string, number>; // YYYY-MM-DD -> count
  checkmateWins: number;
  friendGamesPlayed: number;
}

export interface Arrow {
  from: string;
  to: string;
  color: string;
}
