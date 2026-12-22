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
    cachedLogoDataUrl = "data:image/png;base64," + readFileSync(filePath).toString("base64");
    return cachedLogoDataUrl;
  } catch {
    return null;
  }
}

function cleanText(raw: string | null, fallback: string, maxLen: number): string {
  const cleaned = (raw || "").replace(/[\\u0000-\\u001F\\u007F]/g, " ").replace(/\\s+/g, " ").trim().slice(0, maxLen);
  return cleaned || fallback;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = cleanText(searchParams.get("title"), "Lado Organics", 90);
  const subtitle = cleanText(searchParams.get("subtitle"), "Lado Love Pure · Pilani, Rajasthan · Farm Store, 3D Tour & Batch QR", 140);
  const tag = cleanText(searchParams.get("tag"), "LADO ORGANICS CONNECT CARD", 42);
  const referralCode = cleanText(searchParams.get("ref"), "", 32).toUpperCase();
  const rawPath = cleanText(searchParams.get("path"), "/connect", 80);
  const isSquare = searchParams.get("format") === "square";
  const width = isSquare ? 1080 : 1200;
  const height = isSquare ? 1080 : 630;
  const logoSrc = getLogoDataUrl();
  const gold = "#d9bd78";
  const ivory = "#fff7e7";
  const hostDisplay = "ladoorganics.in" + (rawPath.startsWith("/") ? rawPath : "/" + rawPath);

  const logoFrame = h("div", {
    style: {
      width: isSquare ? "250px" : "190px",
      height: isSquare ? "250px" : "190px",
      borderRadius: isSquare ? "48px" : "38px",
      border: "2px solid rgba(232,204,135,.82)",
      background: "#f5e9ca",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      padding: isSquare ? "18px" : "14px",
      flexShrink: 0,
      boxShadow: "0 18px 48px rgba(0,0,0,.32)",
    },
  }, logoSrc ? h("img", {
    src: logoSrc,
    width: isSquare ? 214 : 162,
    height: isSquare ? 214 : 162,
    style: { width: isSquare ? "214px" : "162px", height: isSquare ? "214px" : "162px", objectFit: "contain" },
  }) : h("div", { style: { color: "#0b2b1b", fontSize: 42, fontWeight: 800 } }, "Lado"));

  const chips = ["A2 Bilona Ghee", "Tharparkar Dhoop", "3D Farm Tour", "Batch QR"].map((label) =>
    h("div", {
      key: label,
      style: {
        display: "flex",
        border: "1px solid rgba(217,189,120,.42)",
        borderRadius: "999px",
        padding: isSquare ? "12px 22px" : "9px 17px",
        marginRight: "10px",
        marginBottom: "10px",
        color: "#f0dca8",
        background: "rgba(255,255,255,.045)",
        fontSize: isSquare ? 22 : 17,
        fontWeight: 600,
      },
    }, label)
  );

  const frame = h("div", {
    style: {
      position: "absolute",
      top: "18px",
      left: "18px",
      right: "18px",
      bottom: "18px",
      border: "1px solid rgba(217,189,120,.42)",
      borderRadius: "25px",
      display: "flex",
    },
  });

  const card = h("div", {
    style: {
      width: "100%",
      height: "100%",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: isSquare ? "72px" : "54px 66px",
      color: ivory,
      fontFamily: "Georgia, serif",
      background: "radial-gradient(ellipse at 12% 8%, rgba(196,151,75,.20), transparent 32%), radial-gradient(ellipse at 92% 88%, rgba(31,105,66,.34), transparent 38%), linear-gradient(135deg,#06180f 0%,#0c2a1d 54%,#07190f 100%)",
      position: "relative",
    },
  },
    frame,
    h("div", {
      style: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "8px 12px",
      },
    },
      h("div", { style: { display: "flex", flexDirection: "column" } },
        h("div", { style: { color: gold, fontSize: isSquare ? 19 : 16, fontWeight: 700, letterSpacing: "0.28em" } }, tag.toUpperCase()),
        h("div", { style: { color: "rgba(255,247,231,.58)", fontSize: isSquare ? 16 : 13, marginTop: "9px", letterSpacing: "0.18em" } }, "A PILANI HERITAGE EXPERIENCE")
      ),
      h("div", { style: { display: "flex", color: "#ead9ad", fontSize: isSquare ? 18 : 15, letterSpacing: "0.12em" } }, "PILANI · RAJASTHAN")
    ),
    h("div", {
      style: {
        display: "flex",
        flexDirection: isSquare ? "column" : "row",
        alignItems: "center",
        justifyContent: isSquare ? "center" : "flex-start",
        padding: isSquare ? "22px 8px" : "12px 18px",
      },
    },
      logoFrame,
      h("div", {
        style: {
          display: "flex",
          flexDirection: "column",
          alignItems: isSquare ? "center" : "flex-start",
          marginLeft: isSquare ? "0px" : "48px",
          marginTop: isSquare ? "34px" : "0px",
          flex: 1,
          minWidth: 0,
        },
      },
        h("div", { style: { color: gold, fontSize: isSquare ? 20 : 16, letterSpacing: "0.22em", fontWeight: 700 } }, "LADO LOVE PURE"),
        h("div", {
          style: {
            display: "flex",
            marginTop: "12px",
            color: ivory,
            fontSize: isSquare ? 66 : 58,
            lineHeight: 1.02,
            letterSpacing: "-0.035em",
            fontWeight: 700,
          },
        }, title),
        h("div", {
          style: {
            display: "flex",
            marginTop: "16px",
            color: "rgba(255,247,231,.78)",
            fontSize: isSquare ? 26 : 21,
            lineHeight: 1.4,
            maxWidth: isSquare ? "760px" : "720px",
            textAlign: isSquare ? "center" : "left",
          },
        }, subtitle),
        h("div", {
          style: {
            display: "flex",
            flexDirection: "row",
            flexWrap: "wrap",
            marginTop: "22px",
            justifyContent: isSquare ? "center" : "flex-start",
          },
        }, ...(referralCode ? [h("div", {
          style: { display: "flex", color: "#fff0c5", border: "1px solid " + gold, borderRadius: "999px", padding: "11px 22px", fontSize: 22, fontWeight: 700, letterSpacing: "0.1em" },
        }, "INVITE CODE · " + referralCode)] : chips))
      )
    ),
    h("div", {
      style: {
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "17px 12px 8px",
        borderTop: "1px solid rgba(217,189,120,.3)",
      },
    },
      h("div", { style: { display: "flex", color: gold, fontSize: isSquare ? 19 : 16, fontWeight: 700, letterSpacing: "0.18em" } }, "ROOTED IN PILANI · MADE WITH CARE"),
      h("div", { style: { display: "flex", color: "#0b2416", background: gold, borderRadius: "999px", padding: "10px 18px", fontSize: isSquare ? 17 : 14, fontWeight: 800 } }, hostDisplay)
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
