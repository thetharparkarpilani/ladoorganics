"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LocaleCode } from "@/types/domain";

export interface FarmShortItem {
  videoId: string;
  url: string;
  title: string;
  tag: Record<LocaleCode, string>;
}

const CHANNEL_SHORTS_URL = "https://www.youtube.com/@TheTharparkar/shorts";

const FARM_SHORTS: FarmShortItem[] = [
  {
    videoId: "4yVX_BVes1g",
    url: "https://www.youtube.com/shorts/4yVX_BVes1g",
    title: "The most epic breakfast call you will ever witness! #thetharparkar #ladoorganics #cow #nandi #joy",
    tag: {
      en: "Morning Herd",
      hi: "सुबह की पुकार",
      ma: "सवार री पुकार",
    },
  },
  {
    videoId: "HR_O0OBgXTo",
    url: "https://www.youtube.com/shorts/HR_O0OBgXTo",
    title: "The VIP guest at our village Chulha! 🫓🐄✨ In our home, the first roti always belongs to Gavamata.",
    tag: {
      en: "First Roti · Chulha",
      hi: "पहली रोटी · चूल्हा",
      ma: "पहली रोटी · चूलहो",
    },
  },
  {
    videoId: "57sV59xGh5E",
    url: "https://www.youtube.com/shorts/57sV59xGh5E",
    title: "When the farm animals are worshipped like royalty! Gopashtami at the farm today. Jai Gau Mata!",
    tag: {
      en: "Gopashtami",
      hi: "गोपाष्टमी उत्सव",
      ma: "गोपाष्टमी",
    },
  },
  {
    videoId: "VRZU02lOD_Q",
    url: "https://www.youtube.com/shorts/VRZU02lOD_Q",
    title: "You will not believe how incredibly gentle our massive #Nandi is with a day-old #calf.#bull #love",
    tag: {
      en: "Nandi & Newborn",
      hi: "नंदी और बछड़ा",
      ma: "नंदी अर बाछियो",
    },
  },
  {
    videoId: "GWmik1xf2pg",
    url: "https://www.youtube.com/shorts/GWmik1xf2pg",
    title: "They call him the King of the desert for a reason! 👑🐂 #bull #rose #cow #viral #viralmoment #like",
    tag: {
      en: "Thar Majesty",
      hi: "थार के नंदी",
      ma: "थार रा नंदी",
    },
  },
  {
    videoId: "6sKS2-Pw4Mg",
    url: "https://www.youtube.com/shorts/6sKS2-Pw4Mg",
    title: "When Dholi demands her share of the blanket on a freezing Rajasthan morning. #cow #winter #morning",
    tag: {
      en: "Dholi · Winter",
      hi: "धोली और सर्दी",
      ma: "धोली री सरदी",
    },
  },
  {
    videoId: "-ZiwfgPdZKQ",
    url: "https://www.youtube.com/shorts/-ZiwfgPdZKQ",
    title: "The ultimate village alarm clock! 😂⏰🐄 When Dholi decides it's time to wake up #cow #morning #joy",
    tag: {
      en: "Pilani Dawn",
      hi: "गाँव की भोर",
      ma: "गाँव री भोर",
    },
  },
  {
    videoId: "z6ViwpM4K2Y",
    url: "https://www.youtube.com/shorts/z6ViwpM4K2Y",
    title: "Offering the very first, freshly buttered roti from the Chulha to our beloved Dholi. #roti #cow",
    tag: {
      en: "Ghee Roti",
      hi: "घी की रोटी",
      ma: "घी री रोटी",
    },
  },
  {
    videoId: "IDf5GURNyQg",
    url: "https://www.youtube.com/shorts/IDf5GURNyQg",
    title: "Jai Gau mata fully grown purebred Tharparkar Nandi charging at full speed . #bull #cow #thardesert",
    tag: {
      en: "Purebred Bull",
      hi: "शुद्ध थारपारकर",
      ma: "शुद्ध थारपारकर",
    },
  },
  {
    videoId: "DPnmJuFQSGo",
    url: "https://www.youtube.com/shorts/DPnmJuFQSGo",
    title: "The ultimate winter farm ASMR! 🥕🐄✨ Listen and enjoy the fresh, crunchy winter harvest. #carrot #cow",
    tag: {
      en: "Winter Harvest",
      hi: "खेत की गाजर",
      ma: "खेत री गाजर",
    },
  },
  {
    videoId: "WfwbiUPeqps",
    url: "https://www.youtube.com/shorts/WfwbiUPeqps",
    title: "sparrow singing Sparrows Chirping & Feeding in the Courtyard | Relaxing Nature Audio 🕊️ #birdsong",
    tag: {
      en: "Courtyard Birds",
      hi: "आँगन के पक्षी",
      ma: "आँगणे रा पंछी",
    },
  },
  {
    videoId: "eMFlVyW1WTw",
    url: "https://www.youtube.com/shorts/eMFlVyW1WTw",
    title: "white cat at home . Dholu #cat #whitecat Is This the Most BEAUTIFUL White Cat Ever? 😻 #thetharparkar",
    tag: {
      en: "Dholu · Farmstead",
      hi: "ढोलू · बाड़ा",
      ma: "ढोलू · बाड़ो",
    },
  },
];

