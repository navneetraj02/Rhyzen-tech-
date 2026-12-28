import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileUp,
  Heart,
  ImagePlus,
  KeyRound,
  LogOut,
  Paperclip,
  PenLine,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Video,
  X,
} from "lucide-react";
import { teamMembers } from "../data/team";
import { RichBlogEditor, type RichBlogEditorHandle } from "./RichBlogEditor";
import {
  extractFirstTableHtml,
  getCardSummaryText,
  getGalleryImages,
  isAttachmentEmbeddedInContent,
  isHtmlContent,
  removeAttachmentFromHtml,
  sanitizeBlogHtml,
  stripHtmlToText,
} from "../lib/richContent";
import {
  authenticateEmployee,
  connectBlogStream,
  deleteBlogPostApi,
  fetchBlogPosts,
  fetchEmployees,
  formatFileSize,
  isAudioAttachment,
  isVideoAttachment,
  publishBlogPost,
  registerEmployeeAccount,
  resolveMediaUrl,
  uploadBlogAttachment,
  verifyEmployeeSession,
  type AuthenticatedEmployee,
  type BlogAttachment,
  type BlogPost,
} from "../lib/blogApi";

const SESSION_STORAGE_KEY = "rhygen_portal_session_v1";

const DEFAULT_CATEGORIES = [
  "Powertrain & Mechanical",
  "Embedded & AI",
  "Field Testing",
  "Operations & Strategy",
];

function estimateReadTime(text: string): string {
  const plain = stripHtmlToText(text);
  const words = plain.split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 180));
  return `${mins} min read`;
}

function canDeletePost(
  post: BlogPost,
  employee: AuthenticatedEmployee | null,
): boolean {
  if (!employee) return false;
  if (post.authorEmail) {
    return post.authorEmail.trim().toLowerCase() === employee.email.trim().toLowerCase();
  }
  return post.authorName.trim().toLowerCase() === employee.name.trim().toLowerCase();
}

function makeDefaultEmail(name: string): string {
  const first = name.trim().toLowerCase().split(/\s+/)[0] || "team";
  return `${first}@rhygentech.com`;
}

const FALLBACK_EMPLOYEES: AuthenticatedEmployee[] = teamMembers.map((m, idx) => ({
  id: `seed-${idx + 1}`,
  name: m.name,
  email: makeDefaultEmail(m.name),
  role: m.role,
  badge: m.badge,
  image: m.image,
}));

