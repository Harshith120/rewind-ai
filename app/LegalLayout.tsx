import Link from "next/link";
import { ReactNode } from "react";

export default function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="legal-shell">
      <header className="legal-header">
        <Link className="brand-name legal-brand" href="/">Rewind <span>AI</span></Link>
        <nav aria-label="Legal navigation">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/">Back to Rewind</Link>
        </nav>
      </header>
      <article className="legal-content">
        <p className="eyebrow">REWIND AI · POLICIES</p>
        <h1>{title}</h1>
        <p className="legal-updated">Last updated December 26, 2026</p>
        {children}
        <p className="legal-contact">Questions? Contact <a href="mailto:info.rewindai@gmail.com">info.rewindai@gmail.com</a>.</p>
      </article>
    </main>
  );
}
