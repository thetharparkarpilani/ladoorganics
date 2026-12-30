import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/internal-auth";
import { drainAgentQueue } from "@/lib/agent-queue-worker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
const headers = { "Cache-Control": "no-store" };

async function processQueue(req: NextRequest) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
  }
  try {
    const result = await drainAgentQueue();
    return NextResponse.json(
      { ...result, mode: "draft_only", queueDrainScheduled: false, external_actions_taken: false },
      { headers }
    );
  } catch (error) {
    console.error("Lado agent queue claim failed:", error);
    return NextResponse.json(
      { error: "Agent queue is unavailable. Check migration 036 and database connectivity." },
      { status: 503, headers }
    );
  }
}

export async function GET(req: NextRequest) { return processQueue(req); }
export async function POST(req: NextRequest) { return processQueue(req); }
