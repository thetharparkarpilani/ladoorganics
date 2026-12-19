import { permanentRedirect } from "next/navigation";

export const metadata = {
  title: "About Lado Organics | Lado Love Pure",
  description: "Discover the story and values of Lado Organics, rooted in Pilani, Rajasthan.",
  alternates: { canonical: "/our-story" },
};

export default function AboutPage(): never {
  permanentRedirect("/our-story");
}
