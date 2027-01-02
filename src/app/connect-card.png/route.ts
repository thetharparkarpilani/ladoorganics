import { createElement as h } from "react";
import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";

let cachedLogo: string | null = null;
function getLogoDataUrl(): string | null {
  if (cachedLogo) return cachedLogo;
  try {
    const filePath = join(process.cwd(), "public", "images", "lado-organics", "logo-schema.png");
    cachedLogo = "data:image/png;base64," + readFileSync(filePath).toString("base64");
    return cachedLogo;
  } catch {
    return null;
  }
}

function cleanText(value: string | null, fallback: string, max: number): string {
  const clean = (value || "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
  return clean || fallback;
}

export async function GET(req: NextRequest) {
  const params = new URL(req.url).searchParams;
  const title = cleanText(params.get("title"), "Lado Organics", 90);
  const subtitle = cleanText(params.get("subtitle"), "Lado Love Pure · Pilani, Jhunjhunu, Rajasthan", 140);
  const tag = cleanText(params.get("tag"), "LADO ORGANICS CONNECT CARD", 42).toUpperCase();
  const referral = cleanText(params.get("ref"), "", 32).toUpperCase();
  const path = cleanText(params.get("path"), "/connect", 80);
  const format = params.get("format") === "story" ? "story" : params.get("format") === "square" ? "square" : "landscape";
  const storyFormat = format === "story";
  const square = format !== "landscape";
  const width = storyFormat ? 1080 : square ? 1080 : 1200;
  const height = storyFormat ? 1920 : square ? 1080 : 630;
  const gold = "#e2c27a";
  const ivory = "#fff8e9";
  const logo = getLogoDataUrl();

  // Original source asset is 1536 × 1024 (3:2). Both its frame and
  // rendered element use that exact ratio to avoid letterboxing.
  const logoWidth = storyFormat ? 360 : square ? 270 : 210;
  const logoHeight = Math.round(logoWidth * 2 / 3);
  const logoFrame = h("div", {
    style: {
      display: "flex",
      width: logoWidth + "px",
      height: logoHeight + "px",
      flexShrink: 0,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      borderRadius: square ? "24px" : "19px",
      border: "1px solid rgba(238,207,137,.92)",
      background: "#f5e9ca",
      boxShadow: "0 0 0 7px rgba(226,194,122,.07), 0 0 42px rgba(226,194,122,.25)",
    },
  }, logo
    ? h("img", {
        src: logo,
        width: logoWidth,
        height: logoHeight,
        style: { display: "block", width: logoWidth + "px", height: logoHeight + "px", objectFit: "contain" },
      })
    : h("div", { style: { display: "flex", color: "#123b25", fontSize: 38, fontWeight: 800 } }, "Lado"));

  const productLabels = ["A2 BILONA GHEE", "THARPARKAR DHOOP", "3D FARM TOUR", "BATCH QR"];
  const productPills = productLabels.map((label) =>
    h("div", {
      key: label,
      style: {
        display: "flex",
        alignItems: "center",
        border: "1px solid rgba(226,194,122,.38)",
        borderRadius: "999px",
        padding: square ? "10px 18px" : "8px 13px",
        marginRight: "9px",
        marginBottom: "8px",
        background: "rgba(255,255,255,.045)",
        color: "#f2dfad",
        fontSize: square ? 17 : 13,
        fontWeight: 700,
        letterSpacing: ".04em",
      },
    }, label)
  );

  const insetBorder = h("div", {
    style: {
      position: "absolute",
      display: "flex",
      top: "16px",
      left: "16px",
      right: "16px",
      bottom: "16px",
      border: "1px solid rgba(226,194,122,.35)",
      borderRadius: "23px",
    },
  });

  const story = h("div", {
    style: {
      display: "flex",
      flexDirection: "column",
      flex: 1,
      minWidth: 0,
      alignItems: square ? "center" : "flex-start",
      marginLeft: square ? "0px" : "42px",
      marginTop: square ? "26px" : "0px",
    },
  },
    h("div", { style: { display: "flex", color: gold, fontSize: square ? 19 : 14, fontWeight: 800, letterSpacing: ".28em" } }, "LADO LOVE PURE"),
    h("div", { style: { display: "flex", marginTop: "12px", color: ivory, fontSize: square ? 70 : 57, lineHeight: 1, letterSpacing: "-.045em", fontWeight: 700 } }, title),
    h("div", { style: { display: "flex", marginTop: "12px", color: "rgba(255,248,233,.78)", fontSize: square ? 24 : 19, lineHeight: 1.38, textAlign: square ? "center" : "left", maxWidth: square ? "750px" : "675px" } }, subtitle),
    h("div", { style: { display: "flex", marginTop: "13px", color: "rgba(246,235,209,.58)", fontSize: square ? 17 : 13, letterSpacing: ".06em", textAlign: square ? "center" : "left" } }, "INDIGENOUS THARPARKAR DAIRY · TRADITIONAL BILONA CRAFT"),
    h("div", { style: { display: "flex", flexDirection: "row", flexWrap: "wrap", justifyContent: square ? "center" : "flex-start", marginTop: "19px" } },
      ...(referral
        ? [h("div", { style: { display: "flex", border: "1px solid " + gold, borderRadius: "999px", padding: "9px 17px", color: "#fff0c5", fontSize: 17, fontWeight: 800, letterSpacing: ".1em" } }, "INVITATION CODE · " + referral)]
        : productPills))
  );

  const qrTarget = new URL("https://ladoorganics.in/connect");
  qrTarget.searchParams.set("utm_source", "qr_artwork");
  qrTarget.searchParams.set("utm_medium", "social");
  qrTarget.searchParams.set("utm_campaign", "connect_card");
  const qrDataUrl = square ? await QRCode.toDataURL(qrTarget.toString(), {
    width: 220, margin: 2, errorCorrectionLevel: "H",
    color: { dark: "#082417", light: "#fffdf6" },
  }) : "";
  const qrPanel = qrDataUrl ? h("div", {
    style: { display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "center", alignSelf: "center", gap: "16px", marginTop: storyFormat ? "30px" : "12px", padding: "12px 18px", borderRadius: "18px", background: "#fffdf6", color: "#082417" },
  }, h("img", { src: qrDataUrl, width: storyFormat ? 180 : 128, height: storyFormat ? 180 : 128 }), h("div", { style: { display: "flex", flexDirection: "column", fontSize: storyFormat ? 21 : 15, fontWeight: 800, letterSpacing: ".06em" } }, "SCAN TO OPEN LADO", h("div", { style: { display: "flex", marginTop: "6px", fontSize: storyFormat ? 15 : 11, fontWeight: 500 } }, "Explore · Follow · Connect"))) : null;

  const card = h("div", {
    style: {
      position: "relative",
      display: "flex",
      width: "100%",
      height: "100%",
      flexDirection: "column",
      justifyContent: "space-between",
      padding: storyFormat ? "92px" : square ? "65px" : "44px 58px",
      color: ivory,
      fontFamily: "Georgia, serif",
      background: "radial-gradient(ellipse at 52% 48%,rgba(33,116,73,.29),transparent 45%),radial-gradient(ellipse at 9% 0%,rgba(221,180,96,.18),transparent 35%),radial-gradient(ellipse at 94% 100%,rgba(42,135,88,.17),transparent 37%),linear-gradient(135deg,#06170f 0%,#0c2c1d 52%,#06160e 100%)",
    },
  },
    insetBorder,
    h("div", {
      style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px" },
    },
      h("div", { style: { display: "flex", flexDirection: "column" } },
        h("div", { style: { display: "flex", color: gold, fontSize: square ? 18 : 14, fontWeight: 800, letterSpacing: ".22em" } }, tag),
        h("div", { style: { display: "flex", marginTop: "8px", color: "rgba(255,248,233,.53)", fontSize: square ? 14 : 11, letterSpacing: ".19em" } }, "PILANI · JHUNJHUNU · RAJASTHAN")
      ),
      h("div", { style: { display: "flex", border: "1px solid rgba(226,194,122,.4)", borderRadius: "999px", padding: "8px 13px", color: "#f0dca7", fontSize: square ? 14 : 11, fontWeight: 700, letterSpacing: ".1em" } }, "OFFICIAL DIGITAL CARD")
    ),
    h("div", {
      style: {
        display: "flex",
        flexDirection: square ? "column" : "row",
        alignItems: "center",
        justifyContent: square ? "center" : "flex-start",
        padding: square ? "20px 0" : "6px 10px",
      },
    }, logoFrame, story),
    qrPanel,
    h("div", {
      style: { display: "flex", flexDirection: "column", padding: "13px 10px 5px", borderTop: "1px solid rgba(226,194,122,.29)" },
    },
      h("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between" } },
        h("div", { style: { display: "flex", color: gold, fontSize: square ? 17 : 13, fontWeight: 800, letterSpacing: ".15em" } }, "HERITAGE · TRADITION · TRANSPARENCY"),
        h("div", { style: { display: "flex", borderRadius: "999px", background: gold, padding: "8px 13px", color: "#0a2618", fontSize: square ? 15 : 12, fontWeight: 800 } }, "ladoorganics.in" + (path.startsWith("/") ? path : "/" + path))
      ),
      h("div", { style: { display: "flex", marginTop: "8px", color: "rgba(245,235,213,.48)", fontSize: square ? 12 : 9, letterSpacing: ".17em" } }, "EXPLORE THE FARM  ·  FOLLOW @LADOORGANICS  ·  LADOORGANICS.IN/CONNECT")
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
