import nodemailer from "nodemailer";
import { NextResponse, type NextRequest } from "next/server";
import { serverSupabase } from "../../../lib/supabase-server";
import { appOrigin, validateOrigin } from "../../../lib/social-request";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: NextRequest) {
  try {
    const invalid = validateOrigin(request);
    if (invalid) return invalid;
    const { circleId, email } = await request.json();
    if (typeof circleId !== "string" || !uuid.test(circleId) || typeof email !== "string" || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASSWORD;
    const from = process.env.SMTP_FROM;
    if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !pass || !from) {
      return NextResponse.json({ error: "Invitation email is not configured. Contact the administrator." }, { status: 503 });
    }
    const supabase = await serverSupabase();
    const { data: { user: account }, error: authError } = await supabase.auth.getUser();
    if (authError || !account) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const { data: circle, error: circleError } = await supabase.from("memory_circles").select("id,name,owner_id").eq("id", circleId).maybeSingle();
    if (circleError || !circle || circle.owner_id !== account.id) return NextResponse.json({ error: "Only the circle owner can invite people." }, { status: 403 });
    const { data: reserved, error: rateError } = await supabase.rpc("reserve_circle_invitation");
    if (rateError) throw rateError;
    if (!reserved) return NextResponse.json({ error: "Invitation limit reached. Try again later." }, { status: 429 });
    const recipient = email.trim().toLowerCase();
    const { data: invite, error } = await supabase.from("circle_invitations").insert({ circle_id: circleId, email: recipient, invited_by: account.id }).select("id").single();
    if (error) throw error;
    try {
      const transport = nodemailer.createTransport({ host, port, secure: port === 465, requireTLS: port !== 465, auth: { user, pass }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000 });
      await transport.sendMail({
        from,
        to: recipient,
        subject: "You're invited to a Rewind memory circle",
        text: `You've been invited to join "${circle.name}" on Rewind. Sign in with this email address to review the invitation: ${appOrigin()}/social\n\nThe invitation expires in seven days.`,
      });
    } catch {
      console.error("Invitation email delivery failed.");
      const { error: revokeError } = await supabase.from("circle_invitations").delete().eq("id", invite.id);
      if (revokeError) console.error("Failed to revoke undelivered invitation.");
      return NextResponse.json({ error: revokeError ? "Email delivery failed and the invitation could not be revoked. Contact the administrator." : "Invitation email could not be sent. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ sent: true });
  } catch {
    console.error("Invitation request failed.");
    return NextResponse.json({ error: "Could not send the invitation. Check service configuration and try again." }, { status: 500 });
  }
}
