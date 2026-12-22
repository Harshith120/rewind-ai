import { NextResponse, type NextRequest } from "next/server";

export function appOrigin(): string {
  const value = process.env.APP_URL;
  if (!value) throw new Error("APP_URL is not configured.");
  const url = new URL(value);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
    throw new Error("APP_URL must use HTTPS outside localhost.");
  }
  if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new Error("APP_URL must be an origin without a path.");
  }
  return url.origin;
}

export function validateOrigin(request: NextRequest) {
  if (request.headers.get("origin") !== appOrigin()) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  return null;
}
