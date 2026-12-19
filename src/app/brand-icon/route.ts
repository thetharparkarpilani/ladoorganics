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

export async function GET(request: Request) {
  const requested = Number(new URL(request.url).searchParams.get("size") || 192);
  const size = [16, 32, 180, 192, 512].includes(requested) ? requested : 192;
  const logo = getLogoDataUrl();

  const icon = h("div", {
    style: {
      width: "100%",
      height: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#ffffff",
      padding: size <= 32 ? "1px" : "10%",
      boxSizing: "border-box",
    },
  }, h("img", {
    src: logo,
    alt: "Lado Organics",
    style: { width: "100%", height: "100%", objectFit: "contain" },
  }));

  return new ImageResponse(icon, {
    width: size,
    height: size,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000",
    },
  });
}
