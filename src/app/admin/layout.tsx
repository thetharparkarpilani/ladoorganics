import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import AdminShell from "@/components/AdminShell";
import { verifyAdminAccessToken } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lado Admin | Business OS",
  manifest: "/admin-manifest.json",
  robots: { index: false, follow: false },
  appleWebApp: {
    capable: true,
    title: "Lado Admin",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/admin-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/admin-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/admin-icon-192.png",
  },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("lado_sb_access")?.value;
  const { actor, signedInEmail } = await verifyAdminAccessToken(accessToken);

  if (!actor) {
    if (!signedInEmail) {
      redirect("/login?next=/admin&auth=required");
    }
    // Logged in as a regular customer / non-staff email: never render AdminShell or tabs.
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0b2416] px-4 text-[#fffaf0]">
        <div className="w-full max-w-md rounded-2xl border border-[#e9c76b]/35 bg-[#123320] p-7 text-center shadow-2xl space-y-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#e9c76b]">Access Restricted</p>
          <h1 className="font-serif text-2xl font-bold">Staff access required</h1>
          <p className="text-sm opacity-80 leading-relaxed">
            You are signed in as <strong>{signedInEmail}</strong>, which is not an active staff or owner account for Lado Admin.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/login?next=/admin&auth=required"
              className="rounded-full bg-[#e9c76b] px-5 py-2.5 text-xs font-bold text-[#0b2416] hover:opacity-90"
            >
              Switch account
            </Link>
            <Link
              href="/"
              className="rounded-full border border-[#e9c76b]/45 px-5 py-2.5 text-xs font-bold text-[#fffaf0] hover:bg-white/10"
            >
              Back to storefront
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return <AdminShell>{children}</AdminShell>;
}
