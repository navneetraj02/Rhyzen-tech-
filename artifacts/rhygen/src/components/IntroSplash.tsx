import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface IntroSplashProps {
  onComplete: () => void;
}

type Phase = "appear" | "hold" | "zoom" | "done";

export function IntroSplash({ onComplete }: IntroSplashProps) {
  const [phase, setPhase] = useState<Phase>("appear");
  const triggerExitRef = useRef<() => void>(() => {});

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const timers: number[] = [];
    let exiting = false;

    const triggerZoomOut = () => {
      if (exiting) return;
      exiting = true;
      timers.forEach((id) => window.clearTimeout(id));
      setPhase("zoom");
      timers.push(
        window.setTimeout(() => {
          setPhase("done");
          onComplete();
        }, prefersReducedMotion ? 500 : 1950)
      );
    };

    const triggerSkip = () => {
      if (exiting) return;
      exiting = true;
      timers.forEach((id) => window.clearTimeout(id));
      setPhase("done");
      onComplete();
    };

    triggerExitRef.current = triggerSkip;

    timers.push(
      window.setTimeout(
        () => setPhase("hold"),
        prefersReducedMotion ? 250 : 1500
      )
    );
    timers.push(
      window.setTimeout(
        () => triggerZoomOut(),
        prefersReducedMotion ? 600 : 2850
      )
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        triggerSkip();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onComplete]);

  const isHolding = phase === "hold";
  const isZooming = phase === "zoom";

  return (
    <AnimatePresence>
      {phase !== "done" && (
        <motion.div
          key="netflix-intro"
          initial={{ opacity: 1 }}
          animate={{ opacity: isZooming ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: isZooming ? 1.55 : 0.45,
            delay: isZooming ? 0.35 : 0,
            ease: [0.4, 0, 0.2, 1],
          }}
          className="fixed inset-0 z-[500] bg-[#070710] flex items-center justify-center overflow-hidden select-none"
          aria-label="Welcome to RHYGEN"
        >
          {/* Soft Ambient Radial Glow */}
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={
              isZooming
                ? { opacity: [0.5, 0.8, 0], scale: 3.2 }
                : isHolding
                  ? { opacity: 0.55, scale: 1.15 }
                  : { opacity: 0.38, scale: 0.95 }
            }
            transition={{
              duration: isZooming ? 1.8 : 1.5,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="absolute w-[min(92vw,720px)] h-[min(92vw,720px)] rounded-full bg-[radial-gradient(circle,rgba(17,125,222,0.42)_0%,rgba(17,125,222,0.1)_42%,transparent_72%)] pointer-events-none"
          />

          {/* Center RHYGEN Logo — Appears Smoothly, Drifts Forward, Then Zooms & Merges Into Screen */}
          <motion.div
            initial={{ opacity: 0, scale: 0.84, filter: "blur(8px)" }}
            animate={
              isZooming
                ? {
                    opacity: [1, 0.92, 0],
                    scale: 15,
                    filter: "blur(4px)",
                  }
                : isHolding
                  ? {
                      opacity: 1,
                      scale: 1.12,
                      filter: "blur(0px)",
                    }
                  : {
                      opacity: 1,
                      scale: 1,
                      filter: "blur(0px)",
                    }
            }
            transition={{
              duration: isZooming ? 1.85 : isHolding ? 1.35 : 1.4,
              ease: isZooming ? [0.64, 0, 0.32, 1] : [0.22, 1, 0.36, 1],
            }}
            className="relative z-10 flex flex-col items-center justify-center gap-4 sm:gap-5 pointer-events-none origin-center will-change-transform"
          >
            <img
              src="/logo_square.png"
              alt="RHYGEN Logo"
              className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 object-contain drop-shadow-[0_0_38px_rgba(17,125,222,0.68)]"
            />
            <span className="inline-block text-[clamp(38px,7.5vw,76px)] font-black tracking-tighter leading-[0.86]">
              <span className="text-[#117DDE] [text-shadow:0_0_28px_rgba(17,125,222,0.75)]">
                R
              </span>
              <span className="text-white [text-shadow:0_0_24px_rgba(255,255,255,0.2)]">
                HYGEN
              </span>
            </span>
          </motion.div>

          {/* Subtle Skip Button */}
          {!isZooming && (
            <button
              type="button"
              onClick={() => triggerExitRef.current()}
              className="absolute bottom-6 right-6 sm:bottom-8 sm:right-8 text-[10px] font-bold uppercase tracking-[3px] text-white/35 hover:text-white/80 transition-colors cursor-pointer"
            >
              Skip
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
