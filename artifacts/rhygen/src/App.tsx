import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Route, Switch, useLocation } from "wouter";
import { MasterScene } from "./components/MasterScene";
import { Navbar } from "./components/Navbar";
import { CustomCursor } from "./components/CustomCursor";
import { IntroSplash } from "./components/IntroSplash";
import { WelcomeSection } from "./components/WelcomeSection";
import { Hero } from "./components/Hero";
import { Problem } from "./components/Problem";
import { Solution } from "./components/Solution";
import { Technology } from "./components/Technology";
import { Impact } from "./components/Impact";
import { Market } from "./components/Market";
import { Traction } from "./components/Traction";
import { Pledge } from "./components/Pledge";
import { Roadmap } from "./components/Roadmap";
import { Team } from "./components/Team";
import { BackedBy } from "./components/BackedBy";
import { Contact } from "./components/Contact";
import { Footer } from "./components/Footer";
import { BlogPage } from "./components/BlogPage";
import { EmployeeBlogPortal } from "./components/EmployeeBlogPortal";

function isEmployeePortalContext(): boolean {
  if (import.meta.env.VITE_APP_MODE === "portal") return true;
  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (host.startsWith("blog.") || host.startsWith("blogs.")) {
      return true;
    }
  }
  return false;
}

function HomePage() {
  return (
    <motion.main
      key="home"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="relative z-10 w-full overflow-x-clip"
    >
      <WelcomeSection />
      <Hero />
      <Problem />
      <Solution />
      <Technology />
      <Impact />
      <Market />
      <Traction />
      <Pledge />
      <Roadmap />
      <Team />
      <BackedBy />
      <Contact />
      <Footer />
    </motion.main>
  );
}

function App() {
  const [location] = useLocation();
  const isPortalHost = isEmployeePortalContext();
  const [showIntro, setShowIntro] = useState(() => {
    if (isPortalHost) return false;
    if (typeof window === "undefined") return false;
    const path = window.location.pathname;
    return path === "/" || path === "";
  });

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  if (isPortalHost) {
    return (
      <div className="relative bg-[#070710] selection:bg-[#4b3eff] selection:text-white">
        <CustomCursor />
        <MasterScene />
        <EmployeeBlogPortal />
      </div>
    );
  }

  const showNavbar = location !== "/portal";

  return (
    <div className="relative bg-[#070710] selection:bg-[#4b3eff] selection:text-white">
      {showIntro && <IntroSplash onComplete={handleIntroComplete} />}
      <CustomCursor />
      
      {/* Fixed 3D Orchestrator */}
      <MasterScene />

      {/* Global Navigation (hidden on Employee Portal so only the portal header shows) */}
      {showNavbar && <Navbar />}
      
      {/* Routed Content */}
      <AnimatePresence mode="wait">
        <Switch location={location} key={location}>
          <Route path="/blog" component={BlogPage} />
          <Route path="/portal" component={EmployeeBlogPortal} />
          <Route>{() => <HomePage />}</Route>
        </Switch>
      </AnimatePresence>
    </div>
  );
}

export default App;
