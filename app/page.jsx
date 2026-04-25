import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4 text-center ">
      <h1 className="text-5xl font-extrabold text-gray-900 mb-6 tracking-tight">
        Manage Projects <span className="text-blue-600">Like a Pro</span>
      </h1>
      <p className="text-lg text-gray-600 mb-8 max-w-2xl">
        Stop using spreadsheets. Track your tasks, collaborate with your team, and ship faster with ProjectFlow.
      </p>
      <div className="flex gap-4">
        <Link href="/auth/register" className="bg-blue-600 hover:bg-blue-700 text-white text-lg px-8 py-3 rounded-xl font-semibold transition shadow-lg">
          Start for Free
        </Link>
        <Link href="/auth/login" className="bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 text-lg px-8 py-3 rounded-xl font-semibold transition">
          Login
        </Link>
      </div>
    </div>
  );
}