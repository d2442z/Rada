export default function Loading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-slate-500" role="status">
      <span className="me-3 h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
      در حال بارگذاری…
    </div>
  );
}