const SHORTS_COPY: Record<
  LocaleCode,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    channelCta: string;
    watchHere: string;
    openYoutube: string;
    prevLabel: string;
    nextLabel: string;
    closeLabel: string;
    shortsBadge: string;
  }
> = {
  en: {
    eyebrow: "LIVE FROM @THETHARPARKAR · PILANI",
    title: "Daily Moments from Our Tharparkar Farm",
    subtitle:
      "Unfiltered YouTube Shorts straight from our Pilani courtyard — first roti from the mud chulha, Tharparkar calves, Dholi's morning calls, and quiet desert mornings.",
    channelCta: "Watch all on @TheTharparkar",
    watchHere: "Play Short",
    openYoutube: "Open in YouTube",
    prevLabel: "Scroll Shorts left",
    nextLabel: "Scroll Shorts right",
    closeLabel: "Close Short player",
    shortsBadge: "SHORT",
  },
  hi: {
    eyebrow: "@THETHARPARKAR · पिलानी से सीधे दृश्य",
    title: "थारपारकर गोशाला और खेत के दैनिक शॉर्ट्स",
    subtitle:
      "पिलानी के आँगन से सच्चे और अनफ़िल्टर्ड यूट्यूब शॉर्ट्स — मिट्टी के चूल्हे की पहली रोटी, बछड़ों का दुलार, धोली की सुबह और रेगिस्तानी भोर।",
    channelCta: "@TheTharparkar चैनल देखें",
    watchHere: "यहीं देखें",
    openYoutube: "यूट्यूब पर खोलें",
    prevLabel: "बाएँ स्क्रॉल करें",
    nextLabel: "दाएँ स्क्रॉल करें",
    closeLabel: "वीडियो बंद करें",
    shortsBadge: "शॉर्ट",
  },
  ma: {
    eyebrow: "@THETHARPARKAR · पिलानी सूँ सीधा दृश्य",
    title: "थारपारकर बाड़े अर खेत रा रोज़ाना शॉर्ट्स",
    subtitle:
      "पिलानी आँगणे सूँ साँचा यूट्यूब शॉर्ट्स — मिट्टी रे चूलहे री पहली रोटी, बाछियां रो प्यार, धोली री सवार अर धरती रा साँचा रंग।",
    channelCta: "@TheTharparkar चैनल देखो",
    watchHere: "अठे देखो",
    openYoutube: "यूट्यूब माथे खोलो",
    prevLabel: "डावै खिसकावो",
    nextLabel: "जीमणे खिसकावो",
    closeLabel: "वीडियो बंद करो",
    shortsBadge: "शॉर्ट",
  },
};

function ShortThumbnail({ videoId, title }: { videoId: string; title: string }) {
  const [src, setSrc] = useState(`https://i.ytimg.com/vi/${videoId}/oar2.jpg`);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={title}
      loading="lazy"
      className="lado-short-thumb"
      onError={() => {
        if (!src.endsWith("/hqdefault.jpg")) {
          setSrc(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);
        }
      }}
    />
  );
}

