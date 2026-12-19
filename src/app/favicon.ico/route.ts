import { createElement as h } from "react";
import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const runtime = "nodejs";

let logoDataUrl: string | null = null;

function getLogoDataUrl() {
  if (logoDataUrl) return logoDataUrl;
  const logoPath = join(process.cwd(), "public", "images", "lado-organics", "Ladologo.png");
  logoDataUrl = "data:image/png;base64," + readFileSync(logoPath).toString("base64");
  return logoDataUrl;
}

export async function GET() {
  const icon = h("div", {
    style: {
      width: "100%",
      height: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#ffffff",
      padding: "1px",
      boxSizing: "border-box",
    },
  }, h("img", {
    src: getLogoDataUrl(),
    alt: "Lado Organics",
    style: { width: "100%", height: "100%", objectFit: "contain" },
  }));

  const pngResponse = new ImageResponse(icon, { width: 32, height: 32 });
  const png = new Uint8Array(await pngResponse.arrayBuffer());
  const ico = new Uint8Array(22 + png.length);
  const view = new DataView(ico.buffer);

  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, 1, true);
  view.setUint8(6, 32);
  view.setUint8(7, 32);
  view.setUint8(8, 0);
  view.setUint8(9, 0);
  view.setUint16(10, 1, true);
  view.setUint16(12, 32, true);
  view.setUint32(14, png.length, true);
  view.setUint32(18, 22, true);
  ico.set(png, 22);

  return new Response(ico, {
    headers: {
      "Content-Type": "image/x-icon",
      "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
    },
  });
}
