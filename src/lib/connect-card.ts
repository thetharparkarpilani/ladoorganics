export type ConnectCardParams = {
  title?: string;
  subtitle?: string;
  tag?: string;
  referralCode?: string;
  path?: string;
  format?: "landscape" | "square" | "story";
  origin?: string;
};

const cleanParam = (value: string | undefined, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

export function deriveCardContext(path?: string): { tag: string; subtitle: string } {
  const normalized = (path || "").toLowerCase();
  if (normalized.includes("experience-3d")) {
    return {
      tag: "3D HERITAGE FARM TOUR",
      subtitle: "Walk the Pilani farm in interactive 3D · Tharparkar herd, Bilona & Bhunga",
    };
  }
  if (normalized.includes("/store/")) {
    return {
      tag: "PURE PILANI COLLECTION",
      subtitle: "Small-batch farm essentials · Verified batches from Pilani, Rajasthan",
    };
  }
  if (normalized.includes("/store")) {
    return {
      tag: "PILANI ORGANIC STORE",
      subtitle: "A2 Bilona Ghee, Tharparkar Dhoop, Pure Kechua Khad & Bhunga Stays",
    };
  }
  if (normalized.includes("/trace")) {
    return {
      tag: "BATCH QR TRACEABILITY",
      subtitle: "Inspect harvest dates, Bilona craft records & approved batch details",
    };
  }
  if (normalized.includes("/our-story")) {
    return {
      tag: "OUR PILANI HERITAGE",
      subtitle: "Lado Love Pure · Traditional Rajasthani farm ecosystem & indigenous cattle care",
    };
  }
  if (normalized.includes("/knowledge")) {
    return {
      tag: "FARM KNOWLEDGE & PURITY",
      subtitle: "A2 Bilona craft guides, home purity checks & circular Pilani farming",
    };
  }
  if (normalized.includes("/corporate")) {
    return {
      tag: "CORPORATE GIFTING & HAMPERS",
      subtitle: "Curated Pilani festive & executive farm hampers crafted with care",
    };
  }
  return {
    tag: "LADO ORGANICS CONNECT CARD",
    subtitle: "Lado Love Pure · Pilani, Rajasthan · Farm Store, 3D Tour & Batch QR",
  };
}

export function buildConnectCardImageUrl({
  title,
  subtitle,
  tag,
  referralCode,
  path,
  format = "landscape",
  origin = "",
}: ConnectCardParams): string {
  const derived = deriveCardContext(path);
  const params = new URLSearchParams();
  const t = cleanParam(title, 90);
  const s = cleanParam(subtitle, 140) || derived.subtitle;
  const g = cleanParam(tag, 42) || derived.tag;
  const ref = cleanParam(referralCode, 32).toUpperCase();
  const p = cleanParam(path, 80);

  if (t) params.set("title", t);
  if (s) params.set("subtitle", s);
  if (g) params.set("tag", g);
  if (ref) params.set("ref", ref);
  if (p) params.set("path", p);
  if (format !== "landscape") params.set("format", format);
  params.set("v", "8");

  const prefix = origin ? origin.replace(/\/$/, "") : "";
  const query = params.toString();
  return `${prefix}/connect-card.png${query ? `?${query}` : ""}`;
}

export function buildLadoVCard({
  siteUrl,
  whatsappNumber,
}: {
  siteUrl: string;
  whatsappNumber?: string;
}): string {
  const cleanSite = (siteUrl || "https://ladoorganics.in").replace(/\/$/, "");
  const cleanPhone = (whatsappNumber || "").replace(/\D/g, "");
  const formattedPhone = cleanPhone
    ? cleanPhone.startsWith("91")
      ? `+${cleanPhone}`
      : `+91${cleanPhone}`
    : "";

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    "FN:Lado Organics Pilani",
    "ORG:Lado Organics;Lado Love Pure",
    "TITLE:Pilani Heritage Farm & A2 Bilona Dairy",
    ...(formattedPhone ? [`TEL;TYPE=CELL,WHATSAPP:${formattedPhone}`] : []),
    `URL:${cleanSite}/connect`,
    "ADR;TYPE=WORK:;;Pilani;Jhunjhunu;Rajasthan;;India",
    `NOTE:Pure A2 Bilona Ghee, Tharparkar Dhoop, Pure Kechua Khad, 3D Farm (${cleanSite}/experience-3d) & Batch QR (${cleanSite}/trace).`,
    "END:VCARD",
  ];
  return lines.join("\r\n");
}
