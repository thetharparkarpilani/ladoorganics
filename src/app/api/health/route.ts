import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  // Public uptime probes must remain lightweight and must not reveal
  // database, authentication, deployment, or infrastructure diagnostics.
  return NextResponse.json(
    {
      status: "ok",
      service: "lado-organics-web",
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}
