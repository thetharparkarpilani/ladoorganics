import React from "react";
import Image from "next/image";

export default function Loading() {
  return (
    <main
      className="grid min-h-[60vh] place-items-center bg-gradient-to-b from-[#faf4e6] to-[#f4ecda] px-5 py-16"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="w-full max-w-sm text-center">
        <div className="mx-auto grid h-28 w-28 place-items-center rounded-full border border-[#e3c168]/70 bg-white/55 p-3 shadow-[0_12px_36px_rgba(22,64,40,0.10)]">
          <Image
            src="/images/lado-organics/Ladologo.png"
            alt="Lado Organics — Lado Love Pure"
            width={160}
            height={160}
            sizes="96px"
            className="h-full w-full object-contain"
            fetchPriority="high"
          />
        </div>
        <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.24em] text-[#8a5e19]">
          Lado Organics · Pilani
        </p>
        <p className="mt-2 font-serif text-xl text-[#123320]">
          Preparing your Lado experience…
        </p>
      </div>
    </main>
  );
}
