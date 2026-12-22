export const LADO_SOCIAL_LINKS = [
  {
    name: "Instagram",
    href: "https://www.instagram.com/ladoorganics/",
    icon: "Instagram",
    handle: "@ladoorganics",
    detail: "Farm moments & stories",
  },
  {
    name: "Facebook",
    href: "https://www.facebook.com/ladoorganics",
    icon: "Facebook",
    handle: "Lado Organics",
    detail: "News from Lado",
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@ladoorganics",
    icon: "YouTube",
    handle: "@ladoorganics",
    detail: "Videos & experiences",
  },
  {
    name: "Pinterest",
    href: "https://www.pinterest.com/ladoorganics/",
    icon: "Pinterest",
    handle: "@ladoorganics",
    detail: "Ideas & inspiration",
  },
  {
    name: "Threads",
    href: "https://www.threads.com/@ladoorganics",
    icon: "Threads",
    handle: "@ladoorganics",
    detail: "Everyday conversations",
  },
  {
    name: "X",
    href: "https://x.com/ladoorganics",
    icon: "X",
    handle: "@ladoorganics",
    detail: "Updates & announcements",
  },
] as const;

export const LADO_CONNECT_SHARE_TITLE = "Lado Organics — Discover, Explore & Follow";

export const LADO_CONNECT_SHARE_MESSAGE = [
  "Take a look at Lado Organics ❤️",
  "A farm-rooted story from Pilani, Rajasthan — traditional goodness, indigenous Tharparkar dairy and the people behind it.",
  "Explore our products, take the interactive 3D farm tour and find our Pilani location.",
  "Do check us out and follow our journey on Instagram, Facebook, YouTube, Pinterest, Threads and X.",
].join("\n");

export const LADO_INSTAGRAM_SHARE_CAPTION = [
  "Discover Lado Organics ❤️",
  "Rooted in Pilani, Rajasthan. Inspired by farm heritage, traditional Bilona craft and the goodness of indigenous Tharparkar dairy.",
  "Explore our story, products and interactive 3D farm tour. Visit our Connect Card for directions, contact details and all official social links.",
  "#LadoOrganics #LadoLovePure #Pilani #Rajasthan #Tharparkar #FarmHeritage #BilonaGhee",
].join("\n\n");

export type LadoShareChannel =
  | "whatsapp"
  | "facebook"
  | "telegram"
  | "x"
  | "threads"
  | "pinterest"
  | "email"
  | "instagram"
  | "copy_link"
  | "native";

export function buildLadoConnectShareUrl({
  origin = "https://ladoorganics.in",
  referralCode,
  source,
}: {
  origin?: string;
  referralCode?: string;
  source?: LadoShareChannel;
} = {}): string {
  const url = new URL("/connect", origin);
  if (referralCode) url.searchParams.set("ref", referralCode.trim().slice(0, 32).toUpperCase());
  if (source) {
    url.searchParams.set("utm_source", source);
    url.searchParams.set("utm_medium", "social");
    url.searchParams.set("utm_campaign", "connect_card");
    url.searchParams.set("utm_content", "share_link");
  }
  return url.toString();
}

export function buildLadoShareIntentUrl(
  channel: Exclude<LadoShareChannel, "instagram" | "native" | "copy_link">,
  shareUrl: string,
  message = LADO_CONNECT_SHARE_MESSAGE,
): string {
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedMessage = encodeURIComponent(message);
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(message + "\n\nOpen the Lado Connect Card: " + shareUrl)}`;
    case "facebook":
      return `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
    case "telegram":
      return `https://t.me/share/url?url=${encodedUrl}&text=${encodedMessage}`;
    case "x":
      return `https://twitter.com/intent/tweet?text=${encodedMessage}&url=${encodedUrl}`;
    case "threads":
      return `https://www.threads.com/intent/post?text=${encodedMessage}&url=${encodedUrl}`;
    case "pinterest": {
      const mediaUrl = new URL("/connect-card.png", shareUrl).toString();
      return `https://www.pinterest.com/pin/create/button/?url=${encodedUrl}&media=${encodeURIComponent(mediaUrl)}&description=${encodedMessage}`;
    }
    case "email":
      return `mailto:?subject=${encodeURIComponent(LADO_CONNECT_SHARE_TITLE)}&body=${encodeURIComponent(message + "\n\nOpen the Lado Connect Card: " + shareUrl)}`;
  }
}
