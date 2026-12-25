import { LocalProgress, TrophyDef } from '../types';

export const TROPHIES: TrophyDef[] = [
  { id: 'welcome', name: 'OpenBoard Pioneer', description: 'Welcome to completely free chess & unlimited reviews!', category: 'Special', icon: 'Compass', color: '#81b64c', tier: 'bronze' },
  { id: 'connected', name: 'Linked Legends', description: 'Connect a Chess.com username to sync stats & games.', category: 'Special', icon: 'Link', color: '#3b82f6', tier: 'bronze' },
  { id: 'first-game', name: 'Opening Move', description: 'Complete your first game on OpenBoard.', category: 'Games', icon: 'Swords', color: '#81b64c', tier: 'bronze' },
  { id: 'first-win', name: 'Taste of Victory', description: 'Win your first game.', category: 'Games', icon: 'Trophy', color: '#f59e0b', tier: 'bronze' },
  { id: 'checkmate-win', name: 'Checkmate Artist', description: 'Win a game by checkmate.', category: 'Games', icon: 'Crown', color: '#e6912c', tier: 'silver' },
  { id: 'games-10', name: 'Club Regular', description: 'Play 10 games.', category: 'Games', icon: 'Flame', color: '#f97316', tier: 'silver' },
  { id: 'games-50', name: 'Dedicated Player', description: 'Play 50 games.', category: 'Games', icon: 'Award', color: '#eab308', tier: 'gold' },
  { id: 'friend-game', name: 'Social Challenger', description: 'Play a match via shareable Challenge Link.', category: 'Games', icon: 'Share2', color: '#1baca6', tier: 'silver' },
  { id: 'first-review', name: 'Truth Seeker', description: 'Run your first unlimited Game Review.', category: 'Review', icon: 'Search', color: '#5c8bb0', tier: 'bronze' },
  { id: 'reviews-5', name: 'Film Room Pro', description: 'Review 5 games with Stockfish.', category: 'Review', icon: 'BarChart3', color: '#3b82f6', tier: 'silver' },
  { id: 'reviews-20', name: 'Analysis Addict', description: 'Review 20 games.', category: 'Review', icon: 'Brain', color: '#a855f7', tier: 'gold' },
  { id: 'brilliant-1', name: 'Brilliant Mind', description: 'Find a Brilliant (!!) move in a game review.', category: 'Review', icon: 'Sparkles', color: '#1baca6', tier: 'gold' },
  { id: 'brilliant-5', name: 'Sacrifice Maestro', description: 'Uncover 5 Brilliant (!!) moves.', category: 'Review', icon: 'Gem', color: '#06b6d4', tier: 'diamond' },
  { id: 'great-5', name: 'Clutch Finder', description: 'Spot 5 Great (!) moves.', category: 'Review', icon: 'Zap', color: '#5c8bb0', tier: 'silver' },
  { id: 'bot-1', name: 'Silicon Spark', description: 'Defeat your first unlocked Bot.', category: 'Bots', icon: 'Bot', color: '#81b64c', tier: 'bronze' },
  { id: 'bot-5', name: 'Bot Hunter', description: 'Defeat 5 different Bots.', category: 'Bots', icon: 'Shield', color: '#22c55e', tier: 'silver' },
  { id: 'bot-15', name: 'Machine Slayer', description: 'Defeat 15 different Bots.', category: 'Bots', icon: 'Swords', color: '#f59e0b', tier: 'gold' },
  { id: 'bot-challenge', name: 'No Assistance', description: 'Beat a Bot in Challenge mode (zero hints or eval bar).', category: 'Bots', icon: 'Crown', color: '#facc15', tier: 'silver' },
  { id: 'bot-master', name: 'Giant Slayer', description: 'Defeat any Master or Engine tier Bot (2100+).', category: 'Bots', icon: 'Star', color: '#ef4444', tier: 'diamond' },
  { id: 'coach-match', name: 'Eager Student', description: 'Defeat any Coach bot.', category: 'Bots', icon: 'GraduationCap', color: '#a855f7', tier: 'silver' },
  { id: 'puzzle-1', name: 'Tactical Eye', description: 'Solve your first puzzle.', category: 'Puzzles', icon: 'Target', color: '#81b64c', tier: 'bronze' },
  { id: 'puzzle-10', name: 'Pattern Spotter', description: 'Solve 10 puzzles.', category: 'Puzzles', icon: 'Eye', color: '#3b82f6', tier: 'silver' },
  { id: 'puzzle-50', name: 'Tactics Shark', description: 'Solve 50 puzzles.', category: 'Puzzles', icon: 'Crosshair', color: '#f59e0b', tier: 'gold' },
  { id: 'streak-5', name: 'Hot Hand', description: 'Build a puzzle streak of 5 in a row.', category: 'Puzzles', icon: 'Flame', color: '#f97316', tier: 'silver' },
  { id: 'streak-10', name: 'Unstoppable', description: 'Build a puzzle streak of 10 in a row.', category: 'Puzzles', icon: 'Zap', color: '#eab308', tier: 'gold' },
  { id: 'rush-10', name: 'Speed Tactician', description: 'Score 10+ in any Puzzle Rush mode.', category: 'Puzzles', icon: 'Timer', color: '#1baca6', tier: 'silver' },
  { id: 'rush-20', name: 'Blitz Genius', description: 'Score 20+ in any Puzzle Rush mode.', category: 'Puzzles', icon: 'Rocket', color: '#ec4899', tier: 'diamond' },
  { id: 'lesson-1', name: 'First Lesson', description: 'Complete your first interactive lesson.', category: 'Learning', icon: 'BookOpen', color: '#81b64c', tier: 'bronze' },
  { id: 'lesson-all', name: 'Honor Roll', description: 'Complete all built-in lessons.', category: 'Learning', icon: 'GraduationCap', color: '#facc15', tier: 'gold' },
  { id: 'endgame-1', name: 'Endgame Technician', description: 'Complete your first Endgame Drill.', category: 'Learning', icon: 'Flag', color: '#5c8bb0', tier: 'silver' },
  { id: 'vision-15', name: 'Board Sight', description: 'Score 15+ in the Coordinate Vision Trainer.', category: 'Learning', icon: 'Eye', color: '#a855f7', tier: 'silver' },
  { id: 'no-paywall', name: 'All Themes Unlocked', description: 'Zero paywalls — every theme, sound, and piece set is yours!', category: 'Special', icon: 'Palette', color: '#ec4899', tier: 'gold' },
];

