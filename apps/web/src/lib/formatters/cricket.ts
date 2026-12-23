export function formatOvers(legalBalls: number): string {
  const overs = Math.floor(legalBalls / 6);
  const balls = legalBalls % 6;
  return `${overs}.${balls}`;
}

export function formatRunRate(runs: number, legalBalls: number): string {
  if (legalBalls <= 0) return "0.00";
  return ((runs * 6) / legalBalls).toFixed(2);
}

export function formatStrikeRate(runs: number, balls: number): string {
  if (balls <= 0) return "0.0";
  return ((runs / balls) * 100).toFixed(1);
}

export function formatEconomy(runs: number, legalBalls: number): string {
  if (legalBalls <= 0) return "0.00";
  return ((runs * 6) / legalBalls).toFixed(2);
}

export function formatShortTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
