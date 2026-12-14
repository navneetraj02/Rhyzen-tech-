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
          className="flex items-center gap-2.5 sm:gap-3.5 cursor-pointer group" 
          onClick={handleLogoClick}
        >
          <div className="w-10 h-10 sm:w-12 sm:h-12 md:w-14 md:h-14 flex items-center justify-center">
            <img 
              src="/logo_square.png" 
              alt="Rhygen Logo" 
              className="w-full h-full object-contain mix-blend-screen transition-transform duration-500 group-hover:scale-110"
            />
          </div>
          <div className="text-[clamp(20px,3vw,32px)] font-black tracking-tighter relative">
            <span className="text-[#117DDE] drop-shadow-[0_0_12px_rgba(17,125,222,0.6)]">R</span>
            <span className="text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.2)]">HYGEN</span>
            <div className="absolute -inset-2 bg-[#117DDE]/10 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
          </div>
        </div>

        {/* Right Side Actions */}
        <div className="flex items-center space-x-5 sm:space-x-8 md:space-x-12">
          {/* Blog Link (Left of Contact) */}
          <button 
            onClick={handleBlogClick}
            className={`text-[10px] sm:text-[11px] font-black uppercase tracking-[3px] sm:tracking-[4px] transition-all relative group cursor-pointer ${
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
            className="text-[10px] sm:text-[11px] font-black uppercase tracking-[3px] sm:tracking-[4px] text-white/60 hover:text-cyan transition-all relative group cursor-pointer"
          >
            Contact
            <span className="absolute -bottom-2 left-0 w-0 h-[1px] bg-cyan transition-all duration-300 group-hover:w-full" />
          </button>
        </div>
      </div>
    </motion.nav>
  );
}
