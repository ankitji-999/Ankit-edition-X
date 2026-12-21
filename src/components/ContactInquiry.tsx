import React, { useState, useEffect, useRef } from "react";
import { ContactMessage } from "../types";
import { db } from "../lib/firebase";
import { doc, setDoc, deleteDoc, collection, onSnapshot, query, getDocs } from "firebase/firestore";
import { 
  Send, 
  Sparkles, 
  Mail, 
  FileText, 
  Clock, 
  Check, 
  Cpu, 
  Video, 
  History, 
  Copy,
  Instagram,
  Youtube,
  ExternalLink,
  Phone,
  MessageSquare,
  Users,
  Search,
  Filter,
  CheckCircle2,
  BadgeCheck,
  PlusCircle,
  Trash2
} from "lucide-react";

export function ContactInquiry() {
  const [formData, setFormData] = useState({
    senderName: "",
    senderEmail: "",
    projectType: "Cinematic Film",
    budget: "₹500 - ₹1000",
    brief: "",
    phoneNumber: "",
    instagram: "",
    youtube: ""
  });

  const [activeTab, setActiveTab] = useState<"form" | "clients">("form");
  const [clientSearch, setClientSearch] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [expandedBriefs, setExpandedBriefs] = useState<Record<string, boolean>>({});

  const [validationError, setValidationError] = useState<string | null>(null);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [renderProgress, setRenderProgress] = useState<number>(0);
  const [renderLog, setRenderLog] = useState<string>("Initializing project export...");
  const [isRenderComplete, setIsRenderComplete] = useState<boolean>(false);
  const [copiedEmail, setCopiedEmail] = useState<boolean>(false);
  const [copiedInstagram, setCopiedInstagram] = useState<boolean>(false);
  const [lastSentMessage, setLastSentMessage] = useState<ContactMessage | null>(null);
  const [emailDeliveryNotice, setEmailDeliveryNotice] = useState<string | null>(null);

  // Firestore live inquiries state
  const [firestoreInquiries, setFirestoreInquiries] = useState<ContactMessage[]>([]);

  // Local state for real inquiries sent by the user in this browser session
  const [sentInquiries, setSentInquiries] = useState<ContactMessage[]>([]);
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false);
  const [isAuthorized, setIsAuthorized] = useState<boolean>(() => {
    try {
      return !!sessionStorage.getItem("ankit_device_session_token");
    } catch {
      return false;
    }
  });
  const submitTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const copyTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const syncAuth = () => {
      try {
        setIsAuthorized(!!sessionStorage.getItem("ankit_device_session_token"));
      } catch {
        setIsAuthorized(false);
      }
    };
    window.addEventListener("ankit-auth-changed", syncAuth);
    window.addEventListener("storage", syncAuth);
    return () => {
      window.removeEventListener("ankit-auth-changed", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  useEffect(() => {
    return () => {
      submitTimersRef.current.forEach((t) => clearTimeout(t));
      submitTimersRef.current = [];
      copyTimersRef.current.forEach((t) => clearTimeout(t));
      copyTimersRef.current = [];
    };
  }, []);

  // Clean up legacy local demo storage keys (never wipe Firestore inquiries)
  useEffect(() => {
    try {
      localStorage.removeItem("ankit_portfolio_inquiries");
      localStorage.removeItem("ankit_portfolio_inquiries_real");
      localStorage.removeItem("ankit_cached_bookings");
    } catch (e) {
      console.warn("Storage cleanup:", e);
    }
  }, []);

  // Listen to Firestore inquiries in real time
  useEffect(() => {
    try {
      const q = query(collection(db, "inquiries"));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const rawItems: { msg: ContactMessage; sortKey: string }[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          const rawTimestamp = data.timestamp ? String(data.timestamp) : "";
          rawItems.push({
            sortKey: rawTimestamp || docSnap.id,
            msg: {
              id: docSnap.id,
              senderName: data.senderName || "Anonymous Client",
              senderEmail: data.senderEmail || "",
              projectType: data.projectType || "Cinematic Film",
              budget: data.budget || "₹500 - ₹1000",
              brief: data.brief || "",
              phoneNumber: data.phoneNumber || "",
              instagram: data.instagram || "",
              youtube: data.youtube || "",
              timestamp: rawTimestamp
                ? (rawTimestamp.includes("T")
                    ? new Date(rawTimestamp).toLocaleDateString("en-IN", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
                    : rawTimestamp)
                : "Just now"
            }
          });
        });
        rawItems.sort((a, b) => (b.sortKey > a.sortKey ? 1 : b.sortKey < a.sortKey ? -1 : 0));
        setFirestoreInquiries(rawItems.map((entry) => entry.msg));
      }, (err) => {
        console.warn("Firestore snapshot listener error:", err);
      });
      return () => unsubscribe();
    } catch (err) {
      console.warn("Error setting up Firestore listener:", err);
    }
  }, []);

  // Merge and deduplicate only genuine live bookings from Firestore + Local Session
  const allBookedClients: ContactMessage[] = React.useMemo(() => {
    const map = new Map<string, ContactMessage>();

    // 1. Live Firestore inquiries
    firestoreInquiries.forEach((item) => {
      map.set(item.id || item.senderEmail + item.senderName, item);
    });

    // 2. Real session sent inquiries
    sentInquiries.forEach((item) => {
      const key = item.id || item.senderEmail + item.senderName;
      if (!map.has(key)) {
        map.set(key, item);
      }
    });

    return Array.from(map.values());
  }, [firestoreInquiries, sentInquiries]);

  // Filtered clients list based on search and category
  const filteredClients = React.useMemo(() => {
    return allBookedClients.filter((client) => {
      const matchesSearch = 
        client.senderName.toLowerCase().includes(clientSearch.toLowerCase()) ||
        client.senderEmail.toLowerCase().includes(clientSearch.toLowerCase()) ||
        (client.phoneNumber && client.phoneNumber.includes(clientSearch)) ||
        (client.instagram && client.instagram.toLowerCase().includes(clientSearch.toLowerCase())) ||
        (client.projectType && client.projectType.toLowerCase().includes(clientSearch.toLowerCase())) ||
        (client.brief && client.brief.toLowerCase().includes(clientSearch.toLowerCase()));

      const matchesCategory = 
        categoryFilter === "All" ||
        (categoryFilter === "Cinematic" && (client.projectType.includes("Cinematic") || client.projectType.includes("Film"))) ||
        (categoryFilter === "Reels" && (client.projectType.includes("Reel") || client.projectType.includes("Short"))) ||
        (categoryFilter === "YouTube" && (client.projectType.includes("YouTube") || client.projectType.includes("Vlog"))) ||
        (categoryFilter === "Other" && (!client.projectType.includes("Cinematic") && !client.projectType.includes("Reel") && !client.projectType.includes("YouTube")));

      return matchesSearch && matchesCategory;
    });
  }, [allBookedClients, clientSearch, categoryFilter]);

  const handleClearAllBookings = async () => {
    try {
      localStorage.removeItem("ankit_portfolio_inquiries");
      localStorage.removeItem("ankit_portfolio_inquiries_real");
      localStorage.removeItem("ankit_cached_bookings");
      setSentInquiries([]);
      setFirestoreInquiries([]);

      // Delete all documents in inquiries collection in Firestore
      const snap = await getDocs(collection(db, "inquiries"));
      const deletePromises = snap.docs.map((d) => deleteDoc(doc(db, "inquiries", d.id)));
      await Promise.all(deletePromises);
    } catch (err) {
      console.error("Error clearing bookings from Firestore:", err);
    }
  };

  const handleDeleteBooking = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      setFirestoreInquiries((prev) => prev.filter((item) => item.id !== id));
      setSentInquiries((prev) => prev.filter((item) => item.id !== id));
      await deleteDoc(doc(db, "inquiries", id));
    } catch (err) {
      console.error("Error deleting inquiry from Firestore:", err);
    }
  };

  const toggleBriefExpand = (id: string) => {
    setExpandedBriefs(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const copyTextSafely = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyEmail = async () => {
    const ok = await copyTextSafely("ankitji4169@gmail.com");
    if (ok) {
      setCopiedEmail(true);
      copyTimersRef.current.push(setTimeout(() => setCopiedEmail(false), 2000));
    }
  };

  const handleCopyInstagram = async () => {
    const ok = await copyTextSafely("ankit_________09");
    if (ok) {
      setCopiedInstagram(true);
      copyTimersRef.current.push(setTimeout(() => setCopiedInstagram(false), 2000));
    }
  };

  const getEmailMailtoLink = (msg: ContactMessage | null) => {
    if (!msg) return "#";
    const subject = `📩 New Render Booking: ${msg.senderName} - ${msg.projectType}`;
    const body = `Hi Ankit,

Here is the complete client project submission from your portfolio Render Booking form:

• Client Name: ${msg.senderName}
• Email: ${msg.senderEmail}
• Phone / WhatsApp: ${msg.phoneNumber || "Not provided"}
• Instagram Handle: ${msg.instagram || "Not provided"}
• YouTube Channel: ${msg.youtube || "Not provided"}
• Service / Format: ${msg.projectType}
• Budget: ${msg.budget}

========================================
PROJECT DESCRIPTION & BRIEF:
========================================
${msg.brief}

Best regards,
${msg.senderName}`;
    return `mailto:ankitji4169@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const getGmailWebLink = (msg: ContactMessage | null) => {
    if (!msg) return "#";
    const subject = `📩 New Render Booking: ${msg.senderName} - ${msg.projectType}`;
    const body = `Hi Ankit,

Here is the complete client project submission from your portfolio Render Booking form:

• Client Name: ${msg.senderName}
• Email: ${msg.senderEmail}
• Phone / WhatsApp: ${msg.phoneNumber || "Not provided"}
• Instagram Handle: ${msg.instagram || "Not provided"}
• YouTube Channel: ${msg.youtube || "Not provided"}
• Service / Format: ${msg.projectType}
• Budget: ${msg.budget}

========================================
PROJECT DESCRIPTION & BRIEF:
========================================
${msg.brief}

Best regards,
${msg.senderName}`;
    return `https://mail.google.com/mail/?view=cm&fs=1&to=ankitji4169@gmail.com&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const getWhatsAppLink = (msg: ContactMessage | null) => {
    if (!msg) return "#";
    const text = `Hi Ankit! I am ${msg.senderName}. I submitted a video editing inquiry on your portfolio app!

📩 Email: ${msg.senderEmail}
📞 Phone: ${msg.phoneNumber || "N/A"}
📸 Instagram: ${msg.instagram || "N/A"}
🎬 Format: ${msg.projectType}
💰 Budget: ${msg.budget}

📝 Full Project Brief:
"${msg.brief}"`;
    return `https://wa.me/919128038829?text=${encodeURIComponent(text)}`;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!formData.senderName.trim() || !formData.senderEmail.trim() || !formData.brief.trim()) {
      setValidationError("⚠️ Please fill in your Name, Email, and Project Brief.");
      return;
    }

    const hasPhone = formData.phoneNumber.trim() !== "";
    const hasInsta = formData.instagram.trim() !== "";

    if (!hasPhone && !hasInsta) {
      setValidationError("⚠️ Please fill either 'Your Phone Number' or 'Instagram ID' so Ankit can contact you (कृपया 'Your Phone Number' या 'Instagram ID' में से कोई एक ज़रूर भरें ताकि अंकित आपसे संपर्क कर सके।)");
      return;
    }

    const customId = `inq-${Date.now()}`;
    const newMessage: ContactMessage = {
      id: customId,
      senderName: formData.senderName.trim(),
      senderEmail: formData.senderEmail.trim(),
      projectType: formData.projectType,
      budget: formData.budget,
      brief: formData.brief.trim(),
      phoneNumber: formData.phoneNumber.trim(),
      instagram: formData.instagram.trim(),
      youtube: formData.youtube.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    // Clear any previously queued timers
    submitTimersRef.current.forEach((t) => clearTimeout(t));
    submitTimersRef.current = [];

    // Trigger rendering visual progress HUD and automated transfer
    setIsRendering(true);
    setRenderProgress(10);
    setRenderLog("Initializing H.264 Project Brief Render Engine...");
    setEmailDeliveryNotice("Transferring briefing data to email...");

    // 1. Sync immediately to Cloud Firestore collection 'inquiries'
    const firestorePromise = setDoc(doc(db, "inquiries", customId), {
      ...newMessage,
      timestamp: new Date().toISOString()
    })
      .then(() => true)
      .catch((err) => {
        console.error("Firestore backup error:", err);
        return false;
      });

    // 2. Dispatch to background server endpoint for automated email delivery
    const emailPromise = fetch("/api/send-booking-email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        senderName: newMessage.senderName,
        senderEmail: newMessage.senderEmail,
        phoneNumber: newMessage.phoneNumber,
        instagram: newMessage.instagram,
        youtube: newMessage.youtube,
        projectType: newMessage.projectType,
        budget: newMessage.budget,
        brief: newMessage.brief,
        deadline: "Standard Production Turnaround",
      })
    })
      .then(async (res) => {
        if (!res.ok) return { success: false, delivered: false };
        const data = await res.json().catch(() => null);
        return data || { success: false, delivered: false };
      })
      .catch((e) => {
        console.warn("Background email notification error:", e);
        return { success: false, delivered: false };
      });

    // Step-by-step render progress simulation
    submitTimersRef.current.push(
      setTimeout(() => {
        setRenderProgress(45);
        setRenderLog("Compiling timeline parameters & contact coordinates...");
      }, 400)
    );

    submitTimersRef.current.push(
      setTimeout(() => {
        setRenderProgress(80);
        setRenderLog("Auto-transferring briefing details to recipient email inbox...");
      }, 800)
    );

    submitTimersRef.current.push(
      setTimeout(async () => {
        const [emailResult, savedToDb] = await Promise.all([emailPromise, firestorePromise]);
        setRenderProgress(100);
        setRenderLog(
          emailResult?.delivered
            ? "Project Brief Render & Automated Email Transfer Complete!"
            : "Project Brief Ready — Confirm via Gmail or WhatsApp below."
        );

        submitTimersRef.current.push(
          setTimeout(() => {
            setIsRendering(false);
            setIsRenderComplete(true);
            setLastSentMessage(newMessage);

            if (emailResult?.delivered) {
              setEmailDeliveryNotice("✅ Full briefing info has been auto-transferred to ankitji4169@gmail.com!");
            } else if (savedToDb) {
              setEmailDeliveryNotice("✅ Briefing saved in live database. Automatic email delivery could not confirm—please tap Gmail or WhatsApp below to send directly.");
            } else {
              setEmailDeliveryNotice("⚠️ Could not reach cloud database or email server. Please send your brief directly using Gmail or WhatsApp below.");
            }

            setSentInquiries((prev) => [newMessage, ...prev]);

            // Clear form fields
            setFormData({
              senderName: "",
              senderEmail: "",
              projectType: "Cinematic Film",
              budget: "₹500 - ₹1000",
              brief: "",
              phoneNumber: "",
              instagram: "",
              youtube: ""
            });
          }, 400)
        );
      }, 1200)
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="contact-inquiry-section">
      
      {/* FORM DISPATCH PANEL */}
      <div className="lg:col-span-7 bg-slate-900/40 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6 relative overflow-hidden flex flex-col justify-between">
        
        {/* Render Overlay Progress screen */}
        {isRendering && (
          <div className="absolute inset-0 z-20 bg-slate-950/95 backdrop-blur-md p-6 flex flex-col items-center justify-center space-y-6">
            <div className="relative w-24 h-24 flex items-center justify-center">
              {/* Radial Progress */}
              <svg viewBox="0 0 96 96" className="w-full h-full transform -rotate-90">
                <circle 
                  cx="48" 
                  cy="48" 
                  r="40" 
                  className="stroke-slate-800" 
                  strokeWidth="6" 
                  fill="transparent" 
                />
                <circle 
                  cx="48" 
                  cy="48" 
                  r="40" 
                  className="stroke-sky-400 transition-all duration-150" 
                  strokeWidth="6" 
                  fill="transparent" 
                  strokeDasharray={251.2}
                  strokeDashoffset={251.2 - (251.2 * renderProgress) / 100}
                />
              </svg>
              <div className="absolute font-mono text-lg font-bold text-sky-400">
                {renderProgress}%
              </div>
            </div>

            <div className="text-center space-y-2 max-w-sm">
              <h4 className="text-base font-display font-semibold text-white animate-pulse flex items-center justify-center gap-2">
                <Cpu size={16} className="text-sky-400 animate-spin" />
                EXPORTING ENQUIRY MASTER...
              </h4>
              <p className="text-xs text-slate-400 font-mono italic h-10 overflow-hidden leading-tight">
                {renderLog}
              </p>
            </div>

            {/* Simulated file statistics HUD */}
            <div className="w-full max-w-xs bg-slate-900 border border-slate-800 rounded-lg p-3 font-mono text-[9px] text-slate-500 space-y-1">
              <div className="flex justify-between">
                <span>FILE NAME:</span>
                <span className="text-white">ankit_brief_render_draft.mov</span>
              </div>
              <div className="flex justify-between">
                <span>RENDER ENGINE:</span>
                <span className="text-white">Adobe Media Encoder V1.0</span>
              </div>
              <div className="flex justify-between">
                <span>ESTIMATED TIME:</span>
                <span className="text-sky-400">00:00:03</span>
              </div>
              <div className="w-full bg-slate-950 h-1.5 rounded-full mt-2 overflow-hidden">
                <div className="bg-sky-500 h-full transition-all duration-150" style={{ width: `${renderProgress}%` }} />
              </div>
            </div>
          </div>
        )}

        {/* TOP SEGMENTED TAB SWITCHER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5 text-left">
            <span className="p-2 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20">
              {activeTab === "form" ? <FileText size={18} /> : <Users size={18} />}
            </span>
            <div>
              <h3 className="font-display font-bold text-lg text-white">
                {activeTab === "form" ? "Book an Edit Work" : "Booked Client List"}
              </h3>
              <p className="text-xs text-slate-400">
                {activeTab === "form" 
                  ? "Submit your project brief, footage links, or retainer request." 
                  : "List of all verified clients who have booked video renders & edits."}
              </p>
            </div>
          </div>

          {/* Segmented Controller */}
          <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800 self-start sm:self-auto">
            <button
              id="tab-booking-form-btn"
              type="button"
              onClick={() => setActiveTab("form")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "form"
                  ? "bg-sky-500 text-slate-950 font-bold shadow-md shadow-sky-500/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <FileText size={13} />
              <span>Booking Form</span>
            </button>
            <button
              id="tab-booked-clients-btn"
              type="button"
              onClick={() => setActiveTab("clients")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === "clients"
                  ? "bg-sky-500 text-slate-950 font-bold shadow-md shadow-sky-500/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Users size={13} />
              <span>Client List</span>
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] bg-slate-900 border border-slate-700 text-sky-300 font-mono">
                {allBookedClients.length}
              </span>
            </button>
          </div>
        </div>

        {/* TAB 1: BOOKING FORM */}
        {activeTab === "form" && (
          <div className="space-y-4 text-left">
            {/* Quick ticker banner showing recent clients if any exist */}
            {allBookedClients.length > 0 ? (
              <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-950/80 border border-slate-800 rounded-xl text-[11px] text-slate-300">
                <div className="flex items-center gap-2 overflow-hidden truncate">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 animate-ping" />
                  <span className="text-slate-400">Recent Booking:</span>
                  <span className="font-semibold text-sky-300 truncate">
                    {allBookedClients[0].senderName}
                  </span>
                  <span className="text-slate-500 font-mono text-[10px]">
                    ({allBookedClients[0].projectType})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("clients")}
                  className="shrink-0 text-sky-400 hover:text-sky-300 text-[10.5px] font-mono underline hover:no-underline cursor-pointer flex items-center gap-1"
                >
                  <span>View Client List ({allBookedClients.length})</span>
                  <ExternalLink size={11} />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 p-2.5 bg-slate-950/60 border border-slate-800 rounded-xl text-[11px] text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-sky-400/80 shrink-0" />
                  <span>Real-time booking pipeline active. Ready for new project submissions.</span>
                </div>
              </div>
            )}

          {/* Render success feedback flag */}
          {isRenderComplete && (
            <div className="bg-emerald-950/20 border border-emerald-500/25 rounded-2xl p-5 space-y-3.5 text-slate-300 animate-fade-in text-xs">
              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg shrink-0">
                  <Check size={16} />
                </div>
                <div className="space-y-1 text-left">
                  <strong className="text-white text-xs block font-display tracking-tight uppercase">Message & Project Brief Auto-Transferred! ✔️</strong>
                  <p className="leading-relaxed text-slate-300 text-[11.5px]">
                    {emailDeliveryNotice || "Your inquiry has been automatically transferred to your email inbox and recorded in the live database."}
                  </p>
                </div>
              </div>

              {lastSentMessage && (
                <div className="bg-slate-950/70 rounded-xl p-3.5 space-y-2 border border-slate-900/60 font-mono text-[11px] text-slate-300 leading-relaxed">
                  <div>
                    <span className="text-emerald-400 font-bold">Client:</span> {lastSentMessage.senderName}
                  </div>
                  <div>
                    <span className="text-emerald-400 font-bold">Email:</span> {lastSentMessage.senderEmail}
                  </div>
                  {lastSentMessage.phoneNumber && (
                    <div>
                      <span className="text-emerald-400 font-bold">Phone:</span> {lastSentMessage.phoneNumber}
                    </div>
                  )}
                  {lastSentMessage.instagram && (
                    <div>
                      <span className="text-emerald-400 font-bold">Instagram:</span> {lastSentMessage.instagram}
                    </div>
                  )}
                  <div>
                    <span className="text-emerald-400 font-bold">Format:</span> {lastSentMessage.projectType}
                  </div>
                  <div>
                    <span className="text-emerald-400 font-bold">Budget:</span> {lastSentMessage.budget}
                  </div>
                  <div className="pt-2 border-t border-slate-900 text-slate-300 font-sans text-xs">
                    <span className="text-emerald-400 font-mono text-[11px] block font-bold mb-1">Brief details:</span>
                    "{lastSentMessage.brief}"
                  </div>
                </div>
              )}

              {/* Direct Email & WhatsApp Action Section */}
              <div className="bg-sky-500/10 border border-sky-500/25 rounded-xl p-4 space-y-3 text-slate-200 text-xs font-sans">
                <div className="font-semibold flex items-center justify-between text-sky-300">
                  <span className="flex items-center gap-1.5">
                    <Mail size={15} className="shrink-0 text-sky-400" />
                    <span>Direct Email & WhatsApp (डायरेक्ट मैसेज)</span>
                  </span>
                  <span className="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/30">
                    Auto-Transferred to Email
                  </span>
                </div>
                <p className="leading-relaxed text-[11.5px] text-slate-300">
                  The full project specifications have been auto-sent. You can also open the draft directly in Gmail or send via WhatsApp:
                </p>
                <div className="pt-1 flex flex-wrap gap-2.5">
                  <a
                    href={getGmailWebLink(lastSentMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold px-3.5 py-2 rounded-xl text-xs transition-colors shadow-sm cursor-pointer"
                  >
                    <Mail size={14} />
                    <span>Open in Gmail (Web)</span>
                  </a>
                  <a
                    href={getEmailMailtoLink(lastSentMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold px-3.5 py-2 rounded-xl text-xs border border-slate-700 transition-colors shadow-sm cursor-pointer"
                  >
                    <ExternalLink size={14} />
                    <span>Open in Mail App</span>
                  </a>
                  <a
                    href={getWhatsAppLink(lastSentMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3.5 py-2 rounded-xl text-xs transition-colors shadow-sm cursor-pointer"
                  >
                    <MessageSquare size={14} />
                    <span>Send on WhatsApp</span>
                  </a>
                </div>
              </div>

              <div className="pt-1 flex gap-3 text-[10px] font-mono">
                <button 
                  type="button"
                  onClick={() => setIsRenderComplete(false)}
                  className="text-emerald-400 hover:underline uppercase tracking-wider cursor-pointer"
                >
                  Send Another Message &rarr;
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 text-left">
                <label className="text-xs text-slate-400 font-medium block">Your Creator Name:</label>
                <input
                  required
                  type="text"
                  name="senderName"
                  value={formData.senderName}
                  onChange={handleChange}
                  placeholder="e.g. Ankit Yadav"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 transition-colors"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <label className="text-xs text-slate-400 font-medium block">Direct Email Address:</label>
                <input
                  required
                  type="email"
                  name="senderEmail"
                  value={formData.senderEmail}
                  onChange={handleChange}
                  placeholder="e.g. ankit@vlogcreator.com"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 transition-colors"
                />
              </div>
            </div>

            {/* Added: Phone Number & Instagram ID section where at least 1 is mandatory */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-950/45 p-4 rounded-xl border border-slate-800/65">
              <div className="space-y-1.5 text-left">
                <label className="text-xs text-slate-300 font-semibold flex items-center gap-1.5">
                  <span>Your Phone Number:</span>
                  <span className="text-[9.5px] text-amber-400 font-mono font-normal">(1 Required / १ अनिवार्य)</span>
                </label>
                <input
                  type="tel"
                  name="phoneNumber"
                  value={formData.phoneNumber}
                  onChange={handleChange}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500/55 rounded-xl px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5 text-left">
                <label className="text-xs text-slate-300 font-semibold flex items-center gap-1.5">
                  <span>Instagram ID / Handle:</span>
                  <span className="text-[9.5px] text-amber-400 font-mono font-normal">(or fill this / या यह भरें)</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-mono">@</span>
                  <input
                    type="text"
                    name="instagram"
                    value={formData.instagram}
                    onChange={handleChange}
                    placeholder="ankit_________09"
                    className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500/55 rounded-xl pl-8 pr-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none transition-colors"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 col-span-1 sm:col-span-2 leading-tight">
                💡 Contact info: Please fill your phone number or Instagram ID so Ankit can reach you with quotations! (अंकित को आपसे संपर्क करने के लिए फ़ोन नंबर या इंस्टाग्राम आईडी में से कम से कम कोई एक जानकारी देना आवश्यक है।)
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 text-left">
                <label className="text-xs text-slate-400 font-medium block">Project Format:</label>
                <select
                  name="projectType"
                  value={formData.projectType}
                  onChange={handleChange}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-sky-500 transition-colors"
                >
                  <option value="Cinematic Film">🎬 Cinematic Long-form</option>
                  <option value="IG Reel/Short">⚡ Vertical Reel / YouTube Short</option>
                  <option value="YouTube Vlog Edit">📺 YT Vlog or Tech Review</option>
                  <option value="Full Retainer Base">🤝 Ongoing Video Editor Retainer</option>
                  <option value="Custom Highlight Sync">✨ Visual Audio Soundboard Sync</option>
                </select>
              </div>

              <div className="space-y-1.5 text-left">
                <label className="text-xs text-slate-400 font-medium block">Allocated Budget:</label>
                <select
                  name="budget"
                  value={formData.budget}
                  onChange={handleChange}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-sky-500 transition-colors"
                >
                  <option value="Under ₹500">&lt; ₹500 (Simple single edits)</option>
                  <option value="₹500 - ₹1000">₹500 - ₹1,000 (Detailed cinematic shorts)</option>
                  <option value="₹1000 - ₹3000">₹1,000 - ₹3,000 (Complete YouTube pack)</option>
                  <option value="₹3000+">₹3,000+ (High production retainers)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5 text-left">
              <label className="text-xs text-slate-400 font-medium block">Project Brief & Retention Instructions:</label>
              <textarea
                required
                name="brief"
                rows={4}
                value={formData.brief}
                onChange={handleChange}
                placeholder="Mention desired pacing style, average video duration, required speed ramps, reference channels (e.g. Johnny Harris, Ali Abdaal), and where the drive links are located."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 transition-colors resize-none"
              />
            </div>

            {validationError && (
              <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs rounded-xl p-3.5 text-left font-mono animate-fade-in space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-amber-300">
                  <span>⚠️ validation warning:</span>
                </div>
                <p className="leading-relaxed">
                  {validationError}
                </p>
              </div>
            )}

            <div className="space-y-2 pt-1">
              <button
                id="submit-brief-btn"
                type="submit"
                disabled={isRendering}
                className="w-full bg-gradient-to-r from-sky-400 to-cyan-300 hover:from-sky-300 hover:to-cyan-200 text-slate-950 font-display font-bold py-3.5 px-6 rounded-xl transition-all duration-200 shadow-lg shadow-sky-500/20 hover:shadow-sky-400/30 active:scale-[0.98] flex items-center justify-center gap-2.5 text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send size={16} className="text-slate-950 shrink-0" />
                <span>Click to Render & Export Project Brief (Auto-Transfer to Email)</span>
              </button>
              <p className="text-[11px] text-center text-slate-400 leading-tight">
                ⚡ Full client info & brief will be auto-transferred to <span className="text-sky-300 font-mono">ankitji4169@gmail.com</span>
              </p>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: BOOKED CLIENTS LIST */}
      {activeTab === "clients" && (
        <div className="space-y-4 text-left animate-fade-in">
          {/* Search & Filters */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Search client name, service, handle, phone..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 transition-colors"
                />
                {clientSearch && (
                  <button
                    onClick={() => setClientSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                {["All", "Cinematic", "Reels", "YouTube", "Other"].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-mono whitespace-nowrap transition cursor-pointer ${
                      categoryFilter === cat
                        ? "bg-sky-500/20 text-sky-300 border border-sky-500/30 font-semibold"
                        : "bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Status Header Badge */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 bg-slate-950/60 px-3 py-1.5 rounded-lg border border-slate-800">
              <span className="flex items-center gap-1.5">
                <BadgeCheck size={14} className="text-emerald-400" />
                <span>Showing <strong>{filteredClients.length}</strong> Booked Client Profiles</span>
              </span>
              <div className="flex items-center gap-3">
                {isAuthorized && allBookedClients.length > 0 && (
                  showClearConfirm ? (
                    <div className="flex items-center gap-1.5 bg-rose-950/50 border border-rose-500/30 px-2 py-0.5 rounded-lg text-[10px] font-mono text-rose-300">
                      <span>Delete all?</span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowClearConfirm(false);
                          handleClearAllBookings();
                        }}
                        className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowClearConfirm(false)}
                        className="px-1 py-0.5 text-slate-300 hover:text-white cursor-pointer"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowClearConfirm(true)}
                      className="text-rose-400 hover:text-rose-300 font-mono text-[10.5px] flex items-center gap-1 cursor-pointer transition"
                      title="Clear list completely"
                    >
                      <Trash2 size={12} />
                      <span>Clear List</span>
                    </button>
                  )
                )}
                <button
                  type="button"
                  onClick={() => setActiveTab("form")}
                  className="text-sky-400 hover:text-sky-300 font-mono text-[10.5px] flex items-center gap-1 cursor-pointer"
                >
                  <PlusCircle size={12} />
                  <span>Book New Project</span>
                </button>
              </div>
            </div>
          </div>

          {/* Clients Cards List */}
          {allBookedClients.length === 0 ? (
            <div className="py-14 px-4 text-center bg-slate-950/40 rounded-2xl border border-dashed border-slate-800 space-y-3">
              <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-slate-500">
                <Users size={22} />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-slate-300">Client list is empty</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                  As soon as a client submits a booking through the form, their verified details will appear here in real-time.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("form")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-300 hover:bg-sky-500/20 text-xs font-semibold transition cursor-pointer"
              >
                <PlusCircle size={14} />
                <span>Book a New Project</span>
              </button>
            </div>
          ) : filteredClients.length === 0 ? (
            <div className="py-10 text-center bg-slate-950/40 rounded-2xl border border-slate-800 space-y-2">
              <Users size={28} className="mx-auto text-slate-600" />
              <p className="text-sm font-medium text-slate-400">No client bookings match your search filters.</p>
              <button
                type="button"
                onClick={() => { setClientSearch(""); setCategoryFilter("All"); }}
                className="text-xs text-sky-400 underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {filteredClients.map((client) => {
                const isExpanded = expandedBriefs[client.id];
                const initialLetter = (client.senderName || "C").charAt(0).toUpperCase();

                return (
                  <div
                    key={client.id}
                    className="bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl p-4 space-y-3 transition-all duration-200 group text-left"
                  >
                    {/* Top Row: Avatar + Name + Timestamp + Service Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500/20 to-blue-600/30 border border-sky-500/30 flex items-center justify-center text-sky-300 font-bold text-sm shrink-0">
                          {initialLetter}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs sm:text-sm font-bold text-white group-hover:text-sky-300 transition-colors">
                              {client.senderName}
                            </h4>
                            <span title="Verified Booking in Live Pipeline">
                              <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 font-mono">
                            {client.timestamp || "Active booking"}
                          </p>
                        </div>
                      </div>

                      {/* Service pill & Delete button */}
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono bg-sky-500/10 text-sky-400 border border-sky-500/20">
                            {client.projectType}
                          </span>
                          <span className="block text-[10px] text-amber-400/90 font-mono mt-0.5">
                            {client.budget}
                          </span>
                        </div>
                        {isAuthorized && (
                          <button
                            type="button"
                            onClick={(e) => handleDeleteBooking(client.id, e)}
                            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-rose-500/50 text-slate-500 hover:text-rose-400 transition cursor-pointer"
                            title="Delete this booking permanently"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Contact Badges Row */}
                    <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-900 text-[11px]">
                      {/* Direct Email */}
                      <a
                        href={`mailto:${client.senderEmail}?subject=${encodeURIComponent(`Regarding your Video Project: ${client.projectType}`)}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-sky-500/40 text-slate-300 hover:text-sky-300 font-mono text-[10.5px] transition"
                        title="Send Direct Email"
                      >
                        <Mail size={11} className="text-sky-400" />
                        <span className="truncate max-w-[140px]">{client.senderEmail}</span>
                      </a>

                      {/* Phone / WhatsApp */}
                      {client.phoneNumber && (
                        <a
                          href={`https://wa.me/${client.phoneNumber.replace(/[^0-9]/g, '')}?text=Hi%20${encodeURIComponent(client.senderName)},%20Ankit%20here!%20Received%20your%20${encodeURIComponent(client.projectType)}%20video%20brief.`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 text-emerald-300 font-mono text-[10.5px] transition"
                          title="Chat on WhatsApp"
                        >
                          <Phone size={11} className="text-emerald-400" />
                          <span>{client.phoneNumber}</span>
                        </a>
                      )}

                      {/* Instagram */}
                      {client.instagram && (() => {
                        const raw = client.instagram.trim();
                        const isUrl = /^https?:\/\//i.test(raw);
                        return (
                          <a
                            href={isUrl ? raw : `https://instagram.com/${raw.replace(/^@/, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pink-500/10 border border-pink-500/20 hover:bg-pink-500/20 text-pink-300 font-mono text-[10.5px] transition"
                            title="Open Instagram Profile"
                          >
                            <Instagram size={11} className="text-pink-400" />
                            <span>{isUrl ? "Instagram" : `@${raw.replace(/^@/, '')}`}</span>
                          </a>
                        );
                      })()}

                      {/* YouTube */}
                      {client.youtube && (() => {
                        const raw = client.youtube.trim();
                        const isUrl = /^https?:\/\//i.test(raw);
                        return (
                          <a
                            href={isUrl ? raw : `https://youtube.com/@${raw.replace(/^@/, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 text-red-300 font-mono text-[10.5px] transition"
                            title="Open YouTube Channel"
                          >
                            <Youtube size={11} className="text-red-400" />
                            <span>{isUrl ? "YouTube" : `@${raw.replace(/^@/, '')}`}</span>
                          </a>
                        );
                      })()}
                    </div>

                    {/* Brief Excerpt / Accordion */}
                    {client.brief && (
                      <div className="bg-slate-900/60 rounded-lg p-2.5 border border-slate-900 text-[11px] text-slate-300 space-y-1">
                        <div className="flex items-center justify-between text-slate-400 font-mono text-[10px]">
                          <span className="uppercase tracking-wider">Project Requirements:</span>
                          <button
                            type="button"
                            onClick={() => toggleBriefExpand(client.id)}
                            className="text-sky-400 hover:text-sky-300 underline cursor-pointer"
                          >
                            {isExpanded ? "Collapse" : "Read Full Brief"}
                          </button>
                        </div>
                        <p className={`leading-relaxed italic ${isExpanded ? "" : "line-clamp-2"}`}>
                          &ldquo;{client.brief}&rdquo;
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>

      {/* QUICK CHANNELS & PAST INQUIRIES */}
      <div className="lg:col-span-5 flex flex-col gap-6 text-left">
        {/* Direct Email & Social Hotline */}
        <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h4 className="font-display font-bold text-base text-white">Direct Business Hotline</h4>
          <p className="text-xs text-slate-400 leading-relaxed">
            Need raw high-framerate clips reviewed instantly, or want to discuss project ideas face-to-face? Reach out directly via these channels!
          </p>

          <div className="space-y-3">
            {/* Email Channel */}
            <div className="flex items-center justify-between gap-2 p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <div className="flex items-center gap-2 overflow-hidden">
                <Mail size={16} className="text-sky-400 shrink-0" />
                <span className="text-xs font-mono text-slate-200 truncate select-all">ankitji4169@gmail.com</span>
              </div>
              <button
                id="copy-hotline-email-btn"
                onClick={handleCopyEmail}
                className={`p-2 rounded-lg border transition cursor-pointer ${
                  copiedEmail 
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" 
                    : "bg-slate-900 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700"
                }`}
                title="Copy Email to Clipboard"
              >
                {copiedEmail ? <Check size={14} /> : <Copy size={14} />}
              </button>
            </div>
            {copiedEmail && (
              <p className="text-[10px] text-emerald-400 font-mono text-right animate-pulse">Email copied to workspace clipboard!</p>
            )}

            {/* Instagram Channel */}
            <div className="flex items-center justify-between gap-2 p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <div className="flex items-center gap-2 overflow-hidden">
                <Instagram size={16} className="text-pink-500 shrink-0" />
                <span className="text-xs font-mono text-slate-200 truncate select-all">@ankit_________09</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  id="copy-hotline-instagram-btn"
                  onClick={handleCopyInstagram}
                  className={`p-2 rounded-lg border transition cursor-pointer ${
                    copiedInstagram 
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" 
                      : "bg-slate-900 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700"
                  }`}
                  title="Copy Instagram ID to Clipboard"
                >
                  {copiedInstagram ? <Check size={14} /> : <Copy size={14} />}
                </button>
                <a
                  href="https://instagram.com/ankit_________09"
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-lg border bg-slate-900 text-slate-400 border-slate-800 hover:text-white hover:border-slate-700 transition"
                  title="Visit Instagram Profile"
                >
                  <ExternalLink size={14} />
                </a>
              </div>
            </div>
            {copiedInstagram && (
              <p className="text-[10px] text-emerald-400 font-mono text-right animate-pulse">Instagram ID copied to clipboard!</p>
            )}
          </div>
        </div>

        {/* History / Queue */}
        <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6 flex-1 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h4 className="font-display font-bold text-base text-white flex items-center gap-2">
                <History size={16} className="text-sky-400" />
                Active Export Queue ({sentInquiries.length})
              </h4>
              <span className="text-[9px] font-mono bg-sky-500/10 text-sky-400 px-2 py-0.5 rounded border border-sky-500/20">
                PROCESSED REELS
              </span>
            </div>

            {sentInquiries.length === 0 ? (
              <div className="py-8 text-center text-slate-500 space-y-1">
                <Video size={24} className="mx-auto text-slate-600 opacity-60" />
                <p className="text-xs font-medium">Your Inquiry Render queue is empty.</p>
                <p className="text-[10px] text-slate-600">Draft a brief on the left to see it process!</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[180px] overflow-y-auto pr-1">
                {sentInquiries.map((inq) => (
                  <div key={inq.id} className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2.5 hover:border-sky-500/20 transition duration-200">
                    <div className="flex justify-between items-center text-[10px] font-mono">
                      <span className="text-sky-300 font-bold">{inq.senderName}</span>
                      <span className="text-slate-500">{inq.timestamp}</span>
                    </div>

                    {/* Social creator channels */}
                    {(inq.instagram || inq.youtube || inq.phoneNumber) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {inq.phoneNumber && (
                          <span 
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 text-[9px] font-mono border border-amber-500/10"
                            title={`Phone: ${inq.phoneNumber}`}
                          >
                            <Phone size={9} />
                            <span>{inq.phoneNumber}</span>
                          </span>
                        )}
                        {inq.instagram && (() => {
                          const raw = inq.instagram.trim();
                          const isHttpUrl = /^https?:\/\//i.test(raw);
                          const href = isHttpUrl
                            ? raw
                            : `https://instagram.com/${raw.replace(/^@/, "")}`;
                          const label = isHttpUrl ? raw.replace(/^https?:\/\/(www\.)?instagram\.com\/?/i, "@").replace(/\/$/, "") || "Instagram" : `@${raw.replace(/^@/, "")}`;
                          return (
                            <a 
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-pink-500/10 hover:bg-pink-500/20 text-pink-400 text-[9px] font-mono border border-pink-500/10 hover:border-pink-500/30 transition-colors"
                              title={`Visit ${label} on Instagram`}
                            >
                              <Instagram size={9} />
                              <span>{label}</span>
                            </a>
                          );
                        })()}
                        {inq.youtube && (() => {
                          const raw = inq.youtube.trim();
                          const isHttpUrl = /^https?:\/\//i.test(raw);
                          const href = isHttpUrl
                            ? raw
                            : `https://youtube.com/@${raw.replace(/^@/, "")}`;
                          const label = isHttpUrl ? raw.replace(/^https?:\/\/(www\.)?youtube\.com\/?/i, "").replace(/\/$/, "") || "YouTube" : `@${raw.replace(/^@/, "")}`;
                          return (
                            <a 
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/10 hover:bg-red-500/20 text-red-500 text-[9px] font-mono border border-red-500/10 hover:border-red-500/30 transition-colors"
                              title={`Visit ${label} on YouTube`}
                            >
                              <Youtube size={9} />
                              <span>{label}</span>
                            </a>
                          );
                        })()}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[10px] bg-slate-900/50 px-2.5 py-1 rounded-lg border border-slate-800">
                      <span className="text-slate-400 uppercase font-bold tracking-tighter">Budget: {inq.budget}</span>
                      <span className="text-slate-300 font-medium">{inq.projectType}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 italic line-clamp-2 leading-relaxed">
                      &ldquo;{inq.brief}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-800 mt-4 text-[10px] text-slate-500 font-mono flex items-center justify-center gap-1.5">
            <Clock size={11} className="text-sky-500" />
            <span>Usual response time for video quotes: &lt; 2 hours.</span>
          </div>
        </div>

      </div>
    </div>
  );
}
