import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "./Footer";

export function PageShell({ title, intro, children, cta = true }: { title: string; intro?: ReactNode; children: ReactNode; cta?: boolean }) {
  return (
    <main>
      <header className="page-head read">
        <h1 style={{ fontSize: "clamp(40px, 6vw, 80px)" }}>{title}</h1>
        {intro && <p>{intro}</p>}
      </header>
      <div className="read prose" style={{ paddingBottom: "clamp(72px, 9vw, 128px)" }}>{children}</div>
      {cta && (
        <section className="cta-band">
          <h2>Start With Your Street</h2>
          <p>Every city and county in the country is on the map.</p>
          <Link href="/map?find=1" className="btn btn-primary">Find my street</Link>
        </section>
      )}
      <Footer />
    </main>
  );
}
