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

/**
 * The latest messages that fit, starting on a question so no answer is left without one. The chat box sends
 * only these and the server applies the same rule, so a long chat is shortened, never refused.
 */
export function recentMessages<T extends { role: string }>(messages: T[]): T[] {
  const last = messages.slice(-MAX_MESSAGES);
  const sizes = last.map((m) => JSON.stringify(m).length);
  let total = sizes.reduce((a, n) => a + n, 0);
  let from = 0;
  while (total > MAX_HISTORY_CHARS && from < last.length - 1) total -= sizes[from++];
  while (from < last.length - 1 && last[from].role !== "user") from++;
  return last.slice(from);
}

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
  const recent = body.messages.slice(-MAX_MESSAGES);
  for (const [i, m] of recent.entries()) {
    const isQuestion = i === recent.length - 1;
    // Only the visitor and the assistant speak here. A posted "system" message would override the rules.
    if (!isObject(m) || !Array.isArray(m.parts) || (m.role !== "user" && m.role !== "assistant")) {
      if (isQuestion) return bad("Ask a question first.");
      continue;
    }
    // Something too long earlier in the chat is left out. Only the new question can be refused.
    if (m.parts.length > MAX_PARTS) {
      if (isQuestion) return bad("Message too long.", 413);
      continue;
    }
    const known = m.parts.filter(isObject);
    // A question is rebuilt from its text alone, so nothing else can ride along with it.
    const parts = (m.role === "user" ? known.filter(isText).map((p) => ({ type: "text", text: p.text })) : known.filter(isAssistantPart)) as UIMessage["parts"];
    const text = parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    if (isQuestion && (m.role !== "user" || !text.trim())) return bad("Ask a question first.");
    if (!parts.length) continue;
    if (m.role === "user" && text.length > MAX_QUESTION_CHARS) {
      if (isQuestion) return bad("Message too long.", 413);
      continue;
    }
    messages.push({ id: typeof m.id === "string" ? m.id.slice(0, 100) : String(i), role: m.role, parts });
  }
  if (!messages.length) return bad("Ask a question first.");

  let short: UIMessage[];
  try {
    short = recentMessages(messages);
  } catch {
    return bad("The question could not be read."); // nested too deeply to measure
  }
  return { ok: true, messages: short, search: typeof body.search === "string" ? body.search.slice(0, 300) : "" };
}

/** One visitor. IPv6 connections can switch addresses freely inside a /64, so those count as one. */
export function visitorKey(forwardedFor: string | null) {
  const ip = forwardedFor?.split(",")[0]?.trim().slice(0, 100) || "unknown";
  if (!ip.includes(":")) return ip;
  let host: string;
  try {
    // The URL parser writes every spelling of an IPv6 address the same way.
    host = new URL(`http://[${ip}]`).hostname.slice(1, -1);
  } catch {
    return ip;
  }
  const [head, tail] = host.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const full = [...left, ...Array(8 - left.length - right.length).fill("0"), ...right];
  // An IPv4 address written as IPv6 (::ffff:203.0.113.7) is that IPv4 visitor.
  if (full.slice(0, 5).every((x) => x === "0") && full[5] === "ffff") {
    return full.slice(6).flatMap((x) => [parseInt(x, 16) >> 8, parseInt(x, 16) & 255]).join(".");
  }
  return full.slice(0, 4).join(":");
}

/**
 * Sliding-window limiter for one server. `perVisitor` questions each, `total` for everyone together.
 * Refused questions don't count. `total` is far below `maxVisitors`, so a flood of new addresses
 * runs into the shared limit before it can push anyone's history out.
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

export const OUT_OF_BUDGET = "daily-limit-reached";

/** What the chat box is told when the model can't answer. The details stay in the server log. */
export function errorForVisitor(error: unknown): string {
  const status = isObject(error) ? (error.statusCode ?? (isObject(error.lastError) ? error.lastError.statusCode : undefined)) : undefined;
  // The AI Gateway answers 402 once the project's daily budget or credit is used up, and 429 when it is busy.
  if (status === 402) return OUT_OF_BUDGET;
  if (status === 429) return "Too many questions right now.";
  return "An error occurred.";
}
