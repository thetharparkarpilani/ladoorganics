"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale } from "@/context/LocaleContext";

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";
const whatsappHref = whatsappNumber.replace(/\\D/g, "");

const COPY = {
  en: {
    welcomeBar: "A LITTLE MORE LOVE IN EVERYDAY LIVING",
    heroKicker: "A warm welcome from Pilani, Rajasthan",
    heroTitle: "Come home to",
    heroEmphasis: "goodness.",
    heroDescription: "From our roots in the Tharparkar heritage to the little things that make a home feel special — discover thoughtful products, made with care and a whole lot of love.",
    shop: "Shop Lado",
    getToKnowUs: "Get to know us",
    rootNote: "ROOTED IN PILANI · INSPIRED BY TRADITION · LADO LOVE PURE",
    photoCaption: "A little goodness, from our home to yours",
    promisesLabel: "What makes Lado special",
    rootedTitle: "Rooted in heritage",
    rootedBody: "Inspired by the Tharparkar tradition",
    careTitle: "Made with care",
    careBody: "Thoughtful products, honest details",
    pilaniTitle: "From Pilani",
    pilaniBody: "A real place, a story worth sharing",
    shopKicker: "A LITTLE SOMETHING FOR EVERY HOME",
    shopTitle: "Find your Lado",
    shopEmphasis: "favourites.",
    shopDescription: "Explore our collection and discover the products that bring a little more care to everyday living.",
    dhoopTag: "HOME & RITUAL",
    dhoopName: "Tharparkar Dhoop",
    dhoopDescription: "A traditional non-food product for everyday rituals and calm, welcoming spaces.",
    dhoopAlt: "Original Lado Organics Tharparkar Dhoop packaging",
    gheeTag: "TRADITIONAL DAIRY",
    gheeName: "A2 Bilona Ghee",
    gheeDescription: "Discover our traditional dairy offering and view current pack options and availability in the shop.",
    gheeAlt: "Original Lado Organics collection artwork featuring Bilona Ghee",
    exploreProduct: "Explore product",
    visitShop: "Visit the Lado shop",
    otherCategories: "Looking for Milk or Kesar? Ask our team about current availability.",
    milkEnquiry: "Milk enquiries",
    kesarEnquiry: "Kesar enquiries",
    storyKicker: "A STORY THAT STARTS AT HOME",
    storyTitle: "Made with roots.",
    storyEmphasis: "Shared with love.",
    storyDescription: "Lado Organics brings together the heritage of the indigenous Tharparkar cow, traditional knowledge and a deep connection to Pilani, Rajasthan. We believe the best things begin with respect — for nature, for tradition and for the people around us.",
    readStory: "Read our story",
    leadKicker: "WE WOULD LOVE TO HEAR FROM YOU",
    leadTitle: "Questions, orders or a little hello?",
    leadDescription: "Talk to our team about products, availability, bulk enquiries or anything you would like to know before choosing Lado.",
    whatsapp: "Chat with us on WhatsApp",
    contact: "Talk to our team",
    whatsappMessage: "Hello Lado Organics, I would love to know more about your products."
  },
  hi: {
    welcomeBar: "रोज़मर्रा के जीवन में थोड़ा और प्यार",
    heroKicker: "पिलानी, राजस्थान से आपका हार्दिक स्वागत है",
    heroTitle: "अच्छाई के घर",
    heroEmphasis: "आइए।",
    heroDescription: "थारपारकर की विरासत और परंपरा से जुड़े Lado Organics के उत्पादों को जानें — रोज़मर्रा के जीवन के लिए सोच-समझकर चुनी गई चीज़ें, अपनापन और प्यार के साथ।",
    shop: "Lado की खरीदारी करें",
    getToKnowUs: "हमारे बारे में जानें",
    rootNote: "पिलानी में जड़ें · परंपरा से प्रेरित · LADO LOVE PURE",
    photoCaption: "हमारे घर से आपके घर तक थोड़ी अच्छाई",
    promisesLabel: "Lado को खास क्या बनाता है",
    rootedTitle: "विरासत से जुड़ा",
    rootedBody: "थारपारकर परंपरा से प्रेरित",
    careTitle: "देखभाल के साथ",
    careBody: "सोच-समझकर चुने उत्पाद, साफ़ जानकारी",
    pilaniTitle: "पिलानी से",
    pilaniBody: "एक असली जगह, साझा करने लायक कहानी",
    shopKicker: "हर घर के लिए कुछ खास",
    shopTitle: "Lado के पसंदीदा",
    shopEmphasis: "उत्पाद खोजें।",
    shopDescription: "हमारा संग्रह देखें और रोज़मर्रा के जीवन में देखभाल और अपनापन जोड़ने वाले उत्पाद जानें।",
    dhoopTag: "घर और पूजा",
    dhoopName: "थारपारकर धूप",
    dhoopDescription: "रोज़मर्रा के अनुष्ठानों और शांत, स्वागतपूर्ण स्थानों के लिए पारंपरिक गैर-खाद्य उत्पाद।",
    dhoopAlt: "Lado Organics थारपारकर धूप की मूल पैकेजिंग",
    gheeTag: "पारंपरिक डेयरी",
    gheeName: "A2 बिलोना घी",
    gheeDescription: "हमारे पारंपरिक डेयरी उत्पाद के पैक विकल्प और मौजूदा उपलब्धता दुकान में देखें।",
    gheeAlt: "बिलोना घी को दर्शाती Lado Organics की मूल संग्रह कलाकृति",
    exploreProduct: "उत्पाद देखें",
    visitShop: "Lado की दुकान देखें",
    otherCategories: "Milk या Kesar चाहिए? मौजूदा उपलब्धता के लिए हमारी टीम से पूछें।",
    milkEnquiry: "Milk के बारे में पूछें",
    kesarEnquiry: "Kesar के बारे में पूछें",
    storyKicker: "एक कहानी, जो घर से शुरू होती है",
    storyTitle: "जड़ों से जुड़ा।",
    storyEmphasis: "प्यार से साझा।",
    storyDescription: "Lado Organics में स्वदेशी थारपारकर गाय की विरासत, पारंपरिक ज्ञान और पिलानी, राजस्थान से गहरा जुड़ाव शामिल है। हमारा मानना है कि अच्छी शुरुआत प्रकृति, परंपरा और लोगों के प्रति सम्मान से होती है।",
    readStory: "हमारी कहानी पढ़ें",
    leadKicker: "हम आपसे बात करना चाहेंगे",
    leadTitle: "सवाल, ऑर्डर या बस नमस्ते?",
    leadDescription: "उत्पादों, उपलब्धता, थोक पूछताछ या Lado चुनने से पहले किसी भी जानकारी के लिए हमारी टीम से बात करें।",
    whatsapp: "WhatsApp पर बात करें",
    contact: "हमारी टीम से बात करें",
    whatsappMessage: "नमस्ते Lado Organics, मुझे आपके उत्पादों के बारे में और जानना है।"
  },
  ma: {
    welcomeBar: "रोज़ रै जीवन में थोड़ा और प्यार",
    heroKicker: "पिलानी, राजस्थान सूं थारो हार्दिक स्वागत है",
    heroTitle: "अच्छाई रै घर",
    heroEmphasis: "पधारो।",
    heroDescription: "थारपारकर री विरासत अर परंपरा सूं जुड़्या Lado Organics रा सामान नै जाणो — रोज़ रै जीवन खातर सोच-समझकर चुनी चीज़ां, अपनापे अर प्यार सूं।",
    shop: "Lado रो सामान देखो",
    getToKnowUs: "म्हारी कहाणी जाणो",
    rootNote: "पिलानी में जड़ें · परंपरा सूं प्रेरित · LADO LOVE PURE",
    photoCaption: "म्हारे घर सूं थारे घर तक थोड़ी अच्छाई",
    promisesLabel: "Lado नै खास काई बनावै",
    rootedTitle: "विरासत सूं जुड़्या",
    rootedBody: "थारपारकर री परंपरा सूं प्रेरित",
    careTitle: "ध्यान सूं बणाय्या",
    careBody: "सोच-समझकर चुना सामान, साफ बात",
    pilaniTitle: "पिलानी सूं",
    pilaniBody: "एक असली ठिकाणो, साझा करणी लायक कहाणी",
    shopKicker: "हर घर खातर कुछ खास",
    shopTitle: "Lado रा पसंदीदा",
    shopEmphasis: "सामान जाणो।",
    shopDescription: "म्हारो संग्रह देखो अर रोज़ रै काम आवैला सामान जाणो।",
    dhoopTag: "घर अर पूजा",
    dhoopName: "थारपारकर धूप",
    dhoopDescription: "रोज़ रै पूजा-पाठ अर शांत, अपनापो देण वाली जगह खातर पारंपरिक गैर-खाद्य सामान।",
    dhoopAlt: "Lado Organics थारपारकर धूप री असली पैकेजिंग",
    gheeTag: "पारंपरिक डेयरी",
    gheeName: "A2 बिलोना घी",
    gheeDescription: "म्हारो पारंपरिक डेयरी सामान रा पैक अर चालू उपलब्धता दुकान में देखो।",
    gheeAlt: "बिलोना घी दिखावै वाली Lado Organics री असली संग्रह कलाकृति",
    exploreProduct: "सामान देखो",
    visitShop: "Lado री दुकान देखो",
    otherCategories: "Milk या Kesar चाहिए? चालू उपलब्धता खातर म्हारी टीम सूं पूछो।",
    milkEnquiry: "Milk री जानकारी पूछो",
    kesarEnquiry: "Kesar री जानकारी पूछो",
    storyKicker: "एक कहाणी, जी घर सूं शुरू होवै",
    storyTitle: "जड़ां सूं जुड़्या।",
    storyEmphasis: "प्यार सूं साझा।",
    storyDescription: "Lado Organics में स्वदेशी थारपारकर गाय री विरासत, पुराणो ज्ञान अर पिलानी, राजस्थान सूं गहरो जुड़ाव है। म्हारो मानणो है कि अच्छी शुरुआत प्रकृति, परंपरा अर लोगां रै सम्मान सूं होवै।",
    readStory: "म्हारी कहाणी पढ़ो",
    leadKicker: "थां सूं बात करणी है",
    leadTitle: "सवाल, ऑर्डर या बस राम-राम?",
    leadDescription: "सामान, उपलब्धता, थोक पूछताछ या Lado चुनण सूं पैली कोई भी जानकारी खातर म्हारी टीम सूं बात करो।",
    whatsapp: "WhatsApp पर बात करो",
    contact: "म्हारी टीम सूं बात करो",
    whatsappMessage: "राम राम Lado Organics, म्हाने थारा सामान रै बारे में और जाणणो है।"
  }
} as const;