export function EmployeeBlogPortal() {
  const [screen, setScreen] = useState<"welcome" | "auth" | "studio">("welcome");
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [checkingSession, setCheckingSession] = useState(true);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentEmployee, setCurrentEmployee] = useState<AuthenticatedEmployee | null>(null);

  // Employee directory (fetched from backend so newly signed-up accounts appear!)
  const [employees, setEmployees] = useState<AuthenticatedEmployee[]>(FALLBACK_EMPLOYEES);

  // Sign In form state
  const [authSelectedEmail, setAuthSelectedEmail] = useState<string>(FALLBACK_EMPLOYEES[0].email);
  const [customLoginEmail, setCustomLoginEmail] = useState("");
  const [authPasscode, setAuthPasscode] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Sign Up form state
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupRole, setSignupRole] = useState("");
  const [signupBadge, setSignupBadge] = useState("");
  const [signupPassword, setSignupPassword] = useState("");

  // Studio posts state
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [studioTab, setStudioTab] = useState<"write" | "posts">("write");

  // Composer state
  const [title, setTitle] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>(DEFAULT_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState("");
  const [tag, setTag] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [attachments, setAttachments] = useState<BlogAttachment[]>([]);
  const [inlineImageIds, setInlineImageIds] = useState<Set<string>>(() => new Set());
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const editorRef = useRef<RichBlogEditorHandle | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Manage list state
  const [searchQuery, setSearchQuery] = useState("");
  const [inspectPost, setInspectPost] = useState<BlogPost | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const mainSiteHomeUrl = useMemo(() => {
    if (typeof window === "undefined") return "/";
    const { hostname, protocol } = window.location;
    if (hostname.startsWith("blog.") || hostname.startsWith("blogs.")) {
      const rootDomain = hostname.replace(/^blogs?\./, "");
      return `${protocol}//${rootDomain}/`;
    }
    return "/";
  }, []);

  const mainSiteBlogUrl = useMemo(() => {
    if (typeof window === "undefined") return "/blog";
    const { hostname, protocol } = window.location;
    if (hostname.startsWith("blog.") || hostname.startsWith("blogs.")) {
      const rootDomain = hostname.replace(/^blogs?\./, "");
      return `${protocol}//${rootDomain}/blog`;
    }
    return "/blog";
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  // Load initial posts (used for welcome preview & studio) + employee list
  useEffect(() => {
    let active = true;

    fetchEmployees()
      .then((list) => {
        if (active && list.length > 0) {
          setEmployees(list);
          setAuthSelectedEmail(list[0].email);
        }
      })
      .catch(() => {
        // Keep fallback team list
      });

    fetchBlogPosts()
      .then((serverPosts) => {
        if (!active) return;
        setPosts(serverPosts);
        setLoadingPosts(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadingPosts(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Lock background page scroll and support Escape while full-screen inspect reader is open
  useEffect(() => {
    if (!inspectPost || typeof document === "undefined") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setInspectPost(null);
        setConfirmDeleteId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [inspectPost]);

  // Restore saved employee session if valid
  useEffect(() => {
    let active = true;
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      setCheckingSession(false);
      return;
    }
    try {
      const parsed = JSON.parse(raw) as { token: string };
      if (!parsed?.token) {
        setCheckingSession(false);
        return;
      }
      verifyEmployeeSession(parsed.token)
        .then((employee) => {
          if (!active) return;
          if (employee) {
            setAuthToken(parsed.token);
            setCurrentEmployee(employee);
            setScreen("studio");
          } else {
            localStorage.removeItem(SESSION_STORAGE_KEY);
          }
          setCheckingSession(false);
        })
        .catch(() => {
          if (active) setCheckingSession(false);
        });
    } catch {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      setCheckingSession(false);
    }
    return () => {
      active = false;
    };
  }, []);

  // Subscribe to SSE stream in studio
  useEffect(() => {
    if (screen !== "studio") return;
    let active = true;

    const disconnect = connectBlogStream({
      onCreated: (post) => {
        if (!active) return;
        setPosts((prev) => (prev.some((p) => p.id === post.id) ? prev : [post, ...prev]));
      },
      onUpdated: (post) => {
        if (!active) return;
        setPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
        setInspectPost((prev) => (prev?.id === post.id ? post : prev));
      },
      onDeleted: (id) => {
        if (!active) return;
        setPosts((prev) => prev.filter((p) => p.id !== id));
        setInspectPost((prev) => (prev?.id === id ? null : prev));
      },
    });

    const isLocal =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
    const pollTimer = !isLocal
      ? window.setInterval(() => {
          if (document.visibilityState === "visible") {
            fetchBlogPosts()
              .then((serverPosts) => {
                if (!active) return;
                setPosts(serverPosts);
                setInspectPost((prev) =>
                  prev ? serverPosts.find((p) => p.id === prev.id) ?? null : null
                );
              })
              .catch(() => {
                // ignore
              });
          }
        }, 5000)
      : undefined;

    return () => {
      active = false;
      disconnect();
      if (pollTimer !== undefined) window.clearInterval(pollTimer);
    };
  }, [screen]);

  const selectedEmployeeRecord = useMemo(
    () => employees.find((e) => e.email === authSelectedEmail) ?? null,
    [employees, authSelectedEmail],
  );

  const handleEmployeeSelectChange = (emailVal: string) => {
    setAuthSelectedEmail(emailVal);
    setAuthError(null);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);

    const isCustomEmail = authSelectedEmail === "__custom__";
    const targetEmail = isCustomEmail ? customLoginEmail.trim() : authSelectedEmail;

    if (!targetEmail) {
      setAuthError("Please enter your work email.");
      return;
    }
    if (!authPasscode.trim()) {
      setAuthError("Please enter your password or company passcode.");
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await authenticateEmployee({
        email: targetEmail,
        passcode: authPasscode.trim(),
        name: selectedEmployeeRecord?.name,
        role: selectedEmployeeRecord?.role,
        badge: selectedEmployeeRecord?.badge,
        image: selectedEmployeeRecord?.image ?? null,
      });
      setAuthToken(res.token);
      setCurrentEmployee(res.employee);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token: res.token }));
      setAuthPasscode("");
      setScreen("studio");
      showToast(`Signed in as ${res.employee.name}`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthInfo(null);

    if (!signupName.trim() || signupName.trim().length < 2) {
      setAuthError("Please enter your full name.");
      return;
    }
    if (!signupEmail.trim()) {
      setAuthError("Please enter your work email.");
      return;
    }
    if (!signupRole.trim() || signupRole.trim().length < 2) {
      setAuthError("Please enter your role at RHYGEN.");
      return;
    }
    if (signupPassword.trim().length < 6) {
      setAuthError("Password must be at least 6 characters.");
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await registerEmployeeAccount({
        name: signupName.trim(),
        email: signupEmail.trim().toLowerCase(),
        role: signupRole.trim(),
        badge: signupBadge.trim() || "RHYGEN",
        password: signupPassword.trim(),
      });

      // Add newly created employee to local dropdown immediately & sign them in
      setEmployees((prev) => {
        const filtered = prev.filter((item) => item.email !== res.employee.email);
        return [...filtered, res.employee];
      });
      setAuthSelectedEmail(res.employee.email);
      setAuthToken(res.token);
      setCurrentEmployee(res.employee);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token: res.token }));

      setSignupName("");
      setSignupEmail("");
      setSignupRole("");
      setSignupBadge("");
      setSignupPassword("");
      setScreen("studio");
      showToast(`Account created for ${res.employee.name}`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSwitchEmployee = () => {
    setAuthError(null);
    setAuthInfo("Select another employee profile or sign up with a work email.");
    setAuthTab("signin");
    setAuthPasscode("");
    setScreen("auth");
  };

  const handleSignOut = () => {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    setAuthToken(null);
    setCurrentEmployee(null);
    setScreen("welcome");
  };

  const handleUploadInlineImage = async (file: File): Promise<BlogAttachment> => {
    if (!authToken) {
      throw new Error("Please sign in first.");
    }
    const attachment = await uploadBlogAttachment(file, authToken);
    setAttachments((prev) =>
      prev.some((a) => a.id === attachment.id) ? prev : [...prev, attachment],
    );
    setInlineImageIds((prev) => {
      const next = new Set(prev);
      next.add(attachment.id);
      return next;
    });
    return attachment;
  };

  const handleInsertImageIntoEditor = (img: BlogAttachment) => {
    setInlineImageIds((prev) => {
      const next = new Set(prev);
      next.add(img.id);
      return next;
    });
    editorRef.current?.insertImages([img]);
    showToast(`Inserted "${img.name}" into your article`);
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !authToken) return;
    setFormError(null);
    setUploadingFiles(true);

    try {
      const uploaded: BlogAttachment[] = [];
      for (const file of Array.from(fileList)) {
        const attachment = await uploadBlogAttachment(file, authToken);
        uploaded.push(attachment);
      }
      const uploadedImgs = uploaded.filter((a) => a.kind === "image");
      setAttachments((prev) => [...prev, ...uploaded]);
      if (uploadedImgs.length > 0) {
        setInlineImageIds((prev) => {
          const next = new Set(prev);
          uploadedImgs.forEach((img) => next.add(img.id));
          return next;
        });
        editorRef.current?.insertImages(uploadedImgs);
        showToast(
          `Inserted ${uploadedImgs.length} image${uploadedImgs.length > 1 ? "s" : ""} inline — click any image in the editor to resize or crop`,
        );
      } else {
        showToast(
          `Uploaded ${uploaded.length} file${uploaded.length > 1 ? "s" : ""} ready to attach`,
        );
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "File upload failed.");
    } finally {
      setUploadingFiles(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
      if (videoInputRef.current) videoInputRef.current.value = "";
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveAttachment = (id: string) => {
    const target = attachments.find((a) => a.id === id);
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    setInlineImageIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (target && target.kind === "image") {
      setContent((prev) => removeAttachmentFromHtml(prev, target));
    }
  };

  const resolvedCategory =
    selectedCategory === "__custom__" ? customCategory.trim() : selectedCategory;

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.tag.toLowerCase().includes(q),
    );
  }, [posts, searchQuery]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!authToken || !currentEmployee) {
      setFormError("Please sign in first.");
      return;
    }

    if (!resolvedCategory || resolvedCategory.length < 2) {
      setFormError("Please enter a category name.");
      return;
    }
    if (!title.trim() || title.trim().length < 3) {
      setFormError("Please enter a blog title (at least 3 characters).");
      return;
    }
    if (stripHtmlToText(content).length < 10) {
      setFormError("Please write at least 10 characters for the article body.");
      return;
    }

    const finalAttachments = attachments.filter((att) => {
      if (att.kind !== "image") return true;
      if (!inlineImageIds.has(att.id)) return true;
      return isAttachmentEmbeddedInContent(content, att);
    });

    setSubmitting(true);
    try {
      const created = await publishBlogPost(
        {
          title: title.trim(),
          excerpt: excerpt.trim() || undefined,
          content: content.trim(),
          category: resolvedCategory,
          authorName: currentEmployee.name,
          authorRole: currentEmployee.role,
          authorImage: currentEmployee.image ?? null,
          authorBadge: currentEmployee.badge || "RHYGEN",
          tag: tag.trim() || "Team Update",
          attachments: finalAttachments,
        },
        authToken,
      );

      setPosts((prev) => (prev.some((p) => p.id === created.id) ? prev : [created, ...prev]));
      setTitle("");
      setTag("");
      setExcerpt("");
      setContent("");
      setCustomCategory("");
      if (selectedCategory === "__custom__") {
        setSelectedCategory(DEFAULT_CATEGORIES[0]);
      }
      setAttachments([]);
      setInlineImageIds(new Set());
      setPreviewMode(false);
      showToast(`Published "${created.title}" to RHYGEN`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to publish blog.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!authToken) return;
    try {
      await deleteBlogPostApi(id, authToken);
      setPosts((prev) => prev.filter((p) => p.id !== id));
      if (inspectPost?.id === id) setInspectPost(null);
      setConfirmDeleteId(null);
      showToast("Post removed.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to delete post.");
    }
  };

  if (checkingSession) {
    return (
      <div className="relative z-10 min-h-screen w-full flex items-center justify-center bg-[#070710]/90">
        <p className="text-xs font-mono uppercase tracking-[4px] text-white/60">
          Loading...
        </p>
      </div>
    );
  }

  // SCREEN 1: WELCOME SCREEN (Published Blogs on LEFT, Sign In / Sign Up on RIGHT)
  if (screen === "welcome") {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="relative z-10 min-h-screen w-full flex flex-col bg-[#070710]/85"
      >
        {/* Minimal Top Header */}
        <header className="w-full border-b border-white/[0.07]">
          <div className="container mx-auto px-4 sm:px-8 md:px-12 max-w-[1360px] py-4 sm:py-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/logo_square.png"
                alt="RHYGEN"
                className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0"
              />
              <span className="inline-block text-xl sm:text-2xl font-black tracking-tighter leading-[0.82] translate-y-[0.04em] select-none">
                <span className="text-[#4b3eff] [text-shadow:0_0_12px_rgba(75,62,255,0.45)]">R</span>
                <span className="text-white">HYGEN</span>
              </span>
            </div>

            <a
              href={mainSiteHomeUrl}
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[2.5px] text-white/55 hover:text-white transition-colors"
            >
              Main Website
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </header>

        {/* Balanced Split Layout: Published Blogs LEFT, Welcome & Auth Actions RIGHT */}
        <div className="flex-1 flex items-center">
          <div className="container mx-auto px-4 sm:px-8 md:px-12 max-w-[1360px] py-8 sm:py-12 md:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* LEFT Column: Already Published Blogs */}
              <motion.div
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-5 order-2 lg:order-1"
              >
                <div className="rounded-3xl bg-[#0B0C18]/90 border border-white/10 p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
                  <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-white/10">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-[2.5px] text-white/60 block">
                        Published Blogs
                      </span>
                      <span className="text-[11px] text-white/35">
                        Live on RHYGEN website
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold text-[#4b3eff] bg-[#4b3eff]/15 border border-[#4b3eff]/30 shrink-0">
                      {posts.length} Live
                    </span>
                  </div>

                  {loadingPosts ? (
                    <p className="text-xs font-mono text-white/45 py-10 text-center">
                      Loading published blogs...
                    </p>
                  ) : posts.length === 0 ? (
                    <p className="text-xs text-white/45 py-10 text-center">
                      No blogs published yet.
                    </p>
                  ) : (
                    <div className="space-y-3 max-h-[430px] overflow-y-auto pr-1">
                      {posts.map((post) => {
                        const cleanSummary = getCardSummaryText(post.content, post.excerpt);
                        const hasTable = Boolean(extractFirstTableHtml(post.content));
                        return (
                          <a
                            key={post.id}
                            href={`${mainSiteBlogUrl}?post=${encodeURIComponent(post.slug || post.id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.08] hover:border-[#4b3eff]/50 transition-all group"
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#4b3eff] truncate">
                                {post.category}
                              </span>
                              <span className="text-[10px] font-mono text-white/40 shrink-0">
                                {post.publishedAt}
                              </span>
                            </div>

                            <p className="text-sm font-bold text-white leading-snug mb-1.5 group-hover:text-[#7b70ff] transition-colors line-clamp-2">
                              {post.title}
                            </p>

                            {cleanSummary && (
                              <p className="text-[11px] text-[#A0A8C0] font-light leading-relaxed mb-2.5 line-clamp-2">
                                {cleanSummary}
                              </p>
                            )}

                            <div className="flex items-center justify-between gap-2 text-[11px] text-white/50">
                              <span className="truncate">
                                {post.authorName} · {post.readTime}
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                {hasTable && (
                                  <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#4b3eff]/15 text-[#7b70ff] border border-[#4b3eff]/30">
                                    Table
                                  </span>
                                )}
                                <ExternalLink className="w-3 h-3 text-white/35 group-hover:text-[#4b3eff] transition-colors" />
                              </div>
                            </div>
                          </a>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-4 pt-4 border-t border-white/10 flex items-center justify-between text-[11px]">
                    <span className="text-white/40">Click any post to open live</span>
                    <a
                      href={mainSiteBlogUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#4b3eff] hover:text-[#7b70ff] transition-colors"
                    >
                      Open Blog
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </motion.div>

              {/* RIGHT Column: Welcome & Employee Auth Actions */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-7 order-1 lg:order-2"
              >
                <div className="flex items-center gap-3 mb-6">
                  <span className="w-8 h-[1px] bg-[#4b3eff]" />
                  <span className="text-[11px] font-bold uppercase tracking-[4px] text-[#4b3eff]">
                    Team Publishing Desk
                  </span>
                </div>

                <h1 className="text-[clamp(28px,4.6vw,58px)] font-black text-white tracking-tight leading-[1.06] mb-6">
                  Write from the lab. <br />
                  <span className="text-white/50 font-semibold">
                    Publish straight to the road.
                  </span>
                </h1>

                <p className="text-sm sm:text-base md:text-lg text-[#A0A8C0] font-light leading-relaxed max-w-xl mb-9">
                  Every dyno run, HCU tuning note, and highway trial starts here. Sign in with your RHYGEN account or create one with your work email to publish rich articles, tables, shapes, images, videos, and engineering files.
                </p>

                <div className="flex flex-wrap items-center gap-3.5">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setAuthTab("signin");
                      setAuthError(null);
                      setAuthInfo(null);
                      setScreen("auth");
                    }}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#4b3eff] hover:bg-[#5f53ff] text-xs font-black uppercase tracking-[2px] text-white shadow-[0_8px_28px_rgba(75,62,255,0.38)] transition-all cursor-pointer"
                  >
                    Employee Sign In
                    <ArrowRight className="w-4 h-4" />
                  </motion.button>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      setAuthTab("signup");
                      setAuthError(null);
                      setAuthInfo(null);
                      setScreen("auth");
                    }}
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/15 text-xs font-bold uppercase tracking-[2px] text-white transition-all cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-cyan" />
                    Create Account
                  </motion.button>
                </div>
              </motion.div>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  // SCREEN 2: EMPLOYEE AUTHENTICATOR (SIGN IN + SIGN UP)
  if (screen === "auth") {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="relative z-10 min-h-screen w-full flex items-center justify-center px-4 sm:px-6 py-12 bg-[#070710]/85"
      >
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="glass-ui max-w-lg w-full rounded-3xl p-6 sm:p-8 md:p-10 border border-white/15 relative overflow-hidden"
        >
          <div className="flex items-center justify-between gap-3 mb-6">
            <button
              type="button"
              onClick={() => setScreen(currentEmployee ? "studio" : "welcome")}
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[2px] text-white/55 hover:text-cyan cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {currentEmployee ? "Back to Studio" : "Back"}
            </button>

            <div className="flex items-center gap-2">
              <img
                src="/logo_square.png"
                alt="RHYGEN"
                className="w-6 h-6 object-contain"
              />
              <span className="inline-block text-sm font-black tracking-tighter leading-[0.82] translate-y-[0.04em] select-none">
                <span className="text-[#4b3eff] [text-shadow:0_0_10px_rgba(75,62,255,0.45)]">R</span>
                <span className="text-white">HYGEN</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-[#4b3eff]/15 border border-[#4b3eff]/40 flex items-center justify-center text-[#4b3eff] shrink-0">
              {authTab === "signin" ? (
                <KeyRound className="w-5 h-5" />
              ) : (
                <UserPlus className="w-5 h-5" />
              )}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[3px] text-[#4b3eff]">
                Employee Authenticator
              </p>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                {authTab === "signin" ? "Sign In to Write" : "Create Work Account"}
              </h2>
            </div>
          </div>

          {/* Sign In / Sign Up Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-white/[0.04] border border-white/10 mb-6">
            <button
              type="button"
              onClick={() => {
                setAuthTab("signin");
                setAuthError(null);
              }}
              className={`py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                authTab === "signin"
                  ? "bg-[#4b3eff] text-white shadow-[0_0_16px_rgba(75,62,255,0.4)]"
                  : "text-white/55 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab("signup");
                setAuthError(null);
              }}
              className={`py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                authTab === "signup"
                  ? "bg-[#4b3eff] text-white shadow-[0_0_16px_rgba(75,62,255,0.4)]"
                  : "text-white/55 hover:text-white"
              }`}
            >
              Sign Up
            </button>
          </div>

          {authInfo && (
            <p className="text-xs text-cyan bg-cyan/10 border border-cyan/25 rounded-xl px-3.5 py-2.5 mb-4">
              {authInfo}
            </p>
          )}

          {authTab === "signin" ? (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                  Choose Employee
                </label>
                <select
                  value={authSelectedEmail}
                  onChange={(e) => handleEmployeeSelectChange(e.target.value)}
                  className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#4b3eff]"
                >
                  {employees.map((emp) => (
                    <option key={emp.email} value={emp.email} className="bg-[#0B0C18]">
                      {emp.name} ({emp.email})
                    </option>
                  ))}
                  <option value="__custom__" className="bg-[#0B0C18]">
                    + Enter another work email...
                  </option>
                </select>
              </div>

              {authSelectedEmail === "__custom__" ? (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                    Work Email
                  </label>
                  <input
                    type="email"
                    value={customLoginEmail}
                    onChange={(e) => setCustomLoginEmail(e.target.value)}
                    placeholder="you@rhygentech.com"
                    className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                    required
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                    Selected Work Email
                  </label>
                  <input
                    type="email"
                    value={authSelectedEmail}
                    readOnly
                    className="bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3 text-sm text-white/75"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                  Password or Company Passcode
                </label>
                <input
                  type="password"
                  value={authPasscode}
                  onChange={(e) => setAuthPasscode(e.target.value)}
                  placeholder="Enter your password or passcode"
                  className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                  required
                />
                <p className="text-[11px] text-white/40 font-mono">
                  Use your account password or ask your team admin for the employee passcode.
                </p>
              </div>

              {authError && <p className="text-xs text-red-400 font-medium">{authError}</p>}

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={authSubmitting}
                className="w-full mt-2 py-3.5 rounded-full bg-[#4b3eff] hover:bg-[#5f53ff] disabled:opacity-60 text-xs font-black uppercase tracking-[2.5px] text-white shadow-[0_0_24px_rgba(75,62,255,0.45)] transition-all cursor-pointer"
              >
                {authSubmitting ? "Signing In..." : "Sign In"}
              </motion.button>
            </form>
          ) : (
            <form onSubmit={handleSignUp} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="e.g. Rohan Deshmukh"
                    className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                    Institute / Team Badge
                  </label>
                  <input
                    type="text"
                    value={signupBadge}
                    onChange={(e) => setSignupBadge(e.target.value)}
                    placeholder="e.g. IIT BOMBAY or RHYGEN"
                    className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                  Work Email
                </label>
                <input
                  type="email"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                  placeholder="yourname@rhygentech.com"
                  className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                  Your Role at RHYGEN
                </label>
                <input
                  type="text"
                  value={signupRole}
                  onChange={(e) => setSignupRole(e.target.value)}
                  placeholder="e.g. Power Electronics Engineer"
                  className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                  Create Password (min 6 chars)
                </label>
                <input
                  type="password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                  placeholder="Create a password"
                  className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                  minLength={6}
                  required
                />
              </div>

              {authError && <p className="text-xs text-red-400 font-medium">{authError}</p>}

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={authSubmitting}
                className="w-full mt-2 py-3.5 rounded-full bg-[#4b3eff] hover:bg-[#5f53ff] disabled:opacity-60 text-xs font-black uppercase tracking-[2.5px] text-white shadow-[0_0_24px_rgba(75,62,255,0.45)] transition-all cursor-pointer"
              >
                {authSubmitting ? "Creating Account..." : "Create Account & Enter"}
              </motion.button>
            </form>
          )}
        </motion.div>
      </motion.div>
    );
  }

  // SCREEN 3: EMPLOYEE WRITING PORTAL (Cleaned up: removed unwanted badges, added Switch Employee & Custom Category)
  const uploadedImages = attachments.filter((a) => a.kind === "image");
  const previewGalleryImages = getGalleryImages(content, attachments, inlineImageIds);
  const uploadedFiles = attachments.filter((a) => a.kind === "file");

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 min-h-screen w-full bg-[#070710]/85 text-white"
    >
      {/* Clean Portal Top Header */}
      <header className="sticky top-0 z-50 glass-header border-b border-white/10">
        <div className="w-full px-4 sm:px-6 lg:px-10 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo_square.png"
              alt="RHYGEN Logo"
              className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0"
            />
            <span className="inline-block text-xl sm:text-2xl font-black tracking-tighter leading-[0.82] translate-y-[0.04em] select-none">
              <span className="text-[#4b3eff] [text-shadow:0_0_12px_rgba(75,62,255,0.45)]">R</span>
              <span className="text-white">HYGEN</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {currentEmployee && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
                {currentEmployee.image ? (
                  <img
                    src={currentEmployee.image}
                    alt={currentEmployee.name}
                    className="w-5 h-5 sm:w-6 sm:h-6 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#4b3eff]/30 flex items-center justify-center text-[10px] font-black">
                    {currentEmployee.name.charAt(0)}
                  </div>
                )}
                <span className="text-xs font-semibold text-white">{currentEmployee.name}</span>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              </div>
            )}

            <button
              type="button"
              onClick={handleSwitchEmployee}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 text-[11px] sm:text-xs font-semibold text-white/80 hover:text-white transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#4b3eff]" />
              Switch Employee
            </button>

            <a
              href={mainSiteBlogUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 text-[11px] sm:text-xs font-bold uppercase tracking-wider text-cyan transition-colors"
            >
              View Blog
              <ExternalLink className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </a>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/5 hover:bg-red-500/15 border border-white/10 hover:border-red-500/40 text-[11px] sm:text-xs font-semibold text-white/70 hover:text-red-300 transition-colors cursor-pointer"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Width Portal Body with Clean Tab Switcher */}
      <main className="w-full px-3 sm:px-6 lg:px-10 py-5 sm:py-6">
        <div className="inline-flex items-center gap-1.5 p-1 rounded-full bg-white/[0.04] border border-white/10 mb-6">
          <button
            type="button"
            onClick={() => setStudioTab("write")}
            className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              studioTab === "write"
                ? "bg-[#4b3eff] text-white shadow-[0_0_18px_rgba(75,62,255,0.45)]"
                : "text-white/60 hover:text-white"
            }`}
          >
            <PenLine className="w-3.5 h-3.5" />
            Write Post
          </button>
          <button
            type="button"
            onClick={() => setStudioTab("posts")}
            className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
              studioTab === "posts"
                ? "bg-[#4b3eff] text-white shadow-[0_0_18px_rgba(75,62,255,0.45)]"
                : "text-white/60 hover:text-white"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Published Posts ({posts.length})
          </button>
        </div>

        <div className="w-full">
          {/* Full-Width Employee Blog Composer */}
          {studioTab === "write" && (
          <section className="w-full !min-h-0 !block glass-ui rounded-2xl p-4 sm:p-6 lg:p-8 border border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-5 border-b border-white/10">
              <div>
                <div className="inline-flex items-center gap-2 text-[#4b3eff] text-[11px] font-bold uppercase tracking-[2.5px] mb-1">
                  <UserCheck className="w-4 h-4" />
                  Posting as {currentEmployee?.name}
                </div>
                <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-white tracking-tight">
                  Write & Publish a Blog Post
                </h1>
              </div>

              <button
                type="button"
                onClick={() => setPreviewMode((v) => !v)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider border transition-colors cursor-pointer ${
                  previewMode
                    ? "bg-cyan/15 border-cyan/50 text-cyan"
                    : "bg-white/5 border-white/15 text-white/70 hover:text-white"
                }`}
              >
                {previewMode ? (
                  <>
                    <PenLine className="w-3.5 h-3.5" />
                    Back to Editor
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    Preview
                  </>
                )}
              </button>
            </div>

            {previewMode ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#4b3eff]/15 text-[#4b3eff] border border-[#4b3eff]/30">
                    {resolvedCategory || "Uncategorized"}
                  </span>
                  <span className="px-3 py-1 rounded-full text-[11px] font-mono text-cyan bg-cyan/10 border border-cyan/20">
                    {tag.trim() || "Team Update"}
                  </span>
                  <span className="text-xs font-mono text-white/50">
                    {estimateReadTime(content || "preview")}
                  </span>
                </div>

                <h2 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-white leading-tight">
                  {title.trim() || "Your Blog Title Will Appear Here"}
                </h2>

                {previewGalleryImages.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {previewGalleryImages.map((img) => (
                      <div
                        key={img.id}
                        className="rounded-xl overflow-hidden border border-white/10 bg-black/40 p-1.5 flex items-center justify-center"
                      >
                        <img
                          src={resolveMediaUrl(img.url)}
                          alt={img.name}
                          className="w-full max-h-48 object-contain rounded-lg"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-3 py-4 border-y border-white/10">
                  {currentEmployee?.image ? (
                    <img
                      src={currentEmployee.image}
                      alt={currentEmployee.name}
                      className="w-10 h-10 rounded-full object-cover border border-white/20"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-[#4b3eff]/20 border border-[#4b3eff]/40 flex items-center justify-center text-sm font-black">
                      {currentEmployee?.name.charAt(0)}
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-bold text-white">{currentEmployee?.name}</p>
                    <p className="text-xs text-[#A0A8C0]">{currentEmployee?.role}</p>
                  </div>
                </div>

                <div className="space-y-4 text-[#CBD2E6] text-sm sm:text-base leading-relaxed font-light min-h-[140px]">
                  {isHtmlContent(content) ? (
                    <div
                      className="rich-blog-content"
                      dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(content) }}
                    />
                  ) : (
                    (content.trim() || "Start writing your article to preview it here...")
                      .split(/\n\s*\n/)
                      .map((para, i) => (
                        <p key={i} className="whitespace-pre-line">
                          {para}
                        </p>
                      ))
                  )}
                </div>

                {uploadedFiles.some(isVideoAttachment) && (
                  <div className="grid grid-cols-1 gap-3">
                    {uploadedFiles.filter(isVideoAttachment).map((vid) => (
                      <div key={vid.id} className="rounded-xl overflow-hidden border border-white/10 bg-black">
                        <video
                          src={resolveMediaUrl(vid.url)}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full max-h-72 object-contain bg-black"
                        />
                        <p className="px-3 py-1.5 text-[11px] text-white/60 truncate">{vid.name}</p>
                      </div>
                    ))}
                  </div>
                )}

                {uploadedFiles.some(isAudioAttachment) && (
                  <div className="space-y-2">
                    {uploadedFiles.filter(isAudioAttachment).map((aud) => (
                      <div key={aud.id} className="p-3 rounded-xl bg-white/[0.04] border border-white/10 space-y-1.5">
                        <p className="text-xs text-white truncate">{aud.name}</p>
                        <audio src={resolveMediaUrl(aud.url)} controls className="w-full" />
                      </div>
                    ))}
                  </div>
                )}

                {uploadedFiles.some((f) => !isVideoAttachment(f) && !isAudioAttachment(f)) && (
                  <div className="pt-4 border-t border-white/10">
                    <p className="text-xs font-bold uppercase tracking-wider text-white/50 mb-2.5">
                      Shared Files
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {uploadedFiles
                        .filter((f) => !isVideoAttachment(f) && !isAudioAttachment(f))
                        .map((file) => (
                          <div
                            key={file.id}
                            className="flex items-center justify-between gap-2 p-3 rounded-xl bg-white/[0.04] border border-white/10"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FileText className="w-4 h-4 text-[#4b3eff] shrink-0" />
                              <span className="text-xs text-white truncate">{file.name}</span>
                            </div>
                            <span className="text-[10px] font-mono text-white/45 shrink-0">
                              {formatFileSize(file.size)}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handlePublish} className="space-y-4 sm:space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                      Category
                    </label>
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#4b3eff]"
                    >
                      {DEFAULT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat} className="bg-[#0B0C18]">
                          {cat}
                        </option>
                      ))}
                      <option value="__custom__" className="bg-[#0B0C18]">
                        + Custom Category...
                      </option>
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                      Topic Tag
                    </label>
                    <input
                      type="text"
                      value={tag}
                      onChange={(e) => setTag(e.target.value)}
                      placeholder="e.g. Dyno Test, HCU v2.4"
                      className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                    />
                  </div>
                </div>

                {selectedCategory === "__custom__" && (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                      Custom Category Name
                    </label>
                    <input
                      type="text"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="Write your own category (e.g. Thermal Engineering, Fleet Pilots)"
                      className="bg-white/5 border border-[#4b3eff]/50 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                      required
                    />
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                    Blog Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Dyno Results on Tata Ace Architecture 2.0"
                    className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                    Short Summary (Optional)
                  </label>
                  <input
                    type="text"
                    value={excerpt}
                    onChange={(e) => setExcerpt(e.target.value)}
                    placeholder="One-line takeaway shown on the blog card..."
                    className="bg-white/5 border border-white/15 rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-[#4b3eff]"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-[2px] text-white/50">
                      Article Content
                    </label>
                    <span className="text-[11px] font-mono text-cyan">
                      {estimateReadTime(content)}
                    </span>
                  </div>
                  <RichBlogEditor
                    ref={editorRef}
                    value={content}
                    onChange={setContent}
                    onUploadImage={handleUploadInlineImage}
                    placeholder="Write your full engineering note, road-test findings, or announcement. Click Image in the toolbar (or paste/drop) to place images right between text and tables."
                  />
                </div>

                {/* Image & File Sharing Dropzone */}
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-dashed border-white/20 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[2px] text-white flex items-center gap-2">
                        <Paperclip className="w-3.5 h-3.5 text-cyan" />
                        Images & File Sharing
                      </p>
                      <p className="text-[11px] text-white/45 mt-0.5">
                        Images insert right at your cursor between text & tables. Also attach videos, audio, PDFs, docs, CSV, ZIP, CAD (up to 100 MB each).
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => handleFilesSelected(e.target.files)}
                      />
                      <input
                        ref={videoInputRef}
                        type="file"
                        accept="video/*"
                        multiple
                        className="hidden"
                        onChange={(e) => handleFilesSelected(e.target.files)}
                      />
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        className="hidden"
                        onChange={(e) => handleFilesSelected(e.target.files)}
                      />

                      <button
                        type="button"
                        disabled={uploadingFiles}
                        onClick={() => imageInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full bg-[#4b3eff]/15 hover:bg-[#4b3eff]/25 border border-[#4b3eff]/40 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5 text-[#4b3eff]" />
                        Images
                      </button>

                      <button
                        type="button"
                        disabled={uploadingFiles}
                        onClick={() => videoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full bg-[#4b3eff]/15 hover:bg-[#4b3eff]/25 border border-[#4b3eff]/40 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5 text-[#4b3eff]" />
                        Videos
                      </button>

                      <button
                        type="button"
                        disabled={uploadingFiles}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-full bg-white/5 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer"
                      >
                        <FileUp className="w-3.5 h-3.5 text-cyan" />
                        Any File
                      </button>
                    </div>
                  </div>

                  {uploadingFiles && (
                    <p className="text-xs font-mono text-cyan">Uploading attachments...</p>
                  )}

                  {uploadedImages.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {uploadedImages.map((img) => {
                        const isInserted = isAttachmentEmbeddedInContent(content, img);
                        return (
                          <div
                            key={img.id}
                            className="relative group rounded-xl overflow-hidden border border-white/15 bg-black/40"
                          >
                            <img
                              src={resolveMediaUrl(img.url)}
                              alt={img.name}
                              className="w-full h-24 object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveAttachment(img.id)}
                              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 text-white flex items-center justify-center opacity-85 hover:bg-red-500 cursor-pointer"
                              title="Remove image"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <div className="px-2 py-1.5 flex items-center justify-between gap-1.5">
                              <p className="text-[10px] text-white/75 truncate flex-1">
                                {img.name}
                              </p>
                              {isInserted ? (
                                <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                                  Inline
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleInsertImageIntoEditor(img)}
                                  className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#4b3eff]/25 hover:bg-[#4b3eff]/45 text-white border border-[#4b3eff]/50 shrink-0 cursor-pointer"
                                  title="Insert image at cursor inside the article"
                                >
                                  Insert
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {uploadedFiles.length > 0 && (
                    <div className="space-y-2">
                      {uploadedFiles.map((file) => (
                        <div
                          key={file.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-4 h-4 text-cyan shrink-0" />
                            <span className="text-xs text-white truncate">{file.name}</span>
                            <span className="text-[10px] font-mono text-white/45 shrink-0">
                              ({formatFileSize(file.size)})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveAttachment(file.id)}
                            className="text-white/50 hover:text-red-400 cursor-pointer"
                            title="Remove file"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {formError && <p className="text-xs text-red-400 font-medium">{formError}</p>}

                <div className="flex flex-wrap items-center justify-end gap-4 pt-2">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={submitting || uploadingFiles}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#4b3eff] hover:bg-[#5f53ff] disabled:opacity-60 text-xs font-black uppercase tracking-[2px] text-white shadow-[0_0_24px_rgba(75,62,255,0.45)] transition-all cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {submitting ? "Publishing..." : "Publish Post"}
                  </motion.button>
                </div>
              </form>
            )}
          </section>
          )}

          {/* Full-Width Published Posts Manager Tab */}
          {studioTab === "posts" && (
          <section className="w-full !min-h-0 !block glass-ui rounded-2xl sm:rounded-[28px] p-4 sm:p-7 md:p-9 border border-white/10">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-white">
                  Published Posts ({posts.length})
                </h2>
                <p className="text-xs text-[#A0A8C0]">
                  Tap any post to preview or delete
                </p>
              </div>
            </div>

            <div className="relative mb-5">
              <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter published posts..."
                className="w-full bg-white/[0.04] border border-white/10 rounded-full pl-10 pr-4 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#4b3eff]"
              />
            </div>

            {loadingPosts ? (
              <p className="text-xs font-mono text-white/50 py-10 text-center">
                Loading published posts...
              </p>
            ) : filteredPosts.length === 0 ? (
              <p className="text-xs text-white/50 py-10 text-center">
                No matching posts found.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                <AnimatePresence mode="popLayout">
                  {filteredPosts.map((post) => (
                    <motion.div
                      layout
                      key={post.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96 }}
                      onClick={() => setInspectPost(post)}
                      className="p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-[#4b3eff]/45 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#4b3eff] truncate">
                          {post.category}
                        </span>
                        <span className="text-[10px] font-mono text-white/45 flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3 text-cyan" />
                          {post.publishedAt}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-white leading-snug mb-2 group-hover:text-cyan transition-colors">
                        {post.title}
                      </h3>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-white/55">
                        <span>
                          By <strong className="text-white/85">{post.authorName}</strong>
                        </span>
                        <div className="flex items-center gap-3">
                          {post.attachments.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-cyan">
                              <Paperclip className="w-3 h-3" />
                              {post.attachments.length}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Heart className="w-3 h-3 text-[#4b3eff]" />
                            {post.likes}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </section>
          )}
        </div>
      </main>

      {/* Full-Viewport Responsive Inspect / Delete Post Reader */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {inspectPost && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="fixed inset-0 z-[200] bg-[#070710] overflow-y-auto flex flex-col"
              >
                <div className="sticky top-0 z-20 w-full bg-[#070710]/95 backdrop-blur-xl border-b border-white/10">
                  <div className="w-full px-4 sm:px-8 md:px-12 lg:px-16 py-3.5 sm:py-4 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setInspectPost(null);
                        setConfirmDeleteId(null);
                      }}
                      className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-[2px] text-white/75 hover:text-white transition-colors cursor-pointer group shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1 text-[#7b70ff]" />
                      <span>Back to Posts</span>
                    </button>

                    <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                      {canDeletePost(inspectPost, currentEmployee) ? (
                        confirmDeleteId === inspectPost.id ? (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleDelete(inspectPost.id)}
                              className="px-3.5 py-1.5 rounded-full bg-red-500/20 border border-red-500/50 text-red-300 text-xs font-bold hover:bg-red-500/30 cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-3 py-1.5 rounded-full bg-white/5 text-white/60 text-xs hover:text-white cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmDeleteId(inspectPost.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-white/70 hover:text-red-400 hover:border-red-400/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        )
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[11px] font-mono text-white/45">
                          Author only
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setInspectPost(null);
                          setConfirmDeleteId(null);
                        }}
                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center text-white/75 hover:text-white cursor-pointer"
                        aria-label="Close post"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <motion.article
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full px-4 sm:px-8 md:px-12 lg:px-16 py-8 sm:py-12 flex-1"
                >
                  <div className="flex flex-wrap items-center gap-2.5 mb-5">
                    <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#4b3eff]/15 text-[#7b70ff] border border-[#4b3eff]/30">
                      {inspectPost.category}
                    </span>
                    <span className="text-xs font-mono text-white/50">
                      {inspectPost.publishedAt} · {inspectPost.readTime}
                    </span>
                  </div>

                  <h2 className="text-[clamp(24px,4vw,42px)] font-extrabold text-white leading-[1.15] tracking-tight mb-6">
                    {inspectPost.title}
                  </h2>

                  <div className="pb-6 mb-8 border-b border-white/10">
                    <p className="text-sm sm:text-base font-bold text-white">{inspectPost.authorName}</p>
                    <p className="text-xs sm:text-sm text-[#A0A8C0]">{inspectPost.authorRole}</p>
                  </div>

                  {(() => {
                    const inspectGalleryImages = getGalleryImages(
                      inspectPost.content,
                      inspectPost.attachments,
                    );
                    if (inspectGalleryImages.length === 0) return null;
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                        {inspectGalleryImages.map((img) => (
                          <div
                            key={img.id}
                            className="rounded-2xl overflow-hidden border border-white/10 bg-black/40 p-2 flex items-center justify-center"
                          >
                            <img
                              src={resolveMediaUrl(img.url)}
                              alt={img.name}
                              className="w-full max-h-[360px] object-contain rounded-xl"
                            />
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  <div className="space-y-5 text-[#CBD2E6] text-[15px] sm:text-base md:text-[17px] leading-[1.8] font-light">
                    {isHtmlContent(inspectPost.content) ? (
                      <div
                        className="rich-blog-content"
                        dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(inspectPost.content) }}
                      />
                    ) : (
                      inspectPost.content.split(/\n\s*\n/).map((para, idx) => (
                        <p key={idx} className="whitespace-pre-line">
                          {para}
                        </p>
                      ))
                    )}
                  </div>

                  {inspectPost.attachments.some((a) => a.kind === "file" && isVideoAttachment(a)) && (
                    <div className="grid grid-cols-1 gap-4 mt-8">
                      {inspectPost.attachments
                        .filter((a) => a.kind === "file" && isVideoAttachment(a))
                        .map((vid) => (
                          <div key={vid.id} className="rounded-2xl overflow-hidden border border-white/10 bg-black">
                            <video
                              src={resolveMediaUrl(vid.url)}
                              controls
                              playsInline
                              preload="metadata"
                              className="w-full max-h-[520px] object-contain bg-black"
                            />
                            <div className="px-4 py-2 flex items-center justify-between gap-2 text-xs text-white/60">
                              <span className="truncate">{vid.name}</span>
                              <span className="font-mono shrink-0">{formatFileSize(vid.size)}</span>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}

                  {inspectPost.attachments.some((a) => a.kind === "file" && isAudioAttachment(a)) && (
                    <div className="space-y-3 mt-8">
                      {inspectPost.attachments
                        .filter((a) => a.kind === "file" && isAudioAttachment(a))
                        .map((aud) => (
                          <div key={aud.id} className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
                            <p className="text-xs sm:text-sm text-white truncate">{aud.name}</p>
                            <audio src={resolveMediaUrl(aud.url)} controls className="w-full" />
                          </div>
                        ))}
                    </div>
                  )}

                  {inspectPost.attachments.some((a) => a.kind === "file" && !isVideoAttachment(a) && !isAudioAttachment(a)) && (
                    <div className="mt-10 pt-6 border-t border-white/10 space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-white/50">
                        Shared Files
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {inspectPost.attachments
                          .filter((a) => a.kind === "file" && !isVideoAttachment(a) && !isAudioAttachment(a))
                          .map((file) => (
                            <a
                              key={file.id}
                              href={resolveMediaUrl(file.url)}
                              download={file.name}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 hover:border-[#4b3eff]/50"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <FileText className="w-4 h-4 text-[#7b70ff] shrink-0" />
                                <span className="text-xs sm:text-sm text-white truncate">{file.name}</span>
                                <span className="text-[11px] font-mono text-white/45 shrink-0">
                                  ({formatFileSize(file.size)})
                                </span>
                              </div>
                              <Download className="w-4 h-4 text-[#7b70ff] shrink-0" />
                            </a>
                          ))}
                      </div>
                    </div>
                  )}
                </motion.article>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[250] max-w-[calc(100vw-2rem)] flex items-center gap-2.5 px-4 sm:px-5 py-3 rounded-2xl bg-[#0F1020] border border-[#4b3eff]/60 text-xs sm:text-sm text-white font-medium shadow-[0_10px_30px_rgba(0,0,0,0.6)]"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
