import { NextResponse, type NextRequest } from "next/server";
import { serverSupabase } from "../../lib/supabase-server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/social?auth_error=1", request.url));
  const supabase = await serverSupabase();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(error ? "/social?auth_error=1" : "/social", request.url));
}
