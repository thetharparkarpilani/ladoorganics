"use client";

const links = [
  ["Instagram", "https://www.instagram.com/ladoorganics/", "Instagram"],
  ["Facebook", "https://www.facebook.com/ladoorganics", "Facebook"],
  ["YouTube", "https://www.youtube.com/@ladoorganics", "YouTube"],
  ["Pinterest", "https://www.pinterest.com/ladoorganics/", "Pinterest"],
  ["Threads", "https://www.threads.com/@ladoorganics", "Threads"],
  ["X", "https://x.com/ladoorganics", "X"],
] as const;

export default function SocialLinks({ variant = "home" }: { variant?: "home" | "global" }) {
  return (
    <section className={"lado-social-follow lado-social-follow--" + variant} aria-label="Follow Lado Organics">
      <h3>Follow Lado Organics <span aria-hidden="true">❤️</span></h3>
      <p>Stay connected with our farm, stories and everyday updates.</p>
      <nav className="lado-social-icons" aria-label="Lado Organics social media">
        {links.map(([name, href, icon]) => (
          <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={"Follow Lado Organics on " + name + " (opens in a new tab)"} title={name}>
            <img src={"https://cdn.simpleicons.org/" + icon} alt="" aria-hidden="true" loading="lazy" />
            <span>{name}</span>
          </a>
        ))}
      </nav>
    </section>
  );
}
