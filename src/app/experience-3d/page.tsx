import type { Metadata } from "next";
import Cinematic3DExperience from "@/components/Cinematic3DExperience";

export const metadata: Metadata = {
  title: "Explore Lado Organics in 3D | Lado Love Pure",
  description: "Step into the Lado Organics world. Explore a procedural 3D farm landscape and discover the live product collection.",
};

export default function Experience3DPage() {
  return <Cinematic3DExperience />;
}
