"use client";

import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

export default function WebPushOptInCard() {
  const [supported, setSupported] = useState(false);
  const [pushPublicKey, setPushPublicKey] = useState<string>("");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    let active = true;
    const canPush =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    setSupported(canPush);
    if (!canPush) return;

    void (async () => {
      try {
        const res = await fetch("/api/dashboard/notifications", { cache: "no-store" });
        const data = (await res.json().catch(() => ({}))) as { pushPublicKey?: string | null };
        if (active && data.pushPublicKey) {
          setPushPublicKey(data.pushPublicKey);
        }
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const existing = reg ? await reg.pushManager.getSubscription() : null;
        if (active && existing) {
          setSubscribed(true);
        }
      } catch {
        // Ignore silent status lookup failure
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  async function enablePushAlerts() {
    if (!pushPublicKey) {
      setStatusMessage("Browser push notifications are not configured on the server yet.");
      return;
    }
    setBusy(true);
    setStatusMessage("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatusMessage("Notifications permission was not granted in this browser.");
        return;
      }
      const reg =
        (await navigator.serviceWorker.getRegistration("/sw.js")) ||
        (await navigator.serviceWorker.register("/sw.js"));
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(pushPublicKey),
        }));

      const res = await fetch("/api/dashboard/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "subscribe_push",
          subscription: sub.toJSON(),
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Could not save browser push subscription.");
      }
      setSubscribed(true);
      setStatusMessage("Browser alerts enabled for order updates, community moderation, and harvest drops.");
    } catch (error) {
      setStatusMessage(
        error instanceof Error ? error.message : "Unable to enable push notifications right now."
      );
    } finally {
      setBusy(false);
    }
  }

  if (!supported || !pushPublicKey) {
    return null;
  }

  return (
    <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--forest)]">
            Browser Alerts
          </p>
          <h2 className="mt-1 font-serif text-xl font-bold text-[var(--mud)]">
            Order &amp; Fresh Churn Push Notifications
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Receive instant browser alerts when your A2 Bilona order moves forward or your community post goes live.
          </p>
        </div>
        <button
          type="button"
          onClick={enablePushAlerts}
          disabled={busy || subscribed}
          className="shrink-0 rounded-full bg-[var(--forest)] px-5 py-2.5 text-xs font-bold text-white transition hover:opacity-95 disabled:opacity-60"
        >
          {subscribed ? "Push Alerts Enabled" : busy ? "Enabling..." : "Enable Push Alerts"}
        </button>
      </div>
      {statusMessage && (
        <p className="mt-3 text-xs font-medium text-[var(--mud)]">{statusMessage}</p>
      )}
    </section>
  );
}
