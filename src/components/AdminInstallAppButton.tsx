"use client";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

/**
 * Lets the Owner install "Lado Admin" as a separate standalone app on Android,
 * Chrome/Edge desktop, or iOS Safari (with guided Add to Home Screen steps).
 */
export default function AdminInstallAppButton({ compact = false }: { compact?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setNotice("Lado Admin installed on your device.");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  const isIos =
    typeof navigator !== "undefined" &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !(window as Window & { MSStream?: unknown }).MSStream;

  const handleInstall = async () => {
    setNotice("");
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    if (isIos) {
      setShowIosHelp(true);
      return;
    }
    setShowIosHelp(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstall()}
        className={
          compact
            ? "lado-ide-theme-btn"
            : "lado-ide-bottom-link font-semibold text-[#e9c76b] hover:text-[#fff3c0]"
        }
        aria-label="Install Lado Admin app on phone"
      >
        <span aria-hidden="true">⬇</span>
        <span>{compact ? "Install App" : "Install Admin App"}</span>
      </button>

      {notice && <p className="px-2 pt-1 text-[10px] text-emerald-300">{notice}</p>}

      {showIosHelp && (
        <div
          className="fixed inset-0 z-[13000] flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install Lado Admin app instructions"
          onClick={() => setShowIosHelp(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#e9c76b]/40 bg-[#0d1a14] p-6 text-[#eaf1ec] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#e9c76b]">
              Separate Phone App
            </p>
            <h2 className="mt-1 font-serif text-xl font-bold text-[#fffaf0]">
              Install Lado Admin
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#cfe0d6]">
              This installs <strong>Lado Admin</strong> as its own separate icon and app window
              (distinct from the customer storefront).
            </p>
            {isIos ? (
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-xs text-[#eaf1ec]">
                <li>Tap the <strong>Share</strong> button in Safari.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Confirm the name <strong>Lado Admin</strong> and tap <strong>Add</strong>.</li>
              </ol>
            ) : (
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-xs text-[#eaf1ec]">
                <li>Tap the browser menu (<strong>⋮</strong>) in Chrome or Edge.</li>
                <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                <li>Confirm <strong>Lado Admin</strong> to add the separate app icon.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowIosHelp(false)}
              className="mt-5 w-full rounded-xl bg-[#e9c76b] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-[#0f2e1c]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
