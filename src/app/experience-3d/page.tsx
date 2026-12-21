import type { Metadata } from "next";
import Cinematic3DExperience from "@/components/Cinematic3DExperience";
import { buildConnectCardImageUrl } from "@/lib/connect-card";

const cardImage = buildConnectCardImageUrl({
  title: "Explore Lado Organics in 3D",
  subtitle: "Walk our Pilani farm homestead in interactive 3D · Tharparkar herd, Bilona & Bhunga",
  tag: "3D HERITAGE FARM TOUR",
  path: "/experience-3d",
});

export const metadata: Metadata = {
  title: "Explore Lado Organics in 3D | Lado Love Pure",
  description: "Step into the Lado Organics world. Explore a procedural 3D farm landscape and discover the live product collection.",
  alternates: { canonical: "/experience-3d" },
  openGraph: {
    type: "website",
    title: "Explore Lado Organics in 3D | Lado Love Pure",
    description: "Walk through Lado Organics' Pilani homestead in interactive 3D.",
    url: "https://ladoorganics.in/experience-3d",
    images: [{ url: cardImage, width: 1200, height: 630, alt: "Lado Organics 3D Farm Connect Card" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Explore Lado Organics in 3D | Lado Love Pure",
    description: "Walk through Lado Organics' Pilani homestead in interactive 3D.",
    images: [cardImage],
  },
};

export default function Experience3DPage() {
  return <Cinematic3DExperience />;
}
