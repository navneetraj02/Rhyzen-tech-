import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useLocation } from "wouter";

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [location, setLocation] = useLocation();
  const isBlog = location === "/blog";

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleLogoClick = () => {
    if (location !== "/") {
      setLocation("/");
      setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 50);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBlogClick = () => {
    if (location !== "/blog") {
      setLocation("/blog");
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const scrollToContact = () => {
    if (location !== "/") {
      setLocation("/");
      setTimeout(() => {
        const element = document.querySelector("#contact");
        if (element) {
          element.scrollIntoView({ behavior: "smooth" });
        }
      }, 180);
      return;
    }
    const element = document.querySelector("#contact");
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed top-0 left-0 right-0 z-[100] transition-all duration-700 ${
        scrolled ? "glass-header py-3" : "bg-transparent py-5 md:py-8"
      }`}
    >
      <div className="container mx-auto px-4 sm:px-6 md:px-10 max-w-[1440px] flex items-center justify-between">
        
        {/* Logo */}
        <div 
          className="flex items-center gap-2.5 sm:gap-3 cursor-pointer group" 
          onClick={handleLogoClick}
        >
          <img 
            src="/logo_square.png" 
            alt="Rhygen Logo" 
            className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 object-contain shrink-0 transition-transform duration-300 group-hover:scale-105"
          />
          <span className="inline-block text-[clamp(22px,2.8vw,30px)] font-black tracking-tighter leading-[0.82] translate-y-[0.04em] select-none">
            <span className="text-[#117DDE] [text-shadow:0_0_12px_rgba(17,125,222,0.45)]">R</span>
            <span className="text-white">HYGEN</span>
          </span>
        </div>

        {/* Right Side Actions */}
        <div className="flex items-center space-x-3.5 sm:space-x-8 md:space-x-12">
          {/* Blog Link (Left of Contact) */}
          <button 
            onClick={handleBlogClick}
            className={`text-[10px] sm:text-[11px] font-black uppercase tracking-[2px] sm:tracking-[4px] transition-all relative group cursor-pointer ${
              isBlog ? "text-cyan" : "text-white/60 hover:text-cyan"
            }`}
          >
            Blog
            <span
              className={`absolute -bottom-2 left-0 h-[1px] bg-cyan transition-all duration-300 ${
                isBlog ? "w-full" : "w-0 group-hover:w-full"
              }`}
            />
          </button>

          {/* Single Contact Link */}
          <button 
            onClick={scrollToContact}
            className="text-[10px] sm:text-[11px] font-black uppercase tracking-[2px] sm:tracking-[4px] text-white/60 hover:text-cyan transition-all relative group cursor-pointer"
          >
            Contact
            <span className="absolute -bottom-2 left-0 w-0 h-[1px] bg-cyan transition-all duration-300 group-hover:w-full" />
          </button>
        </div>
      </div>
    </motion.nav>
  );
}
