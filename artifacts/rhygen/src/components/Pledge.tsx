import { motion } from "framer-motion";
import { SectionReveal } from "./Reveal";

export function Pledge() {
  return (
    <section className="min-h-[75vh] flex items-center justify-center pt-24 pb-12 px-6 relative overflow-hidden bg-black">
      
      {/* Cinematic Background Atmosphere */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[900px] bg-[radial-gradient(circle,rgba(17,125,222,0.1)_0%,transparent_65%)]" />
      </div>

      <SectionReveal className="max-w-[1000px] w-full">
        <div className="relative p-[1px] rounded-[40px] overflow-hidden group">
          {/* THE ROTATING GLOW BORDER */}
          <div className="absolute inset-[-20%] bg-[conic-gradient(from_0deg,transparent,transparent,rgba(17,125,222,0.45),transparent,transparent)] animate-[spin_6s_linear_infinite] group-hover:animate-[spin_3s_linear_infinite] group-hover:bg-[conic-gradient(from_0deg,transparent,transparent,rgba(17,125,222,1),transparent,transparent)] transition-all duration-1000" />
          
          {/* MAIN CARD CONTENT */}
          <div className="glass-ui p-6 sm:p-10 md:p-20 relative rounded-[27px] sm:rounded-[39px] overflow-hidden border-white/[0.05] bg-[#0A0B14]/95">
            
            {/* Internal Geometric Glows */}
            <div className="absolute top-0 right-0 w-72 h-72 bg-[radial-gradient(circle,rgba(17,125,222,0.12)_0%,transparent_70%)] opacity-70 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-72 h-72 bg-[radial-gradient(circle,rgba(17,125,222,0.12)_0%,transparent_70%)] opacity-70 pointer-events-none" />

            <div className="relative z-10">
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                className="flex items-center gap-6 mb-16"
              >
                <div className="w-8 sm:w-12 h-[1px] bg-cyan" />
                <span className="text-[10px] sm:text-[11px] font-black text-cyan tracking-[4px] sm:tracking-[8px] uppercase drop-shadow-[0_0_8px_rgba(17,125,222,0.5)]">The Rhygen Pledge</span>
              </motion.div>

              <h3 className="text-[clamp(22px,3.2vw,42px)] font-bold text-white leading-[1.2] mb-16 tracking-tighter">
                For every truck we ship, we commit to one promise:{" "}
                <span className="relative inline-block mt-4 group">
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#198cf2] via-[#117DDE] to-[#198cf2] bg-[length:200%_auto] animate-gradient-x font-black italic">
                    a cleaner breath, a kinder climate, and a better tomorrow
                  </span>
                  {/* Neon Underline Pulse */}
                  <motion.div 
                    animate={{ opacity: [0.3, 0.8, 0.3], width: ["0%", "100%", "0%"] }}
                    transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute -bottom-4 left-0 h-[2px] bg-gradient-to-r from-cyan to-violet shadow-[0_0_20px_rgba(17,125,222,0.8)]" 
                  />
                </span>
                <br />
                for the people who keep India moving
              </h3>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-6">
                  <div className="w-16 h-16 rounded-2xl border border-white/10 flex items-center justify-center bg-white/5 backdrop-blur-sm group-hover:border-cyan/30 transition-colors duration-500">
                    <img 
                      src="/logo_square.png" 
                      alt="Rhygen Logo" 
                      className="w-10 h-10 object-contain"
                    />
                  </div>
                  <motion.div 
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    transition={{ delay: 0.8 }}
                    className="flex flex-col"
                  >
                    <span className="text-white font-bold text-xl tracking-wide">The Rhygen Team</span>
                    <span className="text-white/40 text-sm font-light">Excellence in Mobility</span>
                  </motion.div>
                </div>
              </div>
            </div>

            {/* Scanning Laser Line */}
            <motion.div 
              animate={{ top: ['-10%', '110%'] }}
              transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
              className="absolute left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan/20 to-transparent z-0"
            />
          </div>
        </div>
      </SectionReveal>
    </section>
  );
}
