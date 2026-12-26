"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function WaitlistForm() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");

    const form = event.currentTarget;
    const values = new FormData(form);

    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.get("name"),
          email: values.get("email"),
          website: values.get("website"),
          consent: values.get("consent") === "on",
        }),
      });
      const result = await response.json() as { submitted?: boolean; error?: string };
      if (!response.ok) throw new Error(result.error || "We couldn't join the waitlist. Please try again.");
      form.reset();
      setMessage("You're on the list. We'll be in touch when Rewind is ready.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "We couldn't join the waitlist. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="waitlist-section" id="waitlist" aria-labelledby="waitlist-heading">
      <div className="waitlist-copy">
        <p className="eyebrow">A NOTE WHEN WE’RE READY</p>
        <h2 id="waitlist-heading">Come back to what matters.</h2>
        <p>We’re collecting your name and email so we can let you know when Rewind is ready to launch, plus occasional product updates.</p>
      </div>
      <form className="waitlist-form" onSubmit={submit}>
        <label>
          Your name
          <input name="name" type="text" autoComplete="name" maxLength={100} required />
        </label>
        <label>
          Email address
          <input name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>
        <label className="waitlist-honeypot" aria-hidden="true" hidden>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" />
        </label>
        <label className="waitlist-consent">
          <input name="consent" type="checkbox" required />
          <span>I agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>, and want launch and product updates.</span>
        </label>
        <button className="waitlist-submit" type="submit" disabled={busy}>{busy ? "Joining…" : "Join the waitlist"}</button>
        {message && <p className="waitlist-message" role="status">{message}</p>}
        {error && <p className="waitlist-error" role="alert">{error}</p>}
      </form>
    </section>
  );
}
