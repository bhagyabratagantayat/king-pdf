import Link from 'next/link';
import { BrandLogo } from '@pdf-platform/ui';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-16 text-center">
      <BrandLogo size="md" />
      <p className="mt-6 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-[#E5322D]">404</p>
      <h1 className="mt-3 text-3xl font-extrabold text-[#171717]">Page not found</h1>
      <p className="mt-2 text-sm text-[#666666]">
        The PDF tool or document link you requested does not exist or has already expired under retention rules.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="rounded-xl bg-[#E5322D] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#C92520]">
          Back to Home
        </Link>
        <Link href="/tools" className="rounded-xl border border-[#EAEAEA] bg-white px-5 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#F7F7F7]">
          Browse All Tools
        </Link>
      </div>
    </div>
  );
}
