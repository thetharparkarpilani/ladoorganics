import type { LocaleCode } from "@/types/domain";
import { THARPARKAR_SHORTS_SEED, type YouTubeShortSeedItem } from "./youtube-shorts-seed";

export interface FarmShortItem {
  videoId: string;
  url: string;
  title: string;
  tag: Record<LocaleCode, string>;
}

export const CHANNEL_HANDLE = "@TheTharparkar";
export const CHANNEL_ID = "UCwjVJSIA7mUtVsUncXpA4Iw";
export const CHANNEL_SHORTS_URL = "https://www.youtube.com/@TheTharparkar/shorts";
const CHANNEL_RSS_URL = `https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL_ID}`;

const CACHE_TTL_MS = 5 * 60 * 1000;

interface LiveShortsCache {
  expiresAt: number;
  syncedAt: string;
  source: "live" | "rss+seed" | "seed";
  shorts: FarmShortItem[];
}

let cachedResult: LiveShortsCache | null = null;
let inFlightSync: Promise<LiveShortsCache> | null = null;

export function deriveShortTag(title: string): Record<LocaleCode, string> {
  const t = title.toLowerCase();
  if (/(ghee|bilona|butter|makkhan)/.test(t)) {
    return { en: "Bilona Ghee", hi: "बिलोना घी", ma: "बिलोणा घी" };
  }
  if (/(roti|chulha|tawa)/.test(t)) {
    return { en: "Chulha Roti", hi: "चूल्हे की रोटी", ma: "चूलहे री रोटी" };
  }
  if (/(nandi|bull|king of the desert)/.test(t)) {
    return { en: "Tharparkar Nandi", hi: "थारपारकर नंदी", ma: "थारपारकर नंदी" };
  }
  if (/(calf|newborn|baby|bachh)/.test(t)) {
    return { en: "Calves & Care", hi: "बछड़ा दुलार", ma: "बाछिया रो प्यार" };
  }
  if (/(gopashtami|diwali|holi|festival|aarti|puja)/.test(t)) {
    return { en: "Farm Utsav", hi: "खेत उत्सव", ma: "खेत रो उच्छव" };
  }
  if (/(sparrow|peacock|parrot|bird|mor)/.test(t)) {
    return { en: "Courtyard Birds", hi: "आँगन के पक्षी", ma: "आँगणे रा पंछी" };
  }
  if (/(cat|dholu|kitten)/.test(t)) {
    return { en: "Dholu & Cats", hi: "ढोलू · बाड़ा", ma: "ढोलू · बाड़ो" };
  }
  if (/(carrot|harvest|kheti|crop|soil|fodder|grass)/.test(t)) {
    return { en: "Organic Harvest", hi: "जैविक फसल", ma: "जैविक खेती" };
  }
  if (/(dholi|blanket|winter|morning|breakfast|alarm|wake)/.test(t)) {
    return { en: "Dholi & Herd", hi: "धोली व गोवंश", ma: "धोली अर गोधन" };
  }
  if (/(flute|bansuri|peace|sunset|desert|thar)/.test(t)) {
    return { en: "Thar Peace", hi: "थार की शांति", ma: "थार री शांति" };
  }
  return { en: "Pilani Farm", hi: "पिलानी फ़ार्म", ma: "पिलानी बाड़ो" };
}

