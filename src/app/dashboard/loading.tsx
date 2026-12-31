export default function DashboardLoading() {
  return (
    <main className="min-h-[70vh] px-4 py-12 sm:px-6" aria-busy="true" aria-live="polite">
      <div className="mx-auto max-w-5xl animate-pulse space-y-6">
        <div className="h-28 rounded-3xl bg-[#173d2d]/15" />
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="h-44 rounded-3xl border border-[#c9a66b]/25 bg-white/70" />
          <div className="h-44 rounded-3xl border border-[#c9a66b]/25 bg-white/70" />
        </div>
      </div>
    </main>
  );
}
