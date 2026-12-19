import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { CharReveal, WordReveal, SectionReveal } from "./Reveal";

export function Hero() {
  const containerRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"]
  });

  const opacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);
  const y = useTransform(scrollYProgress, [0, 0.5], [0, -100]);

  const scrollToVideo = () => {
    const element = document.getElementById("market");
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section id="hero" ref={containerRef} className="h-screen flex flex-col items-center justify-center text-center pointer-events-none">
      <motion.div 
        style={{ opacity, y }}
        className="max-w-[1440px] w-full px-4 sm:px-6 flex flex-col items-center relative z-10 py-12 sm:py-16 rounded-2xl sm:rounded-3xl bg-black/50 border border-white/5"
      >
        <SectionReveal delay={0.2}>
          <motion.div className="label-caps text-cyan mb-12">
            Engineering the Future of Logistics
          </motion.div>
        </SectionReveal>

        <div className="flex flex-col items-center mb-10">
          <CharReveal className="text-[clamp(22px,4.2vw,54px)] font-extrabold tracking-tighter text-white uppercase leading-[0.95]" delay={0.15}>
            CARBON NEGATIVE
          </CharReveal>
          <CharReveal className="text-[clamp(22px,4.2vw,54px)] font-extrabold tracking-tighter text-violet uppercase leading-[0.95] mt-2 md:mt-3" delay={0.35}>
            HYBRID POWERTRAIN
          </CharReveal>
        </div>

        <WordReveal 
          className="text-[clamp(16px,1.6vw,20px)] text-[#A0A8C0] font-light max-w-2xl leading-relaxed mb-12 justify-center"
          delay={0.55}
        >
          Built for India's freight future. We are building the bridge between diesel dependence and sustainable freight.
        </WordReveal>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.75, ease: [0.16, 1, 0.3, 1] }}
          className="flex gap-8 pointer-events-auto"
        >
          <button 
            onClick={scrollToVideo}
            className="px-7 sm:px-10 py-4 sm:py-5 rounded-full bg-white text-black font-bold uppercase tracking-[2.5px] sm:tracking-[4px] text-[11px] sm:text-[12px] hover:bg-cyan hover:text-white transition-all hover:scale-110 active:scale-95 shadow-[0_0_20px_rgba(255,255,255,0.2)] cursor-pointer"
          >
            Explore Technology
          </button>
        </motion.div>
      </motion.div>
    </section>
  );
}
