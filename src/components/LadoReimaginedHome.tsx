import Image from "next/image";
import Link from "next/link";

const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "";
const whatsappHref = whatsappNumber.replace(/\D/g, "");
const productCards = [
  { name: "Tharparkar Dhoop", tag: "HOME & RITUAL", description: "A traditional non-food product for everyday rituals and calm, welcoming spaces.", image: "/images/lado-organics/Lado Organics Tharparkar Dhoop Heritage Display.png", href: "/store/tharparkar-dhoop", alt: "Original Lado Organics Tharparkar Dhoop packaging" },
  { name: "A2 Bilona Ghee", tag: "TRADITIONAL DAIRY", description: "Discover our traditional dairy offering and view current pack options and availability in the shop.", image: "/images/lado-organics/Lado Organics Natural Heritage Collection.png", href: "/store/a2-bilona-ghee", alt: "Original Lado Organics collection artwork featuring Bilona Ghee" },
];

export default function LadoReimaginedHome() {
  return (
    <main id="home-main-content" className="lado-reimagined">
      <div className="lado-welcome-bar">LADO LOVE PURE <span aria-hidden="true">✳</span> A LITTLE MORE LOVE IN EVERYDAY LIVING</div>
      <section className="lado-welcome-hero" aria-labelledby="lado-hero-title">
        <div className="lado-welcome-copy">
          <p className="lado-welcome-kicker">A warm welcome from Pilani, Rajasthan</p>
          <h1 id="lado-hero-title">Come home to<br /><em>goodness.</em></h1>
          <p>From our roots in the Tharparkar heritage to the little things that make a home feel special — discover thoughtful products, made with care and a whole lot of love.</p>
          <div className="lado-welcome-actions">
            <Link href="/store" className="lado-welcome-primary">Shop Lado <span aria-hidden="true">↗</span></Link>
            <Link href="/our-story" className="lado-welcome-secondary">Get to know us</Link>
          </div>
          <div className="lado-welcome-note"><span>✳</span> ROOTED IN PILANI <span>·</span> INSPIRED BY TRADITION <span>·</span> LADO LOVE PURE</div>
        </div>
        <div className="lado-welcome-photo">
          <Image src="/images/lado-organics/Lado Organics Tharparkar Dhoop Retreat.png" alt="Original Lado Organics Tharparkar Dhoop packaging in a traditional setting" fill priority sizes="(max-width: 850px) 100vw, 50vw" />
          <span className="lado-welcome-photo-caption">A little goodness, from our home to yours</span>
        </div>
      </section>

      <section className="lado-welcome-promises" aria-label="What makes Lado special">
        <div><b>✳</b><span><strong>Rooted in heritage</strong><small>Inspired by the Tharparkar tradition</small></span></div>
        <div><b>♡</b><span><strong>Made with care</strong><small>Thoughtful products, honest details</small></span></div>
        <div><b>⌂</b><span><strong>From Pilani</strong><small>A real place, a story worth sharing</small></span></div>
      </section>

      <section className="lado-shop-home" id="shop" aria-labelledby="lado-shop-title">
        <div className="lado-shop-heading">
          <div><p className="lado-welcome-kicker">A LITTLE SOMETHING FOR EVERY HOME</p><h2 id="lado-shop-title">Find your Lado<br /><em>favourites.</em></h2></div>
          <p>Explore our collection and discover the products that bring a little more care to everyday living.</p>
        </div>
        <div className="lado-shop-cards">
          {productCards.map((product) => (
            <Link href={product.href} className="lado-shop-card" key={product.href}>
              <div className="lado-shop-card-photo"><Image src={product.image} alt={product.alt} fill sizes="(max-width: 600px) 42vw, (max-width: 850px) 50vw, 33vw" /></div>
              <div className="lado-shop-card-copy"><small>{product.tag}</small><strong>{product.name}</strong><span>{product.description}</span><div className="lado-shop-card-cta"><span>Explore product</span><b aria-hidden="true">↗</b></div></div>
            </Link>
          ))}
        </div>
        <div className="lado-shop-all"><Link href="/store" className="lado-welcome-primary">Visit the Lado shop <span aria-hidden="true">↗</span></Link></div>
        <div className="lado-shop-enquiry">
          <p>Looking for Milk or Kesar? Ask our team about current availability.</p>
          <div className="lado-shop-enquiry-links">
            <Link href="/contact?topic=milk">Milk enquiries ↗</Link>
            <Link href="/contact?topic=kesar">Kesar enquiries ↗</Link>
          </div>
        </div>
      </section>

      <section className="lado-heart-story" id="farm" aria-labelledby="lado-heart-title">
        <div className="lado-heart-story-copy">
          <p className="lado-welcome-kicker">A STORY THAT STARTS AT HOME</p>
          <h2 id="lado-heart-title">Made with roots.<br /><em>Shared with love.</em></h2>
          <p>Lado Organics brings together the heritage of the indigenous Tharparkar cow, traditional knowledge and a deep connection to Pilani, Rajasthan. We believe the best things begin with respect — for nature, for tradition and for the people around us.</p>
          <Link href="/our-story" className="lado-welcome-secondary">Read our story <span aria-hidden="true">↗</span></Link>
        </div>
        <div className="lado-heart-story-art"><Image src="/lado-organics-logo.svg" alt="Lado Organics — Lado Love Pure" fill sizes="(max-width: 850px) 100vw, 50vw" /></div>
      </section>

      <section className="lado-lead-band" aria-labelledby="lado-lead-title">
        <div><p className="lado-welcome-kicker">WE WOULD LOVE TO HEAR FROM YOU</p><h2 id="lado-lead-title">Questions, orders or a little hello?</h2><p>Talk to our team about products, availability, bulk enquiries or anything you would like to know before choosing Lado.</p></div>
        {whatsappHref.length >= 8 ? <a className="lado-welcome-primary" href={`https://wa.me/${whatsappHref}?text=${encodeURIComponent("Hello Lado Organics, I would love to know more about your products.")}`} target="_blank" rel="noreferrer">Chat with us on WhatsApp <span aria-hidden="true">↗</span></a> : <Link className="lado-welcome-primary" href="/contact">Talk to our team <span aria-hidden="true">↗</span></Link>}
      </section>
    </main>
  );
}
