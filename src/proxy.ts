import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ACCESS_COOKIE = "lado_sb_access";
const REFRESH_COOKIE = "lado_sb_refresh";
const SECURE_SESSION_COOKIE = "lado_secure_session";

function tokenExpiry(token: string): number | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = JSON.parse(atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=")));
    return typeof decoded.exp === "number" ? decoded.exp : null;
  } catch {
    return null;
  }
}

function setForwardedCookies(req: NextRequest, accessToken: string, refreshToken: string) {
  const headers = new Headers(req.headers);
  const cookies = new Map(req.cookies.getAll().map((cookie) => [cookie.name, cookie.value]));
  cookies.set(ACCESS_COOKIE, accessToken);
  cookies.set(REFRESH_COOKIE, refreshToken);
  cookies.set(SECURE_SESSION_COOKIE, "1");
  headers.set("cookie", Array.from(cookies.entries()).map(([name, value]) => name + "=" + value).join("; "));
  return headers;
}

function clearSession(response: NextResponse) {
  response.cookies.set(ACCESS_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
  response.cookies.set(SECURE_SESSION_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
}

export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const isApiRoute = path.startsWith("/api/");
  const isMutatingMethod =
    req.method === "POST" || req.method === "PUT" || req.method === "PATCH" || req.method === "DELETE";

  // Global CSRF defense-in-depth: block browser cross-origin mutations on cookie-authenticated APIs.
  // Webhooks (HMAC) and internal cron workers (Bearer secret) are explicitly exempt.
  if (
    isApiRoute &&
    isMutatingMethod &&
    !path.startsWith("/api/payments/webhook") &&
    !path.startsWith("/api/internal/")
  ) {
    const origin = req.headers.get("origin");
    if (origin && origin !== req.nextUrl.origin) {
      return NextResponse.json(
        { error: "Cross-origin request blocked." },
        { status: 403, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  const isCommunityPage = path === "/community" || path.startsWith("/community/");
  const isRestrictedDashboardNotice = path === "/dashboard" && req.nextUrl.searchParams.get("restricted") === "true";
  const isDashboardPage = path.startsWith("/dashboard");
  const isDashboardApi = path.startsWith("/api/dashboard");
  const isAdminPage = path.startsWith("/admin");
  const isAdminApi = path.startsWith("/api/admin");
  const hasSecureSession = Boolean(req.cookies.get(SECURE_SESSION_COOKIE)?.value?.trim());
  const accessToken = req.cookies.get(ACCESS_COOKIE)?.value || "";
  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value || "";
  const expiry = accessToken ? tokenExpiry(accessToken) : null;
  const needsRefresh = Boolean(refreshToken) && (!expiry || expiry <= Math.floor(Date.now() / 1000) + 60);

  if (needsRefresh) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    // A transient failure (network error or 5xx from Supabase) must not log the
    // user out: keep their cookies and let the route's own auth check decide.
    let transientFailure = false;

    if (supabaseUrl && supabaseKey) {
      try {
        const response = await fetch(supabaseUrl + "/auth/v1/token?grant_type=refresh_token", {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: supabaseKey },
          body: JSON.stringify({ refresh_token: refreshToken }),
          cache: "no-store",
          signal: AbortSignal.timeout(8000),
        });
        const tokens = await response.json();

        if (response.ok && typeof tokens.access_token === "string" && typeof tokens.refresh_token === "string") {
          const headers = setForwardedCookies(req, tokens.access_token, tokens.refresh_token);
          const next = NextResponse.next({ request: { headers } });
          const secure = process.env.NODE_ENV === "production";
          const maxAge = Math.max(60, Number(tokens.expires_in) || 3600);
          next.cookies.set(ACCESS_COOKIE, tokens.access_token, {
            httpOnly: true, secure, sameSite: "lax", path: "/",
            maxAge,
          });
          next.cookies.set(REFRESH_COOKIE, tokens.refresh_token, {
            httpOnly: true, secure, sameSite: "lax", path: "/",
            maxAge: 60 * 60 * 24 * 30,
          });
          next.cookies.set(SECURE_SESSION_COOKIE, "1", {
            httpOnly: true, secure, sameSite: "lax", path: "/",
            maxAge,
          });
          return next;
        }
        if (response.status >= 500) transientFailure = true;
      } catch (error) {
        console.error("Supabase session refresh failed:", error);
        transientFailure = true;
      }
    }

    if (transientFailure) {
      const degraded = NextResponse.next();
      if (isAdminPage || isDashboardPage || isDashboardApi || isAdminApi || isCommunityPage) {
        degraded.headers.set("Cache-Control", "private, no-store");
      }
      return degraded;
    }

    const expired = NextResponse.next();
    clearSession(expired);
    if (isCommunityPage) {
      const restricted = NextResponse.redirect(new URL("/dashboard?restricted=true", req.url));
      clearSession(restricted);
      return restricted;
    }
    if (isAdminPage) {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("next", path);
      loginUrl.searchParams.set("auth", "required");
      const login = NextResponse.redirect(loginUrl);
      clearSession(login);
      return login;
    }
    if (isDashboardPage && !isRestrictedDashboardNotice) {
      const login = NextResponse.redirect(new URL("/login?auth=required", req.url));
      clearSession(login);
      return login;
    }
    if (isDashboardApi || isAdminApi) {
      const unauthorized = NextResponse.json({ error: "Your session has expired. Please sign in again." }, {
        status: 401,
        headers: { "Cache-Control": "private, no-store" },
      });
      clearSession(unauthorized);
      return unauthorized;
    }
    return expired;
  }

  if (isCommunityPage && !hasSecureSession) {
    return NextResponse.redirect(new URL("/dashboard?restricted=true", req.url));
  }

  if (isDashboardPage && !isRestrictedDashboardNotice && (!accessToken || !expiry || expiry <= Math.floor(Date.now() / 1000))) {
    const login = NextResponse.redirect(new URL("/login?auth=required", req.url));
    clearSession(login);
    return login;
  }

  if (isAdminPage && (!accessToken || !expiry || expiry <= Math.floor(Date.now() / 1000))) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("next", path);
    loginUrl.searchParams.set("auth", "required");
    const login = NextResponse.redirect(loginUrl);
    clearSession(login);
    return login;
  }

  // Every /admin/* page requires a verified unexpired session cookie at the edge
  // AND a verified active staff/owner role in src/app/admin/layout.tsx (Node).
  // Every /api/admin/* endpoint also performs its own capability check.
  const response = NextResponse.next();
  if (isAdminPage || isAdminApi || isDashboardPage || isDashboardApi || isCommunityPage) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export const config = {
  matcher: ["/community", "/community/:path*", "/dashboard/:path*", "/admin", "/admin/:path*", "/api/:path*"],
};
