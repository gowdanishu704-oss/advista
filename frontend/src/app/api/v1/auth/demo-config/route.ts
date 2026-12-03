import { NextResponse } from "next/server";

export async function GET() {
  const isProduction = process.env.NODE_ENV === "production";
  const allowDemo = process.env.ENABLE_DEMO_ACCOUNT === "true" || !isProduction;

  if (!allowDemo) {
    return NextResponse.json({ enabled: false });
  }

  return NextResponse.json({
    enabled: true,
    email: "demo@advista.com",
    password: process.env.DEMO_ACCOUNT_PASSWORD || "Advista@Demo2026!",
    displayName: "Demo Client",
    businessName: "ADVISTA Demo Business",
    role: "Client",
  });
}
