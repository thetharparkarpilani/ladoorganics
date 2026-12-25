import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In | Lado Organics",
  description: "Sign in securely to your Lado Organics account using Google or email.",
  robots: { index: false, follow: false },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}