import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center relative overflow-hidden font-sans selection:bg-blue-500/30">
      
      {/* Ambient Glassmorphism Background */}
      <div className="absolute top-[10%] left-[20%] w-[60%] h-[60%] bg-blue-600/10 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute bottom-[10%] right-[10%] w-[50%] h-[50%] bg-purple-600/10 rounded-full blur-[150px] pointer-events-none" />

      {/* Main Content */}
      <div className="relative z-10 max-w-4xl mx-auto px-6 text-center space-y-10">
        
        {/* Title Section */}
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-sm font-medium text-gray-300 backdrop-blur-sm mb-4">
            <Sparkles size={16} className="text-blue-400" />
            <span>Next-Generation Academic Synthesis</span>
          </div>
          
          <h1 className="text-7xl md:text-9xl font-black font-display tracking-tighter text-transparent bg-clip-text bg-gradient-to-br from-white via-white to-gray-500 drop-shadow-2xl">
            Scholaris
          </h1>
          
          <p className="text-xl md:text-2xl text-gray-400 font-medium leading-relaxed max-w-2xl mx-auto">
            Transform research from manual information retrieval into intelligent discovery. Instantly scan, synthesize, and export verified academic papers across multiple global registries.
          </p>
        </div>

        {/* CTA Button */}
        <div className="pt-8">
          <Link 
            href="/discover" 
            className="group relative inline-flex items-center gap-4 px-10 py-5 bg-blue-600 text-white font-display text-xl font-bold rounded-2xl hover:bg-blue-500 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_0_40px_rgba(37,99,235,0.4)]"
          >
            Let's Discover
            <ArrowRight className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

      </div>

      {/* Footer */}
      <footer className="absolute bottom-8 text-center w-full text-gray-600 text-sm font-bold tracking-widest uppercase font-display z-10">
        Made with <span className="text-red-500 text-lg leading-none align-middle mx-1">❤</span> by FOURTH DIMENSION
      </footer>

      {/* Grid Pattern Overlay */}
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-5 pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
    </div>
  );
}
