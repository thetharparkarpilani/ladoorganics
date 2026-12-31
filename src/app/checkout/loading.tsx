export default function CheckoutLoading() {
  return (
    <main className="min-h-screen px-4 py-12 sm:px-6" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-6xl animate-pulse space-y-8">
        <div className="h-36 rounded-3xl bg-[#173d2d]/15" />
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="h-80 rounded-3xl border border-[#c9a66b]/25 bg-white/70" />
          <div className="h-96 rounded-3xl border border-[#c9a66b]/25 bg-white/70" />
        </div>
      </div>
    </main>
  );
}