export function checkNewTrophies(
  progress: LocalProgress,
  opts: {
    hasConnectedAccount?: boolean;
    totalLessons?: number;
    masterBotIds?: string[];
    coachBotIds?: string[];
  } = {}
): string[] {
  const unlocked = new Set(progress.unlockedTrophies);
  const add = (id: string, cond: boolean) => {
    if (cond && !unlocked.has(id)) unlocked.add(id);
  };

  add('welcome', true);
  add('no-paywall', true);
  add('connected', Boolean(opts.hasConnectedAccount));
  add('first-game', progress.gamesPlayed >= 1);
  add('first-win', progress.wins >= 1);
  add('checkmate-win', progress.checkmateWins >= 1);
  add('games-10', progress.gamesPlayed >= 10);
  add('games-50', progress.gamesPlayed >= 50);
  add('friend-game', progress.friendGamesPlayed >= 1);
  add('first-review', progress.reviewsRun >= 1);
  add('reviews-5', progress.reviewsRun >= 5);
  add('reviews-20', progress.reviewsRun >= 20);
  add('brilliant-1', progress.brilliantsFound >= 1);
  add('brilliant-5', progress.brilliantsFound >= 5);
  add('great-5', progress.greatsFound >= 5);
  add('bot-1', progress.botsDefeated.length >= 1);
  add('bot-5', progress.botsDefeated.length >= 5);
  add('bot-15', progress.botsDefeated.length >= 15);
  add('bot-challenge', progress.challengeBotsDefeated.length >= 1);
  if (opts.masterBotIds) {
    add('bot-master', progress.botsDefeated.some((id) => opts.masterBotIds!.includes(id)));
  }
  if (opts.coachBotIds) {
    add('coach-match', progress.botsDefeated.some((id) => opts.coachBotIds!.includes(id)));
  }
  add('puzzle-1', progress.puzzlesSolved >= 1);
  add('puzzle-10', progress.puzzlesSolved >= 10);
  add('puzzle-50', progress.puzzlesSolved >= 50);
  add('streak-5', progress.bestPuzzleStreak >= 5);
  add('streak-10', progress.bestPuzzleStreak >= 10);
  add('rush-10', Math.max(progress.bestRush3m, progress.bestRush5m, progress.bestRushSurvival) >= 10);
  add('rush-20', Math.max(progress.bestRush3m, progress.bestRush5m, progress.bestRushSurvival) >= 20);
  add('lesson-1', progress.lessonsCompleted.length >= 1);
  if (opts.totalLessons && opts.totalLessons > 0) {
    add('lesson-all', progress.lessonsCompleted.length >= opts.totalLessons);
  }
  add('endgame-1', progress.endgamesCompleted.length >= 1);
  add('vision-15', progress.visionBest >= 15);

  return Array.from(unlocked);
}
