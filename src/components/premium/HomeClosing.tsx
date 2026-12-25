"use client";

import Image from "next/image";
import Link from "next/link";
import type { LocaleCode, ProductDTO } from "@/types/domain";
import { FARM_MAPS_URL } from "@/lib/farm-location";

const TEXT = {
  en: {
    stayKicker: "FARM STAY", stayTitle: "Stay in the Bhunga at our Pilani farm", stayBody: "A traditional round farm house for a quiet stay near the herd. Dates are confirmed directly with the Lado team.", stayAction: "See the Bhunga stay", night: "per night",
    askKicker: "QUESTIONS?", askTitle: "Order or ask on WhatsApp", askBody: "The team confirms stock, courier charge and payment before anything is sent.", ask: "Chat on WhatsApp", contact: "Contact us", map: "Farm on Google Maps",
  },
  hi: {
    stayKicker: "फ़ार्म स्टे", stayTitle: "पिलानी फ़ार्म की भुंगा में ठहरें", stayBody: "गायों के पास शांत ठहराव के लिए पारंपरिक गोल घर। तारीख की पुष्टि लाडो टीम सीधे करती है।", stayAction: "भुंगा स्टे देखें", night: "प्रति रात",
    askKicker: "कोई सवाल?", askTitle: "व्हाट्सऐप पर ऑर्डर करें या पूछें", askBody: "कुछ भी भेजने से पहले टीम स्टॉक, कूरियर शुल्क और भुगतान की पुष्टि करती है।", ask: "व्हाट्सऐप पर बात करें", contact: "संपर्क करें", map: "गूगल मैप पर फ़ार्म",
  },
  ma: {
    stayKicker: "फार्म स्टे", stayTitle: "पिलाणी फार्म री भुंगा में ठहरो", stayBody: "गायां कनै शांत ठहराव सारू पारंपरिक गोळ घर। तारीख लाडो टीम सीधी पक्की करै।", stayAction: "भुंगा स्टे देखो", night: "एक रात",
    askKicker: "कोई सवाल?", askTitle: "व्हाट्सऐप पर ऑर्डर करो या पूछो", askBody: "कीं भी भेजण सूं पैली टीम स्टॉक, कूरियर खर्चो अर भुगतान पक्को करै।", ask: "व्हाट्सऐप पर बात करो", contact: "संपर्क करो", map: "गूगल मैप पर फार्म",
  },
} satisfies Record<LocaleCode, Record<string, string>>;

export default function HomeClosing({ locale, products, whatsappNumber }: { locale: LocaleCode; products: ProductDTO[]; whatsappNumber: string }) {
  const text = TEXT[locale];
  const stay = products.find((product) => product.slug === "deep-work-bhunga-stay");
  const price = (stay?.variants.find((item) => item.isDefault) || stay?.variants[0])?.priceInr;

  return (
    <>
      <section className="lado-stay" aria-labelledby="lado-stay-heading">
        <div className="lado-stay-photo">
          <Image src="/images/lado-organics/Lado Organics Rustic Farm Showcase.png" alt="Lado Organics farm in Pilani" fill sizes="(max-width: 900px) 100vw, 50vw" />
        </div>
        <div className="lado-stay-copy">
          <p className="lado-kicker">{text.stayKicker}</p>
          <h2 id="lado-stay-heading">{text.stayTitle}</h2>
          <p>{text.stayBody}</p>
          {price ? <p className="lado-stay-price">₹{price.toLocaleString("en-IN")} <small>{text.night}</small></p> : null}
          <Link href="/store/deep-work-bhunga-stay" className="lado-cine-btn-forest">{text.stayAction} ↗</Link>
        </div>
      </section>

      <section className="lado-ask" aria-labelledby="lado-ask-heading">
        <p className="lado-kicker">{text.askKicker}</p>
        <h2 id="lado-ask-heading">{text.askTitle}</h2>
        <p>{text.askBody}</p>
        <div className="lado-ask-actions">
          {whatsappNumber ? (
            <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer" className="lado-cine-btn-gold">{text.ask} ↗</a>
          ) : (
            <Link href="/contact" className="lado-cine-btn-gold">{text.contact} ↗</Link>
          )}
          <a href={FARM_MAPS_URL} target="_blank" rel="noopener noreferrer" className="lado-cine-btn-glass">📍 {text.map} ↗</a>
        </div>
      </section>
    </>
  );
}
