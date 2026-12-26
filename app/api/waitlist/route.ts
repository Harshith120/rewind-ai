import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { validateOrigin } from "../../lib/social-request";

type WaitlistRequest = {
  name?: unknown;
  email?: unknown;
  website?: unknown;
  consent?: unknown;
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const controlCharacters = /[\u0000-\u001f\u007f]/;

export async function POST(request: NextRequest) {
  if (Number(request.headers.get("content-length")) > 10_000) {
    return NextResponse.json({ error: "This submission is too large." }, { status: 413 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!process.env.APP_URL || !url || !secretKey) {
    return NextResponse.json({ error: "The waitlist is not configured yet. Please try again later." }, { status: 503 });
  }

  try {
    const invalid = validateOrigin(request);
    if (invalid) return invalid;

    let payload: WaitlistRequest;
    try {
      payload = await request.json() as WaitlistRequest;
    } catch {
      return NextResponse.json({ error: "Please submit the form again." }, { status: 400 });
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return NextResponse.json({ error: "Please submit the form again." }, { status: 400 });
    }
    if (typeof payload.website === "string" && payload.website.trim()) {
      return NextResponse.json({ submitted: true });
    }
    if (payload.consent !== true) {
      return NextResponse.json({ error: "Please agree to the Terms and Privacy Policy." }, { status: 400 });
    }

    const name = typeof payload.name === "string" ? payload.name.trim() : "";
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!name || name.length > 100 || controlCharacters.test(name) || email.length > 254 || !emailPattern.test(email)) {
      return NextResponse.json({ error: "Enter a name and a valid email address." }, { status: 400 });
    }

    const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await admin.from("waitlist_signups").upsert(
      { name, email },
      { onConflict: "email", ignoreDuplicates: true },
    );
    if (error) throw error;

    return NextResponse.json({ submitted: true });
  } catch {
    console.error("Waitlist submission failed.");
    return NextResponse.json({ error: "We couldn't join the waitlist. Please try again later." }, { status: 500 });
  }
}
