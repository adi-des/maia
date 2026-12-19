import type { Metadata } from "next";
import Link from "next/link";
import { SITE_NAME } from "../shared/site";

export const metadata: Metadata = {
  title: `Page not found · ${SITE_NAME}`,
};

export default function NotFound() {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen px-6 text-center bg-white text-gray-900">
      <h1 className="text-6xl font-bold">404</h1>
      <p className="mt-4 text-xl text-gray-600">This page could not be found.</p>
      <Link href="/" className="px-5 py-2 mt-8 font-medium text-white bg-blue-400 rounded-full hover:bg-blue-700">
        Back to {SITE_NAME}
      </Link>
    </main>
  );
}
