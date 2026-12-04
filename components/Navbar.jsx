"use client";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";

export default function Navbar() {
  const { status } = useSession();

  return (
    <nav className="bg-white border-b border-stone-200 px-6 py-4 flex justify-between items-center shadow-sm">
      <Link href="/" className="text-2xl font-bold text-emerald-600 tracking-tighter">
        ProjectFlow
      </Link>
      <div className="flex gap-4">
        {status === "authenticated" ? (
          <>
            <Link href="/dashboard" className="text-gray-600 hover:text-black font-medium">
              Dashboard
            </Link>
            <button
              onClick={() => signOut({ callbackUrl: "/auth/login" })}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition"
            >
              Sign Out
            </button>
          </>
        ) : (
          <>
            <Link href="/auth/login" className="text-gray-600 hover:text-black font-medium px-3 py-2">
              Login
            </Link>
            <Link href="/auth/register" className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition">
              Get Started
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}