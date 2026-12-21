"use client";

import { useState, type FormEvent } from "react";
import { PKCE_VERIFIER_KEY, POST_AUTH_REDIRECT_KEY, sanitizeNextPath } from "@/lib/auth-redirect";

function base64UrlEncode(bytes: Uint8Array) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export default function EmailMagicLinkForm() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ kind: "idle" | "sent" | "error"; text: string }>({
    kind: "idle",
    text: "",
  });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setStatus({ kind: "error", text: "Please enter a valid email address." });
      return;
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) {
      setStatus({
        kind: "error",
        text: "Email sign-in is not configured yet. Please use Google Sign-In above.",
      });
      return;
    }

    setSending(true);
    setStatus({ kind: "idle", text: "" });
    try {
      const verifierBytes = new Uint8Array(48);
      crypto.getRandomValues(verifierBytes);
      const verifier = base64UrlEncode(verifierBytes);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
      const challenge = base64UrlEncode(new Uint8Array(digest));

      window.localStorage.setItem(PKCE_VERIFIER_KEY, verifier);
      const requestedNext = new URLSearchParams(window.location.search).get("next");
      const fallbackNext = sanitizeNextPath(window.location.pathname, "/dashboard");
      const safeNext = sanitizeNextPath(requestedNext, fallbackNext);
      window.localStorage.setItem(POST_AUTH_REDIRECT_KEY, safeNext);

      const redirectTo = `${window.location.origin}/auth/callback`;
      const res = await fetch(`${supabaseUrl}/auth/v1/otp?redirect_to=${encodeURIComponent(redirectTo)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: supabaseKey,
        },
        body: JSON.stringify({
          email: cleaned,
          create_user: true,
          code_challenge: challenge,
          code_challenge_method: "s256",
          data: {},
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { msg?: string; message?: string; error_description?: string };
      if (!res.ok) {
        window.localStorage.removeItem(PKCE_VERIFIER_KEY);
        window.localStorage.removeItem(POST_AUTH_REDIRECT_KEY);
        setStatus({
          kind: "error",
          text: data.msg || data.message || data.error_description || "Unable to send sign-in link right now.",
        });
        return;
      }

      setStatus({
        kind: "sent",
        text: `Check ${cleaned} and tap the sign-in link in this same browser to finish logging in.`,
      });
    } catch {
      window.localStorage.removeItem(PKCE_VERIFIER_KEY);
      window.localStorage.removeItem(POST_AUTH_REDIRECT_KEY);
      setStatus({
        kind: "error",
        text: "Network error while sending sign-in link. Please try again.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
      <div>
        <label htmlFor="lado-magic-email" className="block text-xs font-bold uppercase tracking-wider text-[var(--mud)]">
          Sign in with Email Magic Link
        </label>
        <p className="mt-0.5 text-[11px] text-[var(--muted)]">
          We send a passwordless one-click sign-in link straight to your inbox.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="lado-magic-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          required
          className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm outline-none focus:border-[#143620]"
        />
        <button
          type="submit"
          disabled={sending}
          className="rounded-xl bg-[#143620] px-4 py-2.5 text-xs font-bold text-[#faf4e6] transition hover:opacity-95 disabled:opacity-60"
        >
          {sending ? "Sending..." : "Send Link"}
        </button>
      </div>
      {status.kind === "sent" && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
          {status.text}
        </p>
      )}
      {status.kind === "error" && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-900">
          {status.text}
        </p>
      )}
    </form>
  );
}
