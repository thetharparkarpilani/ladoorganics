import { randomUUID } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { requireCommunityMember } from "@/lib/community-server";
import { COMMUNITY_IMAGE_MAX_BYTES } from "@/lib/image-compression";

export const runtime = "nodejs";

function isWebPBuffer(buffer: Buffer): boolean {
  if (buffer.byteLength < 12) return false;
  return (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

/**
 * Zero-cost Supabase Storage Free Tier uploader.
 * Accepts strictly 1 pre-compressed image/webp payload strictly < 200KB.
 */
export async function POST(req: NextRequest) {
  const auth = await requireCommunityMember(req);
  if ("error" in auth) return auth.error;

  const rateLimited = await enforceRateLimit(req, "community_upload", 12, 3600);
  if (rateLimited) return rateLimited;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  const accessToken = req.cookies.get("lado_sb_access")?.value?.trim();
  const bucket = process.env.SUPABASE_COMMUNITY_BUCKET?.trim() || "community-media";

  if (!supabaseUrl || (!serviceRoleKey && (!publishableKey || !accessToken))) {
    return NextResponse.json(
      { error: "Supabase Storage is not configured for media uploads yet." },
      { status: 503 }
    );
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form upload." }, { status: 400 });
  }

  const uploadedEntries = formData.getAll("file").filter((entry): entry is File => entry instanceof File);
  if (uploadedEntries.length !== 1) {
    return NextResponse.json(
      { error: "Strictly 1 compressed image per post is permitted." },
      { status: 400 }
    );
  }

  const file = uploadedEntries[0];
  if (file.type !== "image/webp") {
    return NextResponse.json(
      { error: "Only client-compressed WebP images are accepted." },
      { status: 415 }
    );
  }

  if (file.size <= 0 || file.size >= COMMUNITY_IMAGE_MAX_BYTES) {
    return NextResponse.json(
      { error: "Image must be compressed below 200KB before uploading." },
      { status: 413 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (buffer.byteLength <= 0 || buffer.byteLength >= COMMUNITY_IMAGE_MAX_BYTES || !isWebPBuffer(buffer)) {
    return NextResponse.json(
      { error: "Invalid WebP image binary or file exceeds the 200KB free-tier limit." },
      { status: 400 }
    );
  }

  const objectPath = `posts/${auth.identity.databaseUserId}/${Date.now()}-${randomUUID()}.webp`;
  const authHeader = serviceRoleKey ? `Bearer ${serviceRoleKey}` : `Bearer ${accessToken}`;
  const apiKey = serviceRoleKey || publishableKey || "";

  try {
    const storageRes = await fetch(
      `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${objectPath}`,
      {
        method: "POST",
        headers: {
          apikey: apiKey,
          Authorization: authHeader,
          "Content-Type": "image/webp",
          "cache-control": "public, max-age=31536000, immutable",
          "x-upsert": "false",
        },
        body: buffer,
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!storageRes.ok) {
      const detail = await storageRes.text().catch(() => "");
      console.error("Supabase Storage upload rejected:", storageRes.status, detail);
      return NextResponse.json(
        { error: "Could not store your image in Supabase Storage. Confirm the bucket exists." },
        { status: 502 }
      );
    }

    const imageUrl = `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${objectPath}`;
    return NextResponse.json(
      {
        ok: true,
        imageUrl,
        storagePath: objectPath,
        bytes: buffer.byteLength,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Supabase Storage upload error:", error);
    return NextResponse.json(
      { error: "Storage service unreachable right now. Please try again." },
      { status: 503 }
    );
  }
}