export default function LadoReimaginedHome() {
  const { locale } = useLocale();
  const copy = COPY[locale] || COPY.en;
  const productCards = [
    { name: copy.dhoopName, tag: copy.dhoopTag, description: copy.dhoopDescription, image: "/images/lado-organics/Lado Organics Tharparkar Dhoop Heritage Display.png", href: "/store/tharparkar-dhoop", alt: copy.dhoopAlt },
    { name: copy.gheeName, tag: copy.gheeTag, description: copy.gheeDescription, image: "/images/lado-organics/Lado Organics Natural Heritage Collection.png", href: "/store/a2-bilona-ghee", alt: copy.gheeAlt }
  ];

  return (
    <main id="home-main-content" className="lado-reimagined">
      <div className="lado-welcome-bar">LADO LOVE PURE <span aria-hidden="true">✳</span> {copy.welcomeBar}</div>
      <section className="lado-welcome-hero" aria-labelledby="lado-hero-title">
        <div className="lado-welcome-copy">
          <p className="lado-welcome-kicker">{copy.heroKicker}</p>
          <h1 id="lado-hero-title">{copy.heroTitle}<br /><em>{copy.heroEmphasis}</em></h1>
          <p>{copy.heroDescription}</p>
          <div className="lado-welcome-actions">
            <Link href="/store" className="lado-welcome-primary">{copy.shop} <span aria-hidden="true">↗</span></Link>
            <Link href="/our-story" className="lado-welcome-secondary">{copy.getToKnowUs}</Link>
          </div>
          <div className="lado-welcome-note"><span>✳</span> {copy.rootNote}</div>
        </div>
        <div className="lado-welcome-photo">
          <Image src="/images/lado-organics/Lado Organics Tharparkar Dhoop Retreat.png" alt={copy.dhoopAlt} fill priority sizes="(max-width: 850px) 100vw, 50vw" />
          <span className="lado-welcome-photo-caption">{copy.photoCaption}</span>
        </div>
      </section>

      <section className="lado-welcome-promises" aria-label={copy.promisesLabel}>
        <div><b>✳</b><span><strong>{copy.rootedTitle}</strong><small>{copy.rootedBody}</small></span></div>
        <div><b>♡</b><span><strong>{copy.careTitle}</strong><small>{copy.careBody}</small></span></div>
        <div><b>⌂</b><span><strong>{copy.pilaniTitle}</strong><small>{copy.pilaniBody}</small></span></div>
      </section>

      <section className="lado-shop-home" id="shop" aria-labelledby="lado-shop-title">
        <div className="lado-shop-heading">
          <div><p className="lado-welcome-kicker">{copy.shopKicker}</p><h2 id="lado-shop-title">{copy.shopTitle}<br /><em>{copy.shopEmphasis}</em></h2></div>
          <p>{copy.shopDescription}</p>
        </div>
        <div className="lado-shop-cards">
          {productCards.map((product) => (
            <Link href={product.href} className="lado-shop-card" key={product.href}>
              <div className="lado-shop-card-photo"><Image src={product.image} alt={product.alt} fill sizes="(max-width: 600px) 42vw, (max-width: 850px) 50vw, 33vw" /></div>
              <div className="lado-shop-card-copy"><small>{product.tag}</small><strong>{product.name}</strong><span>{product.description}</span><div className="lado-shop-card-cta"><span>{copy.exploreProduct}</span><b aria-hidden="true">↗</b></div></div>
            </Link>
          ))}
        </div>
        <div className="lado-shop-all"><Link href="/store" className="lado-welcome-primary">{copy.visitShop} <span aria-hidden="true">↗</span></Link></div>
        <div className="lado-shop-enquiry">
          <p>{copy.otherCategories}</p>
          <div className="lado-shop-enquiry-links">
            <Link href="/contact?topic=milk">{copy.milkEnquiry} ↗</Link>
            <Link href="/contact?topic=kesar">{copy.kesarEnquiry} ↗</Link>
          </div>
        </div>
      </section>

      <section className="lado-heart-story" id="farm" aria-labelledby="lado-heart-title">
        <div className="lado-heart-story-copy">
          <p className="lado-welcome-kicker">{copy.storyKicker}</p>
          <h2 id="lado-heart-title">{copy.storyTitle}<br /><em>{copy.storyEmphasis}</em></h2>
          <p>{copy.storyDescription}</p>
          <Link href="/our-story" className="lado-welcome-secondary">{copy.readStory} <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="lado-heart-story-art"><Image src="/lado-organics-logo.svg" alt="Lado Organics — Lado Love Pure" fill sizes="(max-width: 850px) 100vw, 50vw" /></div>
      </section>

      <section className="lado-lead-band" aria-labelledby="lado-lead-title">
        <div><p className="lado-welcome-kicker">{copy.leadKicker}</p><h2 id="lado-lead-title">{copy.leadTitle}</h2><p>{copy.leadDescription}</p></div>
        {whatsappHref.length >= 8 ? <a className="lado-welcome-primary" href={"https://wa.me/" + whatsappHref + "?text=" + encodeURIComponent(copy.whatsappMessage)} target="_blank" rel="noreferrer">{copy.whatsapp} <span aria-hidden="true">↗</span></a> : <Link className="lado-welcome-primary" href="/contact">{copy.contact} <span aria-hidden="true">↗</span></Link>}
      </section>
    </main>
  );
}