export default function FarmShortsSection({
  locale,
  onInteractSound,
}: {
  locale: LocaleCode;
  onInteractSound?: () => void;
}) {
  const c = SHORTS_COPY[locale] || SHORTS_COPY.en;
  const railRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const activeShort = activeIndex !== null ? FARM_SHORTS[activeIndex] ?? null : null;

  const scrollRail = useCallback(
    (direction: -1 | 1) => {
      onInteractSound?.();
      const rail = railRef.current;
      if (!rail) return;
      const step = Math.max(260, Math.round(rail.clientWidth * 0.72));
      rail.scrollBy({ left: direction * step, behavior: "smooth" });
    },
    [onInteractSound]
  );

  const stepActiveShort = useCallback(
    (delta: -1 | 1) => {
      onInteractSound?.();
      setActiveIndex((prev) => {
        if (prev === null) return 0;
        return (prev + delta + FARM_SHORTS.length) % FARM_SHORTS.length;
      });
    },
    [onInteractSound]
  );

  useEffect(() => {
    if (activeIndex === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveIndex(null);
      } else if (event.key === "ArrowLeft") {
        stepActiveShort(-1);
      } else if (event.key === "ArrowRight") {
        stepActiveShort(1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, stepActiveShort]);

  return (
    <section
      id="farm-shorts"
      className="lado-cine-shorts"
      aria-labelledby="farm-shorts-heading"
    >
      <div className="lado-cine-shorts-inner">
        <div className="lado-cine-shorts-head">
          <div className="lado-cine-shorts-title-wrap">
            <span className="lado-cine-eyebrow">{c.eyebrow}</span>
            <h2
              id="farm-shorts-heading"
              className="lado-cine-ornamental-title lado-cine-shorts-title"
            >
              {c.title}
            </h2>
            <p className="lado-cine-shorts-sub">{c.subtitle}</p>
          </div>

          <div className="lado-cine-shorts-actions">
            <div className="lado-cine-shorts-arrows" role="group" aria-label="Shorts carousel controls">
              <button
                type="button"
                className="lado-cine-shorts-arrow"
                onClick={() => scrollRail(-1)}
                aria-label={c.prevLabel}
                title={c.prevLabel}
              >
                &#8592;
              </button>
              <button
                type="button"
                className="lado-cine-shorts-arrow"
                onClick={() => scrollRail(1)}
                aria-label={c.nextLabel}
                title={c.nextLabel}
              >
                &#8594;
              </button>
            </div>
            <a
              href={CHANNEL_SHORTS_URL}
              target="_blank"
              rel="noreferrer"
              className="lado-cine-btn-glass"
              onClick={() => onInteractSound?.()}
            >
              &#9654; {c.channelCta} &#8599;
            </a>
          </div>
        </div>

        <div
          ref={railRef}
          className="lado-cine-shorts-rail"
          role="region"
          aria-label="TheTharparkar YouTube Shorts"
        >
          {FARM_SHORTS.map((item, idx) => (
            <article key={item.videoId} className="lado-short-card">
              <button
                type="button"
                className="lado-short-trigger"
                onClick={() => {
                  onInteractSound?.();
                  setActiveIndex(idx);
                }}
                aria-label={`${c.watchHere}: ${item.title}`}
              >
                <div className="lado-short-media">
                  <ShortThumbnail videoId={item.videoId} title={item.title} />
                  <div className="lado-short-scrim" aria-hidden="true" />
                  <div className="lado-short-top-row">
                    <span className="lado-short-badge">
                      <span className="lado-short-dot" aria-hidden="true" />
                      {c.shortsBadge}
                    </span>
                    <span className="lado-short-tag">{item.tag[locale] || item.tag.en}</span>
                  </div>
                  <span className="lado-short-play" aria-hidden="true">
                    &#9654;
                  </span>
                </div>

                <div className="lado-short-caption">
                  <h3 className="lado-short-heading">{item.title}</h3>
                </div>
              </button>

              <div className="lado-short-foot">
                <span className="lado-short-handle">@TheTharparkar</span>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="lado-short-ext"
                  aria-label={`${c.openYoutube}: ${item.title}`}
                >
                  YouTube &#8599;
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>

      {activeShort && (
        <div
          className="lado-short-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={activeShort.title}
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="lado-short-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="lado-short-modal-bar">
              <span className="lado-short-modal-tag">
                @TheTharparkar &middot; {activeShort.tag[locale] || activeShort.tag.en}
              </span>
              <div className="lado-short-modal-controls">
                <button
                  type="button"
                  className="lado-short-modal-nav"
                  onClick={() => stepActiveShort(-1)}
                  aria-label="Previous Short"
                >
                  &#8592;
                </button>
                <button
                  type="button"
                  className="lado-short-modal-nav"
                  onClick={() => stepActiveShort(1)}
                  aria-label="Next Short"
                >
                  &#8594;
                </button>
                <a
                  href={activeShort.url}
                  target="_blank"
                  rel="noreferrer"
                  className="lado-short-modal-ext"
                >
                  {c.openYoutube} &#8599;
                </a>
                <button
                  type="button"
                  className="lado-short-modal-close"
                  onClick={() => setActiveIndex(null)}
                  aria-label={c.closeLabel}
                >
                  &times;
                </button>
              </div>
            </div>

            <div className="lado-short-modal-frame-wrap">
              <iframe
                key={activeShort.videoId}
                className="lado-short-modal-iframe"
                src={`https://www.youtube-nocookie.com/embed/${activeShort.videoId}?autoplay=1&rel=0&playsinline=1`}
                title={activeShort.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>

            <p className="lado-short-modal-title">{activeShort.title}</p>
          </div>
        </div>
      )}
    </section>
  );
}
