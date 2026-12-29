"use client";

import { useRouter } from "next/navigation";
import AuthModal from "@/components/AuthModal";

export default function LoginPage() {
  const router = useRouter();
  return (
    <main className="min-h-screen">
      <AuthModal isOpen inline onClose={() => { router.push("/"); }} />
    </main>
  );
}
