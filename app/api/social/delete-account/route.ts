import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { serverSupabase } from "../../../lib/supabase-server";
import { validateOrigin } from "../../../lib/social-request";

export async function POST(request: NextRequest) {
  try {
    const invalid = validateOrigin(request);
    if (invalid) return invalid;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;
    if (!url || !secretKey) return NextResponse.json({ error: "Account deletion is not configured. Contact the administrator." }, { status: 503 });

    const supabase = await serverSupabase();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const signedInAt = Date.parse(user.last_sign_in_at ?? "");
    if (!Number.isFinite(signedInAt) || signedInAt > Date.now() || Date.now() - signedInAt > 15 * 60 * 1000) {
      return NextResponse.json({ error: "Sign out and sign in again before deleting your account." }, { status: 403 });
    }

    const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error: beginError } = await admin.rpc("begin_account_deletion", { target: user.id });
    if (beginError?.message === "Circle owner must resolve owned circles before account deletion") {
      return NextResponse.json({ error: "You own a circle. Contact the administrator to resolve it before deleting your account." }, { status: 409 });
    }
    if (beginError) throw beginError;

    for (let batch = 0; batch < 10; batch++) {
      const { data: media, error: listError } = await admin.rpc("account_deletion_media", { target: user.id });
      if (listError) throw listError;
      if (!media || !Array.isArray(media)) throw new Error("Could not list account media.");
      if (media.length === 0) {
        const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
        if (deleteError) throw deleteError;
        return NextResponse.json({ complete: true });
      }
      const byBucket = new Map<string, string[]>();
      for (const item of media as { bucket_id: string; name: string }[]) {
        if (item.bucket_id !== "circle-media" && item.bucket_id !== "private-memories") {
          throw new Error("Account deletion returned an unexpected storage bucket.");
        }
        byBucket.set(item.bucket_id, [...(byBucket.get(item.bucket_id) ?? []), item.name]);
      }
      for (const [bucket, paths] of byBucket) {
        const { error: removeError } = await admin.storage.from(bucket).remove(paths);
        if (removeError) throw removeError;
      }
    }
    return NextResponse.json({ complete: false });
  } catch {
    console.error("Account deletion failed.");
    return NextResponse.json({ error: "Account deletion did not finish. Sign in again and retry, or contact the administrator." }, { status: 500 });
  }
}
