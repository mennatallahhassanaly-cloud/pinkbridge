// Shown while the symptom monitoring page loads.
export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-8 w-56 rounded-lg bg-ink-200" />
      <div className="h-24 rounded-2xl bg-ink-100" />
      <div className="h-64 rounded-2xl bg-ink-100" />
    </div>
  );
}
