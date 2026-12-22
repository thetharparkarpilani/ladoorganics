import { createElement as h } from "react";
import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";

let cachedLogoDataUrl: string | null = null;

function getLogoDataUrl(): string | null {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const filePath = join(process.cwd(), "public", "images", "lado-organics", "Ladologo.png");
    const buffer = readFileSync(filePath);
    cachedLogoDataUrl = "data:image/png;base64," + buffer.toString("base64");
    return cachedLogoDataUrl;
  } catch {
    return null;
  }
}

function cleanText(raw: string | null, fallback: string, maxLen: number): string {
  const cleaned = (raw || "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
  return cleaned || fallback;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = cleanText(searchParams.get("title"), "Lado Organics", 90);
  const subtitle = cleanText(
    searchParams.get("subtitle"),
    "Lado Love Pure · Pilani, Rajasthan · Farm Store, 3D Tour & Batch QR",
    140
  );
  const tag = cleanText(searchParams.get("tag"), "LADO ORGANICS CONNECT CARD", 42);
  const referralCode = cleanText(searchParams.get("ref"), "", 32).toUpperCase();
  const rawPath = cleanText(searchParams.get("path"), "/connect", 80);
  const isSquare = searchParams.get("format") === "square";
  const width = isSquare ? 1080 : 1200;
  const height = isSquare ? 1080 : 630;
  const logoSrc = getLogoDataUrl();
  const hostDisplay = "ladoorganics.in" + (rawPath.startsWith("/") ? rawPath : "/" + rawPath);

  const rootStyle = {
    width: "100%",
    height: "100%",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    padding: isSquare ? "54px" : "42px",
    background: "linear-gradient(135deg, #071e12 0%, #0f2d1b 52%, #184229 100%)",
    color: "#faf4e6",
    fontFamily: "sans-serif",
    position: "relative",
  } as const;

  const logo = logoSrc
    ? h("img", {
        src: logoSrc,
        alt: "Lado Organics emblem",
        width: isSquare ? 576 : 480,
        height: isSquare ? 576 : 480,
        style: { width: isSquare ? "576px" : "480px", height: isSquare ? "576px" : "480px", objectFit: "contain", maxWidth: "none", flexShrink: 0 },
      })
    : h("div", {
        style: {
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          color: "#fffaf0",
          fontWeight: 800,
          fontSize: 38,
        },
      }, "Lado");

  const chips = referralCode
    ? h("div", {
        style: {
          display: "flex",
          alignItems: "center",
          marginTop: "22px",
          padding: "10px 22px",
          borderRadius: "16px",
          border: "1.5px solid #e9c76b",
          background: "linear-gradient(135deg, rgba(249,227,152,0.22), rgba(182,131,41,0.22))",
          color: "#fff3c0",
          fontSize: isSquare ? 24 : 21,
          fontWeight: 800,
          letterSpacing: "0.08em",
        },
      }, "INVITE CODE: " + referralCode + " · LADO REWARDS")
    : h("div", {
        style: {
          display: "flex",
          flexDirection: "row",
          flexWrap: "wrap",
          marginTop: "22px",
        },
      }, ...["A2 Bilona Ghee", "Tharparkar Dhoop", "3D Farm Tour", "Batch QR"].map((chip) =>
        h("div", {
          key: chip,
          style: {
            display: "flex",
            padding: "8px 16px",
            borderRadius: "999px",
            border: "1px solid rgba(233, 199, 107, 0.42)",
            background: "rgba(255, 255, 255, 0.07)",
            color: "#f4dfa2",
            fontSize: isSquare ? 20 : 17,
            fontWeight: 700,
            marginRight: "10px",
            marginBottom: "8px",
          },
        }, chip)
      ));

  const card = h("div", { style: rootStyle },
    h("div", {
      style: {
        position: "absolute",
        top: isSquare ? "22px" : "18px",
        left: isSquare ? "22px" : "18px",
        right: isSquare ? "22px" : "18px",
        bottom: isSquare ? "22px" : "18px",
        borderRadius: "28px",
        border: "2px solid rgba(233, 199, 107, 0.55)",
        display: "flex",
      },
    }),
    h("div", {
      style: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "8px 14px",
      },
    },
      h("div", {
        style: {
          display: "flex",
          alignItems: "center",
          padding: "10px 22px",
          borderRadius: "999px",
          border: "1.5px solid rgba(233, 199, 107, 0.72)",
          background: "rgba(233, 199, 107, 0.14)",
          color: "#f9e398",
          fontSize: isSquare ? 20 : 17,
          fontWeight: 800,
          letterSpacing: "0.14em",
        },
      }, tag.toUpperCase()),
      h("div", {
        style: {
          display: "flex",
          alignItems: "center",
          fontSize: isSquare ? 20 : 17,
          fontWeight: 700,
          color: "rgba(250, 244, 230, 0.85)",
          letterSpacing: "0.1em",
        },
      }, "PILANI · RAJASTHAN · 28.3670° N")
    ),
    h("div", {
      style: {
        display: "flex",
        flexDirection: isSquare ? "column" : "row",
        alignItems: "center",
        justifyContent: isSquare ? "center" : "flex-start",
        padding: isSquare ? "20px 14px" : "12px 18px",
        textAlign: isSquare ? "center" : "left",
      },
    },
      h("div", {
        style: {
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: isSquare ? "360px" : "300px",
          height: isSquare ? "360px" : "300px",
          borderRadius: "42px",
          border: "3px solid #e9c76b",
          background: "#0a1f14",
          marginRight: isSquare ? "0px" : "36px",
          marginBottom: isSquare ? "28px" : "0px",
          flexShrink: 0,
          overflow: "hidden",
        },
      }, logo),
      h("div", {
        style: {
          display: "flex",
          flexDirection: "column",
          alignItems: isSquare ? "center" : "flex-start",
          flex: 1,
        },
      },
        h("div", {
          style: {
            display: "flex",
            fontSize: isSquare ? 56 : 52,
            fontWeight: 800,
            lineHeight: 1.1,
            color: "#fffaf0",
            letterSpacing: "-0.02em",
          },
        }, title),
        h("div", {
          style: {
            display: "flex",
            marginTop: "16px",
            fontSize: isSquare ? 28 : 24,
            lineHeight: 1.4,
            color: "rgba(250, 244, 230, 0.88)",
            maxWidth: isSquare ? "880px" : "760px",
          },
        }, subtitle),
        chips
      )
    ),
    h("div", {
      style: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "14px 20px",
        borderTop: "1px solid rgba(233, 199, 107, 0.28)",
      },
    },
      h("div", {
        style: {
          display: "flex",
          fontSize: isSquare ? 24 : 20,
          fontWeight: 800,
          color: "#e9c76b",
          letterSpacing: "0.06em",
        },
      }, "LADO LOVE PURE · THARPARKAR HERITAGE"),
      h("div", {
        style: {
          display: "flex",
          padding: "8px 18px",
          borderRadius: "999px",
          background: "#e9c76b",
          color: "#0b2416",
          fontSize: isSquare ? 22 : 18,
          fontWeight: 800,
        },
      }, hostDisplay)
    )
  );

  return new ImageResponse(card, {
    width,
    height,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
