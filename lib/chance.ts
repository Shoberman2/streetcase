// Is a share here higher than chance would explain? Shared by the death data (lib/analyze.ts)
// and Florida's full crash records (lib/crashes.ts), so both call things patterns the same way.

/** Below this many crashes nothing is called a pattern: a few crashes can line up by luck. */
export const MIN_CRASHES = 5;

/** At most this share of random groups of crashes should show any pattern at all. */
export const FALSE_ALARM_RATE = 0.05;

/** Beating chance is not enough in a big city, where tiny differences do. A pattern must also be this common. */
export const MIN_SHARE = 0.15;
export const MIN_LIFT = 1.2;

/** Chance of seeing `count` or more out of `of` when each one has probability `p` (exact binomial upper tail). */
export function chanceOfAtLeast(count: number, of: number, p: number) {
  if (count <= 0 || p >= 1) return 1;
  if (count > of || p <= 0) return 0;
  // Start at the probability of exactly `count`, in logs so large groups don't underflow early.
  let log = count * Math.log(p) + (of - count) * Math.log1p(-p);
  for (let i = 1; i <= Math.min(count, of - count); i++) log += Math.log(of - i + 1) - Math.log(i);
  let term = Math.exp(log);
  let sum = term;
  // Each next term is the last one times a simple ratio. Below the mean the terms grow first, so run to the end.
  for (let k = count; k < of; k++) {
    term *= ((of - k) / (k + 1)) * (p / (1 - p));
    sum += term;
    if (k > of * p && term < sum * 1e-15) break;
  }
  return Math.min(1, sum);
}

/**
 * True when `count` of `of` crashes is a real pattern: enough crashes to judge, clearly more common than
 * the baseline share, and unlikely to be luck even though `tested` factors are checked at once.
 */
export function beatsChance(x: { count: number; of: number; baseline: number; tested: number }) {
  const { count, of, baseline, tested } = x;
  if (of < MIN_CRASHES || baseline <= 0) return false;
  const share = count / of;
  if (share < MIN_SHARE || share < baseline * MIN_LIFT) return false;
  return chanceOfAtLeast(count, of, baseline) < FALSE_ALARM_RATE / tested;
}

/** With fewer crashes than this and no pattern, say why: the group is too small to judge. */
export const FEW_CRASHES = 15;

export const tooFewToTell = (s: { crashes: number; patterns: unknown[] }) => s.patterns.length === 0 && s.crashes < FEW_CRASHES;

export const fewNote = (crashes: number) => (crashes === 1 ? "One crash can't show a pattern." : `${crashes} crashes are too few to tell a pattern from chance.`);

/** True of at least half of a small group, and no rarer than usual. Shown as a plain count, not a pattern. */
export const isCommonHere = (p: { count: number; share: number; usShare: number }) => p.count >= 2 && p.share >= 0.5 && p.share >= p.usShare;

/** "After dark" and "dark with no street lights" say the same thing twice. Keep the more useful one. */
export function dropRepeatedDark(list: { id: string; count: number }[]) {
  const unlit = list.find((p) => p.id === "darkUnlit");
  const dark = list.find((p) => p.id === "dark");
  if (unlit && dark) list.splice(list.indexOf(unlit.count >= dark.count * 0.6 ? dark : unlit), 1);
}
