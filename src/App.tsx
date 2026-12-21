import React, { useState, useEffect } from "react";
import { PortfolioShowcase } from "./components/PortfolioShowcase";
import { ContactInquiry } from "./components/ContactInquiry";
import { 
  Tv, 
  Sparkles, 
  MousePointer, 
  Instagram, 
  Youtube, 
  Linkedin, 
  Mail, 
  Check, 
  ArrowRight,
  Briefcase,
  Layers,
  Heart,
  MessageSquare,
  Plus,
  ChevronLeft,
  ChevronRight,
  Edit2,
  Trash2,
  Lock,
  Unlock,
  Key,
  X,
  Github
} from "lucide-react";
import { STATS } from "./data";
import { collection, onSnapshot, doc, setDoc, deleteDoc } from "firebase/firestore";
import { db } from "./lib/firebase";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [activeTab, setActiveTab] = useState<"portfolio" | "contact">("portfolio");
  
  // Interactive Viewer Board / Comment Notes State
  interface ViewerComment {
    id: string;
    author: string;
    role: string;
    text: string;
    timestamp: string;
    createdAtMs?: number;
  }

  const [viewerComments, setViewerComments] = useState<ViewerComment[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [commentAuthor, setCommentAuthor] = useState("");
  const [commentRole, setCommentRole] = useState("Content Creator");
  const [commentText, setCommentText] = useState("");

  // Comment edit & authorization verification states
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAuthor, setEditAuthor] = useState("");
  const [editRole, setEditRole] = useState("Content Creator");
  const [editText, setEditText] = useState("");

  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [commentNotification, setCommentNotification] = useState<{message: string, type: "success" | "error"} | null>(null);

  useEffect(() => {
    if (commentNotification) {
      const timer = setTimeout(() => {
        setCommentNotification(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [commentNotification]);

  const [commentPasscode, setCommentPasscode] = useState("");
  const [showCommentAuth, setShowCommentAuth] = useState(false);
  const [commentAuthError, setCommentAuthError] = useState("");

  // Helper function to check live if the user has a valid authorization token in device session storage
  const isAuthorizedClient = () => {
    try {
      return !!sessionStorage.getItem("ankit_device_session_token");
    } catch {
      return false;
    }
  };

  const [isCustomizerUnlocked, setIsCustomizerUnlocked] = useState(isAuthorizedClient());

  // Sync authorization state instantly via custom event & storage events
  useEffect(() => {
    const handleSync = () => {
      setIsCustomizerUnlocked(isAuthorizedClient());
    };
    handleSync();
    window.addEventListener("ankit-auth-changed", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("ankit-auth-changed", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  // Firestore subscription for real-time live review boards (showing only real user submissions)
  useEffect(() => {
    const commentsRef = collection(db, "comments");
    
    const unsubscribe = onSnapshot(commentsRef, (snapshot) => {
      const fetchedComments: ViewerComment[] = [];
      snapshot.forEach((docSnap) => {
        fetchedComments.push({ ...docSnap.data(), id: docSnap.id } as ViewerComment);
      });
      
      // Sort: newest first using numeric creation timestamp when available
      fetchedComments.sort((a, b) => {
        const getSortMs = (c: ViewerComment) => {
          if (typeof c.createdAtMs === "number") return c.createdAtMs;
          const idNum = Number(c.id.replace("comm-", ""));
          if (!Number.isNaN(idNum) && idNum > 1000000000) return idNum;
          const parsed = Date.parse(c.timestamp);
          return Number.isNaN(parsed) ? 0 : parsed;
        };
        const diff = getSortMs(b) - getSortMs(a);
        return diff !== 0 ? diff : b.id.localeCompare(a.id);
      });

      // Filter out dummy/preseeded comments, keeping only real ones
      const realComments = fetchedComments.filter(
        (c) => !["comm-1", "comm-2", "comm-3"].includes(c.id)
      );
      setViewerComments(realComments);
    }, (error) => {
      console.error("Firestore onSnapshot error:", error);
      // Fallback to localStorage filtering
      try {
        const saved = localStorage.getItem("ankit_portfolio_viewer_comments");
        if (saved) {
          const parsed = JSON.parse(saved) as ViewerComment[];
          const realComments = parsed.filter(
            (c) => !["comm-1", "comm-2", "comm-3"].includes(c.id)
          );
          setViewerComments(realComments);
        } else {
          setViewerComments([]);
        }
      } catch {
        setViewerComments([]);
      }
    });

    return () => unsubscribe();
  }, []);

  // Clamp currentIndex whenever viewerComments list shrinks
  useEffect(() => {
    if (viewerComments.length === 0) {
      setCurrentIndex(0);
    } else if (currentIndex >= viewerComments.length) {
      setCurrentIndex(viewerComments.length - 1);
    }
  }, [viewerComments.length, currentIndex]);

  // Cycle interval timer: Automatically changes review slide every 3 seconds (pauses when editing, deleting, or verifying passcode)
  useEffect(() => {
    if (viewerComments.length <= 1 || editingId !== null || deletingCommentId !== null || showCommentAuth) return;

    const interval = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % viewerComments.length);
    }, 3000);

    return () => clearInterval(interval);
  }, [viewerComments.length, editingId, deletingCommentId, showCommentAuth]);

  // Allow closing comment verification overlay with Escape key
  useEffect(() => {
    if (!showCommentAuth) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowCommentAuth(false);
        setCommentPasscode("");
        setCommentAuthError("");
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [showCommentAuth]);

  // Start editing a comment (starts only if authorized, otherwise triggers auth challenge modal/form)
  const handleStartEdit = (comment: ViewerComment) => {
    if (!isAuthorizedClient()) {
      setShowCommentAuth(true);
      return;
    }
    setEditingId(comment.id);
    setEditAuthor(comment.author);
    setEditRole(comment.role);
    setEditText(comment.text);
  };

  // Save the edited comment to Firestore and update local cache
  const handleSaveEdit = async () => {
    if (!editingId) return;
    if (!editAuthor.trim() || !editText.trim()) return;

    // Find original timestamp & createdAtMs to prevent re-sorting shuffling during editing
    const originalComment = viewerComments.find((c) => c.id === editingId);
    const originalTimestamp = originalComment ? originalComment.timestamp : new Date().toLocaleString([], { 
      year: "numeric", 
      month: "2-digit", 
      day: "2-digit", 
      hour: "2-digit", 
      minute: "2-digit" 
    });

    const updatedComment: ViewerComment = {
      id: editingId,
      author: editAuthor.trim(),
      role: editRole,
      text: editText.trim(),
      timestamp: originalTimestamp,
      ...(typeof originalComment?.createdAtMs === "number" ? { createdAtMs: originalComment.createdAtMs } : {})
    };

    try {
      await setDoc(doc(db, "comments", editingId), updatedComment);
      
      // Update local storage representation
      try {
        const updatedList = viewerComments.map((c) => (c.id === editingId ? updatedComment : c));
        localStorage.setItem("ankit_portfolio_viewer_comments", JSON.stringify(updatedList));
      } catch {
        // Ignore storage quota/privacy restrictions
      }
      
      setEditingId(null);
      setCommentNotification({ message: "Review edited and saved successfully!", type: "success" });
    } catch (err) {
      console.error("Failed saving edited comment:", err);
      setCommentNotification({ message: "Error saving edited review.", type: "error" });
    }
  };

  // Delete comment from Firestore
  const handleDeleteComment = (commentId: string) => {
    if (!isAuthorizedClient()) {
      setShowCommentAuth(true);
      return;
    }
    setDeletingCommentId(commentId);
  };

  const executeDeleteComment = async (commentId: string) => {
    try {
      await deleteDoc(doc(db, "comments", commentId));
      
      // Filter out deleted element from local storage representation
      const updatedList = viewerComments.filter((c) => c.id !== commentId);
      try {
        localStorage.setItem("ankit_portfolio_viewer_comments", JSON.stringify(updatedList));
      } catch {
        // Ignore storage quota/privacy restrictions
      }

      // Adjust slide rotation index gracefully
      setCurrentIndex((prev) => {
        if (prev >= updatedList.length) {
          return Math.max(0, updatedList.length - 1);
        }
        return prev;
      });
      setDeletingCommentId(null);
      setCommentNotification({ message: "Review deleted successfully!", type: "success" });
    } catch (err) {
      console.error("Failed to delete comment from database:", err);
      setCommentNotification({ message: "Error deleting review from database.", type: "error" });
    }
  };

  // Handle local comment passcode validation using SHA-256 cryptographic hash
  const handleVerifyCommentPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentPasscode.trim()) return;

    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(commentPasscode.trim().toLowerCase());
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);
      const hashHex = Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");

      if (hashHex === "d7a9567056f7c48aebc25d084e259354734e2253e3830cb1f0e6f6a2ba708889") {
        const sessionToken = "session_device_" + Math.random().toString(36).substring(2, 15) + "_" + Date.now();
        sessionStorage.setItem("ankit_device_session_token", sessionToken);
        window.dispatchEvent(new Event("ankit-auth-changed"));
        setIsCustomizerUnlocked(true);
        setCommentAuthError("");
        setCommentPasscode("");
        setShowCommentAuth(false);
      } else {
        setCommentAuthError("🔒 Access denied: Encrypted verification failed.");
        setCommentPasscode("");
      }
    } catch (err) {
      console.error("Crypto error in App.tsx:", err);
      setCommentAuthError("🔒 Verification failed.");
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentAuthor.trim() || !commentText.trim()) return;

    const nowMs = Date.now();
    const customId = `comm-${nowMs}`;
    const timestampStr = new Date(nowMs).toLocaleString([], { 
      year: "numeric", 
      month: "2-digit", 
      day: "2-digit", 
      hour: "2-digit", 
      minute: "2-digit" 
    });

    const newComment: ViewerComment = {
      id: customId,
      author: commentAuthor.trim(),
      role: commentRole || "Guest Creator",
      text: commentText.trim(),
      timestamp: timestampStr,
      createdAtMs: nowMs
    };

    // When anyone submits, immediately point the rotating slideshow at the newly added comment at index 0.
    setCurrentIndex(0);

    try {
      await setDoc(doc(db, "comments", customId), newComment);
      
      // Sync local storage copy as client redundancy
      try {
        const updated = [newComment, ...viewerComments];
        localStorage.setItem("ankit_portfolio_viewer_comments", JSON.stringify(updated));
      } catch {
        // Ignore storage quota/privacy restrictions
      }
      setCommentNotification({ message: "Review added to the live board!", type: "success" });
    } catch (err) {
      console.error("Failed writing review to database:", err);
      // Fallback update to local array to maintain seamless offline usability
      setViewerComments((prev) => [newComment, ...prev]);
      setCommentNotification({ message: "Saved locally (offline mode).", type: "error" });
    }

    // Reset inputs
    setCommentAuthor("");
    setCommentText("");
  };

  const changeTab = (tab: "portfolio" | "contact") => {
    setActiveTab(tab);
    // Smooth scroll to container if not already focused
    const el = document.getElementById("main-interactive-container");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen text-slate-100 bg-[#070b13] relative overflow-hidden flex flex-col justify-between" id="portfolio-app-root">
      
      {/* GLOWING AMBIENT CORE BACKGROUND GRAPHICS */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-sky-500/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[55%] h-[55%] bg-emerald-500/5 rounded-full blur-[150px] pointer-events-none" />
      <div className="absolute top-[30%] right-[10%] w-[35%] h-[35%] bg-indigo-500/10 rounded-full blur-[130px] pointer-events-none" />

      {/* SUBTLE CREATIVE CANVAS BACKGROUND GRID */}
      <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px] opacity-15 pointer-events-none" />

      <header className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 flex justify-between items-center z-10">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center text-slate-950 font-bold font-display text-sm shadow-md shadow-sky-500/20">
            A
          </div>
          <div>
            <h1 className="font-display font-bold text-sm tracking-tight text-white leading-none">ANKIT CREATIVE</h1>
            <span className="font-mono text-[9px] text-sky-400 tracking-wider">CRAFTING SEAMLESS RETENTION</span>
          </div>
        </div>

        {/* Live system indicators */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 font-mono text-[10px] bg-slate-900 px-2.5 py-1 rounded-full border border-slate-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-slate-400 uppercase">ACTIVE H.264 CODES</span>
          </div>
          <span className="text-xs text-slate-500 font-mono hidden md:inline">ANKITJI4169@GMAIL.COM</span>
        </div>
      </header>

      {/* HERO & STATIC LANDING PROFILE BLOCK */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 relative py-4 sm:py-8 space-y-12">
        
        {/* PRESENTATION CARD - ENRICHED FOR DESKTOP & MOBILE WITH PERFECT RETENTION GRID */}
        <section className="bg-slate-900/50 backdrop-blur-md border border-white/10 rounded-3xl p-6 md:p-10 shadow-2xl relative overflow-hidden" id="hero-intro-card">
          {/* Subtle grid accent inside card */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/5 rounded-full blur-3xl pointer-events-none" />
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            
            {/* LEFT PROFILE & INTUITIVE HERO CONTENT COMPACT VIDEO EDITING WIDESCREEN PREVIEW */}
            <div className="lg:col-span-5 relative group/profile flex flex-col items-center justify-center w-full">
              <div className="relative w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl aspect-video bg-slate-950 border border-slate-800">
                
                {/* Background image requested by user */}
                <img 
                  referrerPolicy="no-referrer"
                  src="https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=800" 
                  alt="Ankit Video Editor Work Profile"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=800";
                  }}
                  className="w-full h-full object-cover transition duration-700 transform group-hover/profile:scale-105 brightness-[80%] group-hover/profile:brightness-[90%]"
                />

                {/* Program Monitor Style Guidelines/Safe Margins Overlay */}
                <div className="absolute inset-3 border border-dashed border-white/10 pointer-events-none rounded-lg" />
                <div className="absolute inset-5 border border-white/5 pointer-events-none rounded" />

                {/* Corner guide overlay markers */}
                <div className="absolute top-2 left-6 right-6 h-[1px] bg-sky-500/10 pointer-events-none" />
                <div className="absolute bottom-2 left-6 right-6 h-[1px] bg-sky-500/10 pointer-events-none" />
                <div className="absolute left-6 top-2 bottom-2 w-[1px] bg-sky-400/10 pointer-events-none" />
                <div className="absolute right-6 top-2 bottom-2 w-[1px] bg-sky-400/10 pointer-events-none" />

                {/* Camera Rec HUD overlays */}
                <div className="absolute top-3.5 left-4 font-mono text-[9px] text-white bg-black/60 px-2 py-0.5 rounded flex items-center gap-1.5 backdrop-blur-sm border border-white/15">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                  <span>PR_MONITOR_V1</span>
                </div>

                <div className="absolute top-3.5 right-4 font-mono text-[9px] text-sky-400 bg-black/60 px-2 py-0.5 rounded backdrop-blur-sm border border-white/15">
                  1080P <span className="text-white">60FPS</span>
                </div>

                {/* Sound level gauge bar on the right side of the monitor */}
                <div className="absolute right-3.5 top-12 bottom-12 w-2 bg-black/80 rounded-full border border-white/10 overflow-hidden flex flex-col justify-end p-0.5">
                  <div className="w-full bg-gradient-to-t from-rose-500 via-emerald-400 to-emerald-500 h-[75%] rounded-full opacity-90 animate-pulse" />
                </div>

                {/* Micro Editor Badge Overlay */}
                <div className="absolute bottom-3.5 left-3.5 right-7 bg-slate-950/90 backdrop-blur-md px-3.5 py-2.5 rounded-xl border border-white/10 flex items-center justify-between text-left">
                  <div className="space-y-0.5">
                    <span className="text-[9px] text-sky-400 font-mono uppercase tracking-wider font-semibold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-ping" />
                      MASTER TIMELINE
                    </span>
                    <h3 className="font-display font-medium text-white text-xs">Ankit | Creative Director</h3>
                  </div>
                  <div className="flex flex-col items-end font-mono text-[9px] text-slate-400">
                    <span className="text-white font-bold">00:04:12:09</span>
                    <span>TIMECODE</span>
                  </div>
                </div>

                {/* Ambient glow strip */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/20 to-transparent pointer-events-none opacity-90" />
              </div>

              {/* Extra visual decoration - subtle multi-cam indicator */}
              <div className="w-full max-w-lg mt-2.5 bg-slate-900/60 border border-slate-800/80 rounded-xl p-2.5 flex items-center justify-between text-[10px] font-mono text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="text-sky-400">⚡ MULTI-CAM</span>
                  <span className="text-slate-600">|</span>
                  <span className="text-emerald-400 text-[10px] bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/15">LUT GRADED</span>
                </div>
                <div>H.264 MASTER OUTPUT</div>
              </div>
            </div>

            {/* RIGHT PERSUASION BLOCK - BIOGRAPHY AND CHANNELS */}
            <div className="lg:col-span-7 flex flex-col justify-center text-left space-y-6 md:space-y-8">
              
              <div className="space-y-3.5">
                <span className="text-xs uppercase tracking-widest text-[#38bdf8] font-mono select-none px-3 py-1 rounded-full bg-sky-500/5 border border-sky-500/10 inline-block">
                  🎯 Professional Video Editor
                </span>

                <h2 className="text-4xl sm:text-5xl font-display font-extrabold text-white tracking-tight leading-[1.1]">
                  Hi, I'm <span className="bg-gradient-to-r from-sky-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">Ankit</span>
                </h2>

                <p className="text-slate-300 font-sans text-sm sm:text-base leading-relaxed max-w-xl">
                  I create cinematic edits, high-fidelity speed ramps, dynamic shorts, YouTube videos, and highly engaging retention content designed to hold viewers' eyes glued to standard or high definition feeds until the very final frames.
                </p>
              </div>

              {/* CORE INTERACTIVE TRIGGER BUTTONS */}
              <div className="flex flex-wrap gap-3.5">
                <button 
                  id="tab-selector-portfolio-hero"
                  onClick={() => changeTab("portfolio")}
                  className="group flex items-center gap-2 text-slate-950 bg-sky-400 hover:bg-sky-300 hover:scale-[1.02] active:scale-[0.98] text-xs font-semibold px-6 py-3.5 rounded-full shadow-lg shadow-sky-500/20 transition-all font-display cursor-pointer"
                >
                  <span>Explore Portfolio Work</span>
                  <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
                </button>

                <button 
                  id="tab-selector-contact-hero"
                  onClick={() => changeTab("contact")}
                  className="flex items-center gap-2 text-white border border-white hover:border-sky-400 hover:bg-sky-400/5 text-xs font-semibold px-6 py-3.5 rounded-full transition-all active:scale-[0.98] font-display cursor-pointer"
                >
                  <span>Get in Touch / Quote</span>
                </button>
              </div>

              {/* RETENTIVE STATISTICS COUNTERS */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-800">
                {STATS.map((stat, idx) => (
                  <div key={idx} className="group/stat cursor-help space-y-1">
                    <h3 className="text-2xl sm:text-3xl font-display font-extrabold text-sky-400 group-hover/stat:scale-105 transition-transform inline-block">
                      {stat.value}
                    </h3>
                    <h4 className="text-[10px] sm:text-xs text-slate-300 font-semibold uppercase tracking-wider block">
                      {stat.label}
                    </h4>
                    <p className="text-[9px] text-slate-500 leading-tight hidden sm:block">
                      {stat.description}
                    </p>
                  </div>
                ))}
              </div>

            </div>

          </div>
        </section>

        {/* WORK BENCH AREA HUB CONTAINER */}
        <section className="space-y-6 pt-4 text-center" id="main-interactive-container">
          <div className="inline-flex flex-wrap p-1.5 bg-slate-900 border border-slate-800 rounded-2xl gap-1">
            <button
              id="tab-btn-portfolio"
              onClick={() => setActiveTab("portfolio")}
              className={`text-xs px-5 py-2.5 rounded-xl font-display font-semibold transition-all flex items-center gap-2 ${
                activeTab === "portfolio"
                  ? "bg-sky-400 text-slate-950 shadow-md shadow-sky-400/10"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Briefcase size={14} />
              <span>Portfolios & Retentions ({STATS[0].value})</span>
            </button>
            <button
              id="tab-btn-contact"
              onClick={() => setActiveTab("contact")}
              className={`text-xs px-5 py-2.5 rounded-xl font-display font-semibold transition-all flex items-center gap-2 ${
                activeTab === "contact"
                  ? "bg-sky-400 text-slate-950 shadow-md shadow-sky-400/10"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Layers size={14} />
              <span>Book Render Queue</span>
            </button>
          </div>

          {/* ACTIVE CONTAINER INTERCHANGE RENDER CHIP */}
          <div className="relative pt-4">
            {activeTab === "portfolio" && (
              <div className="animate-fade-in">
                <div className="text-left space-y-1 mb-6">
                  <h3 className="font-display font-bold text-lg text-white">Selected Works Breakdown</h3>
                  <p className="text-xs text-slate-400">
                    Explore past project metrics, tools configurations, timeline composition sheets, and audience retention tricks.
                  </p>
                </div>
                <PortfolioShowcase onSwitchToContact={() => changeTab("contact")} />
              </div>
            )}

            {activeTab === "contact" && (
              <div className="animate-fade-in">
                <ContactInquiry />
              </div>
            )}
          </div>
        </section>

        {/* DIRECTORS SLATE: COMMENTARY & VIEWER FEEDBACK BOARD */}
        <section className="bg-slate-900/30 border border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-6" id="directors-slate-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Column: Editorial Philosophy Slate */}
            <div className="lg:col-span-5 space-y-5 text-left">
              <span className="text-[10px] text-sky-400 font-mono uppercase tracking-widest bg-sky-500/5 px-2.5 py-1 rounded border border-sky-500/10 inline-block font-semibold">
                🎞️ Director's Outro Note
              </span>
              <h3 className="font-display font-extrabold text-2xl text-white tracking-tight">
                The Final Cut
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                In my workspace, there is no place for dead frames or unmotivated sound drops. Every edit, whip-pan, and speed ramp serves the viewer's dopamine pattern. High-retention editing is not about flash—it is about rhythm.
              </p>
              
              <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-2xl relative overflow-hidden space-y-3.5">
                <div className="absolute top-0 right-0 w-12 h-12 bg-sky-400/5 rounded-full blur-xl pointer-events-none" />
                <h4 className="text-xs font-bold text-sky-400 font-mono uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles size={11} className="animate-pulse" />
                  Ankit's Editing Creed:
                </h4>
                <ul className="space-y-4 font-mono text-[11px] text-slate-300">
                  <li className="flex items-start gap-2">
                    <span className="text-sky-300 font-semibold">01 /</span>
                    <span>Always edit on the beat or hand-crafted off-beats for suspense.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-sky-300 font-semibold">02 /</span>
                    <span>Low contrast RAW formats demand a precise teal-orange grading hand.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-sky-300 font-semibold">03 /</span>
                    <span>SFX is 50% of the visual depth. Enhance wind, steps, and swooshes.</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Right Column: Interactive Viewer Review board */}
            <div className="lg:col-span-7 space-y-5 text-left">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <h3 className="font-display font-bold text-lg text-white flex items-center gap-2">
                  <MessageSquare size={16} className="text-sky-400" />
                  Viewer Review & Comment Board
                </h3>
                <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/5 px-2 py-0.5 rounded border border-emerald-500/15 font-semibold">
                  LIVE INTERACTION
                </span>
              </div>

              {/* Creator comment submission form */}
              <form onSubmit={handleAddComment} className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 font-mono block">Your Name / Handle:</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. Ankit @ Vlogspace"
                      value={commentAuthor}
                      onChange={(e) => setCommentAuthor(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 transition-colors"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 font-mono block">Your Creator Role:</label>
                    <select 
                      value={commentRole}
                      onChange={(e) => setCommentRole(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500 transition-colors"
                    >
                      <option value="Content Creator">🎥 Content Creator</option>
                      <option value="Agency Director">👔 Agency Director</option>
                      <option value="YouTube Subscriber">📺 YouTube Fan</option>
                      <option value="Fellow Video Editor">🎚️ Video Editor</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-mono block">Review Comment / Suggestion Note:</label>
                  <textarea 
                    rows={2}
                    required
                    placeholder="Drop a note on my style, recommend a track, or say hi!"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 transition-colors resize-none"
                  />
                </div>

                <button 
                  type="submit"
                  className="w-full bg-sky-400 hover:bg-sky-300 text-slate-950 font-display font-bold py-2 rounded-xl transition text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus size={13} />
                  <span>Attach Note to Live Review Board</span>
                </button>
              </form>

              {/* Display list of sticky comments - Dynamic single slide with 3s rotation */}
              <div className="relative bg-slate-950/80 rounded-2xl border border-slate-800 p-5 overflow-hidden transition-all duration-300">
                {/* Large visual quotation mark behind */}
                <span className="absolute right-3 bottom-0 text-slate-800/15 font-serif text-[110px] leading-none select-none pointer-events-none font-extrabold">
                  “
                </span>

                {viewerComments.length > 0 ? (
                  <div className="space-y-4">
                    {/* Header bar metadata */}
                    <div className="flex items-center justify-between text-[10px] font-mono select-none text-slate-400 border-b border-slate-900 pb-2.5">
                      <span className="text-sky-400 font-semibold tracking-wider uppercase flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-ping" />
                        Live Review Rotation
                      </span>
                      <span>
                        COMMENT {currentIndex + 1} OF {viewerComments.length}
                      </span>
                    </div>

                    {/* Sliding Box Area / Inline Editing Area */}
                    <div className="min-h-[90px] flex flex-col justify-between relative">
                      {commentNotification && (
                        <div className={`text-[11px] px-3 py-1.5 rounded-lg border text-center font-mono ${
                          commentNotification.type === "success" 
                            ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" 
                            : "bg-rose-500/10 border-rose-500/20 text-rose-400"
                        } mb-2 animate-pulse z-10`}>
                          {commentNotification.message}
                        </div>
                      )}

                      {deletingCommentId === viewerComments[currentIndex]?.id ? (
                        <div className="space-y-3.5 py-3 text-center bg-slate-900/40 p-4 rounded-xl border border-slate-800/60 z-10 animate-fade-in">
                          <p className="text-xs text-rose-400 font-semibold flex items-center justify-center gap-1.5 font-mono uppercase tracking-wider">
                            <Trash2 size={12} /> Confirm permanent deletion?
                          </p>
                          <p className="text-[10px] text-slate-400">This comment will be removed from the server database.</p>
                          <div className="flex justify-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setDeletingCommentId(null)}
                              className="px-3 py-1 text-[10px] font-semibold text-slate-400 bg-slate-950 hover:bg-slate-900 border border-slate-800 rounded-md transition cursor-pointer"
                            >
                              No, Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => executeDeleteComment(deletingCommentId)}
                              className="px-3 py-1 text-[10px] font-semibold text-white bg-rose-500 hover:bg-rose-600 rounded-md transition cursor-pointer"
                            >
                              Yes, Delete
                            </button>
                          </div>
                        </div>
                      ) : editingId === viewerComments[currentIndex]?.id ? (
                        <div className="space-y-3 z-10">
                          <div className="space-y-1">
                            <label className="text-[10px] text-sky-400 font-mono block uppercase">Edit Review Comment:</label>
                            <textarea
                              rows={2}
                              required
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500 font-sans resize-none"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-0.5">
                              <label className="text-[9px] text-slate-400 font-mono block">Reviewer Name:</label>
                              <input
                                type="text"
                                required
                                value={editAuthor}
                                onChange={(e) => setEditAuthor(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-sky-500"
                              />
                            </div>
                            <div className="space-y-0.5">
                              <label className="text-[9px] text-slate-400 font-mono block">Reviewer Role:</label>
                              <select
                                value={editRole}
                                onChange={(e) => setEditRole(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none focus:border-sky-500"
                              >
                                <option value="Content Creator">🎥 Content Creator</option>
                                <option value="Agency Director">👔 Agency Director</option>
                                <option value="YouTube Subscriber">📺 YouTube Fan</option>
                                <option value="Fellow Video Editor">🎚️ Video Editor</option>
                              </select>
                            </div>
                          </div>

                          <div className="flex justify-end gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-2.5 py-1 text-[10px] font-semibold text-slate-400 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-md transition cursor-pointer"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveEdit}
                              className="px-2.5 py-1 text-[10px] font-semibold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-md transition flex items-center gap-1 cursor-pointer"
                            >
                              <Check size={10} />
                              Save Edit
                            </button>
                          </div>
                        </div>
                      ) : (
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={viewerComments[currentIndex]?.id || currentIndex}
                            initial={{ opacity: 0, x: 15 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -15 }}
                            transition={{ duration: 0.22 }}
                            className="space-y-2"
                          >
                            <p className="text-slate-300 text-xs sm:text-[13px] leading-relaxed italic pr-4 font-sans font-medium">
                              "{viewerComments[currentIndex]?.text}"
                            </p>

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <div>
                                <span className="font-bold block text-white text-xs tracking-tight">
                                  {viewerComments[currentIndex]?.author}
                                </span>
                                <span className="text-[9px] text-slate-400 font-mono block">
                                  {viewerComments[currentIndex]?.role}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[9px] font-mono text-slate-500 select-none mr-1.5">
                                  {viewerComments[currentIndex]?.timestamp}
                                </span>
                                
                                {isCustomizerUnlocked && (
                                  <>
                                    {/* Edit feedback */}
                                    <button
                                      type="button"
                                      onClick={() => handleStartEdit(viewerComments[currentIndex])}
                                      className="p-1 px-1.5 rounded text-[9px] text-sky-400 bg-sky-500/5 hover:bg-sky-500/15 hover:text-white border border-sky-500/10 transition-all cursor-pointer flex items-center gap-1"
                                      title="Edit review"
                                    >
                                      <Edit2 size={9} />
                                      <span>Edit</span>
                                    </button>
                                    
                                    {/* Delete feedback */}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(viewerComments[currentIndex].id)}
                                      className="p-1 px-1.5 rounded text-[9px] text-rose-400 bg-rose-500/5 hover:bg-rose-500/15 hover:text-white border border-rose-500/10 transition-all cursor-pointer flex items-center gap-1"
                                      title="Delete review"
                                    >
                                      <Trash2 size={9} />
                                      <span>Delete</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        </AnimatePresence>
                      )}
                    </div>

                    {/* Manual Navigation Arrows */}
                    {viewerComments.length > 1 && (
                      <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-900 select-none">
                        <button
                          type="button"
                          onClick={() => {
                            setCurrentIndex((prev) => (prev === 0 ? viewerComments.length - 1 : prev - 1));
                          }}
                          className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 hover:text-white transition text-slate-400 cursor-pointer text-[9px] flex items-center gap-1 font-semibold"
                          title="Previous Comment"
                        >
                          <ChevronLeft size={10} />
                          <span>PREV</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCurrentIndex((prev) => (prev + 1) % viewerComments.length);
                          }}
                          className="px-2 py-1 rounded bg-sky-400/10 hover:bg-sky-400/20 border border-sky-400/20 hover:border-sky-400/40 hover:text-white transition text-sky-400 cursor-pointer text-[9px] flex items-center gap-1 font-semibold"
                          title="Next Comment"
                        >
                          <span>NEXT</span>
                          <ChevronRight size={10} />
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 px-4 text-center space-y-2 select-none">
                    <div className="w-8 h-8 rounded-full bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
                      <MessageSquare size={14} className="animate-pulse" />
                    </div>
                    <span className="text-slate-300 text-xs font-semibold">No Reviews Added Yet</span>
                    <p className="text-[10px] text-slate-500 max-w-[240px] leading-relaxed mx-auto font-sans">
                      Only genuine feedback submitted by visitors is displayed. Be the first to leave a review above!
                    </p>
                  </div>
                )}

                {/* Secure Creator Verification Overlay inside Slide container */}
                {showCommentAuth && (
                  <div className="absolute inset-0 bg-slate-950/95 flex flex-col justify-center items-center p-5 text-center space-y-4 z-20 backdrop-blur-sm rounded-2xl border border-amber-500/25 animate-fade-in">
                    <div className="space-y-1.5 max-w-[280px]">
                      <div className="w-8 h-8 rounded-full bg-amber-500/15 border border-amber-500/20 flex items-center justify-center text-amber-400 mx-auto">
                        <Lock size={14} />
                      </div>
                      <h4 className="font-display font-bold text-slate-100 text-xs uppercase tracking-wide">
                        Creator Verification Required
                      </h4>
                      <p className="text-[10px] text-slate-400 font-sans leading-relaxed">
                        Verify your creator passcode to manage, edit, or delete feedback.
                      </p>
                    </div>

                    <form onSubmit={handleVerifyCommentPasscode} className="w-full max-w-[240px] space-y-2.5">
                      <div className="relative">
                        <span className="absolute left-3 top-2.5 text-slate-500">
                          <Key size={11} />
                        </span>
                        <input
                          type="password"
                          required
                          autoFocus
                          placeholder="Enter Passcode..."
                          value={commentPasscode}
                          onChange={(e) => {
                            setCommentPasscode(e.target.value);
                            setCommentAuthError("");
                          }}
                          className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-2 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-amber-500 font-mono text-center tracking-widest animate-none"
                        />
                      </div>

                      {commentAuthError && (
                        <p className="text-[9px] text-rose-400 font-semibold font-mono animate-pulse">
                          {commentAuthError}
                        </p>
                      )}

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowCommentAuth(false);
                            setCommentPasscode("");
                            setCommentAuthError("");
                          }}
                          className="flex-1 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white text-[10px] py-1.5 rounded-lg border border-slate-800 transition cursor-pointer font-semibold uppercase tracking-wider"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="flex-1 bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] py-1.5 rounded-lg transition cursor-pointer font-semibold uppercase tracking-wider"
                        >
                          Verify
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>

            </div>
          </div>
        </section>

      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-900 bg-slate-950/80 backdrop-blur py-8 px-4 mt-16 z-10 text-center text-xs text-slate-500 font-mono">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse" />
            <span className="text-slate-400 font-semibold font-display">Ankit Video Editorial Portfolio</span>
          </div>
          
          {/* Quick social handles */}
          <div className="flex items-center gap-4">
            <a href="https://github.com" target="_blank" rel="noreferrer" className="text-slate-500 hover:text-white transition" title="GitHub">
              <Github size={15} />
            </a>
            <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="text-slate-500 hover:text-sky-400 transition" title="LinkedIn">
              <Linkedin size={15} />
            </a>
            <a href="https://youtube.com" target="_blank" rel="noreferrer" className="text-slate-500 hover:text-rose-400 transition" title="YouTube Channel">
              <Youtube size={15} />
            </a>
            <a href="https://instagram.com/ankit_________09" target="_blank" rel="noreferrer" className="text-slate-500 hover:text-pink-400 transition" title="Instagram Profile">
              <Instagram size={15} />
            </a>
            <a href="mailto:ankitji4169@gmail.com" className="text-slate-500 hover:text-amber-400 transition" title="Email Business">
              <Mail size={15} />
            </a>
          </div>

          <p className="flex items-center gap-1 mt-2 sm:mt-0">
            <span>Crafted with</span>
            <Heart size={10} className="text-sky-400" />
            <span>for frame-perfect edits &copy; 2026</span>
          </p>
        </div>
      </footer>

    </div>
  );
}
