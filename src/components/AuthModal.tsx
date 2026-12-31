"use client";

import EmailMagicLinkForm from "./EmailMagicLinkForm";
import { PKCE_VERIFIER_KEY, POST_AUTH_REDIRECT_KEY, sanitizeNextPath } from "@/lib/auth-redirect";

import React, { useEffect, useState } from "react";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  inline?: boolean;
}

function base64UrlEncode(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export default function AuthModal({ isOpen, onClose, inline = false }: AuthModalProps) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isOpen || inline) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, inline, onClose]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setMessage("");

    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (!supabaseUrl || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
        throw new Error("Google sign-in is not configured yet. Please contact Lado Organics.");
      }

      const randomBytes = crypto.getRandomValues(new Uint8Array(32));
      const verifier = base64UrlEncode(randomBytes);
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
      const challenge = base64UrlEncode(new Uint8Array(digest));
      window.sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
      window.localStorage.removeItem(PKCE_VERIFIER_KEY);
      const requestedNext = new URLSearchParams(window.location.search).get("next");
      const safeNext = sanitizeNextPath(requestedNext);
      window.sessionStorage.setItem(POST_AUTH_REDIRECT_KEY, safeNext);
      window.localStorage.removeItem(POST_AUTH_REDIRECT_KEY);

      const redirectTo = `${window.location.origin}/auth/callback`;
      const authorizeUrl = new URL(`${supabaseUrl.replace(/\/$/, "")}/auth/v1/authorize`);
      authorizeUrl.searchParams.set("provider", "google");
      authorizeUrl.searchParams.set("redirect_to", redirectTo);
      authorizeUrl.searchParams.set("code_challenge", challenge);
      authorizeUrl.searchParams.set("code_challenge_method", "s256");

      window.location.assign(authorizeUrl.toString());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Unable to start Google sign-in.");
      setLoading(false);
    }
  };

  return (
    <div
      className={
        inline
          ? "flex min-h-[75vh] items-center justify-center bg-gradient-to-b from-[#faf4e6] to-[#f4ecda] px-4 py-12"
          : "fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      }
    >
      <div
        role={inline ? undefined : "dialog"}
        aria-modal={inline ? undefined : "true"}
        aria-labelledby="lado-auth-title"
        className="relative w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl sm:p-8"
      >
        <button onClick={onClose} className="absolute right-4 top-4 text-xs font-bold uppercase tracking-widest opacity-60 transition hover:opacity-100" aria-label="Close sign-in">{inline ? "Home ↗" : "Close"}</button>

        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#e9c76b]/60 bg-[#123320] text-[#e9c76b]">
            <svg viewBox="0 0 24 24" className="h-6 w-6 stroke-current fill-none" strokeWidth="1.8" aria-hidden="true">
              <path d="M17 8C8 10 5.9 16.17 3.82 21.34L5.71 22l1-2.3A4.49 4.49 0 0 0 8 20C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75" />
            </svg>
          </div>
          <h2 id="lado-auth-title" className="mb-2 text-2xl font-serif font-bold text-[#123320]">My Lado Journey</h2>
          <p className="text-xs opacity-80">Sign in securely to access your Pilani customer account.</p>
        </div>

        {message && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">{message}</div>}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-[var(--border)] bg-white px-5 py-3.5 text-sm font-bold text-[#262626] shadow-sm transition hover:bg-stone-50 disabled:cursor-wait disabled:opacity-60"
        >
          <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 3.06 13.22l7.98 6.19C12.93 13.72 18.02 9.5 24 9.5Z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 37.95 46.98 31.8 46.98 24.55Z" />
            <path fill="#FBBC05" d="M11.04 28.59A14.4 14.4 0 0 1 10.27 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.52 2.58 10.78l8.46-6.19Z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.45-4.88 2.3-8.18 2.3-5.98 0-11.07-4.22-12.96-9.91l-8.46 6.19C6.03 42.62 14.14 48 24 48Z" />
          </svg>
          {loading ? "Connecting to Google..." : "Continue with Google"}
        </button>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-[var(--border)]" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--muted)]">Or continue with email</span>
          <div className="h-px flex-1 bg-[var(--border)]" />
        </div>
        <EmailMagicLinkForm />
        <p className="mt-5 text-center text-[10px] leading-relaxed text-[var(--muted)]">By continuing, you agree to use your Google account or verified email to create or access your Lado Organics customer account.</p>
      </div>
    </div>
  );
}
