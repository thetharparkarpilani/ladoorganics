export type KnowledgeResource = {
  id: string;
  category: string;
  title: string;
  description: string;
  format: string;
  fileSize: string;
};

export const KNOWLEDGE_RESOURCES: KnowledgeResource[] = [
  {
    id: "bilona-process",
    category: "Traditional Dairy",
    title: "The Vedic Bilona Process",
    description:
      "A comprehensive guide to culturing A2 milk into curd and hand-churning it in wooden Bilonas to preserve nutritional integrity.",
    format: "PDF Guide",
    fileSize: "2.4 MB",
  },
  {
    id: "tharparkar-heritage",
    category: "Indigenous Breed",
    title: "Tharparkar Cow Heritage",
    description:
      "Documentation of the drought-resistant, highly resilient Tharparkar breed native to the Thar desert and their role in rural ecosystems.",
    format: "Research Summary",
    fileSize: "1.8 MB",
  },
  {
    id: "biogas-vermicompost",
    category: "Circular Economy",
    title: "Biogas to Vermicompost Manual",
    description:
      "Step-by-step methodology for converting anaerobic biogas slurry into nutrient-rich Kechua Khad for organic farming.",
    format: "Workshop PDF",
    fileSize: "3.1 MB",
  },
  {
    id: "mud-architecture",
    category: "Sustainable Living",
    title: "Bhunga Mud Architecture",
    description:
      "Architectural blueprints and thermal benefits of traditional Rajasthani mud houses utilized in our Deep Work farm stays.",
    format: "Design Whitepaper",
    fileSize: "4.5 MB",
  },
];
