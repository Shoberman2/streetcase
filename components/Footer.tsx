import Link from "next/link";
import { LogoMark } from "./Logo";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-cols">
        <div>
          <h4>Product</h4>
          <Link href="/map">Map</Link>
          <Link href="/spots">Deadliest spots</Link>
          <Link href="/how-it-works">How it works</Link>
        </div>
        <div>
          <h4>Data</h4>
          <Link href="/methodology">How we count</Link>
          <Link href="/developers">For developers</Link>
          <a href="https://www.nhtsa.gov/research-data/fatality-analysis-reporting-system-fars" rel="noopener">NHTSA FARS</a>
        </div>
        <div>
          <h4>Project</h4>
          <Link href="/about">About</Link>
          <Link href="/about#contact">Contact</Link>
        </div>
        <div>
          <h4>Legal</h4>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </div>
      </div>
      <div className="footer-base">
        <LogoMark size={20} />
        <span>© {2026} StreetCase</span>
      </div>
    </footer>
  );
}
