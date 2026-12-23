import QRCode from "qrcode";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function connectUrl(referral: string) {
  const url = new URL("https://ladoorganics.in/connect");
  url.searchParams.set("utm_source", "qr_code");
  url.searchParams.set("utm_medium", "offline");
  url.searchParams.set("utm_campaign", "connect_card");
  if (referral) url.searchParams.set("ref", referral);
  return url.toString();
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const referral = (params.get("ref") || "").trim().toUpperCase();
  if (referral && !/^[A-Z0-9_-]{1,32}$/.test(referral)) return Response.json({ error: "Invalid referral code." }, { status: 400 });
  const sizeValue = Number(params.get("size") || 420);
  const width = Number.isFinite(sizeValue) ? Math.max(160, Math.min(1600, Math.round(sizeValue))) : 420;
  const format = params.get("format") === "png" ? "png" : "svg";
  const target = connectUrl(referral);
  const headers = new Headers({ "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800", "X-Content-Type-Options": "nosniff" });

  if (format === "png") {
    const image = await QRCode.toBuffer(target, { type: "png", width, margin: 3, errorCorrectionLevel: "H", color: { dark: "#082417", light: "#fffdf6" } });
    headers.set("Content-Type", "image/png");
    if (params.get("download") === "1") headers.set("Content-Disposition", 'attachment; filename="lado-organics-connect-qr.png"');
    return new Response(new Uint8Array(image), { status: 200, headers });
  }

  const svg = await QRCode.toString(target, { type: "svg", width, margin: 3, errorCorrectionLevel: "H", color: { dark: "#082417", light: "#fffdf6" } });
  headers.set("Content-Type", "image/svg+xml; charset=utf-8");
  if (params.get("download") === "1") headers.set("Content-Disposition", 'attachment; filename="lado-organics-connect-qr.svg"');
  return new Response(svg, { status: 200, headers });
}
