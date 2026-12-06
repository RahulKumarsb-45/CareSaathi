import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
      <h1 className="text-3xl font-bold text-[#0F625D]">Page Not Found</h1>
      <p className="text-sm text-[#64736F]">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        href="/"
        className="inline-block rounded-xl bg-[#0F625D] px-6 py-3 text-sm font-semibold text-white hover:bg-[#084C48]"
      >
        Return Home
      </Link>
    </div>
  );
}
