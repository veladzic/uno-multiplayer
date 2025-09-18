export type LeaderboardEntry = {
  name: string;
  wins: number;
};

class ScoreboardService {
  private scores = new Map<string, number>();

  recordWin(name: string): void {
    const trimmed = name.trim();
    if (!trimmed) {
      return;
    }
    const current = this.scores.get(trimmed) ?? 0;
    this.scores.set(trimmed, current + 1);
  }

  list(): LeaderboardEntry[] {
    return Array.from(this.scores.entries())
      .map(([name, wins]) => ({ name, wins }))
      .sort((a, b) => {
        if (b.wins !== a.wins) {
          return b.wins - a.wins;
        }
        return a.name.localeCompare(b.name);
      });
  }
}

export const scoreboardService = new ScoreboardService();
