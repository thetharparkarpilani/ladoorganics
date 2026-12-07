"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { LocaleCode } from "@/types/domain";
import {
  buildFarmShortItems,
  CHANNEL_SHORTS_URL,
  type FarmShortItem,
} from "@/lib/youtube-shorts";
import { THARPARKAR_SHORTS_SEED } from "@/lib/youtube-shorts-seed";
import ShareButton from "@/components/ShareButton";

const INITIAL_SHORTS = buildFarmShortItems(THARPARKAR_SHORTS_SEED);
const BATCH_SIZE = 24;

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
    loadMore: string;
    syncedSuffix: string;
  }
> = {
  en: {
    eyebrow: "LIVE FROM @THETHARPARKAR · PILANI",
    title: "Daily Moments from Our Tharparkar Farm",
    subtitle:
      "Auto-synced YouTube Shorts straight from our Pilani courtyard — first roti from the mud chulha, Tharparkar calves, Dholi's morning calls, and quiet desert mornings.",
    channelCta: "Watch all on @TheTharparkar",
    watchHere: "Play Short",
    openYoutube: "Open in YouTube",
    prevLabel: "Scroll Shorts left",
    nextLabel: "Scroll Shorts right",
    closeLabel: "Close Short player",
    shortsBadge: "SHORT",
    loadMore: "Load more Shorts",
    syncedSuffix: "Shorts synced",
  },
  hi: {
    eyebrow: "@THETHARPARKAR · पिलानी से सीधे दृश्य",
    title: "थारपारकर गोशाला और खेत के दैनिक शॉर्ट्स",
    subtitle:
      "पिलानी के आँगन से सीधे जुड़े यूट्यूब शॉर्ट्स — मिट्टी के चूल्हे की पहली रोटी, बछड़ों का दुलार, धोली की सुबह और नए अपलोड अपने आप यहाँ दिखते हैं।",
    channelCta: "@TheTharparkar चैनल देखें",
    watchHere: "यहीं देखें",
    openYoutube: "यूट्यूब पर खोलें",
    prevLabel: "बाएँ स्क्रॉल करें",
    nextLabel: "दाएँ स्क्रॉल करें",
    closeLabel: "वीडियो बंद करें",
    shortsBadge: "शॉर्ट",
    loadMore: "और शॉर्ट्स देखें",
    syncedSuffix: "शॉर्ट्स उपलब्ध",
  },
  ma: {
    eyebrow: "@THETHARPARKAR · पिलानी सूँ सीधा दृश्य",
    title: "थारपारकर बाड़े अर खेत रा रोज़ाना शॉर्ट्स",
    subtitle:
      "पिलानी आँगणे सूँ सीधा जुड़्या यूट्यूब शॉर्ट्स — मिट्टी रे चूलहे री पहली रोटी, बाछियां रो प्यार, धोली री सवार अर नवा शॉर्ट्स आपेई दिखै।",
    channelCta: "@TheTharparkar चैनल देखो",
    watchHere: "अठे देखो",
    openYoutube: "यूट्यूब माथे खोलो",
    prevLabel: "डावै खिसकावो",
    nextLabel: "जीमणे खिसकावो",
    closeLabel: "वीडियो बंद करो",
    shortsBadge: "शॉर्ट",
    loadMore: "और शॉर्ट्स देखो",
    syncedSuffix: "शॉर्ट्स तैयार",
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
  const [shorts, setShorts] = useState<FarmShortItem[]>(INITIAL_SHORTS);
  const [visibleCount, setVisibleCount] = useState<number>(BATCH_SIZE);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/youtube/shorts", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!active || !payload || !Array.isArray(payload.shorts) || payload.shorts.length === 0) {
          return;
        }
        const refreshed = buildFarmShortItems(payload.shorts);
        if (refreshed.length === 0) return;

        setShorts((prev) => {
          const activeVideoId = activeIndex !== null ? prev[activeIndex]?.videoId : null;
          if (activeVideoId) {
            const newIdx = refreshed.findIndex((item) => item.videoId === activeVideoId);
            if (newIdx >= 0 && newIdx !== activeIndex) {
              setActiveIndex(newIdx);
            }
          }
          return refreshed;
        });
      })
      .catch(() => {
        // Silent fallback to verified local seed list
      });

    return () => {
      active = false;
    };
    // Run once on mount to auto-sync new YouTube uploads cleanly without disrupting active index callbacks
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const displayedShorts = shorts.slice(0, visibleCount);
  const hasMore = visibleCount < shorts.length;
  const activeShort = activeIndex !== null ? shorts[activeIndex] ?? null : null;

  const loadNextBatch = useCallback(() => {
    setVisibleCount((prev) => Math.min(shorts.length, prev + BATCH_SIZE));
  }, [shorts.length]);

  const scrollRail = useCallback(
    (direction: -1 | 1) => {
      onInteractSound?.();
      const rail = railRef.current;
      if (!rail) return;

      if (
        direction === 1 &&
        hasMore &&
        rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 520
      ) {
        loadNextBatch();
      }

      const step = Math.max(260, Math.round(rail.clientWidth * 0.72));
      rail.scrollBy({ left: direction * step, behavior: "smooth" });
    },
    [hasMore, loadNextBatch, onInteractSound]
  );

  const handleRailScroll = useCallback(() => {
    const rail = railRef.current;
    if (!rail || !hasMore) return;
    if (rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 380) {
      loadNextBatch();
    }
  }, [hasMore, loadNextBatch]);

  const stepActiveShort = useCallback(
    (delta: -1 | 1) => {
      onInteractSound?.();
      setActiveIndex((prev) => {
        if (prev === null) return 0;
        const nextIdx = Math.max(0, Math.min(shorts.length - 1, prev + delta));
        if (nextIdx >= visibleCount - 2 && visibleCount < shorts.length) {
          setVisibleCount(Math.min(shorts.length, nextIdx + BATCH_SIZE));
        }
        return nextIdx;
      });
    },
    [onInteractSound, shorts.length, visibleCount]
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
            <span className="lado-cine-eyebrow">
              {c.eyebrow} &middot; {shorts.length} {c.syncedSuffix}
            </span>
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
            <ShareButton
              title="Daily Moments from @TheTharparkar · Lado Organics Pilani"
              text="Watch real farm Shorts from our Pilani Tharparkar homestead:"
              path="/#farm-shorts"
              label="Share Shorts"
              variant="dark"
              onShare={onInteractSound}
            />
          </div>
        </div>

        <div
          ref={railRef}
          onScroll={handleRailScroll}
          className="lado-cine-shorts-rail"
          role="region"
          aria-label="TheTharparkar YouTube Shorts"
        >
          {displayedShorts.map((item, idx) => (
            <article key={item.videoId} className="lado-short-card">
              <button
                type="button"
                className="lado-short-trigger"
                onClick={() => {
                  onInteractSound?.();
                  setActiveIndex(idx);
                }}
                aria-label={`${c.watchHere} #${idx + 1}: ${item.title}`}
              >
                <div className="lado-short-media">
                  <ShortThumbnail videoId={item.videoId} title={item.title} />
                  <div className="lado-short-scrim" aria-hidden="true" />
                  <div className="lado-short-top-row">
                    <span className="lado-short-badge">
                      <span className="lado-short-dot" aria-hidden="true" />
                      {c.shortsBadge} #{idx + 1}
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

          {hasMore && (
            <div className="lado-short-load-more-card">
              <button
                type="button"
                className="lado-short-load-more-btn"
                onClick={() => {
                  onInteractSound?.();
                  loadNextBatch();
                }}
              >
                <span className="lado-short-load-plus">+</span>
                <span className="lado-short-load-label">{c.loadMore}</span>
                <span className="lado-short-load-count">
                  {displayedShorts.length} / {shorts.length}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {activeShort &&
        activeIndex !== null &&
        typeof document !== "undefined" &&
        createPortal(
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
                  #{activeIndex + 1} / {shorts.length} &middot; {activeShort.tag[locale] || activeShort.tag.en}
                </span>
                <div className="lado-short-modal-controls">
                  <button
                    type="button"
                    className="lado-short-modal-nav"
                    onClick={() => stepActiveShort(-1)}
                    disabled={activeIndex <= 0}
                    aria-label="Previous Short"
                    title="Previous Short"
                  >
                    &#8592;
                  </button>
                  <button
                    type="button"
                    className="lado-short-modal-nav"
                    onClick={() => stepActiveShort(1)}
                    disabled={activeIndex >= shorts.length - 1}
                    aria-label="Next Short"
                    title="Next Short"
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
                  <ShareButton
                    title={activeShort.title}
                    text={`Watch this Tharparkar farm Short from Lado Organics:`}
                    url={activeShort.url}
                    label="Share"
                    variant="dark"
                    compact
                    align="right"
                    onShare={onInteractSound}
                  />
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
          </div>,
          document.body
        )}
    </section>
  );
}
