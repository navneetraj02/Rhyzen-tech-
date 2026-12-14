import { useEffect, useState } from "react";
import { motion, useMotionValue } from "framer-motion";

export function CustomCursor() {
  const [hovering, setHovering] = useState(false);
  const [isTouch, setIsTouch] = useState(false);

  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);

  useEffect(() => {
    if ("ontouchstart" in window || navigator.maxTouchPoints > 0) {
      setIsTouch(true);
      return;
    }

    const updatePosition = (e: PointerEvent) => {
      const offset = hovering ? 16 : 5;
      cursorX.set(e.clientX - offset);
      cursorY.set(e.clientY - offset);
    };

    const updateHoverState = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const isClickable = Boolean(
        target.tagName.toLowerCase() === "button" ||
          target.tagName.toLowerCase() === "a" ||
          target.closest("button") ||
          target.closest("a") ||
          target.classList.contains("clickable"),
      );
      setHovering((prev) => (prev === isClickable ? prev : isClickable));
    };

    window.addEventListener("pointermove", updatePosition, { passive: true });
    window.addEventListener("mouseover", updateHoverState, { passive: true });

    return () => {
      window.removeEventListener("pointermove", updatePosition);
      window.removeEventListener("mouseover", updateHoverState);
    };
  }, [cursorX, cursorY, hovering]);

  if (isTouch) return null;

  return (
    <motion.div
      className="fixed top-0 left-0 pointer-events-none z-[9999] rounded-full will-change-transform"
      style={{
        x: cursorX,
        y: cursorY,
      }}
      animate={{
        width: hovering ? 32 : 10,
        height: hovering ? 32 : 10,
        backgroundColor: hovering ? "rgba(17, 125, 222, 0.3)" : "rgba(255, 255, 255, 1)",
        border: hovering ? "1px solid rgba(17, 125, 222, 0.8)" : "none",
      }}
      transition={{ duration: 0.15 }}
    />
  );
}
