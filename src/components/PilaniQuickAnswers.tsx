import Link from "next/link";
import { PILANI_QUICK_ANSWERS as QUICK_ANSWERS } from "@/lib/knowledge-faqs";

export default function PilaniQuickAnswers() {
  return (
    <section
      id="quick-answers"
      className="rounded-3xl border border-[#d4ad55]/45 bg-[#fffaf0]/95 p-6 shadow-sm sm:p-10"
      aria-labelledby="quick-answers-title"
    >
      <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#8a5e19]">
        Quick Reference · Frequently Asked
      </p>
      <h2
        id="quick-answers-title"
        className="mt-2 font-serif text-3xl font-bold text-[#102a1b]"
      >
        Essential Pilani Craft Answers
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-[#515e52]">
        Concise, verified answers about our products, batch lookup, and farm experiences.
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {QUICK_ANSWERS.map((item) => (
          <article
            key={item.q}
            className="flex flex-col rounded-2xl border border-[#d4ad55]/30 bg-gradient-to-br from-[#fffdf7] to-[#f3e9d2]/70 p-5"
          >
            <h3 className="font-serif text-lg font-bold text-[#0f3621]">{item.q}</h3>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-[#3f4d40]">{item.a}</p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs font-bold">
              <Link href={item.href} className="text-[#14462b] underline-offset-4 hover:underline">
                {item.cta} ↗
              </Link>
              <Link href={item.secondaryHref} className="text-[#8a5e19] underline-offset-4 hover:underline">
                {item.secondaryCta} ↗
              </Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
