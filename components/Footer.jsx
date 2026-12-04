import Link from "next/link";

export default function Footer() {
  return (
    <footer className="w-full bg-transparent border-t border-stone-200 dark:border-gray-800/50 py-8 text-center text-gray-500 dark:text-gray-500 text-sm z-20 mt-auto">
      <div className="flex flex-col md:flex-row justify-center items-center gap-4">
        <p>&copy; {new Date().getFullYear()} ProjectFlow. All rights reserved.</p>
        
        {/* Decorative divider hidden on mobile */}
        <div className="hidden md:block text-gray-300 dark:text-gray-700">|</div>
        
        {/* Fake SaaS links to make it look legit for your portfolio */}
        <div className="flex gap-6">
          <Link href="#" className="hover:text-emerald-500 dark:hover:text-emerald-400 transition-colors">
            Privacy Policy
          </Link>
          <Link href="#" className="hover:text-emerald-500 dark:hover:text-emerald-400 transition-colors">
            Terms of Service
          </Link>
        </div>
      </div>
    </footer>
  );
}