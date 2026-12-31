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

export function ProductCard({ name, price, description, image, slug }: ProductCardProps) {
  const shouldAnimate = motionConfig.shouldAnimate();

  return (
    <Link href={`/store/${slug}`} className="block">
      <motion.article
        className="border rounded-xl p-6 bg-white/95 group relative overflow-hidden flex flex-col h-full"
        initial={shouldAnimate ? { opacity: 0, y: 12 } : { opacity: 1, y: 0 }}
        animate={{ opacity: 1, y: 0 }}
        transition={springs.gentle}
        whileHover={{
          y: -4,
          borderColor: "var(--accent-earth)",
          transition: { ...springs.snappy },
        }}
        whileTap={{ scale: motionTokens.scale.press }}
        style={{
          boxShadow: "0 4px 10px -2px rgba(0,0,0,0.06)",
        }}
      >
        {/* Premium hover overlay */}
        <div
          className="absolute inset-0 pointer-events-none opacity-0 transition-opacity duration-200 group-hover:opacity-100"
          style={{
            background: "linear-gradient(135deg, rgba(32,78,54,0.05) 0%, rgba(201,92,60,0.03) 100%)",
          }}
        />

        {/* Product Image */}
        <div className="relative aspect-square mb-4 overflow-hidden rounded-lg">
          <Image
            src={image}
            alt={name}
            fill
            sizes="240px"
            className="object-contain transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            fetchPriority="auto"
          />
        </div>

        {/* Product Name */}
        <h3 className="text-xl font-semibold text-text-charcoal mb-2 transition-colors duration-200 group-hover:text-[var(--accent-terracotta)]">
          {name}
        </h3>

        {/* Product Description */}
        <p className="text-text-muted text-sm line-clamp-3 mb-4 transition-opacity duration-200 group-hover:opacity-80">
          {description}
        </p>

        {/* Price */}
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-terracotta transition-transform duration-200 group-hover:scale-[1.03] origin-left">
            {price}
          </span>
        </div>

        {/* CTA Button - Premium feel */}
        <span className="mt-auto inline-flex pt-4 text-xs font-bold uppercase tracking-wider text-terracotta transition-transform duration-200 group-hover:translate-x-1">
          Explore <span className="ml-1">→</span>
        </span>
      </motion.article>
    </Link>
  );
}