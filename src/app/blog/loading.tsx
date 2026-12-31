export default function BlogLoading() {
  return (
    <main className="min-h-screen px-4 py-12 sm:px-6 lg:px-8" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-5xl animate-pulse space-y-6">
        <div className="h-44 rounded-3xl bg-[#173d2d]/15" />
        <div className="grid gap-6 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-3xl border border-[#c9a66b]/25 bg-white/70" />
          ))}
        </div>
      </div>
    </main>
  );
}
