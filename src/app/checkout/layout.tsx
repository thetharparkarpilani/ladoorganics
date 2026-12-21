import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Checkout | Lado Organics",
  description: "Review your Pilani farm selection and complete delivery and payment details.",
  robots: { index: false, follow: false },
};

export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return children;
}