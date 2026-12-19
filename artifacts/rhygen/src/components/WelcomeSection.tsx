import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { ChevronDown } from "lucide-react";

export function WelcomeSection() {
  const containerRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const opacity = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  const y = useTransform(scrollYProgress, [0, 0.6], [0, -80]);
  const scale = useTransform(scrollYProgress, [0, 0.6], [1, 0.96]);

  const scrollToHero = () => {
    const element = document.getElementById("hero");
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section
      id="welcome"
      ref={containerRef}
      className="h-screen flex flex-col items-center justify-center text-center pointer-events-none"
    >
      <motion.div
        style={{ opacity, y, scale }}
        className="max-w-[1440px] w-full px-4 sm:px-6 flex flex-col items-center justify-center relative z-10 py-12 sm:py-16 md:py-20 rounded-2xl sm:rounded-3xl bg-black/50 border border-white/5"
      >
        {/* Logo at top middle */}
        <motion.div
          initial={{ opacity: 0, scale: 0.85, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.9, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="mb-8 md:mb-10"
        >
          <img
            src="/logo_square.png"
            alt="RHYGEN Logo"
            className="w-20 h-20 sm:w-28 sm:h-28 md:w-36 md:h-36 object-contain drop-shadow-[0_0_32px_rgba(17,125,222,0.5)]"
          />
        </motion.div>

        {/* Below logo: Welcome to */}
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="label-caps text-white/75 text-xs sm:text-sm md:text-base mb-4 md:mb-5"
        >
          Welcome to
        </motion.p>

        {/* Below Welcome to: RHYGEN */}
        <motion.h1
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="text-[clamp(40px,11vw,116px)] font-black tracking-tighter leading-[0.9] select-none"
        >
          <span className="text-[#117DDE] [text-shadow:0_0_32px_rgba(17,125,222,0.6)]">
            R
          </span>
          <span className="text-white">HYGEN</span>
        </motion.h1>

        {/* Subtle scroll cue to the Carbon Negative Hybrid Powertrain section */}
        <motion.button
          type="button"
          onClick={scrollToHero}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, y: [0, 6, 0] }}
          transition={{
            opacity: { duration: 0.8, delay: 0.75 },
            y: { duration: 2.2, repeat: Infinity, ease: "easeInOut" },
          }}
          className="mt-12 md:mt-16 inline-flex flex-col items-center gap-2 text-[10px] font-bold uppercase tracking-[4px] text-white/45 hover:text-[#117DDE] transition-colors pointer-events-auto cursor-pointer"
          aria-label="Scroll down"
        >
          <span>Scroll</span>
          <ChevronDown className="w-4 h-4" />
        </motion.button>
      </motion.div>
    </section>
  );
}
