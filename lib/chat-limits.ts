// Limits for the assistant, kept apart from the route so they can be tested.
// The hard stop on money is the daily AI Gateway budget on the Vercel project, which every server shares.
// These keep one visitor or one oversized request from using it up.
import type { UIMessage } from "ai";

export const MAX_BODY_BYTES = 256_000;
/** Longest question, counting every text part of the message. The compose box stops at 1,500. */
export const MAX_QUESTION_CHARS = 2_000;
/** The model sees at most this many recent messages, and at most this much of them. */
export const MAX_MESSAGES = 12;
export const MAX_HISTORY_CHARS = 60_000;
export const MAX_PARTS = 60;

/** Read a request body, giving up as soon as it passes the limit. Returns null when it is too big. */
export async function readLimited(req: Request, max = MAX_BODY_BYTES): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}

export type Checked = { ok: true; messages: UIMessage[]; search: string } | { ok: false; status: number; message: string };

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isText = (p: Record<string, unknown>) => p.type === "text" && typeof p.text === "string";
// Files, images and custom data never come from our own chat box, so they are dropped.
const isAssistantPart = (p: Record<string, unknown>) =>
  isText(p) || (p.type === "reasoning" && typeof p.text === "string") || p.type === "step-start" || (typeof p.type === "string" && p.type.startsWith("tool-"));

/** Turn whatever was posted into a short, bounded conversation that ends with the visitor's question. */
export function checkChat(raw: string): Checked {
  const bad = (message: string, status = 400): Checked => ({ ok: false, status, message });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return bad("The question could not be read.");
  }
  if (!isObject(body) || !Array.isArray(body.messages)) return bad("The question could not be read.");

  const messages: UIMessage[] = [];
  for (const m of body.messages.slice(-MAX_MESSAGES)) {
    // Only the visitor and the assistant speak here. A posted "system" message would override the rules.
    if (!isObject(m) || !Array.isArray(m.parts) || (m.role !== "user" && m.role !== "assistant")) continue;
    if (m.parts.length > MAX_PARTS) return bad("Message too long.", 413);
    const keep = m.role === "user" ? isText : isAssistantPart;
    const parts = m.parts.filter((p) => isObject(p) && keep(p)) as UIMessage["parts"];
    if (!parts.length) continue;
    if (m.role === "user") {
      const chars = parts.reduce((a, p) => a + (p.type === "text" ? p.text.length : 0), 0);
      if (chars > MAX_QUESTION_CHARS) return bad("Message too long.", 413);
    }
    messages.push({ id: String(m.id ?? messages.length), role: m.role, parts });
  }
  if (messages.at(-1)?.role !== "user") return bad("Ask a question first.");

  // Drop the oldest messages until the rest fits. The question itself always does.
  const sizes = messages.map((m) => JSON.stringify(m).length);
  let total = sizes.reduce((a, n) => a + n, 0);
  let from = 0;
  while (total > MAX_HISTORY_CHARS && from < messages.length - 1) total -= sizes[from++];
  // Start on a question, so no answer is left without one.
  while (messages[from].role !== "user") from++;

  return { ok: true, messages: messages.slice(from), search: typeof body.search === "string" ? body.search.slice(0, 300) : "" };
}

/** One visitor. IPv6 connections can switch addresses freely inside a /64, so those count as one. */
export function visitorKey(forwardedFor: string | null) {
  const ip = forwardedFor?.split(",")[0]?.trim() || "unknown";
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  if (tail === undefined) return left.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
  const right = tail ? tail.split(":") : [];
  const full = [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
}

/**
 * Sliding-window limiter for one server. `perVisitor` questions each, `total` for everyone together.
 * Refused questions don't count, and a flood of new visitors only ever pushes out the ones idle longest.
 */
export function createLimiter({ perVisitor = 20, total = 300, windowMs = 10 * 60 * 1000, maxVisitors = 5000 } = {}) {
  const visitors = new Map<string, number[]>();
  let all: number[] = [];
  return {
    allow(key: string, now = Date.now()) {
      const since = now - windowMs;
      all = all.filter((t) => t > since);
      const mine = (visitors.get(key) ?? []).filter((t) => t > since);
      if (mine.length >= perVisitor || all.length >= total) return false;
      mine.push(now);
      all.push(now);
      // Re-inserting keeps the map ordered from idle longest to most recent.
      visitors.delete(key);
      visitors.set(key, mine);
      while (visitors.size > maxVisitors) visitors.delete(visitors.keys().next().value!);
      return true;
    },
    size: () => visitors.size,
  };
}

/** The AI Gateway answers 402 once the project's daily budget or credit is used up. */
export function isOutOfBudget(error: unknown): boolean {
  if (!isObject(error)) return false;
  return error.statusCode === 402 || (error.lastError !== undefined && isOutOfBudget(error.lastError));
}
export const OUT_OF_BUDGET = "daily-limit-reached";
