// Is a share here higher than chance would explain? Shared by the death data (lib/analyze.ts)
// and Florida's full crash records (lib/crashes.ts), so both call things patterns the same way.

/** Below this many crashes nothing is called a pattern: a few crashes can line up by luck. */
export const MIN_CRASHES = 5;

/** At most this share of random groups of crashes should show any pattern at all. */
export const FALSE_ALARM_RATE = 0.05;

/** Beating chance is not enough in a big city, where tiny differences do. A pattern must also be this common. */
export const MIN_SHARE = 0.15;
export const MIN_LIFT = 1.2;

/** Crashes compared with one baseline: `of` of them, each with probability `p`. */
export type Group = { of: number; p: number };

const logFactorial = [0];
function logChoose(n: number, k: number) {
  for (let i = logFactorial.length; i <= n; i++) logFactorial.push(logFactorial[i - 1] + Math.log(i));
  return logFactorial[n] - logFactorial[k] - logFactorial[n - k];
}

/** Probability of exactly 0, 1, 2 ... out of `of`. */
function binomial({ of, p }: Group) {
  const out = new Float64Array(of + 1);
  if (p <= 0) out[0] = 1;
  else if (p >= 1) out[of] = 1;
  else {
    let sum = 0;
    for (let k = 0; k <= of; k++) sum += out[k] = Math.exp(logChoose(of, k) + k * Math.log(p) + (of - k) * Math.log1p(-p));
    // With millions of crashes, rounding in the logs adds up. The probabilities always total 1.
    for (let k = 0; k <= of; k++) out[k] /= sum;
  }
  return out;
}

/**
 * Chance of seeing `count` or more in total. A place can mix urban and rural crashes, which have different
 * baselines, so each group keeps its own probability and the exact distributions are combined.
 */
export function chanceOfAtLeast(count: number, groups: Group[]) {
  if (count <= 0) return 1;
  let all = new Float64Array([1]);
  for (const g of groups) {
    if (!g.of) continue;
    const next = binomial(g);
    if (all.length === 1) {
      all = next;
      continue;
    }
    // Skip counts too unlikely to matter, so a whole state stays fast.
    const from = next.findIndex((x) => x >= 1e-30);
    const to = next.findLastIndex((x) => x >= 1e-30);
    const sum = new Float64Array(all.length + next.length - 1);
    for (let i = 0; i < all.length; i++) {
      if (all[i] < 1e-30) continue;
      for (let j = from; j <= to; j++) sum[i + j] += all[i] * next[j];
    }
    all = sum;
  }
  let tail = 0;
  for (let k = all.length - 1; k >= count; k--) tail += all[k];
  return Math.min(1, tail);
}

/** The share to expect here, given how many of the crashes belong to each group. */
export function expectedShare(groups: Group[]) {
  const of = groups.reduce((a, g) => a + g.of, 0);
  return of ? groups.reduce((a, g) => a + g.of * g.p, 0) / of : 0;
}

/**
 * True when `count` is a real pattern: enough crashes to judge, clearly more common than expected,
 * and unlikely to be luck even though `tested` factors are checked at once.
 */
export function beatsChance(x: { count: number; groups: Group[]; tested: number }) {
  const { count, groups, tested } = x;
  const of = groups.reduce((a, g) => a + g.of, 0);
  const expected = expectedShare(groups);
  if (of < MIN_CRASHES || expected <= 0) return false;
  const share = count / of;
  if (share < MIN_SHARE || share < expected * MIN_LIFT) return false;
  return chanceOfAtLeast(count, groups) < FALSE_ALARM_RATE / tested;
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
