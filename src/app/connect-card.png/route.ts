import { createElement as h } from "react";
import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";

let logoDataUrl: string | null = null;
function getLogo() {
  if (logoDataUrl) return logoDataUrl;
  try {
    const path = join(process.cwd(), "public", "images", "lado-organics", "Ladologo.png");
    logoDataUrl = "data:image/png;base64," + readFileSync(path).toString("base64");
    return logoDataUrl;
  } catch {
    return null;
  }
}
function safeText(value: string | null, fallback: string, limit: number) {
  const text = (value || "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, limit);
  return text || fallback;
}

export async function GET(request: NextRequest) {
  const params = new URL(request.url).searchParams;
  const title = safeText(params.get("title"), "Lado Organics", 90);
  const subtitle = safeText(params.get("subtitle"), "Lado Love Pure · Pilani, Rajasthan", 140);
  const tag = safeText(params.get("tag"), "LADO ORGANICS CONNECT CARD", 42).toUpperCase();
  const referral = safeText(params.get("ref"), "", 32).toUpperCase();
  const square = params.get("format") === "square";
  const width = square ? 1080 : 1200;
  const height = square ? 1080 : 630;
  const gold = "#e2c27a";
  const ivory = "#fff8e9";
  const logo = getLogo();
  const logoSize = square ? 238 : 176;

  const logoFrame = h("div", {
    style: {
      display: "flex",
      width: logoSize + "px",
      height: logoSize + "px",
      flexShrink: 0,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      borderRadius: square ? "48px" : "38px",
      border: "1px solid " + gold,
      background: "#f5e9ca",
      boxShadow: "0 0 0 8px rgba(226,194,122,.07), 0 0 48px rgba(226,194,122,.23)",
    },
  }, logo ? h("img", {
    src: logo,
    width: logoSize,
    height: logoSize,
    style: { display: "block", width: logoSize + "px", height: logoSize + "px", objectFit: "contain" },
  }) : h("div", { style: { color: "#123b25", fontSize: 40, fontWeight: 800 } }, "Lado"));

  const cardFrame = h("div", {
    style: {
      position: "absolute",
      display: "flex",
      top: "18px",
      left: "18px",
      right: "18px",
      bottom: "18px",
      border: "1px solid rgba(226,194,122,.35)",
      borderRadius: "24px",
    },
  });

  const content = h("div", {
    style: {
      position: "relative",
      display: "flex",
      width: "100%",
      height: "100%",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: square ? "76px" : "54px 70px",
      color: ivory,
      fontFamily: "Georgia, serif",
      background: "radial-gradient(ellipse at 50% 44%,rgba(33,116,73,.28),transparent 42%),radial-gradient(ellipse at 10% 0%,rgba(221,180,96,.17),transparent 34%),linear-gradient(135deg,#06170f 0%,#0c2c1d 52%,#06160e 100%)",
    },
  },
    cardFrame,
    h("div", {
      style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 12px" },
    },
      h("div", { style: { display: "flex", flexDirection: "column" } },
        h("div", { style: { display: "flex", color: gold, fontSize: square ? 20 : 16, fontWeight: 800, letterSpacing: ".25em" } }, tag),
        h("div", { style: { display: "flex", color: "rgba(255,248,233,.55)", fontSize: square ? 16 : 12, marginTop: "9px", letterSpacing: ".2em" } }, "PILANI · RAJASTHAN · INDIA")
      ),
      h("div", { style: { display: "flex", border: "1px solid rgba(226,194,122,.4)", borderRadius: "999px", padding: "10px 16px", color: "#f0dca7", fontSize: square ? 16 : 13, letterSpacing: ".12em" } }, "OFFICIAL DIGITAL CARD")
    ),
    h("div", {
      style: {
        display: "flex",
        flexDirection: square ? "column" : "row",
        alignItems: "center",
        justifyContent: square ? "center" : "flex-start",
        padding: square ? "20px 0" : "8px 20px",
      },
    },
      logoFrame,
      h("div", {
        style: {
          display: "flex",
          flexDirection: "column",
          alignItems: square ? "center" : "flex-start",
          marginLeft: square ? "0px" : "54px",
          marginTop: square ? "30px" : "0px",
          minWidth: 0,
          flex: 1,
        },
      },
        h("div", { style: { display: "flex", color: gold, fontSize: square ? 20 : 16, fontWeight: 800, letterSpacing: ".27em" } }, "LADO LOVE PURE"),
        h("div", { style: { display: "flex", marginTop: "14px", color: ivory, fontSize: square ? 70 : 62, lineHeight: 1, letterSpacing: "-.045em", fontWeight: 700 } }, title),
        h("div", { style: { display: "flex", maxWidth: square ? "760px" : "650px", marginTop: "17px", color: "rgba(255,248,233,.72)", fontSize: square ? 27 : 21, lineHeight: 1.45, textAlign: square ? "center" : "left" } }, subtitle),
        h("div", { style: { display: "flex", flexDirection: "row", flexWrap: "wrap", justifyContent: square ? "center" : "flex-start", marginTop: "22px" } },
          ...(referral
            ? [h("div", { style: { display: "flex", border: "1px solid " + gold, borderRadius: "999px", padding: "10px 18px", color: "#fff0c5", fontSize: 18, fontWeight: 700, letterSpacing: ".1em" } }, "INVITATION · " + referral)]
            : ["PILANI HERITAGE", "FARM & STORE", "3D FARM TOUR", "BATCH TRACEABILITY"].map((label) =>
                h("div", { key: label, style: { display: "flex", marginRight: "9px", marginBottom: "9px", border: "1px solid rgba(226,194,122,.36)", borderRadius: "999px", padding: "8px 14px", color: "#f0dca7", fontSize: square ? 18 : 14, letterSpacing: ".07em" } }, label)
              ))
        )
      )
    ),
    h("div", {
      style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 12px 8px", borderTop: "1px solid rgba(226,194,122,.3)" },
    },
      h("div", { style: { display: "flex", color: gold, fontSize: square ? 18 : 14, fontWeight: 800, letterSpacing: ".19em" } }, "ROOTED IN THE LAND · MADE TO BE SHARED"),
      h("div", { style: { display: "flex", borderRadius: "999px", background: gold, padding: "9px 15px", color: "#0a2618", fontSize: square ? 16 : 13, fontWeight: 800 } }, "ladoorganics.in/connect")
    )
  );

  return new ImageResponse(content, {
    width,
    height,
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
