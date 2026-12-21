import React from "react";

export default function Loading() {
  return (
    <main
      className="min-h-[60vh] grid place-items-center bg-gradient-to-b from-[#faf4e6] to-[#f4ecda] px-5 py-16"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="w-full max-w-sm text-center">
        <span
          className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-[#e3c168] bg-gradient-to-br from-[#164028] to-[#0b2416] font-serif text-2xl font-bold text-[#f8e296] shadow-md"
          aria-hidden="true"
        >
          L
        </span>
        <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.24em] text-[#8a5e19]">
          Lado Organics · Pilani
        </p>
        <p className="mt-2 font-serif text-xl text-[#123320]">
          Harvesting fresh farm details…
        </p>
      </div>
    </main>
  );
}
