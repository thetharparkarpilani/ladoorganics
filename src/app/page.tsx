import LadoReimaginedHome from "@/components/LadoReimaginedHome";

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";

export default function HomePage() {
  return <LadoReimaginedHome whatsappNumber={whatsappNumber} />;
}
