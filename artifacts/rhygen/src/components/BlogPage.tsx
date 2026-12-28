import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock,
  Download,
  FileText,
  Heart,
  Paperclip,
  PenLine,
  Search,
  Share2,
  X,
} from "lucide-react";
import { useLocation } from "wouter";
import { Footer } from "./Footer";
import {
  extractFirstImageUrl,
  extractFirstTableHtml,
  getCardSummaryText,
  getGalleryImages,
  isHtmlContent,
  sanitizeBlogHtml,
} from "../lib/richContent";
import {
  connectBlogStream,
  fetchBlogPosts,
  formatFileSize,
  isAudioAttachment,
  isVideoAttachment,
  resolveMediaUrl,
  toggleLikeBlogPostApi,
  type BlogPost,
} from "../lib/blogApi";

const LIKES_STORAGE_KEY = "rhygen_blog_likes_v1";

const DEFAULT_CATEGORIES = [
  "Powertrain & Mechanical",
  "Embedded & AI",
  "Field Testing",
  "Operations & Strategy",
];

export function BlogPage() {
  const [, setLocation] = useLocation();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  const [likedIds, setLikedIds] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(LIKES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [activePost, setActivePost] = useState<BlogPost | null>(null);
  const [copiedPostId, setCopiedPostId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const getPostShareUrl = (post: BlogPost) => {
    if (typeof window === "undefined") return `/blog?post=${encodeURIComponent(post.slug || post.id)}`;
    const url = new URL("/blog", window.location.origin);
    url.searchParams.set("post", post.slug || post.id);
    return url.toString();
  };

  const openPost = (post: BlogPost) => {
    setActivePost(post);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("post", post.slug || post.id);
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  };

  const closePost = () => {
    setActivePost(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("post");
      window.history.replaceState(null, "", url.pathname + url.search);
    }
  };

  const copyTextToClipboard = async (text: string) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const textArea = document.createElement("textarea");
    textArea.value = text;
    textArea.style.position = "fixed";
    textArea.style.left = "-9999px";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    document.execCommand("copy");
    document.body.removeChild(textArea);
  };

  const handleSharePost = async (post: BlogPost, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const shareUrl = getPostShareUrl(post);

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: post.title,
          text: post.excerpt,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        // Fallback to clipboard copy if share sheet fails
      }
    }

    try {
      await copyTextToClipboard(shareUrl);
      setCopiedPostId(post.id);
      showToast("Blog link copied! Ready to share.");
      setTimeout(() => {
        setCopiedPostId((prev) => (prev === post.id ? null : prev));
      }, 2200);
    } catch {
      showToast("Could not copy link automatically. Please copy the URL from your address bar.");
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  // Load posts from backend + subscribe to real-time SSE stream + auto-refresh on reconnect/visibility
  useEffect(() => {
    let active = true;
    let initialConnected = false;

    const refreshPosts = () => {
      fetchBlogPosts()
        .then((serverPosts) => {
          if (!active) return;
          setPosts(serverPosts);
          setActivePost((prev) =>
            prev ? serverPosts.find((p) => p.id === prev.id) ?? null : null
          );
        })
        .catch(() => {
          // ignore transient errors
        });
    };

    fetchBlogPosts()
      .then((serverPosts) => {
        if (!active) return;
        setPosts(serverPosts);
        if (typeof window !== "undefined") {
          const postParam = new URLSearchParams(window.location.search).get("post");
          if (postParam) {
            const matched = serverPosts.find(
              (p) => p.slug === postParam || p.id === postParam
            );
            if (matched) {
              setActivePost(matched);
            }
          }
        }
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setLoading(false);
      });

    const disconnect = connectBlogStream({
      onConnected: () => {
        if (!active) return;
        if (initialConnected) {
          refreshPosts();
        }
        initialConnected = true;
      },
      onCreated: (post) => {
        if (!active) return;
        setPosts((prev) => {
          if (prev.some((p) => p.id === post.id)) return prev;
          return [post, ...prev];
        });
        showToast(`New post published: "${post.title}"`);
      },
      onUpdated: (post) => {
        if (!active) return;
        setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
        setActivePost((prev) => (prev?.id === post.id ? post : prev));
      },
      onDeleted: (id) => {
        if (!active) return;
        setPosts((prev) => prev.filter((p) => p.id !== id));
        setActivePost((prev) => (prev?.id === id ? null : prev));
      },
    });

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refreshPosts();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    // On live Vercel hosting (no persistent SSE socket), poll every 5s so new posts appear automatically.
    const isLocal =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    const pollTimer = !isLocal
      ? window.setInterval(() => {
          if (document.visibilityState === "visible") {
            refreshPosts();
          }
        }, 5000)
      : undefined;

    return () => {
      active = false;
      disconnect();
      if (pollTimer !== undefined) window.clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(likedIds));
    } catch {
      // ignore
    }
  }, [likedIds]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closePost();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Lock background page scroll while full-screen article reader is open
  useEffect(() => {
    if (!activePost || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [activePost]);

  // Include both standard categories and any custom categories created by employees
  const categories = useMemo(() => {
    const extras: string[] = [];
    for (const post of posts) {
      if (post.category && !DEFAULT_CATEGORIES.includes(post.category) && !extras.includes(post.category)) {
        extras.push(post.category);
      }
    }
    return ["All", ...DEFAULT_CATEGORIES, ...extras];
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      const catMatch = selectedCategory === "All" || post.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q) ||
        post.tag.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q)
      );
    });
  }, [posts, selectedCategory, searchQuery]);

  const handleToggleLike = async (postId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const alreadyLiked = !!likedIds[postId];
    const delta: 1 | -1 = alreadyLiked ? -1 : 1;

    setLikedIds((prev) => ({ ...prev, [postId]: !alreadyLiked }));
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, likes: Math.max(0, p.likes + delta) } : p))
    );
    if (activePost?.id === postId) {
      setActivePost((prev) =>
        prev ? { ...prev, likes: Math.max(0, prev.likes + delta) } : null
      );
    }

    try {
      const updated = await toggleLikeBlogPostApi(postId, delta);
      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setActivePost((prev) => (prev?.id === updated.id ? updated : prev));
    } catch {
      setLikedIds((prev) => ({ ...prev, [postId]: alreadyLiked }));
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, likes: Math.max(0, p.likes - delta) } : p))
      );
    }
  };

  const featuredPost = filteredPosts[0];
  const featuredCoverUrl = featuredPost
    ? featuredPost.attachments.find((a) => a.kind === "image")?.url ||
      extractFirstImageUrl(featuredPost.content)
    : null;
  const gridPosts = filteredPosts.slice(1);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 min-h-screen w-full pt-24 md:pt-32 pb-10"
    >
      <div className="container mx-auto px-4 sm:px-6 md:px-10 max-w-[1280px]">
        {/* Top Bar: Back & Employee Portal */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6 md:mb-8">
          <button
            onClick={() => setLocation("/")}
            className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-[2.5px] sm:tracking-[3px] text-white/60 hover:text-cyan transition-colors cursor-pointer group"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform duration-300 group-hover:-translate-x-1" />
            Back to RHYGEN
          </button>

          <button
            type="button"
            onClick={() => setLocation("/portal")}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white/[0.04] hover:bg-[#4b3eff]/15 border border-white/10 hover:border-[#4b3eff]/50 text-[11px] sm:text-xs font-bold uppercase tracking-[2px] text-white/70 hover:text-white transition-all cursor-pointer"
          >
            <PenLine className="w-3.5 h-3.5 text-[#4b3eff]" />
            Employee Portal
          </button>
        </div>

        {/* Blog Hero */}
        <div className="mb-8 md:mb-12 max-w-3xl">
          <h1 className="text-[clamp(22px,4vw,44px)] font-black text-white tracking-tight leading-[1.1] mb-3 md:mb-4">
            DISPATCHES FROM THE <span className="text-[#4b3eff]">POWERTRAIN LAB</span>
          </h1>
          <p className="text-sm sm:text-base md:text-lg text-[#A0A8C0] font-light leading-relaxed">
            Engineering breakthroughs, field-testing logs, firmware notes, and fleet stories published live by the RHYGEN team.
          </p>
        </div>

        {/* Filter Pills & Search */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8 md:mb-10 pb-5 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`relative px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                    active ? "text-white" : "text-white/55 hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="blogCategoryPill"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-[#4b3eff]/25 border border-[#4b3eff]/60 shadow-[0_0_16px_rgba(75,62,255,0.25)]"
                    />
                  )}
                  <span className="relative z-10">{cat}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search posts or authors..."
              className="w-full bg-white/[0.04] border border-white/10 rounded-full pl-10 pr-4 py-2 sm:py-2.5 text-xs sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#4b3eff] transition-colors"
            />
          </div>
        </div>

        {/* Loading / Empty / Posts */}
        {loading ? (
          <div className="glass-ui rounded-2xl sm:rounded-3xl p-10 sm:p-14 text-center mb-16">
            <p className="text-xs sm:text-sm text-[#A0A8C0] font-mono tracking-wider uppercase">
              Loading RHYGEN dispatches...
            </p>
          </div>
        ) : filteredPosts.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="glass-ui rounded-2xl sm:rounded-3xl p-10 sm:p-14 text-center mb-16"
          >
            <p className="text-lg sm:text-xl font-bold text-white mb-2">No matching blog posts</p>
            <p className="text-xs sm:text-sm text-[#A0A8C0] mb-6">
              Try clearing your filter or check back soon for new team dispatches.
            </p>
            <button
              onClick={() => {
                setSelectedCategory("All");
                setSearchQuery("");
              }}
              className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold uppercase tracking-widest text-white transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </motion.div>
        ) : (
          <div className="space-y-8 md:space-y-10 mb-20">
            {/* Featured Top Article — Balanced side-by-side image on laptop so images never look oversized */}
            {featuredPost && (
              <motion.article
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                whileHover={{ y: -3 }}
                onClick={() => openPost(featuredPost)}
                className="glass-ui rounded-2xl sm:rounded-[28px] p-5 sm:p-7 md:p-9 border border-white/10 hover:border-[#4b3eff]/50 transition-all duration-300 cursor-pointer group relative overflow-hidden"
              >
                <div className="absolute -top-24 -right-24 w-72 h-72 bg-[#4b3eff]/10 rounded-full blur-[90px] pointer-events-none group-hover:bg-[#4b3eff]/20 transition-colors duration-500" />

                <div
                  className={`relative z-10 grid grid-cols-1 gap-6 items-center ${
                    featuredCoverUrl ? "md:grid-cols-12" : ""
                  }`}
                >
                  <div className={`${featuredCoverUrl ? "md:col-span-8" : ""} flex flex-col gap-4 sm:gap-5`}>
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-wider bg-[#4b3eff]/15 text-[#4b3eff] border border-[#4b3eff]/30">
                          Featured · {featuredPost.category}
                        </span>
                        <span className="px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-mono text-cyan bg-cyan/10 border border-cyan/20">
                          {featuredPost.tag}
                        </span>
                        {featuredPost.attachments.length > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono text-white/70 bg-white/5 border border-white/10">
                            <Paperclip className="w-3 h-3 text-cyan" />
                            {featuredPost.attachments.length}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] sm:text-xs text-white/50 font-mono">
                        <span>{featuredPost.publishedAt}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-cyan" />
                          {featuredPost.readTime}
                        </span>
                      </div>
                    </div>

                    <h2 className="text-[clamp(18px,2.3vw,28px)] font-extrabold text-white leading-snug group-hover:text-cyan transition-colors">
                      {featuredPost.title}
                    </h2>

                    {(() => {
                      const tablePreview = extractFirstTableHtml(featuredPost.content);
                      const cleanSummary = getCardSummaryText(featuredPost.content, featuredPost.excerpt);
                      return (
                        <>
                          {cleanSummary && (
                            <p className="text-[#A0A8C0] text-sm sm:text-base font-light leading-relaxed max-w-3xl">
                              {cleanSummary}
                            </p>
                          )}
                          {tablePreview && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="w-full max-h-[220px] overflow-y-auto rounded-xl"
                              dangerouslySetInnerHTML={{ __html: tablePreview }}
                            />
                          )}
                        </>
                      );
                    })()}

                    <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {featuredPost.authorImage ? (
                          <img
                            src={featuredPost.authorImage}
                            alt={featuredPost.authorName}
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-white/20 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#4b3eff]/20 border border-[#4b3eff]/40 flex items-center justify-center text-xs sm:text-sm font-black text-white shrink-0">
                            {featuredPost.authorName.charAt(0)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs sm:text-sm font-bold text-white truncate">
                              {featuredPost.authorName}
                            </span>
                            {featuredPost.authorBadge && (
                              <span className="text-[9px] font-black tracking-wider px-1.5 py-0.5 rounded bg-cyan/15 text-cyan">
                                {featuredPost.authorBadge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-white/50 truncate">
                            {featuredPost.authorRole}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 sm:gap-3">
                        <button
                          type="button"
                          onClick={(e) => handleSharePost(featuredPost, e)}
                          title="Share blog link"
                          aria-label={`Share ${featuredPost.title}`}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                            copiedPostId === featuredPost.id
                              ? "bg-[#4b3eff]/20 border-[#4b3eff] text-white"
                              : "bg-white/5 border-white/10 text-white/60 hover:text-white hover:border-[#4b3eff]/50"
                          }`}
                        >
                          {copiedPostId === featuredPost.id ? (
                            <Check className="w-3.5 h-3.5 text-[#4b3eff]" />
                          ) : (
                            <Share2 className="w-3.5 h-3.5" />
                          )}
                          <span className="hidden sm:inline">
                            {copiedPostId === featuredPost.id ? "Copied" : "Share"}
                          </span>
                        </button>

                        <button
                          onClick={(e) => handleToggleLike(featuredPost.id, e)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                            likedIds[featuredPost.id]
                              ? "bg-[#4b3eff]/20 border-[#4b3eff] text-white"
                              : "bg-white/5 border-white/10 text-white/60 hover:text-white"
                          }`}
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              likedIds[featuredPost.id] ? "fill-[#4b3eff] text-[#4b3eff]" : ""
                            }`}
                          />
                          {featuredPost.likes}
                        </button>

                        <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-bold uppercase tracking-[1.5px] sm:tracking-[2px] text-cyan group-hover:translate-x-1 transition-transform">
                          Read
                          <ArrowUpRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </span>
                      </div>
                    </div>
                  </div>

                  {featuredCoverUrl && (
                    <div className="md:col-span-4 w-full h-44 sm:h-48 md:h-[210px] rounded-2xl overflow-hidden border border-white/10 bg-black/40 flex items-center justify-center">
                      <img
                        src={resolveMediaUrl(featuredCoverUrl)}
                        alt={featuredPost.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    </div>
                  )}
                </div>
              </motion.article>
            )}

            {/* Grid of Remaining Blog Posts */}
            {gridPosts.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
                <AnimatePresence mode="popLayout">
                  {gridPosts.map((post, idx) => {
                    const coverImageUrl =
                      post.attachments.find((a) => a.kind === "image")?.url ||
                      extractFirstImageUrl(post.content);
                    return (
                      <motion.article
                        layout
                        key={post.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{
                          duration: 0.4,
                          delay: Math.min(idx * 0.06, 0.25),
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        whileHover={{ y: -4 }}
                        onClick={() => openPost(post)}
                        className="glass-ui rounded-2xl sm:rounded-[24px] p-5 sm:p-6 border border-white/10 hover:border-[#4b3eff]/50 transition-all duration-300 cursor-pointer flex flex-col justify-between group relative overflow-hidden"
                      >
                        <div>
                          {coverImageUrl && (
                            <div className="w-full h-36 sm:h-40 rounded-xl overflow-hidden border border-white/10 bg-black/40 mb-4">
                              <img
                                src={resolveMediaUrl(coverImageUrl)}
                                alt={post.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#4b3eff]/15 text-[#4b3eff] border border-[#4b3eff]/25 truncate max-w-[65%]">
                              {post.category}
                            </span>
                            <span className="text-[11px] font-mono text-white/45 flex items-center gap-1 shrink-0">
                              <Clock className="w-3 h-3 text-cyan" />
                              {post.readTime}
                            </span>
                          </div>

                          <h3 className="text-base sm:text-lg font-bold text-white leading-snug mb-2.5 group-hover:text-cyan transition-colors">
                            {post.title}
                          </h3>

                          {(() => {
                            const tablePreview = extractFirstTableHtml(post.content);
                            const cleanSummary = getCardSummaryText(post.content, post.excerpt);
                            return (
                              <>
                                {cleanSummary && (
                                  <p className="text-xs sm:text-sm text-[#A0A8C0] font-light leading-relaxed mb-4 line-clamp-3">
                                    {cleanSummary}
                                  </p>
                                )}
                                {tablePreview && (
                                  <div
                                    onClick={(e) => e.stopPropagation()}
                                    className="w-full max-h-[150px] overflow-y-auto rounded-xl mb-4"
                                    dangerouslySetInnerHTML={{ __html: tablePreview }}
                                  />
                                )}
                              </>
                            );
                          })()}
                        </div>

                        <div className="pt-3.5 border-t border-white/10 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {post.authorImage ? (
                              <img
                                src={post.authorImage}
                                alt={post.authorName}
                                className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-[#4b3eff]/20 border border-[#4b3eff]/40 flex items-center justify-center text-xs font-black text-white shrink-0">
                                {post.authorName.charAt(0)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">
                                {post.authorName}
                              </p>
                              <p className="text-[11px] text-white/45 truncate">
                                {post.publishedAt}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => handleSharePost(post, e)}
                              title="Share blog link"
                              aria-label={`Share ${post.title}`}
                              className={`inline-flex items-center justify-center p-1.5 rounded-full border transition-all cursor-pointer shrink-0 ${
                                copiedPostId === post.id
                                  ? "bg-[#4b3eff]/20 border-[#4b3eff] text-[#4b3eff]"
                                  : "bg-white/5 border-white/10 text-white/55 hover:text-white hover:border-[#4b3eff]/50"
                              }`}
                            >
                              {copiedPostId === post.id ? (
                                <Check className="w-3 h-3" />
                              ) : (
                                <Share2 className="w-3 h-3" />
                              )}
                            </button>

                            <button
                              onClick={(e) => handleToggleLike(post.id, e)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer shrink-0 ${
                                likedIds[post.id]
                                  ? "bg-[#4b3eff]/20 border-[#4b3eff] text-white"
                                  : "bg-white/5 border-white/10 text-white/55 hover:text-white"
                              }`}
                            >
                              <Heart
                                className={`w-3 h-3 ${
                                  likedIds[post.id] ? "fill-[#4b3eff] text-[#4b3eff]" : ""
                                }`}
                              />
                              {post.likes}
                            </button>
                          </div>
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </div>
        )}
      </div>

      <Footer />

      {/* Full-Viewport Responsive Article Reader (Portal avoids stacking/navbar overlap) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {activePost && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="fixed inset-0 z-[200] bg-[#070710] overflow-y-auto flex flex-col"
              >
                {/* Sticky Full-Width Reader Top Bar */}
                <div className="sticky top-0 z-20 w-full bg-[#070710]/95 backdrop-blur-xl border-b border-white/10">
                  <div className="w-full px-4 sm:px-8 md:px-12 lg:px-16 py-3.5 sm:py-4 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={closePost}
                      className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-[2px] text-white/75 hover:text-white transition-colors cursor-pointer group shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1 text-[#7b70ff]" />
                      <span>Back to Blogs</span>
                    </button>

                    <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSharePost(activePost)}
                        className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                          copiedPostId === activePost.id
                            ? "bg-[#4b3eff]/20 border-[#4b3eff] text-white"
                            : "bg-white/5 border-white/10 text-white/75 hover:text-white hover:border-[#4b3eff]/50"
                        }`}
                      >
                        {copiedPostId === activePost.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#7b70ff]" />
                            <span className="hidden sm:inline">Copied Link</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Share</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleLike(activePost.id)}
                        className={`inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                          likedIds[activePost.id]
                            ? "bg-[#4b3eff]/20 border-[#4b3eff] text-white"
                            : "bg-white/5 border-white/10 text-white/75 hover:text-white"
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            likedIds[activePost.id] ? "fill-[#4b3eff] text-[#4b3eff]" : ""
                          }`}
                        />
                        <span>{activePost.likes}</span>
                      </button>

                      <button
                        type="button"
                        onClick={closePost}
                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-white/75 hover:text-white transition-colors cursor-pointer"
                        aria-label="Close article"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Full-Width Responsive Article Content */}
                <motion.article
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full px-4 sm:px-8 md:px-12 lg:px-16 py-8 sm:py-12 md:py-14 flex-1"
                >
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-5">
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#4b3eff]/15 text-[#7b70ff] border border-[#4b3eff]/30">
                      {activePost.category}
                    </span>
                    <span className="px-3 py-1 rounded-full text-[11px] font-mono text-[#7b70ff] bg-[#4b3eff]/10 border border-[#4b3eff]/25">
                      {activePost.tag}
                    </span>
                    <span className="text-xs font-mono text-white/55">
                      {activePost.publishedAt} · {activePost.readTime}
                    </span>
                  </div>

                  <h1 className="text-[clamp(24px,4vw,44px)] font-extrabold text-white leading-[1.15] tracking-tight mb-6">
                    {activePost.title}
                  </h1>

                  <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-white/10">
                    <div className="flex items-center gap-3.5">
                      {activePost.authorImage ? (
                        <img
                          src={activePost.authorImage}
                          alt={activePost.authorName}
                          className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover border border-white/20"
                        />
                      ) : (
                        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#4b3eff]/20 border border-[#4b3eff]/40 flex items-center justify-center text-base font-black text-white">
                          {activePost.authorName.charAt(0)}
                        </div>
                      )}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm sm:text-base font-bold text-white">
                            {activePost.authorName}
                          </span>
                          {activePost.authorBadge && (
                            <span className="text-[10px] font-black tracking-wider px-2 py-0.5 rounded bg-[#4b3eff]/15 text-[#7b70ff] border border-[#4b3eff]/30">
                              {activePost.authorBadge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-[#A0A8C0]">
                          {activePost.authorRole}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Attached Images Gallery — Only for legacy images not already placed inline in the article */}
                  {(() => {
                    const activeGalleryImages = getGalleryImages(
                      activePost.content,
                      activePost.attachments,
                    );
                    if (activeGalleryImages.length === 0) return null;
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                        {activeGalleryImages.map((img) => (
                          <a
                            key={img.id}
                            href={resolveMediaUrl(img.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-center rounded-2xl overflow-hidden border border-white/10 hover:border-[#4b3eff]/60 bg-black/40 p-2 transition-colors"
                          >
                            <img
                              src={resolveMediaUrl(img.url)}
                              alt={img.name}
                              className="w-full max-h-[360px] object-contain rounded-xl"
                            />
                          </a>
                        ))}
                      </div>
                    );
                  })()}

                  <div className="space-y-5 text-[#CBD2E6] text-[15px] sm:text-base md:text-[17px] leading-[1.8] font-light">
                    {isHtmlContent(activePost.content) ? (
                      <div
                        className="rich-blog-content"
                        dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(activePost.content) }}
                      />
                    ) : (
                      activePost.content.split(/\n\s*\n/).map((para, idx) => (
                        <p key={idx} className="whitespace-pre-line">
                          {para}
                        </p>
                      ))
                    )}
                  </div>

                  {/* Attached Videos Gallery */}
                  {activePost.attachments.some((a) => a.kind === "file" && isVideoAttachment(a)) && (
                    <div className="grid grid-cols-1 gap-4 mt-8">
                      {activePost.attachments
                        .filter((a) => a.kind === "file" && isVideoAttachment(a))
                        .map((vid) => (
                          <div
                            key={vid.id}
                            className="rounded-2xl overflow-hidden border border-white/10 bg-black"
                          >
                            <video
                              src={resolveMediaUrl(vid.url)}
                              controls
                              playsInline
                              preload="metadata"
                              className="w-full max-h-[520px] object-contain bg-black"
                            />
                            <div className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white/[0.03] border-t border-white/10">
                              <span className="text-xs sm:text-sm text-white/75 truncate">{vid.name}</span>
                              <a
                                href={resolveMediaUrl(vid.url)}
                                download={vid.name}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#7b70ff] hover:underline shrink-0"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Download
                              </a>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}

                  {/* Attached Audio Players */}
                  {activePost.attachments.some((a) => a.kind === "file" && isAudioAttachment(a)) && (
                    <div className="space-y-3 mt-8">
                      {activePost.attachments
                        .filter((a) => a.kind === "file" && isAudioAttachment(a))
                        .map((aud) => (
                          <div
                            key={aud.id}
                            className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs sm:text-sm font-semibold text-white truncate">{aud.name}</span>
                              <span className="text-[11px] font-mono text-white/45 shrink-0">
                                {formatFileSize(aud.size)}
                              </span>
                            </div>
                            <audio src={resolveMediaUrl(aud.url)} controls className="w-full" />
                          </div>
                        ))}
                    </div>
                  )}

                  {/* Shared Downloadable Files */}
                  {activePost.attachments.some(
                    (a) => a.kind === "file" && !isVideoAttachment(a) && !isAudioAttachment(a)
                  ) && (
                    <div className="mt-10 pt-6 border-t border-white/10">
                      <p className="text-xs font-bold uppercase tracking-[2px] text-white/50 mb-3.5">
                        Shared Files & Resources
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {activePost.attachments
                          .filter(
                            (a) => a.kind === "file" && !isVideoAttachment(a) && !isAudioAttachment(a)
                          )
                          .map((file) => (
                            <a
                              key={file.id}
                              href={resolveMediaUrl(file.url)}
                              download={file.name}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-[#4b3eff]/50 transition-all group"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-[#4b3eff]/15 border border-[#4b3eff]/30 flex items-center justify-center text-[#7b70ff] shrink-0">
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm font-semibold text-white truncate">
                                    {file.name}
                                  </p>
                                  <p className="text-[11px] font-mono text-white/45">
                                    {formatFileSize(file.size)}
                                  </p>
                                </div>
                              </div>
                              <Download className="w-4 h-4 text-[#7b70ff] shrink-0 group-hover:translate-y-0.5 transition-transform" />
                            </a>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Bottom Back Button */}
                  <div className="mt-12 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={closePost}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold uppercase tracking-[2px] text-white transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 text-[#7b70ff]" />
                      Back to All Blogs
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleLike(activePost.id)}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-[1.5px] border transition-all cursor-pointer ${
                        likedIds[activePost.id]
                          ? "bg-[#4b3eff]/20 border-[#4b3eff] text-white"
                          : "bg-white/5 border-white/15 text-white/75 hover:text-white"
                      }`}
                    >
                      <Heart
                        className={`w-3.5 h-3.5 ${
                          likedIds[activePost.id] ? "fill-[#4b3eff] text-[#4b3eff]" : ""
                        }`}
                      />
                      {activePost.likes} Likes
                    </button>
                  </div>
                </motion.article>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Live Toast Feedback (Portal so it appears above full-screen reader too) */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {toastMessage && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[250] max-w-[calc(100vw-2rem)] px-4 sm:px-5 py-3 rounded-2xl bg-[#0F1020] border border-[#4b3eff]/50 text-xs sm:text-sm text-white font-medium shadow-[0_10px_30px_rgba(0,0,0,0.6)]"
              >
                {toastMessage}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </motion.div>
  );
}
