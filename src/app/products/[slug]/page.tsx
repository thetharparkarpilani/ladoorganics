import { permanentRedirect } from "next/navigation";

export default async function LegacyProductPage(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  permanentRedirect(`/store/${encodeURIComponent(slug)}`);
}
