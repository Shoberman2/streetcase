"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoMark } from "./Logo";

const LINKS = [
  { href: "/map", label: "Map" },
  { href: "/spots", label: "Deadliest spots" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/developers", label: "For developers" },
];

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);
  return (
    <nav className="nav" aria-label="Main">
      <Link href="/" className="wordmark" aria-label="StreetCase home">
        <LogoMark size={26} />
        StreetCase
      </Link>
      <div className="nav-links">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}>
            {l.label}
          </Link>
        ))}
      </div>
      <div className="nav-cta">
        <Link href="/map?find=1" className="btn btn-primary btn-small">Find my street</Link>
        <button className="menu-btn" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
      </div>
      {open && (
        <div className="sheet" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="sheet-top">
            <Link href="/" className="wordmark" onClick={() => setOpen(false)}>
              <LogoMark size={26} />
              StreetCase
            </Link>
            <button className="menu-btn" style={{ display: "inline-flex" }} aria-label="Close menu" onClick={() => setOpen(false)}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
          <div className="sheet-links">
            <Link href="/" onClick={() => setOpen(false)}>Home</Link>
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}</Link>
            ))}
            <Link href="/about" onClick={() => setOpen(false)}>About</Link>
          </div>
          <Link href="/map?find=1" className="btn btn-primary" onClick={() => setOpen(false)}>Find my street</Link>
        </div>
      )}
    </nav>
  );
}
