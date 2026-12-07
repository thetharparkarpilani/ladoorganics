import { NextResponse } from "next/server";
import {
  CHANNEL_HANDLE,
  CHANNEL_SHORTS_URL,
  getSyncedTharparkarShorts,
} from "@/lib/youtube-shorts";

export const runtime = "nodejs";
export const revalidate = 300;

export async function GET() {
  const result = await getSyncedTharparkarShorts();

  return NextResponse.json(
    {
      ok: true,
      channelHandle: CHANNEL_HANDLE,
      channelUrl: CHANNEL_SHORTS_URL,
      totalCount: result.shorts.length,
      syncedAt: result.syncedAt,
      source: result.source,
      shorts: result.shorts,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
      },
    }
  );
}
