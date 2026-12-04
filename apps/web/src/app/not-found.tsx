import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <p className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">404</p>
      <h1 className="mt-3 text-3xl font-extrabold text-slate-900">Page not found</h1>
      <p className="mt-2 text-sm text-slate-600">
        The PDF tool or document link you requested does not exist or has already expired under retention rules.
      </p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800">
          Back to Home
        </Link>
        <Link href="/tools" className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100">
          Browse All 32 Tools
        </Link>
      </div>
    </div>
  );
}
