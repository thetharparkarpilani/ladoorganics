import Link from "next/link";
import type { LocaleCode } from "@/types/domain";

type Item = { q: string; a: string };
type Copy = { heading: string; title: string; items: Item[]; };

const SHIPPED_GOODS = new Set(["a2-bilona-ghee", "tharparkar-dhoop", "pure-kechua-khad"]);
const STAY = "deep-work-bhunga-stay";

// Every answer restates the published shipping and refund policies. Change the policy first, then this file.
const goods: Record<"en" | "hi", Copy> = {
  en: {
    heading: "BEFORE YOU ORDER",
    title: "Ordering, delivery and damage support.",
    items: [
      { q: "How is my order confirmed?", a: "Add it to your bag or ask on WhatsApp. Before dispatch, the Lado team confirms stock and any courier charge for your PIN code and cart weight." },
      { q: "When will it reach me?", a: "Standard orders are typically dispatched within 2–4 business days after team confirmation. Delhi-NCR generally takes 2–3 days after dispatch. Remote locations may need 5–7 business days." },
      { q: "Can I cancel or return it?", a: "You can cancel before dispatch. We do not accept returns." },
      { q: "What if it arrives damaged?", a: "If a glass jar arrives cracked, leaking or damaged, send us photos on WhatsApp or through Customer Support within 24 hours of delivery so the team can help with a replacement." },
    ],
  },
  hi: {
    heading: "ऑर्डर से पहले",
    title: "ऑर्डर, डिलीवरी और नुकसान होने पर मदद।",
    items: [
      { q: "मेरा ऑर्डर कैसे पक्का होता है?", a: "बैग में जोड़ें या व्हाट्सऐप पर पूछें। भेजने से पहले लाडो टीम स्टॉक और आपके पिन कोड व वज़न के हिसाब से कूरियर शुल्क की पुष्टि करती है।" },
      { q: "सामान कब पहुँचेगा?", a: "टीम की पुष्टि के बाद सामान आम तौर पर 2–4 कार्य दिवस में भेजा जाता है। दिल्ली-एनसीआर में भेजने के बाद आम तौर पर 2–3 दिन लगते हैं। दूर के इलाकों में 5–7 कार्य दिवस लग सकते हैं।" },
      { q: "क्या ऑर्डर रद्द या वापस हो सकता है?", a: "भेजे जाने से पहले ऑर्डर रद्द कर सकते हैं। सामान वापस नहीं लिया जाता।" },
      { q: "सामान टूटा या खराब पहुँचे तो?", a: "काँच का जार टूटा, रिसता या खराब पहुँचे तो डिलीवरी के 24 घंटे के अंदर फ़ोटो व्हाट्सऐप या कस्टमर सपोर्ट पर भेजें, टीम बदलने में मदद करेगी।" },
    ],
  },
};

const stay: Record<"en" | "hi", Copy> = {
  en: {
    heading: "BEFORE YOU BOOK",
    title: "Booking and cancellation.",
    items: [
      { q: "How do I confirm my dates?", a: "Ask on WhatsApp. Availability is confirmed directly with the Lado team." },
      { q: "Can I cancel a booking?", a: "Cancellations made 7 days before check-in are eligible for full adjustment or refund." },
    ],
  },
  hi: {
    heading: "बुकिंग से पहले",
    title: "बुकिंग और रद्द करना।",
    items: [
      { q: "तारीख कैसे पक्की होगी?", a: "व्हाट्सऐप पर पूछें। उपलब्धता की पुष्टि लाडो टीम सीधे करती है।" },
      { q: "क्या बुकिंग रद्द हो सकती है?", a: "चेक-इन से 7 दिन पहले रद्द करने पर पूरा समायोजन या रिफंड मिल सकता है।" },
    ],
  },
};

export default function ProductOrderFaq({ slug, locale }: { slug: string; locale: LocaleCode }) {
  const set = slug === STAY ? stay : SHIPPED_GOODS.has(slug) ? goods : null;
  if (!set) return null;
  // Marwari readers get the Hindi text until a reviewed Marwari translation exists.
  const lang = locale === "en" ? "en" : "hi";
  const copy = set[lang];

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: copy.items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };

  return (
    <section className="product-detail-origin" lang={lang}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }}
      />
      <div className="product-detail-origin-heading">
        <p className="product-detail-kicker">{copy.heading}</p>
        <h2>{copy.title}</h2>
      </div>
      <div className="mt-5 divide-y divide-[#495436]/15">
        {copy.items.map((item) => (
          <details key={item.q} className="py-3">
            <summary className="cursor-pointer text-sm font-bold text-[#3c523c]">{item.q}</summary>
            <p className="mt-2 text-sm leading-relaxed text-[#56604d]">{item.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-4 flex flex-wrap gap-4 text-xs font-bold text-[#164028]">
        {slug !== STAY && <Link href="/policies/shipping" className="underline">{lang === "en" ? "Shipping policy" : "शिपिंग नीति"}</Link>}
        <Link href="/policies/refunds" className="underline">{lang === "en" ? "Refund policy" : "रिफंड नीति"}</Link>
      </p>
    </section>
  );
}
