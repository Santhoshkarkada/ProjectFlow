import Link from "next/link";
import Footer from "../components/Footer";

export default function Home() {
  return (
    <div className="relative flex flex-col min-h-screen bg-gray-50 dark:bg-[#0B1120] overflow-hidden font-sans">
      
      {/* Centered Ambient Glow (Cleaner than side glows) */}
      <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-blue-500/20 dark:bg-blue-600/15 blur-[120px] pointer-events-none rounded-full" />

      {/* Main Content Wrapper */}
      <main className="flex-grow flex flex-col items-center justify-start pt-24 md:pt-32 px-4 w-full max-w-6xl mx-auto text-center z-10">
        
        {/* Pill Badge - Added margin bottom to give the H1 breathing room */}
        <div className="mb-8 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-blue-200 bg-blue-50/50 text-blue-700 text-sm font-semibold shadow-sm dark:bg-blue-900/30 dark:border-blue-800/50 dark:text-blue-300 backdrop-blur-md">
          <span className="flex h-2.5 w-2.5 rounded-full bg-blue-500 animate-pulse"></span>
          ProjectFlow Kanban Boards are live
        </div>

        {/* Heading - Increased size for desktop impact */}
        <h1 className="text-5xl md:text-7xl font-extrabold text-gray-900 dark:text-white mb-6 tracking-tight leading-[1.1]">
          Bring order to the <br className="hidden md:block" />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-indigo-400">
            beautiful chaos.
          </span>
        </h1>
        
        {/* Paragraph */}
        <p className="text-lg md:text-xl text-gray-600 dark:text-gray-400 mb-10 max-w-2xl leading-relaxed">
          Ditch the endless spreadsheets and noisy group chats. Track tasks, manage your team's bandwidth, and actually enjoy the process of shipping your next big project.
        </p>
        
        {/* Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 w-full justify-center mb-20">
          <Link 
            href="/auth/register" 
            className="group flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white text-lg px-8 py-3.5 rounded-xl font-medium transition-all shadow-lg hover:shadow-blue-500/25 hover:-translate-y-0.5"
          >
            Start for Free
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </Link>
          <Link 
            href="/auth/login" 
            className="flex items-center justify-center bg-white dark:bg-[#0B1120] border-2 border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 text-gray-700 dark:text-gray-300 text-lg px-8 py-3.5 rounded-xl font-medium transition-all hover:bg-gray-50 dark:hover:bg-gray-900/80"
          >
            Welcome Back
          </Link>
        </div>

        {/* 
          The Visual Anchor: Fake App Mockup 
          This eliminates the "empty" feeling by hinting at the UI.
        */}
        <div className="w-full max-w-5xl mx-auto p-2 rounded-2xl bg-gradient-to-b from-gray-200 to-gray-50 dark:from-gray-800 dark:to-[#0B1120] shadow-2xl mb-24 border border-gray-200 dark:border-gray-800 ring-1 ring-black/5 dark:ring-white/5">
           <div className="w-full h-64 md:h-96 rounded-xl bg-gray-50 dark:bg-[#0F172A] border border-gray-200 dark:border-gray-800 flex flex-col overflow-hidden shadow-inner">
              
              {/* Fake App Mac-style Header */}
              <div className="w-full h-12 border-b border-gray-200 dark:border-gray-800 flex items-center px-4 gap-2 bg-white/50 dark:bg-gray-900/50">
                 <div className="w-3 h-3 rounded-full bg-red-400/80"></div>
                 <div className="w-3 h-3 rounded-full bg-yellow-400/80"></div>
                 <div className="w-3 h-3 rounded-full bg-green-400/80"></div>
              </div>

              <div className="flex-grow p-6 grid grid-cols-1 md:grid-cols-3 gap-6 opacity-40">
                <div className="h-full bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700/50"></div>
                <div className="h-full bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700/50"></div>
                <div className="h-full bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-100 dark:border-gray-700/50 hidden md:block"></div>
              </div>

           </div>
        </div>
      </main>
      
      
      <Footer/>
    </div>
  );
}