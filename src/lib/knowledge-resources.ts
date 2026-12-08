export type KnowledgeResource = {
  id: string;
  category: string;
  title: string;
  description: string;
  format: string;
  href: string;
  actionLabel: string;
};

export const KNOWLEDGE_RESOURCES: KnowledgeResource[] = [
  {
    id: "bilona-process",
    category: "Traditional Dairy",
    title: "The Vedic Bilona Process",
    description:
      "A comprehensive guide to culturing A2 milk into curd and hand-churning it in wooden Bilonas to preserve nutritional integrity.",
    format: "Interactive Stage Guide",
    href: "/knowledge#bilona-process",
    actionLabel: "Explore 5 Bilona Stages →",
  },
  {
    id: "tharparkar-heritage",
    category: "Indigenous Breed",
    title: "Tharparkar Cow Heritage",
    description:
      "Documentation of the drought-resistant, highly resilient Tharparkar breed native to the Thar desert and their role in rural ecosystems.",
    format: "Pilani Farm Monograph",
    href: "/our-story",
    actionLabel: "Read Herd Story →",
  },
  {
    id: "biogas-vermicompost",
    category: "Circular Economy",
    title: "Biogas to Vermicompost Manual",
    description:
      "Step-by-step methodology for converting anaerobic biogas slurry into nutrient-rich Kechua Khad for organic farming.",
    format: "Circular Farm Guide",
    href: "/knowledge#ecosystem-pillars",
    actionLabel: "View Circular Cycle →",
  },
  {
    id: "mud-architecture",
    category: "Sustainable Living",
    title: "Bhunga Mud Architecture",
    description:
      "Architectural principles and natural thermal comfort of traditional Rajasthani mud houses utilized in our Deep Work farm stays.",
    format: "Pilani Architecture Note",
    href: "/store/deep-work-bhunga-stay",
    actionLabel: "Explore Bhunga Stays →",
  },
];
