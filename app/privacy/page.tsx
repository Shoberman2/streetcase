import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = { title: "Privacy · StreetCase", description: "What StreetCase collects and what it doesn't." };

export default function Privacy() {
  return (
    <PageShell title="Privacy" intro="Short version: no accounts, no ads, no selling data." cta={false}>
      <p className="muted">Last updated December 7, 2026. This policy is a plain-language draft pending legal review.</p>
      <h2>What We Collect</h2>
      <ul>
        <li><strong>Usage counts.</strong> We use Vercel Web Analytics, which counts page views and a few actions (like making a brief) without cookies and without identifying you.</li>
        <li><strong>Assistant questions.</strong> When you ask the assistant a question, your question and the page you are on are sent to our server and to an AI model provider through Vercel AI Gateway to write the answer. We don&apos;t store conversations.</li>
        <li><strong>Your location, only if you ask.</strong> Use my location reads your position in your browser to move the map. It becomes part of the page address, so it is shared if you share that link or ask the assistant while viewing it.</li>
      </ul>
      <h2>What We Don&apos;t Collect</h2>
      <p>No accounts, no names, no email addresses, no tracking cookies and no ad networks. Text you type into a brief stays in your browser.</p>
      <h2>The Crash Data</h2>
      <p>FARS is public federal data. It does not include the names of people killed or involved, and neither does StreetCase.</p>
      <h2>Questions</h2>
      <p>Open an issue on <a href="https://github.com/Shoberman2/streetcase/issues">GitHub</a>.</p>
    </PageShell>
  );
}
