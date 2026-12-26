"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { browserSupabase } from "./lib/supabase-browser";

type AuthMode = "signin" | "signup" | "recover" | "reset";

export default function AuthForm({
  nextPath,
  initialMode = "signin",
  initialError = false,
}: {
  nextPath: string;
  initialMode?: AuthMode;
  initialError?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError ? "That sign-in link is invalid or expired. Please try again." : "");
  const [notice, setNotice] = useState("");

  const changeMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setPassword("");
    setError("");
    setNotice("");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const supabase = browserSupabase();
      if (mode === "recover") {
        const redirectTo = new URL("/auth/callback", window.location.origin);
        redirectTo.searchParams.set("next", "/auth/reset");
        const { error: recoveryError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: redirectTo.toString() });
        if (recoveryError) throw recoveryError;
        setNotice("If an account exists for that email, a password reset link is on its way.");
      } else if (mode === "reset") {
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        router.replace(nextPath);
        router.refresh();
      } else if (mode === "signup") {
        const redirectTo = new URL("/auth/callback", window.location.origin);
        redirectTo.searchParams.set("next", nextPath);
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: redirectTo.toString() },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          router.replace(nextPath);
          router.refresh();
        } else {
          setNotice("Check your email to confirm your account, then return here to sign in.");
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (signInError) throw signInError;
        router.replace(nextPath);
        router.refresh();
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Authentication could not be completed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const heading = mode === "signup" ? "Create your account" : mode === "recover" ? "Recover your account" : mode === "reset" ? "Choose a new password" : "Welcome back";

  return (
    <main className="auth-shell">
      <header className="auth-header">
        <Link className="brand-name auth-brand" href="/">Rewind <span>AI</span></Link>
        <Link href="/">Back to Rewind</Link>
      </header>
      <section className="auth-panel" aria-labelledby="auth-heading">
        <p className="eyebrow">YOUR STORY, WHEN YOU’RE READY</p>
        <h1 id="auth-heading">{heading}</h1>
        <p className="auth-description">Sign in to explore and keep your Rewind memories together.</p>
        {mode !== "reset" && mode !== "recover" && (
          <div className="auth-tabs" role="tablist" aria-label="Account options">
            <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "active" : ""} onClick={() => changeMode("signin")}>Sign in</button>
            <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "active" : ""} onClick={() => changeMode("signup")}>Create account</button>
          </div>
        )}
        {error && <p className="auth-error" role="alert">{error}</p>}
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        <form className="auth-form" onSubmit={submit}>
          {mode !== "reset" && (
            <label>
              Email address
              <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </label>
          )}
          {(mode === "signin" || mode === "signup" || mode === "reset") && (
            <label>
              {mode === "reset" ? "New password" : "Password"}
              <input
                type="password"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
          )}
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "recover" ? "Send recovery email" : mode === "reset" ? "Update password" : "Sign in"}
          </button>
        </form>
        {mode === "signin" && <button className="auth-text-button" type="button" onClick={() => changeMode("recover")}>Forgot your password?</button>}
        {(mode === "recover" || mode === "reset") && <button className="auth-text-button" type="button" onClick={() => changeMode("signin")}>Back to sign in</button>}
        <p className="auth-legal">By continuing, you agree to our <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
      </section>
    </main>
  );
}
