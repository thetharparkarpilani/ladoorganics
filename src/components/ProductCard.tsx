"use client";

import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { motionTokens, springs } from "@/lib/motion-tokens";
import { motionConfig } from "@/lib/motion-config";

interface ProductCardProps {
  id: string;
  name: string;
  price: number | string;
  description: string;
  image: string;
  slug: string;
}

export function ProductCard({ id, name, price, description, image, slug }: ProductCardProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  return (
    <Link href={`/store/${slug}`} className="block">
      <motion.article
        className="border rounded-xl p-6 bg-white/80 backdrop-blur-sm group relative overflow-hidden"
        initial={shouldAnimate ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
        animate={shouldAnimate ? { opacity: 1, y: 0 } : { opacity: 1, y: 0 }}
        transition={springs.gentle}
        whileHover={{
          y: -4,
          scale: 1.01,
          boxShadow: "0 20px 40px rgba(0,0,0,0.1)",
          borderColor: "var(--accent-earth)",
          transition: { ...springs.snappy },
        }}
        whileTap={{ scale: motionTokens.scale.press }}
        style={{
          willChange: "transform, opacity, box-shadow",
          boxShadow: "0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)",
        }}
      >
        {/* Premium hover overlay */}
        <motion.div
          className="absolute inset-0"
          initial={{ opacity: 0 }}
          animate={{ opacity: 0 }}
          whileHover={{ opacity: 1 }}
          transition={{ ...springs.snappy }}
          style={{
            background: "linear-gradient(135deg, rgba(32,78,54,0.05) 0%, rgba(201,92,60,0.03) 100%)",
          }}
        />

        {/* Product Image */}
        <motion.div
          className="relative aspect-square mb-4 overflow-hidden rounded-lg"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ ...springs.gentle, delay: 0.1 }}
          whileHover={{ scale: 1.03 }}
          style={{ willChange: "transform" }}
        >
          <Image
            src={image}
            alt={name}
            fill
            sizes="240px"
            className="object-contain"
            fetchPriority="auto"
          />
        </motion.div>

        {/* Product Name */}
        <motion.h3
          className="text-xl font-semibold text-text-charcoal mb-2"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: 0.15 }}
          whileHover={{ color: "var(--accent-terracotta)" }}
          style={{ willChange: "color" }}
        >
          {name}
        </motion.h3>

        {/* Product Description */}
        <motion.p
          className="text-text-muted text-sm line-clamp-3 mb-4"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: 0.2 }}
          whileHover={{ opacity: 0.8 }}
          style={{ willChange: "opacity" }}
        >
          {description}
        </motion.p>

        {/* Price with Premium Pulse */}
        <motion.div
          className="flex items-baseline gap-2"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: 0.25 }}
        >
          <motion.span
            className="text-2xl font-bold text-terracotta"
            whileHover={{
              scale: [1, 1.02, 1],
              transition: { duration: 0.8, repeat: Infinity, ease: "easeInOut" },
            }}
            style={{ willChange: "transform" }}
          >
            {price}
          </motion.span>
        </motion.div>

        {/* CTA Button - Premium feel */}
        <motion.button
          className="mt-auto pt-4 text-xs font-bold uppercase tracking-wider text-terracotta group"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...springs.gentle, delay: 0.3 }}
          whileHover={{ x: 4 }}
          whileTap={{ scale: motionTokens.scale.press }}
          style={{ willChange: "transform" }}
        >
          Explore <span className="ml-1">→</span>
        </motion.button>
      </motion.article>
    </Link>
  );
}