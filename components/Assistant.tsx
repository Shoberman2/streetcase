"use client";
import "./assistant.css";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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

// Tiny, safe markdown: paragraphs, "- " lists, **bold** and [links](/internal or https).
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/g;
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
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Markdown({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-*] /.test(l))) {
          return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*] /, ""), `${i}-${j}`)}</li>)}</ul>;
        }
        if (lines.every((l) => /^\s*\d+\. /.test(l))) {
          return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*\d+\. /, ""), `${i}-${j}`)}</li>)}</ul>;
        }
        return <p key={i}>{lines.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l.replace(/^#+\s*/, ""), `${i}-${j}`)}</Fragment>)}</p>;
      })}
    </>
  );
}

export function Assistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const path = usePathname();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat", body: () => ({ search: typeof window !== "undefined" ? window.location.search.slice(1) : "" }) }),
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

  const onSpot = path === "/map" && typeof window !== "undefined" && /spot=|street=|at=/.test(window.location.search);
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
          {error && <p className="as-error">{/429|Too many/.test(String(error.message)) ? "That's a lot of questions. Try again in a few minutes." : "Something went wrong. Try asking again."}</p>}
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
