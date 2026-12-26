import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "../../lib/auth-redirect";
import { serverSupabase } from "../../lib/supabase-server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const nextPath = safeRedirectPath(request.nextUrl.searchParams.get("next"));
  if (!code) {
    const authUrl = new URL("/auth", request.url);
    authUrl.searchParams.set("error", "callback");
    authUrl.searchParams.set("next", nextPath);
    return NextResponse.redirect(authUrl);
  }
  const supabase = await serverSupabase();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const authUrl = new URL("/auth", request.url);
    authUrl.searchParams.set("error", "callback");
    authUrl.searchParams.set("next", nextPath);
    return NextResponse.redirect(authUrl);
  }
  return NextResponse.redirect(new URL(nextPath, request.url));
}
