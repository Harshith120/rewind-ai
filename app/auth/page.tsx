import type { Metadata } from "next";
import AuthForm from "../AuthForm";
import { safeRedirectPath } from "../lib/auth-redirect";

export const metadata: Metadata = {
  title: "Sign in or create an account | Rewind AI",
  description: "Sign in to Rewind AI or create an account.",
};

type AuthSearchParams = {
  next?: string | string[];
  mode?: string | string[];
  error?: string | string[];
};

export default async function AuthPage({ searchParams }: { searchParams: Promise<AuthSearchParams> }) {
  const params = await searchParams;
  const value = (entry?: string | string[]) => Array.isArray(entry) ? entry[0] : entry;
  const initialMode = value(params.mode) === "signup" ? "signup" : "signin";
  return (
    <AuthForm
      nextPath={safeRedirectPath(value(params.next))}
      initialMode={initialMode}
      initialError={value(params.error) === "callback"}
    />
  );
}
