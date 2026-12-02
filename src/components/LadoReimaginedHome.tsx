"use client";

import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";

const pillars = [
  { number: "01", title: "A2 Bilona Ghee", detail: "Traditional Bilona process, rooted in the Tharparkar cow heritage.", href: "/store/a2-bilona-ghee", tag: "Dairy" },
  { number: "02", title: "Tharparkar Dhoop", detail: "A traditional non-food product, made for everyday rituals and calm spaces.", href: "/store/tharparkar-dhoop", tag: "Home & ritual" },
  { number: "03", title: "Vermicompost", detail: "A thoughtful return to the soil for gardens and growing spaces.", href: "/store/pure-kechua-khad", tag: "Soil care" },
];

export default function LadoReimaginedHome() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function subscribe(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim()) return;
    const subject = encodeURIComponent("Lado Organics updates");
    const body = encodeURIComponent("Please add me to Lado Organics updates. My email: " + email.trim());
    window.location.href = "mailto:hello@ladoorganics.in?subject=" + subject + "&body=" + body;
    setSubmitted(true);
  }

  return (
    <main id="main-content" className="lado-reimagined">
      <section className="lado-re-hero" aria-labelledby="lado-hero-title">
        <div className="lado-re-hero-orbit lado-re-hero-orbit-one" aria-hidden="true" />
        <div className="lado-re-hero-orbit lado-re-hero-orbit-two" aria-hidden="true" />
        <div className="lado-re-hero-grain" aria-hidden="true" />
        <div className="lado-re-hero-copy">
          <p className="lado-re-eyebrow"><span /> PILANI · RAJASTHAN · INDIA</p>
          <h1 id="lado-hero-title">Rooted in the land.<br /><em>Made with love.</em></h1>
          <p className="lado-re-lede">A living connection to the Tharparkar heritage — thoughtfully made essentials, traditional knowledge and a closer relationship with the farm.</p>
          <div className="lado-re-hero-actions">
            <Link className="lado-re-button lado-re-button-dark" href="/store">Explore the collection <span aria-hidden="true">↗</span></Link>
            <Link className="lado-re-text-link" href="/our-story">Discover our story <span aria-hidden="true">→</span></Link>
          </div>
          <div className="lado-re-proofline"><span>THARPARKAR HERITAGE</span><i /> <span>ROOTED IN PILANI</span><i /> <span>LADO LOVE PURE</span></div>
        </div>
        <div className="lado-re-hero-art" aria-label="Abstract illustration inspired by the Rajasthan landscape">
          <div className="lado-re-sun" />
          <div className="lado-re-landscape-layer layer-back" />
          <div className="lado-re-landscape-layer layer-mid" />
          <div className="lado-re-landscape-layer layer-front" />
          <div className="lado-re-hero-stamp"><span>THE LADO<br />WAY</span><b>✳</b><small>TRADITION · CARE · NATURE</small></div>
          <span className="lado-re-art-caption">A SLOWER, MORE THOUGHTFUL WAY OF LIVING</span>
        </div>
        <div className="lado-re-hero-index"><span>01</span><span className="line" /><span>03</span></div>
      </section>

      <section className="lado-re-intro" aria-label="Our philosophy">
        <p className="lado-re-eyebrow">A NOTE FROM LADO</p>
        <p className="lado-re-intro-statement">We believe the best things begin with <em>respect</em> — for the land, for tradition, and for the hands that make them.</p>
        <Link href="/our-story" className="lado-re-round-link" aria-label="Read our story">↗</Link>
      </section>

      <section className="lado-re-collection" id="collection" aria-labelledby="lado-collection-title">
        <div className="lado-re-section-heading">
          <div><p className="lado-re-eyebrow">THE LADO COLLECTION</p><h2 id="lado-collection-title">Considered essentials.<br /><em>Honest origins.</em></h2></div>
          <div className="lado-re-section-aside"><p>Explore the current collection and see live product details, available pack sizes and prices in our store.</p><Link href="/store" className="lado-re-arrow-link">View all products <span>↗</span></Link></div>
        </div>
        <div className="lado-re-product-list">
          {pillars.map((item) => (
            <Link href={item.href} className="lado-re-product-row" key={item.number}>
              <span className="lado-re-product-number">{item.number}</span>
              <span className="lado-re-product-main"><small>{item.tag}</small><strong>{item.title}</strong><span>{item.detail}</span></span>
              <span className="lado-re-product-arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
        <p className="lado-re-collection-note">Product imagery and packaging are shown from the original catalogue assets. Product details and availability are confirmed on each product page.</p>
      </section>

      <section className="lado-re-origin" id="farm" aria-labelledby="lado-origin-title">
        <div className="lado-re-origin-visual">
          <div className="lado-re-origin-sun" />
          <div className="lado-re-origin-hill hill-one" />
          <div className="lado-re-origin-hill hill-two" />
          <div className="lado-re-origin-path" />
          <div className="lado-re-origin-card"><small>OUR PLACE</small><strong>Pilani</strong><span>Jhunjhunu · Rajasthan</span></div>
          <span className="lado-re-origin-coordinate">28°22′N · 75°36′E</span>
        </div>
        <div className="lado-re-origin-copy">
          <p className="lado-re-eyebrow">THE PLACE THAT SHAPES US</p>
          <h2 id="lado-origin-title">A story that<br />begins with <em>the land.</em></h2>
          <p>Our roots are in Pilani, Rajasthan, and in the heritage of the indigenous Tharparkar cow. Lado brings together traditional practices, care for the land and a belief in doing things with intention.</p>
          <Link href="/our-story" className="lado-re-button lado-re-button-outline">Meet Lado Organics <span>↗</span></Link>
        </div>
      </section>

      <section className="lado-re-values" aria-label="Lado principles">
        <div className="lado-re-value"><span>01 / ORIGIN</span><strong>Know where<br />it begins.</strong><p>Our story is connected to a real place, a local heritage and the people who care for it.</p></div>
        <div className="lado-re-value"><span>02 / PROCESS</span><strong>Respect the<br />old ways.</strong><p>Traditional knowledge matters. We share the process and product details we can stand behind.</p></div>
        <div className="lado-re-value"><span>03 / PURPOSE</span><strong>Choose with<br />intention.</strong><p>Food, soil care and everyday rituals each have their own place in the Lado ecosystem.</p></div>
      </section>

      <section className="lado-re-trace" id="trace">
        <div><p className="lado-re-eyebrow">TRANSPARENCY, NOT NOISE</p><h2>Curious about<br /><em>what's inside?</em></h2></div>
        <div className="lado-re-trace-copy"><p>Explore product information and available batch details before you choose. We aim to make the details easier to find and the questions easier to ask.</p><Link href="/trace" className="lado-re-button lado-re-button-light">Explore traceability <span>↗</span></Link></div>
        <span className="lado-re-trace-mark" aria-hidden="true">L</span>
      </section>

      <section className="lado-re-journal">
        <div><p className="lado-re-eyebrow">A LITTLE MORE FROM LADO</p><h2>Stories worth<br /><em>slowing down for.</em></h2></div>
        <div className="lado-re-journal-links">
          <Link href="/our-story"><span>01</span><strong>Our story & heritage</strong><b>↗</b></Link>
          <Link href="/trace"><span>02</span><strong>Product & batch information</strong><b>↗</b></Link>
          <Link href="/contact"><span>03</span><strong>Talk to the Lado team</strong><b>↗</b></Link>
        </div>
      </section>

      <section className="lado-re-letter">
        <div><p className="lado-re-eyebrow">STAY CLOSE TO LADO</p><h2>Notes from<br /><em>our little corner.</em></h2><p>Occasional updates on products, farm stories and what's growing in Pilani.</p></div>
        <form className="lado-re-letter-form" onSubmit={subscribe}>
          <label htmlFor="lado-letter-email">Your email address</label>
          <div><input id="lado-letter-email" type="email" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" /><button type="submit" aria-label="Request Lado updates">↗</button></div>
          <small>{submitted ? "Your email app should open with a message to the Lado team." : "No noise. Just thoughtful updates when we have something to share."}</small>
        </form>
      </section>

      <section className="lado-re-last-call">
        <p className="lado-re-eyebrow">LADO LOVE PURE</p>
        <h2>Come a little<br /><em>closer to the source.</em></h2>
        <Link href="/store" className="lado-re-button lado-re-button-dark">Discover the collection <span>↗</span></Link>
      </section>
    </main>
  );
}