export function buildFarmShortItems(items: YouTubeShortSeedItem[]): FarmShortItem[] {
  const seen = new Set<string>();
  const normalized: FarmShortItem[] = [];

  for (const item of items) {
    const id = String(item.videoId || "").trim();
    if (!/^[a-zA-Z0-9_-]{11}$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    const cleanTitle = String(item.title || "").trim() || "Tharparkar Farm Short";
    normalized.push({
      videoId: id,
      url: `https://www.youtube.com/shorts/${id}`,
      title: cleanTitle,
      tag: deriveShortTag(cleanTitle),
    });
  }

  return normalized;
}

type ShortsLockupNode = {
  onTap?: { innertubeCommand?: { reelWatchEndpoint?: { videoId?: string } } };
  navigationEndpoint?: { reelWatchEndpoint?: { videoId?: string } };
  videoId?: string;
  overlayMetadata?: { primaryText?: { content?: string } };
  accessibilityText?: string;
  headline?: { simpleText?: string };
};

type RichItemNode = {
  richItemRenderer?: {
    content?: {
      shortsLockupViewModel?: ShortsLockupNode;
      reelItemRenderer?: ShortsLockupNode;
    };
  };
  shortsLockupViewModel?: ShortsLockupNode;
  reelItemRenderer?: ShortsLockupNode;
  continuationItemRenderer?: {
    continuationEndpoint?: { continuationCommand?: { token?: string } };
  };
};

type YouTubeInitialData = {
  contents?: {
    twoColumnBrowseResultsRenderer?: {
      tabs?: Array<{
        tabRenderer?: {
          title?: string;
          endpoint?: { commandMetadata?: { webCommandMetadata?: { url?: string } } };
          content?: { richGridRenderer?: { contents?: RichItemNode[] } };
        };
      }>;
    };
  };
};

type YouTubeBrowseResponse = {
  onResponseReceivedActions?: Array<{
    appendContinuationItemsAction?: {
      continuationItems?: RichItemNode[];
    };
  }>;
};

function extractShortsFromRendererItems(
  items: RichItemNode[] | undefined,
  out: YouTubeShortSeedItem[],
  seen: Set<string>
): string | null {
  let continuation: string | null = null;
  if (!Array.isArray(items)) return continuation;

  for (const item of items) {
    const richContent = item?.richItemRenderer?.content;
    const shortsLockup =
      richContent?.shortsLockupViewModel ||
      richContent?.reelItemRenderer ||
      item?.shortsLockupViewModel ||
      item?.reelItemRenderer;

    if (shortsLockup) {
      const entityId: unknown =
        shortsLockup?.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId ||
        shortsLockup?.navigationEndpoint?.reelWatchEndpoint?.videoId ||
        shortsLockup?.videoId;

      const accessibilityFirst =
        typeof shortsLockup?.accessibilityText === "string"
          ? shortsLockup.accessibilityText.split(", ")[0]
          : "";

      const title: string =
        shortsLockup?.overlayMetadata?.primaryText?.content ||
        accessibilityFirst ||
        shortsLockup?.headline?.simpleText ||
        "Tharparkar Farm Short";

      if (
        typeof entityId === "string" &&
        /^[a-zA-Z0-9_-]{11}$/.test(entityId) &&
        !seen.has(entityId)
      ) {
        seen.add(entityId);
        out.push({
          videoId: entityId,
          title: title.trim() || "Tharparkar Farm Short",
        });
      }
    }

    const token =
      item?.continuationItemRenderer?.continuationEndpoint?.continuationCommand?.token;
    if (typeof token === "string" && token.length > 0) {
      continuation = token;
    }
  }

  return continuation;
}

async function fetchRssShorts(): Promise<YouTubeShortSeedItem[]> {
  try {
    const res = await fetch(CHANNEL_RSS_URL, {
      headers: { "User-Agent": "LadoOrganics-WebsiteSync/1.0" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
    const parsed: YouTubeShortSeedItem[] = [];
    for (const match of entries) {
      const block = match[1] || "";
      const videoId = block.match(/<yt:videoId>([a-zA-Z0-9_-]{11})<\/yt:videoId>/)?.[1];
      const isShort = /href="https:\/\/www\.youtube\.com\/shorts\//.test(block);
      const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "";
      const title = rawTitle
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();

      if (videoId && isShort) {
        parsed.push({ videoId, title: title || "Tharparkar Farm Short" });
      }
    }
    return parsed;
  } catch {
    return [];
  }
}

async function fetchLiveFromYouTubeBrowse(): Promise<YouTubeShortSeedItem[]> {
  const res = await fetch(CHANNEL_SHORTS_URL, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9",
    },
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  if (!res.ok) return [];
  const html = await res.text();
  const dataMatch = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!dataMatch) return [];

  const data = JSON.parse(dataMatch[1]) as YouTubeInitialData;
  const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1];
  const clientVersion =
    html.match(/"INNERTUBE_CLIENT_VERSION":"([^"]+)"/)?.[1] || "2.20261203.03.00";

  const tabs = data?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const shortsTab = tabs.find((t) => {
    const u = String(t?.tabRenderer?.endpoint?.commandMetadata?.webCommandMetadata?.url || "");
    const title = String(t?.tabRenderer?.title || "").toLowerCase();
    return u.includes("/shorts") || title === "shorts";
  });

  const gridItems = shortsTab?.tabRenderer?.content?.richGridRenderer?.contents;
  const shorts: YouTubeShortSeedItem[] = [];
  const seen = new Set<string>();
  let continuation = extractShortsFromRendererItems(gridItems, shorts, seen);

  let page = 1;
  while (continuation && apiKey && page < 15) {
    page++;
    try {
      const browseRes = await fetch(
        `https://www.youtube.com/youtubei/v1/browse?key=${apiKey}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          },
          body: JSON.stringify({
            context: {
              client: {
                clientName: "WEB",
                clientVersion,
                hl: "en",
                gl: "IN",
              },
            },
            continuation,
          }),
          signal: AbortSignal.timeout(9000),
          cache: "no-store",
        }
      );
      if (!browseRes.ok) break;
      const browseJson = (await browseRes.json()) as YouTubeBrowseResponse;
      const actions = browseJson?.onResponseReceivedActions || [];
      let nextCont: string | null = null;
      for (const act of actions) {
        const contItems = act?.appendContinuationItemsAction?.continuationItems;
        const foundCont = extractShortsFromRendererItems(contItems, shorts, seen);
        if (foundCont) nextCont = foundCont;
      }
      continuation = nextCont;
    } catch {
      break;
    }
  }

  return shorts;
}

async function performLiveSync(): Promise<LiveShortsCache> {
  const nowIso = new Date().toISOString();
  const [liveBrowse, rssShorts] = await Promise.all([
    fetchLiveFromYouTubeBrowse().catch(() => []),
    fetchRssShorts(),
  ]);

  if (liveBrowse.length > 0) {
    // Merge any ultra-recent RSS Shorts at the front, live browse next, and backfill any missing seed entries
    const merged = buildFarmShortItems([
      ...rssShorts,
      ...liveBrowse,
      ...THARPARKAR_SHORTS_SEED,
    ]);
    return {
      expiresAt: Date.now() + CACHE_TTL_MS,
      syncedAt: nowIso,
      source: "live",
      shorts: merged,
    };
  }

  if (rssShorts.length > 0) {
    const merged = buildFarmShortItems([...rssShorts, ...THARPARKAR_SHORTS_SEED]);
    return {
      expiresAt: Date.now() + CACHE_TTL_MS,
      syncedAt: nowIso,
      source: "rss+seed",
      shorts: merged,
    };
  }

  return {
    expiresAt: Date.now() + CACHE_TTL_MS,
    syncedAt: nowIso,
    source: "seed",
    shorts: buildFarmShortItems(THARPARKAR_SHORTS_SEED),
  };
}

export async function getSyncedTharparkarShorts(): Promise<LiveShortsCache> {
  if (cachedResult && Date.now() < cachedResult.expiresAt) {
    return cachedResult;
  }

  if (!inFlightSync) {
    inFlightSync = performLiveSync()
      .then((res) => {
        cachedResult = res;
        return res;
      })
      .finally(() => {
        inFlightSync = null;
      });
  }

  try {
    return await inFlightSync;
  } catch {
    if (cachedResult) return cachedResult;
    return {
      expiresAt: Date.now() + CACHE_TTL_MS,
      syncedAt: new Date().toISOString(),
      source: "seed",
      shorts: buildFarmShortItems(THARPARKAR_SHORTS_SEED),
    };
  }
}
