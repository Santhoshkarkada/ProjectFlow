import Link from "next/link";
import Footer from "../components/Footer";

export default function Home() {
  const pillars = [
    {
      step: "01",
      title: "Create",
      subtitle: "Launch projects with custom phases, priorities, and clear deadlines in seconds.",
      badge: "Workspace Setup",
      accent: "from-emerald-500 to-teal-400",
      pill: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
      dot: "bg-emerald-500",
    },
    {
      step: "02",
      title: "Invite",
      subtitle: "Bring teammates on board, assign owners, and @mention members right on tasks.",
      badge: "Team Sync",
      accent: "from-amber-500 to-orange-400",
      pill: "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
      dot: "bg-amber-500",
    },
    {
      step: "03",
      title: "Track",
      subtitle: "Monitor live progress, balance team bandwidth, and ship every milestone on time.",
      badge: "Live Insights",
      accent: "from-teal-500 to-cyan-400",
      pill: "bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300",
      dot: "bg-teal-500",
    },
  ];

  return (
    <div className="relative flex flex-col min-h-screen bg-stone-50 dark:bg-[#090D16] overflow-x-clip font-sans">
      
      {/* Centered Ambient Glow */}
      <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-full max-w-[800px] h-[360px] sm:h-[500px] bg-emerald-500/20 dark:bg-emerald-500/15 blur-[100px] sm:blur-[120px] pointer-events-none rounded-full" />

      {/* Main Content Wrapper */}
      <main className="flex-grow flex flex-col items-center justify-start pt-16 sm:pt-24 md:pt-32 px-4 sm:px-6 w-full max-w-6xl mx-auto text-center z-10">
        
        {/* Pill Badge */}
        <div className="mb-6 sm:mb-8 inline-flex items-center gap-2 px-4 py-2 rounded-full border border-emerald-200 bg-emerald-50/70 text-emerald-700 text-xs sm:text-sm font-semibold shadow-sm dark:bg-emerald-950/50 dark:border-emerald-800/50 dark:text-emerald-300 backdrop-blur-md">
          <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
          ProjectFlow
        </div>

        {/* Heading */}
        <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold text-gray-900 dark:text-white mb-5 sm:mb-6 tracking-tight leading-[1.1]">
          Bring order to the <br className="hidden sm:block" />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-300">
            beautiful chaos.
          </span>
        </h1>
        
        {/* Paragraph */}
        <p className="text-base sm:text-lg md:text-xl text-gray-600 dark:text-gray-400 mb-8 sm:mb-10 max-w-2xl leading-relaxed">
          Ditch the endless spreadsheets and noisy group chats. Track tasks, manage your team&apos;s bandwidth, and actually enjoy the process of shipping your next big project.
        </p>
        
        {/* Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 w-full sm:w-auto justify-center mb-14 sm:mb-20">
          <Link 
            href="/auth/register" 
            className="group flex items-center justify-center gap-2 w-full sm:w-auto bg-emerald-600 hover:bg-emerald-500 text-white text-base sm:text-lg px-7 sm:px-8 py-3.5 rounded-xl font-medium transition-all shadow-lg hover:shadow-emerald-500/25 hover:-translate-y-0.5"
          >
            Start for Free
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </Link>
          <Link 
            href="/auth/login" 
            className="flex items-center justify-center w-full sm:w-auto bg-white dark:bg-[#090D16] border-2 border-stone-200 dark:border-gray-800 hover:border-emerald-400/60 dark:hover:border-emerald-700/60 text-gray-700 dark:text-gray-300 text-base sm:text-lg px-7 sm:px-8 py-3.5 rounded-xl font-medium transition-all hover:bg-emerald-50/40 dark:hover:bg-[#0F1624]/80"
          >
            Welcome Back
          </Link>
        </div>

        {/* App Workflow Preview Window */}
        <div className="w-full max-w-5xl mx-auto p-1.5 sm:p-2 rounded-2xl bg-gradient-to-b from-gray-200 to-stone-50 dark:from-gray-800 dark:to-[#090D16] shadow-2xl mb-14 sm:mb-24 border border-stone-200 dark:border-gray-800 ring-1 ring-black/5 dark:ring-white/5">
          <div className="w-full min-h-[20rem] md:min-h-[23rem] rounded-xl bg-stone-50 dark:bg-[#0E1525] border border-stone-200 dark:border-gray-800 flex flex-col overflow-hidden shadow-inner">
            
            {/* App Window Header */}
            <div className="w-full h-11 sm:h-12 border-b border-stone-200 dark:border-gray-800 flex items-center justify-between px-3 sm:px-4 bg-white/70 dark:bg-[#0F1624]/70 backdrop-blur-sm">
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-rose-400/80"></span>
                <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-amber-400/80"></span>
                <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-emerald-400/80"></span>
              </div>
              <span className="text-[11px] sm:text-xs font-medium tracking-wider uppercase text-gray-400 dark:text-gray-500 truncate px-2">
                How ProjectFlow Works
              </span>
              <div className="w-8 sm:w-12 shrink-0" />
            </div>

            {/* Three Workflow Cards: Create, Invite, Track */}
            <div className="flex-grow p-4 sm:p-6 md:p-8 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 text-left">
              {pillars.map((item) => (
                <div
                  key={item.title}
                  className="group relative flex flex-col justify-between p-5 sm:p-6 rounded-xl bg-white dark:bg-[#0F1624]/85 border border-stone-200/80 dark:border-gray-800 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden"
                >
                  {/* Top Gradient Accent Bar */}
                  <div
                    className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${item.accent} opacity-80 group-hover:opacity-100 transition-opacity`}
                  />

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4 sm:mb-5">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${item.pill}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${item.dot}`} />
                        {item.badge}
                      </span>
                      <span className="text-xs font-mono font-bold text-gray-300 dark:text-gray-600 group-hover:text-emerald-500 transition-colors shrink-0">
                        {item.step}
                      </span>
                    </div>

                    <h2
                      className={`text-2xl sm:text-3xl font-extrabold tracking-tight mb-2 sm:mb-2.5 text-transparent bg-clip-text bg-gradient-to-r ${item.accent}`}
                    >
                      {item.title}
                    </h2>

                    <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                      {item.subtitle}
                    </p>
                  </div>

                  {/* Decorative UI Progress Bar */}
                  <div className="mt-5 sm:mt-6 pt-3.5 sm:pt-4 border-t border-gray-100 dark:border-gray-800/80 flex items-center justify-between gap-2">
                    <div className="w-20 sm:w-24 h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                      <div
                        className={`h-full w-2/3 rounded-full bg-gradient-to-r ${item.accent} group-hover:w-full transition-all duration-500`}
                      />
                    </div>
                    <span className="text-xs font-semibold text-gray-400 dark:text-gray-500 group-hover:text-gray-700 dark:group-hover:text-gray-300 transition-colors">
                      Step {item.step}
                    </span>
                  </div>
                </div>
              ))}
            </div>

          </div>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}