export default function DashboardLoading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="relative h-10 w-10">
          <div className="absolute inset-0 rounded-full border-2 border-border-subtle" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-accent-purple" />
        </div>
        <p className="text-sm text-text-muted">Loading dashboard...</p>
      </div>
    </div>
  );
}
