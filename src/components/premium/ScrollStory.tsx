"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { BilonaChurnAnimatedIcon, GheeBowlAnimatedIcon, SoilSproutAnimatedIcon, TharparkarCrestIcon } from "@/components/CinematicSvgIcons";

type Props = {
  eyebrow: string;
  title: string;
  body: string;
  /** Four [title, description] pairs: the herd, then the three bilona steps. */
  scenes: readonly (readonly [string, string])[];
  storyLabel: string;
};

const ICONS = [TharparkarCrestIcon, SoilSproutAnimatedIcon, BilonaChurnAnimatedIcon, GheeBowlAnimatedIcon];

export default function ScrollStory({ eyebrow, title, body, scenes, storyLabel }: Props) {
  return (
    <section id="farm-story-teaser" className="lado-story" aria-labelledby="lado-story-heading">
      <div className="lado-section-head">
        <p className="lado-kicker">{eyebrow}</p>
        <h2 id="lado-story-heading">{title}</h2>
        <p>{body}</p>
      </div>
      <ol className="lado-story-track">
        {scenes.map(([sceneTitle, description], index) => {
          const Icon = ICONS[index] || GheeBowlAnimatedIcon;
          return (
            <motion.li
              key={sceneTitle}
              initial={{ opacity: 0, x: index % 2 ? 48 : -48 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.45 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="lado-story-arch">
                <Icon size={84} />
              </div>
              <div className="lado-story-text">
                <h3>{sceneTitle}</h3>
                <p>{description}</p>
              </div>
            </motion.li>
          );
        })}
      </ol>
      <div className="lado-center">
        <Link href="/our-story" className="lado-cine-btn-gold">{storyLabel} ↗</Link>
      </div>
    </section>
  );
}
