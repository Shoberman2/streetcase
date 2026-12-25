"use client";
import "./assistant.css";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { OUT_OF_BUDGET, recentMessages } from "@/lib/chat-limits";
import { track } from "@/lib/track";
import { LogoMark } from "./Logo";

const TOOL_LABEL: Record<string, string> = {
  findPlaces: "Finding the place",
  placeReport: "Reading the crash records",
  spotReport: "Reading every crash at this spot",
  streetReport: "Reading every crash on this street",
  areaReport: "Checking crashes nearby",
  stateReport: "Reading the state totals",
  nationalOverview: "Reading the national totals",
};

// House style the model sometimes misses: no em dashes, year ranges in words.
// A dash after a short lead-in ("Lighting — up to 42%...") reads best as a colon.
const tidy = (t: string) =>
  t
    .replace(/^([^\u2014]{1,60}?)\s*\u2014\s*/, "$1: ")
    .replace(/\s*\u2014\s*/g, ", ").replace(/(\d{4})\s*[\u2013-]\s*(\d{4})/g, "$1 to $2").replace(/\u2013/g, "-");

// Tiny, safe markdown: paragraphs, "- " lists, **bold**, [links](/internal or https)
// and bare /map? or /brief? paths, which become links.
function inline(raw: string, key: string): ReactNode[] {
  const text = tidy(raw);
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)|\*\*([^*]+)\*\*|\[?(\/(?:brief|map)\?[^\s\])]+)\]?/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) {
      const href = m[2];
      if (href.startsWith("/")) out.push(<Link key={`${key}-${n++}`} href={href}>{m[1]}</Link>);
      else if (/^https:\/\//.test(href)) out.push(<a key={`${key}-${n++}`} href={href} target="_blank" rel="noopener noreferrer">{m[1]}</a>);
      else out.push(m[1]);
    } else if (m[3]) out.push(<strong key={`${key}-${n++}`}>{m[3]}</strong>);
    else if (m[4]) {
      const path = m[4].replace(/[.,;:]+$/, "");
      out.push(<Link key={`${key}-${n++}`} href={path}>{path.startsWith("/brief") ? "the brief" : "the map"}</Link>);
      if (path.length < m[4].length) out.push(m[4].slice(path.length));
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function errorText(message: string) {
  if (message.includes(OUT_OF_BUDGET)) return "The assistant has answered all it can today. It's back tomorrow, and the map and briefs still work.";
  if (/429|Too many/.test(message)) return "That's a lot of questions. Try again in a few minutes.";
  if (/too long/i.test(message)) return "That question is too long. Try a shorter one.";
  return "Something went wrong. Try asking again.";
}

const LIST_ITEM = /^\s*(?:[-*]|\d+\.) /;

function Markdown({ text }: { text: string }) {
  // Split into runs of list lines and runs of other lines, so a list right under a sentence still renders as a list.
  const runs: { list: boolean; lines: string[] }[] = [];
  for (const line of text.trim().split("\n")) {
    if (!line.trim()) { runs.push({ list: false, lines: [] }); continue; }
    const list = LIST_ITEM.test(line);
    const last = runs[runs.length - 1];
    if (last && last.list === list && last.lines.length) last.lines.push(line);
    else runs.push({ list, lines: [line] });
  }
  return (
    <>
      {runs.filter((r) => r.lines.length).map((r, i) =>
        r.list ? (
          <ul key={i}>{r.lines.map((l, j) => <li key={j}>{inline(l.replace(LIST_ITEM, ""), `${i}-${j}`)}</li>)}</ul>
        ) : (
          <p key={i}>{r.lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l.replace(/^#+\s*/, ""), `${i}-${j}`)}</Fragment>)}</p>
        ),
      )}
    </>
  );
}

const noUpdates = () => () => {};

export function Assistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const path = usePathname();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/chat",
        body: () => ({ search: typeof window !== "undefined" ? window.location.search.slice(1) : "" }),
        // The assistant only reads the latest messages, so a long chat doesn't resend all of it.
        prepareSendMessagesRequest: ({ id, messages, body, trigger, messageId }) => ({ body: { ...body, id, trigger, messageId, messages: recentMessages(messages) } }),
      }),
    [],
  );
  const { messages, sendMessage, status, error, stop } = useChat({ transport });
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    const onAsk = (e: Event) => {
      const text = (e as CustomEvent<{ text?: string }>).detail?.text;
      setOpen(true);
      if (text) {
        sendMessage({ text });
        track("assistant_ask", { from: "button" });
      }
    };
    window.addEventListener("sc:ask", onAsk);
    return () => window.removeEventListener("sc:ask", onAsk);
  }, [sendMessage]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    setTimeout(() => inputRef.current?.focus(), 60);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  // The server does not know the address, so the first draw goes without it. Reading window directly here made the
  // server's text and the browser's differ (React error 418).
  const search = useSyncExternalStore(noUpdates, () => window.location.search, () => "");
  const onSpot = path === "/map" && /spot=|street=|at=/.test(search);
  const starters = onSpot
    ? ["What would make this spot safer?", "Who do I contact about this road?", "Is this worse than other places?"]
    : ["What's the deadliest street in my city?", "Which states lost the most people walking?", "How do I get my city to fix a street?"];

  function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    sendMessage({ text: t });
    setInput("");
    track("assistant_ask", { from: "typed" });
  }

  return (
    <>
      <button className="assistant-face" aria-label={open ? "Close the StreetCase assistant" : "Ask the StreetCase assistant"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <LogoMark size={56} />
      </button>
      <div className={`assistant-panel ${open ? "open" : ""}`} role="dialog" aria-label="StreetCase assistant" aria-hidden={!open}>
        <div className="as-head">
          <span className="as-name"><LogoMark size={22} /> StreetCase</span>
          <button className="as-close" aria-label="Close" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <div className="as-list" ref={listRef}>
          {messages.length === 0 && (
            <div className="as-empty">
              <p>Ask about any street, city or state. Every number comes from federal crash records.</p>
              <div className="as-starters">
                {starters.map((s) => (
                  <button key={s} className="text-btn" onClick={() => send(s)} tabIndex={open ? 0 : -1}>{s}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={`as-msg ${m.role}`}>
              {m.role === "user" ? (
                m.parts.map((p, i) => (p.type === "text" ? <p key={i}>{p.text}</p> : null))
              ) : (
                <>
                  {m.parts.some((p) => p.type.startsWith("tool-")) && (
                    <ul className="steps as-steps">
                      {m.parts
                        .filter((p) => p.type.startsWith("tool-"))
                        .map((p, i) => {
                          const name = p.type.slice(5);
                          const done = "state" in p && (p.state === "output-available" || p.state === "output-error");
                          return (
                            <li key={i} className={done ? "done" : "active"}>
                              <span className="tick">{done && <svg width="10" height="10" viewBox="0 0 12 12"><path d="M2 6.5l2.5 2.5L10 3.5" stroke="#fff" strokeWidth="2" fill="none" /></svg>}</span>
                              {TOOL_LABEL[name] ?? "Looking it up"}
                            </li>
                          );
                        })}
                    </ul>
                  )}
                  {m.parts.map((p, i) => (p.type === "text" && p.text ? <div key={i} className="as-text"><Markdown text={p.text} /></div> : null))}
                </>
              )}
            </div>
          ))}
          {status === "submitted" && (
            <ul className="steps as-steps"><li className="active"><span className="tick" />Thinking</li></ul>
          )}
          {error && <p className="as-error">{errorText(String(error.message))}</p>}
        </div>
        <form
          className="as-compose"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <label htmlFor="as-input" className="sr-only">Your question</label>
          <textarea
            id="as-input"
            ref={inputRef}
            rows={1}
            value={input}
            placeholder="Ask about a street or city"
            maxLength={1500}
            tabIndex={open ? 0 : -1}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          {busy ? (
            <button type="button" className="btn btn-ghost" onClick={() => stop()} tabIndex={open ? 0 : -1}>Stop</button>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={!input.trim()} tabIndex={open ? 0 : -1}>Send</button>
          )}
        </form>
      </div>
    </>
  );
}
