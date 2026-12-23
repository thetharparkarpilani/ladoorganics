"use client";

import { LADO_SOCIAL_LINKS } from "@/lib/lado-social-links";
import { trackConnectCardEvent } from "@/lib/analytics";

export default function SocialLinks({ variant = "home" }: { variant?: "home" | "global" }) {
  return (
    <section className={"lado-social-follow lado-social-follow--" + variant} aria-label="Follow Lado Organics">
      <h3>Follow Lado Organics <span aria-hidden="true">❤️</span></h3>
      <p>Stay connected with our farm, stories and everyday updates.</p>
      <nav className="lado-social-icons" aria-label="Lado Organics social media">
        {LADO_SOCIAL_LINKS.map((social) => (
          <a key={social.name} href={social.href} target="_blank" rel="noopener noreferrer" data-social-platform={social.name.toLowerCase()} onClick={() => trackConnectCardEvent("social_profile_open", { platform: social.name.toLowerCase() })} aria-label={"Follow Lado Organics on " + social.name + " (opens in a new tab)"} title={social.name}>
            <img src={"https://cdn.simpleicons.org/" + social.icon} alt="" aria-hidden="true" loading="lazy" />
            <span>{social.name}</span>
          </a>
        ))}
      </nav>
    </section>
  );
}
