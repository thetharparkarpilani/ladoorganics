"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PKCE_VERIFIER_KEY, POST_AUTH_REDIRECT_KEY, sanitizeNextPath } from "@/lib/auth-redirect";

function clearPkceStorage() {
  window.sessionStorage.removeItem(PKCE_VERIFIER_KEY);
  window.localStorage.removeItem(PKCE_VERIFIER_KEY);
  window.sessionStorage.removeItem(POST_AUTH_REDIRECT_KEY);
  window.localStorage.removeItem(POST_AUTH_REDIRECT_KEY);
}

export default function AuthCallbackPage() {
  const [message, setMessage] = useState("Completing your secure Google sign-in...");

  useEffect(() => {
    let active = true;

    async function completeSignIn() {
      const params = new URLSearchParams(window.location.search);
      const error = params.get("error_description") || params.get("error");
      const code = params.get("code");
      const fromSession = window.sessionStorage.getItem(PKCE_VERIFIER_KEY);
      const codeVerifier = fromSession || window.localStorage.getItem(PKCE_VERIFIER_KEY);
      const requestedNext = fromSession
        ? window.sessionStorage.getItem(POST_AUTH_REDIRECT_KEY)
        : window.localStorage.getItem(POST_AUTH_REDIRECT_KEY);

      try {
        if (error || !code || !codeVerifier) {
          if (active) setMessage(error ? error.replace(/\+/g, " ") : "Sign-in could not be completed. Please return and try again.");
          return;
        }

        const response = await fetch("/api/auth/google/exchange", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code, codeVerifier }),
        });
        const result = (await response.json().catch(() => ({}))) as { error?: string };

        if (!response.ok) throw new Error(result.error || "Google sign-in failed.");
        if (active) {
          const safeNext = sanitizeNextPath(requestedNext);
          setMessage("Welcome to Lado Organics. Redirecting...");
          window.location.replace(safeNext);
        }
      } catch (err) {
        if (active) setMessage(err instanceof Error ? err.message : "Google sign-in failed. Please try again.");
      } finally {
        clearPkceStorage();
      }
    }

    void completeSignIn();
    return () => { active = false; };
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center bg-[var(--bg)] px-4">
      <div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center shadow-xl">
        <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[#3b2314] text-[#fbbf24]">
          <i className="fas fa-leaf" aria-hidden="true" />
        </div>
        <h1 className="mb-3 text-2xl font-serif font-bold">My Lado Journey</h1>
        <p className="text-sm text-[var(--muted)]" role="status">{message}</p>
        <Link href="/" className="mt-6 inline-block text-sm font-semibold text-[var(--terracotta)] underline">Return to Lado Organics</Link>
      </div>
    </main>
  );
}
