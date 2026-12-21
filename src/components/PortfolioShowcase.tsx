import React, { useState, useEffect, useRef } from "react";
import { collection, onSnapshot, doc, setDoc, deleteDoc, getDocs } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import { PORTFOLIO_PROJECTS } from "../data";
import { PortfolioProject } from "../types";
import { 
  Eye, 
  Clock, 
  Wrench, 
  ArrowRight, 
  Tag, 
  Sparkles, 
  Layers, 
  X,
  Plus,
  Trash2,
  Sliders,
  RotateCcw,
  Video,
  ExternalLink,
  Lock,
  Unlock,
  ShieldAlert,
  Key,
  FileText,
  Upload,
  Image as ImageIcon,
  Film,
  AlertTriangle,
  Download
} from "lucide-react";

// IndexedDB helper for persistent local video file storage with zero size limits
const initVideoDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("LocalVideoCacheDB", 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("videos")) {
        db.createObjectStore("videos");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const saveVideoToDB = async (id: string, fileOrBase64: Blob | string): Promise<void> => {
  try {
    const db = await initVideoDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("videos", "readwrite");
      const store = tx.objectStore("videos");
      const request = store.put(fileOrBase64, id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("IndexedDB save failed:", err);
  }
};

const getVideoFromDB = async (id: string): Promise<Blob | string | null> => {
  try {
    const db = await initVideoDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("videos", "readonly");
      const store = tx.objectStore("videos");
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("IndexedDB retrieve failed:", err);
    return null;
  }
};

const deleteVideoFromDB = async (id: string): Promise<void> => {
  try {
    const db = await initVideoDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("videos", "readwrite");
      const store = tx.objectStore("videos");
      const request = store.delete(id);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error("IndexedDB delete failed:", err);
  }
};

const isPdfLink = (url: string) => {
  if (!url) return false;
  const cleanUrl = url.toLowerCase().trim();
  return (
    cleanUrl.endsWith(".pdf") || 
    cleanUrl.includes(".pdf?") || 
    cleanUrl.includes("/pdf") ||
    cleanUrl.includes("drive.google.com") ||
    cleanUrl.includes("docs.google.com") ||
    cleanUrl.includes("dropbox.com") ||
    cleanUrl.includes("/document/") ||
    cleanUrl.startsWith("data:application/pdf")
  );
};

const getEmbedInfo = (urlStr: string) => {
  if (!urlStr) return null;
  let url = urlStr.trim();
  
  if (url.startsWith("/") && !url.startsWith("//")) {
    return {
      type: "video",
      url: url,
    };
  }
  
  if (url === "local-video-cache" || url === "[No external URL link provided]") {
    return null;
  }

  if (url.startsWith("blob:") || url.startsWith("data:video/")) {
    return {
      type: "video",
      url: url,
    };
  }

  if (!url.startsWith("http://") && !url.startsWith("https://")) {
    if (url.includes(".") && (url.includes("/") || url.includes("?"))) {
      url = "https://" + url;
    } else {
      return null;
    }
  }

  try {
    const lowerUrl = url.toLowerCase();

    // 1. YouTube (including nocookie, mobile, shorts, etc.)
    if (lowerUrl.includes("youtube.com") || lowerUrl.includes("youtu.be") || lowerUrl.includes("youtube-nocookie.com")) {
      let videoId = "";
      if (url.includes("youtu.be/")) {
        const parts = url.split("youtu.be/");
        videoId = parts[parts.length - 1]?.split(/[?#&]/)[0];
      } else if (url.includes("/shorts/")) {
        const parts = url.split("/shorts/");
        videoId = parts[parts.length - 1]?.split(/[?#&]/)[0];
      } else if (url.includes("/live/")) {
        const parts = url.split("/live/");
        videoId = parts[parts.length - 1]?.split(/[?#&]/)[0];
      } else if (url.includes("/embed/")) {
        const parts = url.split("/embed/");
        videoId = parts[parts.length - 1]?.split(/[?#&]/)[0];
      } else if (url.includes("v=")) {
        const parts = url.split("v=");
        videoId = parts[parts.length - 1]?.split(/[?#&]/)[0];
      } else if (url.includes("vi=")) {
        const parts = url.split("vi=");
        videoId = parts[parts.length - 1]?.split(/[?#&]/)[0];
      }
      if (videoId) {
        return {
          type: "iframe",
          url: `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=0`,
        };
      }
    }

    // 2. Vimeo
    if (lowerUrl.includes("vimeo.com")) {
      let videoId = "";
      if (url.includes("/video/")) {
        videoId = url.split("/video/")[1]?.split(/[?#&]/)[0];
      } else {
        const parts = url.split("vimeo.com/");
        const lastPart = parts[parts.length - 1];
        videoId = lastPart?.split(/[?#&]/)[0];
      }
      if (videoId && /^\d+$/.test(videoId)) {
        return {
          type: "iframe",
          url: `https://player.vimeo.com/video/${videoId}?autoplay=1`,
        };
      }
    }

    // 3. Google Drive / Docs / Video Sheets
    if (lowerUrl.includes("drive.google.com") || lowerUrl.includes("docs.google.com")) {
      let fileId = "";
      if (url.includes("/file/d/")) {
        const parts = url.split("/file/d/");
        fileId = parts[parts.length - 1]?.split("/")[0]?.split(/[?#&]/)[0];
      } else if (url.includes("id=")) {
        const parts = url.split("id=");
        fileId = parts[parts.length - 1]?.split(/[?#&]/)[0];
      }
      if (fileId) {
        return {
          type: "iframe",
          url: `https://drive.google.com/file/d/${fileId}/preview`,
        };
      }
    }

    // 4. Dropbox (Convert standard share link to direct video stream)
    if (lowerUrl.includes("dropbox.com")) {
      let directUrl = url;
      if (directUrl.includes("www.dropbox.com")) {
        directUrl = directUrl.replace("www.dropbox.com", "dl.dropboxusercontent.com");
      }
      if (directUrl.includes("dl=0")) {
        directUrl = directUrl.replace("dl=0", "raw=1");
      } else if (!directUrl.includes("raw=1") && !directUrl.includes("dl=1")) {
        directUrl += (directUrl.includes("?") ? "&" : "?") + "raw=1";
      }
      return {
        type: "video",
        url: directUrl,
      };
    }

    // 5. Loom (very popular quick video feedback host)
    if (lowerUrl.includes("loom.com")) {
      let videoId = "";
      if (url.includes("/share/")) {
        videoId = url.split("/share/")[1]?.split(/[?#&]/)[0];
      } else if (url.includes("/embed/")) {
        videoId = url.split("/embed/")[1]?.split(/[?#&]/)[0];
      }
      if (videoId) {
        return {
          type: "iframe",
          url: `https://www.loom.com/embed/${videoId}?autoplay=1`,
        };
      }
    }

    // 6. Direct Video Files (.mp4, .mov, .webm, .ogg, .m4v, .qt)
    if (/\.(mp4|mov|webm|ogg|m4v|qt)($|\?)/i.test(url) || lowerUrl.includes(".mp4") || lowerUrl.includes(".mov") || lowerUrl.includes(".webm")) {
      return {
        type: "video",
        url: url,
      };
    }

    // 7. General Web Link
    return {
      type: "link-only",
      url: url,
    };
  } catch (e) {
    console.error("Error parsing video link", e);
    return null;
  }
};

export function PortfolioShowcase({ onSwitchToContact }: { onSwitchToContact?: () => void }) {
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [selectedProject, setSelectedProject] = useState<PortfolioProject | null>(null);
  const [cardVideoErrors, setCardVideoErrors] = useState<Record<string, boolean>>({});
  const [videoPlayError, setVideoPlayError] = useState<string | null>(null);
  const [isIframePlaying, setIsIframePlaying] = useState<boolean>(false);
  const [showManager, setShowManager] = useState<boolean>(false);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [managerNotice, setManagerNotice] = useState<{ message: string; type: "success" | "warning" | "error" } | null>(null);
  const [modalNotice, setModalNotice] = useState<{ message: string; type: "success" | "warning" | "error" } | null>(null);
  const [modalQuickUrl, setModalQuickUrl] = useState<string>("");
  const [retentionDraft, setRetentionDraft] = useState<string>("");

  useEffect(() => {
    setVideoPlayError(null);
    setIsIframePlaying(false);
    setModalNotice(null);
    setModalQuickUrl("");
  }, [selectedProject?.id]);

  useEffect(() => {
    setRetentionDraft(selectedProject?.retention || "+85%");
  }, [selectedProject?.id, selectedProject?.retention]);

  useEffect(() => {
    if (!managerNotice) return;
    const timer = setTimeout(() => setManagerNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [managerNotice]);

  useEffect(() => {
    if (!modalNotice) return;
    const timer = setTimeout(() => setModalNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [modalNotice]);

  // SHA-256 digest of creator passcode ('ankitx4169') - encrypted hash check
  const PASSCODE_SHA256 = "d7a9567056f7c48aebc25d084e259354734e2253e3830cb1f0e6f6a2ba708889";

  const verifyPasscodeHash = async (inputPasscode: string): Promise<boolean> => {
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(inputPasscode.trim().toLowerCase());
      const hashBuffer = await crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
      return hashHex === PASSCODE_SHA256;
    } catch (err) {
      console.error("Cryptographic verification error:", err);
      return false;
    }
  };

  // Check device-specific session storage (isolated to current device session tab)
  const isDeviceSessionAuthorized = () => {
    try {
      return !!sessionStorage.getItem("ankit_device_session_token");
    } catch {
      return false;
    }
  };

  // Private owner authorization state (persists until manually locked)
  const [isAuthorized, setIsAuthorized] = useState<boolean>(isDeviceSessionAuthorized);
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [passcode, setPasscode] = useState<string>("");
  const [authError, setAuthError] = useState<string>("");
  const [inquiries, setInquiries] = useState<any[]>([]);

  // Keep authorization state in sync if unlocked/locked elsewhere in the app
  useEffect(() => {
    const syncAuth = () => {
      setIsAuthorized(isDeviceSessionAuthorized());
    };
    window.addEventListener("ankit-auth-changed", syncAuth);
    window.addEventListener("storage", syncAuth);
    return () => {
      window.removeEventListener("ankit-auth-changed", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  // Allow closing open modals via Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showAuthModal) {
          setShowAuthModal(false);
          setAuthError("");
          setPasscode("");
        } else if (selectedProject) {
          setSelectedProject(null);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showAuthModal, selectedProject]);

  // Prevent background page scrolling while the modal is open
  useEffect(() => {
    if (!selectedProject && !showAuthModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedProject, showAuthModal]);

  // Monitor client inquiries in real-time when creator is authorized
  useEffect(() => {
    if (!isAuthorized) return;
    const inquiriesCollectionRef = collection(db, "inquiries");
    const unsubscribe = onSnapshot(inquiriesCollectionRef, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((d) => {
        list.push({ ...d.data(), id: d.id });
      });
      // Sort newer inquiries first
      list.sort((a, b) => {
        const tA = a.timestamp || "";
        const tB = b.timestamp || "";
        return tA > tB ? -1 : tA < tB ? 1 : 0;
      });
      setInquiries(list);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, "inquiries");
    });
    return () => unsubscribe();
  }, [isAuthorized]);

  const handleDeleteInquiry = async (inquiryId: string) => {
    try {
      await deleteDoc(doc(db, "inquiries", inquiryId));
    } catch (err) {
      console.error("Error deleting inquiry:", err);
      setManagerNotice({ message: "Failed to delete inquiry.", type: "error" });
    }
  };

  // Load custom projects in real-time from Cloud Firestore
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const projectsCollectionRef = collection(db, "projects");

    // Live Snapshot Listener for projects collection (only real user videos)
    const unsubscribe = onSnapshot(projectsCollectionRef, async (snapshot) => {
      try {
        if (snapshot.empty) {
          setProjects([]);
          setLoading(false);
        } else {
          const list: PortfolioProject[] = [];
          snapshot.forEach((d) => {
            const data = d.data();
            list.push({
              ...data,
              id: d.id // Guarantee we use the actual Firestore document ID
            } as PortfolioProject);
          });
          
          // Filter out dummy pre-seeded projects so that only real user videos show up
          const realProjects = list.filter(
            (p) => !["video-proj-1", "video-proj-2"].includes(p.id)
          );

          // Stable sort (newer first)
          realProjects.sort((a, b) => (a.id > b.id ? -1 : a.id < b.id ? 1 : 0));
          setProjects(realProjects);
          setLoading(false);
        }
      } catch (err) {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, "projects");
      }
    }, (err) => {
      setLoading(false);
      handleFirestoreError(err, OperationType.LIST, "projects");
    });

    return () => unsubscribe();
  }, []);

  // Frame-synchronize active selected project so changes elsewhere appear instantly
  useEffect(() => {
    if (selectedProject) {
      const liveProject = projects.find(p => p.id === selectedProject.id);
      if (liveProject) {
        if (JSON.stringify(liveProject) !== JSON.stringify(selectedProject)) {
          setSelectedProject(liveProject);
        }
      } else {
        setSelectedProject(null);
      }
    }
  }, [projects, selectedProject]);

  // Local video state & cache load hook
  const [tempVideoFile, setTempVideoFile] = useState<File | null>(null);
  const [localVideoUrls, setLocalVideoUrls] = useState<Record<string, string>>({});
  const activeBlobUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    let cancelled = false;

    const loadLocalVideos = async () => {
      const urls: Record<string, string> = {};
      const newBlobUrls: string[] = [];

      for (const proj of projects) {
        if (!proj.embedHint || proj.embedHint.startsWith("local-") || proj.embedHint === "[No external URL link provided]") {
          const cached = await getVideoFromDB(proj.id);
          if (cached) {
            if (cached instanceof Blob) {
              const objUrl = URL.createObjectURL(cached);
              urls[proj.id] = objUrl;
              newBlobUrls.push(objUrl);
            } else if (typeof cached === "string" && (cached.startsWith("data:") || cached.startsWith("blob:"))) {
              urls[proj.id] = cached;
            }
          }
        }
      }

      if (cancelled) {
        newBlobUrls.forEach((u) => URL.revokeObjectURL(u));
        return;
      }

      activeBlobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      activeBlobUrlsRef.current = newBlobUrls;
      setLocalVideoUrls(urls);
    };

    if (projects.length > 0) {
      loadLocalVideos();
    } else {
      activeBlobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      activeBlobUrlsRef.current = [];
      setLocalVideoUrls({});
    }

    return () => {
      cancelled = true;
    };
  }, [projects]);

  // Revoke any active blob URLs only when component unmounts
  useEffect(() => {
    return () => {
      activeBlobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      activeBlobUrlsRef.current = [];
    };
  }, []);

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > 150 * 1024 * 1024) {
      setManagerNotice({ message: "This video is quite large (over 150MB). It may take a moment to load and play.", type: "warning" });
    }
    setTempVideoFile(file);
  };

  // New project form state
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<"Cinematic" | "Reels/Shorts" | "YouTube">("Cinematic");
  const [newViews, setNewViews] = useState("10K");
  const [newDuration, setNewDuration] = useState("2:30");
  const [newTools, setNewTools] = useState("Premiere Pro, After Effects");
  const [newThumbnail, setNewThumbnail] = useState("");
  const [newEmbedHint, setNewEmbedHint] = useState("");
  const [newHighlights, setNewHighlights] = useState("S-Curve Ramps, Cinematic Grade");
  const [newRetention, setNewRetention] = useState("+85%");

  const handleAddProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setManagerNotice({ message: "Project Title is required! Please enter a title for your video project.", type: "error" });
      return;
    }

    const customId = `custom-proj-${Date.now()}`;
    let finalEmbedHint = newEmbedHint.trim();

    if (tempVideoFile) {
      setIsVideoUploading(true);
      try {
        // Serverless platforms (e.g., Vercel) limit JSON body payloads to 4.5MB (~3.2MB raw binary).
        // Skip /api/upload for larger files and use local IndexedDB cache directly unless small enough.
        if (tempVideoFile.size <= 3.2 * 1024 * 1024) {
          const fileData = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (event) => {
              if (event.target?.result) {
                resolve(event.target.result as string);
              } else {
                reject(new Error("Failed to read file"));
              }
            };
            reader.onerror = (err) => reject(err);
            reader.readAsDataURL(tempVideoFile);
          });

          const uploadRes = await fetch("/api/upload", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              fileName: tempVideoFile.name,
              fileData
            })
          });

          if (!uploadRes.ok) {
            throw new Error(`Server upload failed (${uploadRes.status})`);
          }

          const data = await uploadRes.json();
          if (data && data.url) {
            const isOversizedDataUrl = typeof data.url === "string" && data.url.startsWith("data:") && data.url.length > 750000;
            finalEmbedHint = isOversizedDataUrl ? "local-video-cache" : data.url;
          }
        } else {
          finalEmbedHint = "local-video-cache";
        }
      } catch (err) {
        console.error("Failed to upload video to server:", err);
        finalEmbedHint = finalEmbedHint || "local-video-cache";
        setManagerNotice({ message: "Video saved to local device cache. For public streaming on all devices, attach a YouTube, Vimeo, or Google Drive link.", type: "warning" });
      } finally {
        setIsVideoUploading(false);
      }
    }

    const added: PortfolioProject = {
      id: customId,
      title: newTitle.trim(),
      category: newCategory,
      views: newViews.trim() || "1K",
      duration: newDuration.trim() || "1:00",
      tools: newTools.split(",").map(t => t.trim()).filter(Boolean),
      thumbnail: newThumbnail.trim() || "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=600&q=80&fit=crop",
      embedHint: finalEmbedHint || (tempVideoFile ? "local-video-cache" : "[No external URL link provided]"),
      highlights: newHighlights.split(",").map(h => h.trim()).filter(Boolean),
      retention: newRetention.trim() || "+85% (Average)"
    };

    try {
      if (tempVideoFile) {
        await saveVideoToDB(customId, tempVideoFile);
      }

      await setDoc(doc(db, "projects", customId), {
        ...added,
        updatedAt: new Date().toISOString()
      });

      // Reset fields
      setNewTitle("");
      setNewThumbnail("");
      setNewEmbedHint("");
      setNewViews("10K");
      setNewDuration("2:30");
      setNewTools("Premiere Pro, After Effects");
      setNewHighlights("S-Curve Ramps, Cinematic Grade");
      setNewRetention("+85%");
      setTempVideoFile(null);
      setManagerNotice({ message: "Video project published to portfolio!", type: "success" });
    } catch (err) {
      if (tempVideoFile) {
        await deleteVideoFromDB(customId);
      }
      console.error("Failed publishing project to Firestore:", err);
      setManagerNotice({ message: "Could not publish project. Check your connection or reduce thumbnail size.", type: "error" });
    }
  };

  const compressImage = (file: File, maxWidth = 960, maxHeight = 720, quality = 0.72): Promise<string> => {
    return new Promise((resolve, reject) => {
      // If it's a PDF, we don't resize it via canvas, just read as plain base64
      if (file.type === "application/pdf") {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.onerror = (e) => reject(e);
        reader.readAsDataURL(file);
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let width = img.width;
          let height = img.height;

          // Downscale proportionally if larger than maximum bounds
          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(e.target?.result as string);
            return;
          }

          // Render image onto canvas
          ctx.drawImage(img, 0, 0, width, height);
          
          // Compress as JPEG format with configured web quality parameters
          const compressedBase64 = canvas.toDataURL("image/jpeg", quality);
          resolve(compressedBase64);
        };
        img.onerror = () => {
          resolve(e.target?.result as string); // Fallback to raw base64 on error
        };
        img.src = e.target?.result as string;
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const [isPhotoCompressing, setIsPhotoCompressing] = useState(false);
  const [isVideoUploading, setIsVideoUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    // Check pre-compression file size limit (PDFs are stored raw in Firestore, max ~650KB)
    if (file.type === "application/pdf" && file.size > 650 * 1024) {
      setManagerNotice({ message: "This PDF is too large for Firestore (over 650KB). Please export a smaller PDF or upload a JPG/PNG image.", type: "error" });
      return;
    }

    if (file.size > 12 * 1024 * 1024) {
      setManagerNotice({ message: "This photo file is too large (over 12MB). Please select an image under 12MB.", type: "error" });
      return;
    }

    setIsPhotoCompressing(true);
    try {
      const compressedData = await compressImage(file);
      setNewThumbnail(compressedData);
    } catch (err) {
      console.error("Client-side image compression failed:", err);
      // Automatic fallback to standard reader
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setNewThumbnail(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    } finally {
      setIsPhotoCompressing(false);
    }
  };

  const handleDeleteProject = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await deleteDoc(doc(db, "projects", id));
      await deleteVideoFromDB(id);
      if (selectedProject && selectedProject.id === id) {
        setSelectedProject(null);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `projects/${id}`);
    }
  };

  const executeResetToDefault = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "projects"));
      for (const docSnapshot of querySnapshot.docs) {
        await deleteDoc(doc(db, "projects", docSnapshot.id));
        await deleteVideoFromDB(docSnapshot.id);
      }
      for (const item of PORTFOLIO_PROJECTS) {
        await setDoc(doc(db, "projects", item.id), {
          ...item,
          updatedAt: new Date().toISOString()
        });
      }
      setSelectedProject(null);
      setTempVideoFile(null);
      setManagerNotice({ message: "Portfolio reset to default projects.", type: "success" });
    } catch (err) {
      console.error("Error resetting portfolio:", err);
      setManagerNotice({ message: "Failed to reset portfolio defaults.", type: "error" });
    }
  };

  const handleLockPanel = () => {
    setIsAuthorized(false);
    setShowManager(false);
    setShowResetConfirm(false);
    try {
      sessionStorage.removeItem("ankit_device_session_token");
      localStorage.removeItem("ankit_portfolio_authorized");
      window.dispatchEvent(new Event("ankit-auth-changed"));
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleClick = () => {
    if (isAuthorized) {
      setShowManager((prev) => !prev);
    } else {
      setShowAuthModal(true);
    }
  };

  const handleVerifyPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) return;

    const isValid = await verifyPasscodeHash(passcode);
    if (isValid) {
      // Store device session token in sessionStorage (persists until manually locked)
      const sessionToken = "session_device_" + Math.random().toString(36).substring(2, 15) + "_" + Date.now();
      try {
        sessionStorage.setItem("ankit_device_session_token", sessionToken);
        window.dispatchEvent(new Event("ankit-auth-changed"));
      } catch (err) {
        console.error(err);
      }
      setIsAuthorized(true);
      setAuthError("");
      setPasscode("");
      setShowAuthModal(false);
      setShowManager(true);
    } else {
      setAuthError("🔒 Access Denied: SHA-256 Encrypted Verification Failed.");
      setPasscode("");
    }
  };



  const filterCategories = ["All", "Cinematic", "Reels/Shorts", "YouTube"];

  const filteredProjects = activeCategory === "All" 
    ? projects 
    : projects.filter(p => p.category === activeCategory);

  return (
    <div className="space-y-6" id="portfolio-showcase-container">
      
      {/* MANAGE VIDEOS COLLAPSIBLE BAR BUTTON & SYNC STATUS */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 px-1">
        <div className="self-start flex items-center gap-2 text-[10px] font-mono text-slate-300 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-slate-800">
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
          </span>
          <span>Real-Time Cloud Synced</span>
        </div>
        <button
          id="toggle-video-manager-btn"
          type="button"
          onClick={handleToggleClick}
          aria-label={isAuthorized ? (showManager ? "Hide Customizer Panel" : "Open Customizer Panel") : "Secret Customizer Trigger"}
          className={
            isAuthorized
              ? "px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono font-semibold flex items-center gap-1.5 transition cursor-pointer shadow-sm shadow-emerald-500/10"
              : "w-8 h-8 rounded-xl opacity-0 bg-transparent border border-transparent text-transparent cursor-pointer select-none outline-none focus:outline-none transition-none"
          }
          title={isAuthorized ? (showManager ? "Hide panel (remains unlocked)" : "Open customizer panel") : undefined}
        >
          {isAuthorized ? (
            <>
              <Unlock size={12} className="text-emerald-400" />
              <span>{showManager ? "Locker Open • Hide" : "Locker Open • Open"}</span>
            </>
          ) : (
            <span className="sr-only">Open Customizer</span>
          )}
        </button>
      </div>

      {/* EXPANDABLE VIDEO PROJECTS MANAGER */}
      {showManager && (
        <div className="bg-slate-950 p-5 rounded-2xl border border-sky-500/20 space-y-6 text-left animate-fade-in animate-duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800">
            <div>
              <h4 className="font-display font-extrabold text-sm text-white flex items-center gap-1.5 uppercase tracking-wide">
                <Video size={14} className="text-sky-400" />
                Live Video Customizer Panel
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                <span>Add your own cinematic edits, short clips, or YouTube portfolios to display instantly.</span>
                <span className="text-emerald-400 font-medium inline-flex items-center gap-1 bg-emerald-500/10 px-1.5 py-0.5 rounded text-[10px]">
                  🔓 Unlocked (Stays open until locked)
                </span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                id="lock-panel-btn"
                type="button"
                onClick={handleLockPanel}
                className="text-[10px] font-mono bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                title="Lock tools to hide locker button"
              >
                <Lock size={10} />
                Lock Customizer
              </button>
              
              {showResetConfirm ? (
                <div className="flex items-center gap-2 bg-rose-950/40 border border-rose-900/50 px-2 py-1.5 rounded-lg text-[10px] font-mono text-rose-300">
                  <span>Restore defaults?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowResetConfirm(false);
                      executeResetToDefault();
                    }}
                    className="text-white bg-rose-600 hover:bg-rose-500 px-1.5 py-0.5 rounded cursor-pointer text-[9px]"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowResetConfirm(false)}
                    className="text-slate-400 hover:text-white px-1.5 py-0.5 cursor-pointer text-[9px]"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  id="reset-portfolios-btn"
                  type="button"
                  onClick={() => setShowResetConfirm(true)}
                  className="text-[10px] font-mono text-slate-500 hover:text-rose-400 flex items-center gap-1 hover:underline bg-slate-900/50 px-3 py-1.5 rounded-lg border border-slate-800 cursor-pointer"
                  title="Reset items to initial portfolio state"
                >
                  <RotateCcw size={10} />
                  Reset Defaults
                </button>
              )}
            </div>
          </div>

          {managerNotice && (
            <div className={`px-3 py-2 rounded-xl border text-xs font-mono flex items-center justify-between ${
              managerNotice.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                : managerNotice.type === "warning"
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-300"
            }`}>
              <span>{managerNotice.message}</span>
              <button type="button" onClick={() => setManagerNotice(null)} className="text-slate-400 hover:text-white ml-2 cursor-pointer">
                <X size={12} />
              </button>
            </div>
          )}

          <form onSubmit={handleAddProject} className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-4 space-y-2">
              <div>
                <label className="text-[10px] text-slate-400 font-mono block mb-1">Video Project Title:</label>
                <input 
                  type="text"
                  required
                  placeholder="e.g. Hiking Sunset B-Roll" 
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] text-slate-400 font-mono block mb-1">Thumb Image Link or File Upload:</label>
                <input 
                  type="text"
                  readOnly={newThumbnail.startsWith("data:")}
                  placeholder="Paste thumbnail URL or select local file below" 
                  value={newThumbnail.startsWith("data:") ? (newThumbnail.includes("application/pdf") ? "📄 PDF File Loaded" : "🖼️ Image File Loaded") : newThumbnail}
                  onChange={(e) => {
                    if (!newThumbnail.startsWith("data:")) {
                      setNewThumbnail(e.target.value);
                    }
                  }}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 truncate"
                />
                
                {/* Drag-and-drop / Click to select local devices standard upload */}
                <div className="bg-slate-900/80 hover:bg-slate-900 border border-dashed border-slate-800 hover:border-sky-500/40 p-2.5 rounded-xl transition flex flex-col items-center justify-center text-center space-y-1 relative group cursor-pointer">
                  {isPhotoCompressing ? (
                    <>
                      <div className="w-4 h-4 rounded-full border-2 border-sky-400 border-t-transparent animate-spin mb-0.5" />
                      <span className="text-[9px] text-sky-400 font-mono font-medium block animate-pulse">Optimizing Image Quality...</span>
                      <span className="text-[7.5px] text-slate-500 block">Compressing canvas to fit Firestore limits</span>
                    </>
                  ) : (
                    <>
                      <Upload size={13} className="text-sky-400 group-hover:scale-110 transition-transform" />
                      <span className="text-[9px] text-slate-300 font-mono font-medium block">Browse Local Device</span>
                      <span className="text-[7.5px] text-slate-500 block">Select PDF screenshot or PNG/JPG (Up to 12MB, Auto-Optimized)</span>
                    </>
                  )}
                  <input 
                    type="file" 
                    accept=".pdf,image/*"
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={isPhotoCompressing}
                  />
                </div>

                {newThumbnail && (
                  <div className="bg-slate-900/65 px-2.5 py-1.5 rounded-lg border border-slate-800 flex items-center justify-between text-[9px] text-slate-400 select-none">
                    <span className="truncate max-w-[170px] font-mono text-slate-300">
                      {newThumbnail.startsWith("data:") 
                        ? (newThumbnail.includes("application/pdf") ? "📂 PDF Attachment Loaded" : "🖼️ Local Picture Loaded")
                        : "🔗 Custom Web URL"
                      }
                    </span>
                    <button 
                      type="button" 
                      onClick={() => setNewThumbnail("")} 
                      className="text-rose-400 hover:text-rose-300 font-bold uppercase text-[8px] font-mono tracking-wider ml-1"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="text-[10px] text-slate-400 font-mono block mb-1">
                  Custom Link / Video URL <span className="text-[9px] text-slate-500 font-normal">(Optional)</span>:
                </label>
                <input 
                  type="text"
                  placeholder="e.g. youtube.com/watch?v=... (leave blank to upload direct video)" 
                  value={newEmbedHint}
                  onChange={(e) => setNewEmbedHint(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-mono block mb-1">
                  Or Upload Direct Video File:
                </label>
                
                {/* Drag-and-drop / Click to select local device video standard upload */}
                <div className="bg-slate-900/80 hover:bg-slate-900 border border-dashed border-slate-800 hover:border-sky-500/40 p-2.5 rounded-xl transition flex flex-col items-center justify-center text-center space-y-1 relative group cursor-pointer">
                  <Film size={13} className="text-sky-400 group-hover:scale-110 transition-transform" />
                  <span className="text-[9px] text-slate-300 font-mono font-medium block">
                    {tempVideoFile ? "📹 Change Video File" : "📹 Select Video File"}
                  </span>
                  <span className="text-[7.5px] text-slate-500 block">
                    {tempVideoFile ? `${tempVideoFile.name} (${(tempVideoFile.size / (1024 * 1024)).toFixed(1)} MB)` : "Supports .mp4, .mov, .webm, .ogg files"}
                  </span>
                  <input 
                    type="file" 
                    accept="video/mp4,video/quicktime,video/webm,video/ogg"
                    onChange={handleVideoFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>

                {tempVideoFile && (
                  <div className="bg-emerald-950/20 px-2 py-1 rounded-lg border border-emerald-500/25 flex items-center justify-between text-[9px] text-slate-300 select-none">
                    <span className="truncate max-w-[170px] font-mono text-emerald-400">
                      📂 {tempVideoFile.name}
                    </span>
                    <button 
                      type="button" 
                      onClick={() => setTempVideoFile(null)} 
                      className="text-rose-400 hover:text-rose-300 font-bold uppercase text-[8px] font-mono tracking-wider ml-1"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-4 space-y-2">
              <div>
                <label className="text-[10px] text-slate-400 font-mono block mb-1">Category Format:</label>
                <select 
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as any)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-300 focus:outline-none focus:border-sky-500"
                >
                  <option value="Cinematic">🎬 Cinematic Edits</option>
                  <option value="Reels/Shorts">⚡ Reels/Shorts</option>
                  <option value="YouTube">📺 YouTube Layouts</option>
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-slate-400 font-mono block mb-1">Views:</label>
                  <input 
                    type="text"
                    value={newViews}
                    onChange={(e) => setNewViews(e.target.value)}
                    placeholder="e.g. 50K+, 12.4K"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-300 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-mono block mb-1">Duration:</label>
                  <input 
                    type="text"
                    value={newDuration}
                    onChange={(e) => setNewDuration(e.target.value)}
                    placeholder="e.g. 1:45"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-300 focus:outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-mono block mb-1">Retention Boost:</label>
                  <input 
                    type="text"
                    value={newRetention}
                    onChange={(e) => setNewRetention(e.target.value)}
                    placeholder="e.g. +85%"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-300 focus:outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 font-mono block mb-1">Editing Keyhighlights (Comma Separated):</label>
                <input 
                  type="text"
                  placeholder="Whip Pan Transition, Color Space, Loud Sound Sync" 
                  value={newHighlights}
                  onChange={(e) => setNewHighlights(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="md:col-span-4 space-y-3 flex flex-col justify-between">
              <div>
                <label className="text-[10px] text-slate-400 font-mono block mb-1">Softwares / Tools (Comma Separated):</label>
                <input 
                  type="text"
                  placeholder="DaVinci Resolve, Twixtor, Premiere Pro" 
                  value={newTools}
                  onChange={(e) => setNewTools(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-xs text-slate-300 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                />
              </div>

              <button
                type="submit"
                id="add-custom-video-btn"
                disabled={isVideoUploading || isPhotoCompressing}
                className="w-full bg-sky-400 hover:bg-sky-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-display font-semibold py-2.5 rounded-lg text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
              >
                {isVideoUploading ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-slate-500 border-t-white rounded-full animate-spin"></span>
                    <span>Uploading Video... (वीडियो अपलोड हो रहा है)</span>
                  </>
                ) : (
                  <>
                    <Plus size={14} />
                    <span>Publish Video Project</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* QUICK LIST & QUICK DELETE */}
          <div className="space-y-2 mt-4 pt-4 border-t border-slate-800">
            <span className="text-[10px] font-mono text-slate-500">CURRENT DISPLAY LISTING ({projects.length}) :</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[140px] overflow-y-auto pr-1">
              {projects.map((proj) => (
                <div key={proj.id} className="flex justify-between items-center bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                  <div className="truncate pr-2">
                    <span className="text-white text-xs font-semibold block truncate">{proj.title}</span>
                    <span className="text-[9px] text-slate-500 uppercase font-mono">{proj.category}</span>
                  </div>
                  <button 
                    onClick={(e) => handleDeleteProject(proj.id, e)}
                    className="p-1 px-2 rounded-md bg-rose-500/10 text-rose-400 hover:bg-rose-500 hover:text-white transition"
                    title="Delete item"
                    type="button"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* CLIENT BRIEF INQUIRIES */}
          <div className="space-y-3 mt-5 pt-4 border-t border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <span className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider">Inbox: Client Brief Inquiries ({inquiries.length})</span>
              <span className="text-[9px] text-slate-500 font-sans">Synced in Real-time from Cloud Firestore</span>
            </div>

            {inquiries.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 text-center">
                <p className="text-[11px] text-slate-500 font-sans">No client inquiries received in active database yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 max-h-[300px] overflow-y-auto pr-1">
                {inquiries.map((inq) => (
                  <div key={inq.id} className="bg-slate-900 border border-slate-800/80 rounded-xl p-3.5 space-y-2 relative group hover:border-emerald-500/10 transition-colors">
                    <button 
                      onClick={() => handleDeleteInquiry(inq.id)}
                      className="absolute top-2 right-2 p-1 rounded bg-rose-500/10 text-rose-400 hover:bg-rose-500 hover:text-white transition duration-150 cursor-pointer"
                      title="Mark as completed/Delete"
                      type="button"
                    >
                      <Trash2 size={11} />
                    </button>
                    
                    <div className="space-y-1 pr-6 text-left">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-white capitalize">{inq.senderName}</span>
                        <span className="text-[10px] text-slate-400 font-mono">({inq.senderEmail})</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[9.5px] font-mono">
                        <span className="text-sky-400 bg-sky-500/5 px-1.5 py-0.5 rounded border border-sky-500/15">{inq.projectType}</span>
                        <span className="text-emerald-400 bg-emerald-500/5 px-1.5 py-0.5 rounded border border-emerald-500/15">{inq.budget}</span>
                        {inq.instagram && <span className="text-purple-400 bg-purple-500/5 px-1.5 py-0.5 rounded border border-purple-500/15">IG: {inq.instagram}</span>}
                        {inq.youtube && <span className="text-rose-400 bg-rose-500/5 px-1.5 py-0.5 rounded border border-rose-500/15">YT: {inq.youtube}</span>}
                      </div>
                    </div>

                    <div className="bg-slate-950/80 p-2.5 rounded-lg border border-slate-900 text-slate-300 text-xs font-sans leading-relaxed text-left">
                      <span className="text-[9px] text-slate-500 font-mono block mb-1">PROJECT DETAILS BRIEF:</span>
                      "{inq.brief}"
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FILTER BUTTONS */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {filterCategories.map((cat) => (
          <button
            key={cat}
            id={`filter-btn-${cat.toLowerCase().replace('/', '-')}`}
            onClick={() => setActiveCategory(cat)}
            className={`text-xs px-4 py-2 rounded-full transition-all duration-300 font-display font-medium tracking-wide flex items-center gap-1.5 ${
              activeCategory === cat 
                ? "bg-sky-400 text-slate-950 font-semibold shadow-lg shadow-sky-400/20" 
                : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
            }`}
          >
            {cat === "All" && "✨ All Projects"}
            {cat === "Cinematic" && "🎬 Cinematic Edits"}
            {cat === "Reels/Shorts" && "⚡ Reels & Shorts"}
            {cat === "YouTube" && "📺 YouTube Layouts"}
          </button>
        ))}
      </div>

      {/* PORTFOLIO GRID */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden animate-pulse">
              <div className="aspect-video bg-slate-900" />
              <div className="p-4 space-y-3">
                <div className="h-3 w-20 bg-slate-800 rounded" />
                <div className="h-5 w-3/4 bg-slate-800 rounded" />
                <div className="h-8 w-full bg-slate-800/70 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="py-12 bg-slate-900/10 border border-dashed border-slate-800 rounded-3xl text-center text-slate-500 space-y-2">
          <p className="text-sm font-semibold">No active video projects in this category.</p>
          <p className="text-xs text-slate-600">No projects published in this category yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredProjects.map((project) => (
            <div 
              key={project.id}
              id={`project-card-${project.id}`}
              className="group flex flex-col justify-between bg-slate-900/40 border border-slate-800/80 rounded-2xl overflow-hidden hover:border-sky-500/30 transition-all duration-300 shadow-xl"
            >
              {/* Thumbnail banner */}
              {(() => {
                const cardLocalVideo = localVideoUrls[project.id];
                const cardVideoUrl = cardLocalVideo || project.thumbnail || project.embedHint;
                const cardEmbedInfo = getEmbedInfo(cardVideoUrl);
                const hasCardVideoError = cardVideoErrors[project.id];
                const isCardVideo = !hasCardVideoError && cardEmbedInfo && cardEmbedInfo.type === "video" && cardEmbedInfo.url;
                
                return (
                  <div 
                    onClick={() => setSelectedProject(project)}
                    className="relative aspect-video overflow-hidden bg-slate-950 cursor-pointer group/thumb"
                  >
                    {isCardVideo ? (
                      <video
                        src={cardEmbedInfo.url}
                        muted
                        loop
                        autoPlay
                        playsInline
                        onError={() => {
                          console.log("Card background preview failed to play, reverting to static image for project ID:", project.id);
                          setCardVideoErrors(prev => ({ ...prev, [project.id]: true }));
                        }}
                        className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-500 filter brightness-90 group-hover/thumb:brightness-100"
                      />
                    ) : isPdfLink(project.thumbnail) ? (
                      <div className="w-full h-full relative bg-slate-950">
                        {project.thumbnail.startsWith("data:application/pdf") ? (
                          <iframe 
                            src={`${project.thumbnail}#toolbar=0&navpanes=0&scrollbar=0`}
                            title={project.title}
                            className="absolute inset-0 w-full h-full border-0 pointer-events-none select-none overflow-hidden scale-102"
                          />
                        ) : (
                          <img 
                            referrerPolicy="no-referrer"
                            src="https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?w=600&q=80&fit=crop" 
                            alt={project.title}
                            onError={(e) => {
                              e.currentTarget.onerror = null;
                              e.currentTarget.src = "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=600&q=80&fit=crop";
                            }}
                            className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-500 filter brightness-90 group-hover/thumb:brightness-100"
                          />
                        )}
                        <div className="absolute inset-0 bg-slate-950/30 group-hover/thumb:bg-slate-950/15 transition-colors" />
                      </div>
                    ) : (
                      <img 
                        referrerPolicy="no-referrer"
                        src={project.thumbnail || "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=600&q=80&fit=crop"} 
                        alt={project.title}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=600&q=80&fit=crop";
                        }}
                        className="w-full h-full object-cover group-hover/thumb:scale-105 transition-transform duration-500 filter brightness-90 group-hover/thumb:brightness-100"
                      />
                    )}

                    {/* Animated Play Overlap Overlay */}
                    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/30 opacity-0 group-hover/thumb:opacity-100 transition-opacity duration-300">
                      <div className="p-3.5 bg-sky-400 text-slate-950 rounded-full shadow-lg shadow-sky-400/30 transform scale-75 group-hover/thumb:scale-100 transition-transform duration-300 flex items-center justify-center">
                        <Video size={18} fill="currentColor" />
                      </div>
                    </div>

                    <div className="absolute top-3 left-3 bg-slate-950/80 backdrop-blur-md px-2.5 py-1 rounded-full text-[10px] font-semibold text-sky-400 border border-sky-400/20 uppercase tracking-widest flex items-center gap-1">
                      <Tag size={10} />
                      {project.category}
                    </div>

                    {/* Floating delete button */}
                    {isAuthorized && (
                      <button
                        type="button"
                        id={`delete-project-btn-${project.id}`}
                        onClick={(e) => handleDeleteProject(project.id, e)}
                        className="absolute top-3 right-3 z-10 p-1.5 rounded-full bg-slate-950/90 hover:bg-rose-600 border border-slate-800 text-slate-400 hover:text-white transition shadow opacity-0 group-hover:opacity-100 focus:opacity-100"
                        title="Delete Video from Showcase"
                      >
                        <Trash2 size={11} />
                      </button>
                    )}

                    <div className="absolute bottom-3 right-3 bg-slate-950/80 backdrop-blur-md px-2.5 py-1 rounded-full text-[10px] font-mono text-slate-300 border border-slate-800/60 flex items-center gap-1">
                      <Eye size={10} className="text-sky-400" />
                      {project.views} views
                    </div>
                  </div>
                );
              })()}

              {/* Inner info */}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-1.5 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1">
                      <Clock size={9} />
                      {project.duration} MINS
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-base text-white tracking-tight group-hover:text-sky-400 transition-colors">
                    {project.title}
                  </h3>
                </div>

                {/* Editing Keyhighlights */}
                <div className="space-y-1 text-left">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">RETENTION FX SYSTEM</span>
                  <div className="flex flex-wrap gap-1">
                    {project.highlights.slice(0, 3).map((hl, i) => (
                      <span key={i} className="text-[10px] bg-slate-950 px-2 py-0.5 rounded text-sky-300 font-mono border border-slate-800">
                        ⚡ {hl}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Tool tags */}
                <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-slate-800">
                  {project.tools.slice(0, 3).map((tool, i) => (
                    <span key={i} className="text-[9px] bg-sky-500/5 text-slate-400 hover:text-sky-300 border border-white/5 hover:border-sky-500/20 px-2 py-0.5 rounded-full transition-colors flex items-center gap-1 font-mono">
                      <Wrench size={8} />
                      {tool}
                    </span>
                  ))}
                </div>

                {/* Trigger view btn */}
                <button
                  id={`btn-open-breakdown-${project.id}`}
                  onClick={() => setSelectedProject(project)}
                  className="w-full mt-2 text-xs text-sky-400 font-display font-medium bg-slate-950/80 hover:bg-sky-400 hover:text-slate-950 border border-sky-400/20 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5"
                >
                  <span>View Timeline Breakdown</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* COMPOSITION DETAIL MODAL/SLIDEOUT */}
      {selectedProject && (
        <div 
          onClick={() => setSelectedProject(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-md animate-fade-in"
          id="project-detail-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-detail-modal-title"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[88vh] bg-slate-900 border border-slate-700/80 rounded-3xl overflow-hidden shadow-2xl shadow-black/60 text-left flex flex-col animate-modal-pop"
          >
            {/* Pinned Header */}
            <div className="shrink-0 flex items-start justify-between gap-4 px-5 py-4 sm:px-7 sm:py-5 bg-slate-900/95 border-b border-slate-800">
              <div className="space-y-1.5 min-w-0">
                <span className="inline-flex items-center text-[10px] text-sky-400 font-mono uppercase tracking-widest bg-sky-500/10 border border-sky-500/20 px-2.5 py-0.5 rounded-full">
                  {selectedProject.category} Breakdown
                </span>
                <h2
                  id="project-detail-modal-title"
                  className="text-lg sm:text-2xl font-display font-bold text-white tracking-tight leading-snug"
                >
                  {selectedProject.title}
                </h2>
              </div>
              <button 
                id="close-modal-btn"
                type="button"
                aria-label="Close breakdown modal"
                onClick={() => setSelectedProject(null)}
                className="shrink-0 p-2 bg-slate-950 border border-slate-800 rounded-full text-slate-400 hover:text-white hover:border-slate-600 transition cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7 space-y-6">
            {modalNotice && (
              <div className={`px-3.5 py-2.5 rounded-xl border text-xs font-mono ${
                modalNotice.type === "success"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : modalNotice.type === "warning"
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                  : "bg-rose-500/10 border-rose-500/30 text-rose-300"
              }`}>
                {modalNotice.message}
              </div>
            )}

            {/* Video Viewport / Preview Player */}
            {(() => {
              const localVideo = localVideoUrls[selectedProject.id];
              const isLocalCacheOnly = selectedProject.embedHint === "local-video-cache";
              const hasNoMediaLoaded = !localVideo && isLocalCacheOnly;
              const fallbackThumb = "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?w=800&q=80&fit=crop";
              const usableThumbnail =
                selectedProject.thumbnail && !isPdfLink(selectedProject.thumbnail)
                  ? selectedProject.thumbnail
                  : "";

              if (hasNoMediaLoaded) {
                return (
                  <div className="space-y-3">
                    <div className="relative w-full min-h-[260px] rounded-2xl bg-slate-950 border border-slate-800 shadow-xl flex flex-col items-center justify-center p-5 sm:p-6 text-center gap-3">
                      <div className="w-12 h-12 bg-sky-500/10 border border-sky-500/20 rounded-full flex items-center justify-center text-sky-400 shrink-0">
                        <Video size={22} />
                      </div>
                      <h4 className="text-sm font-semibold text-white font-display">स्थानीय ब्राउज़र वीडियो • Local Browser Video</h4>
                      
                      <div className="space-y-2.5 max-w-lg">
                        <p className="text-[11px] text-slate-300 font-sans leading-relaxed">
                          🇮🇳 <span className="font-semibold text-sky-400">यह वीडियो क्यों नहीं चल रहा?</span> यह वीडियो फ़ाइल सिर्फ आपके उसी डिवाइस और ब्राउज़र में सेव है जिससे आपने इसे अपलोड किया था। बड़ी वीडियो फ़ाइलों को क्लाउड डेटाबेस में सीधे स्टोर नहीं किया जा सकता, इसलिए दूसरे यूज़र्स या दूसरे ब्राउज़र (जैसे इस शेयर लिंक) पर यह नहीं दिखेगा।
                        </p>
                        <p className="text-[11px] text-slate-400 font-sans leading-relaxed border-t border-slate-900 pt-2">
                          🇬🇧 <span className="font-semibold text-sky-400">Why is this video not playing?</span> This video file is stored in your current browser's local IndexedDB cache. Since large video files cannot be uploaded directly to the cloud database, outside visitors or other browsers won't be able to stream this local file.
                        </p>
                      </div>

                      {/* Real-time Web URL connecting input for Ankit inside the modal */}
                      {isAuthorized ? (
                        <div className="mt-1 w-full max-w-md bg-slate-900/90 border border-sky-500/25 p-4 rounded-xl space-y-3 text-left animate-fade-in">
                          <label className="text-[10px] text-sky-300 font-mono font-bold uppercase tracking-wider flex items-center gap-1.5">
                            <Upload size={12} />
                            <span>सीधे वीडियो फ़ाइल अपलोड करें (Upload Video File):</span>
                          </label>

                          <div className="bg-slate-950/80 hover:bg-slate-950 border border-dashed border-slate-800 hover:border-sky-500/50 p-4 rounded-lg transition flex flex-col items-center justify-center text-center space-y-2 relative group cursor-pointer">
                            <Film size={18} className="text-sky-400 group-hover:scale-110 transition-transform" />
                            {isVideoUploading ? (
                              <div className="space-y-1">
                                <span className="text-[10px] text-sky-400 font-mono block animate-pulse">Uploading...</span>
                                <div className="w-24 h-1 bg-slate-800 rounded-full overflow-hidden mx-auto">
                                  <div className="h-full w-full bg-sky-400 animate-pulse"></div>
                                </div>
                              </div>
                            ) : (
                              <>
                                <span className="text-[10px] text-slate-300 font-medium block">
                                  📹 Select Video File to Upload
                                </span>
                                <span className="text-[8px] text-slate-500 block">
                                  (सभी के लिए चालू हो जाएगा - Will make it public for everyone)
                                </span>
                              </>
                            )}
                            <input 
                              type="file" 
                              accept="video/mp4,video/quicktime,video/webm,video/ogg"
                              disabled={isVideoUploading}
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = "";
                                if (!file) return;

                                setIsVideoUploading(true);

                                try {
                                  let savedEmbedHint = "local-video-cache";
                                  let uploadedPublicly = false;

                                  if (file.size <= 3.2 * 1024 * 1024) {
                                    const fileData = await new Promise<string>((resolve, reject) => {
                                      const reader = new FileReader();
                                      reader.onload = (event) => {
                                        if (event.target?.result) {
                                          resolve(event.target.result as string);
                                        } else {
                                          reject(new Error("Failed to read file"));
                                        }
                                      };
                                      reader.onerror = (err) => reject(err);
                                      reader.readAsDataURL(file);
                                    });

                                    const uploadRes = await fetch("/api/upload", {
                                      method: "POST",
                                      headers: {
                                        "Content-Type": "application/json"
                                      },
                                      body: JSON.stringify({
                                        fileName: file.name,
                                        fileData
                                      })
                                    });

                                    if (uploadRes.ok) {
                                      const data = await uploadRes.json().catch(() => null);
                                      if (data && data.url) {
                                        const isOversizedDataUrl = typeof data.url === "string" && data.url.startsWith("data:") && data.url.length > 750000;
                                        savedEmbedHint = isOversizedDataUrl ? "local-video-cache" : data.url;
                                        uploadedPublicly = savedEmbedHint !== "local-video-cache";
                                      }
                                    }
                                  }

                                  const updated = { ...selectedProject, embedHint: savedEmbedHint };
                                  await saveVideoToDB(selectedProject.id, file);
                                  await setDoc(doc(db, "projects", selectedProject.id), {
                                    ...updated,
                                    updatedAt: new Date().toISOString()
                                  });
                                  setSelectedProject(updated);
                                  setModalNotice({
                                    message: uploadedPublicly
                                      ? "Video uploaded successfully! Everyone can watch this project now."
                                      : "Video saved to local device cache. For public playback across all devices on Vercel, connect a YouTube, Vimeo, or Google Drive URL below.",
                                    type: uploadedPublicly ? "success" : "warning"
                                  });
                                } catch (err) {
                                  console.error("Failed to upload video in modal:", err);
                                  setModalNotice({ message: "Upload failed. Please try a smaller video or connect an external URL.", type: "error" });
                                } finally {
                                  setIsVideoUploading(false);
                                }
                              }}
                              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                            />
                          </div>

                          <div className="border-t border-slate-800/80 my-2 pt-2">
                            <label className="text-[9px] text-sky-300 font-mono block font-bold uppercase tracking-wider mb-1">
                              🔗 या फिर बाहरी लिंक कनेक्ट करें (Or Connect External URL):
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                placeholder="YouTube, Vimeo, Google Drive link, etc..."
                                id="modal-quick-video-url"
                                value={modalQuickUrl}
                                onChange={(e) => setModalQuickUrl(e.target.value)}
                                className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-500 placeholder:text-slate-600"
                                onKeyDown={async (e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    const url = modalQuickUrl.trim();
                                    if (!url) return;
                                    const updated = { ...selectedProject, embedHint: url };
                                    try {
                                      await setDoc(doc(db, "projects", selectedProject.id), {
                                        ...updated,
                                        updatedAt: new Date().toISOString()
                                      });
                                      setSelectedProject(updated);
                                      setModalQuickUrl("");
                                      setModalNotice({ message: "Video link connected! Everyone can watch this project now.", type: "success" });
                                    } catch (err) {
                                      console.error("Failed to save quick video URL:", err);
                                      setModalNotice({ message: "Could not save link. Please try again.", type: "error" });
                                    }
                                  }
                                }}
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const url = modalQuickUrl.trim();
                                  if (!url) return;
                                  const updated = { ...selectedProject, embedHint: url };
                                  try {
                                    await setDoc(doc(db, "projects", selectedProject.id), {
                                      ...updated,
                                      updatedAt: new Date().toISOString()
                                    });
                                    setSelectedProject(updated);
                                    setModalQuickUrl("");
                                    setModalNotice({ message: "Video link connected! Everyone can watch this project now.", type: "success" });
                                  } catch (err) {
                                    console.error("Failed to save quick video URL:", err);
                                    setModalNotice({ message: "Could not save link. Please try again.", type: "error" });
                                  }
                                }}
                                className="bg-sky-400 hover:bg-sky-300 text-slate-950 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition cursor-pointer"
                              >
                                Save Link
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProject(null);
                            setShowAuthModal(true);
                          }}
                          className="text-[11px] bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20 px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 font-mono cursor-pointer"
                        >
                          <Lock size={11} />
                          <span>पासकोड डालें और सीधे वीडियो अपलोड करें (Unlock to Upload Video File)</span>
                        </button>
                      )}

                      <div className="bg-slate-900/80 border border-slate-800 p-3.5 rounded-xl w-full max-w-lg text-left">
                        <p className="text-[10px] text-slate-400 font-sans leading-relaxed">
                          💡 <span className="text-white font-semibold font-mono">इसे सबके लिए चालू कैसे करें? (How to share with everyone):</span>
                          <br />
                          1. अपने वीडियो को <span className="text-sky-400 font-semibold">YouTube, Vimeo, Google Drive (with public link), or Loom</span> पर अपलोड करें।
                          <br />
                          2. ऊपर &quot;Unlock&quot; बटन दबाकर अपना पासकोड वेरीफाई करें, फिर वीडियो लिंक पेस्ट कर दें!
                        </p>
                      </div>
                    </div>
                  </div>
                );
              }

              const videoUrl = localVideo || selectedProject.embedHint;
              const embedInfo = getEmbedInfo(videoUrl);
              const rawExternalUrl = selectedProject.embedHint?.trim() || "";
              const directOpenUrl = rawExternalUrl.startsWith("http://") || rawExternalUrl.startsWith("https://")
                ? rawExternalUrl
                : embedInfo?.url || "#";

              if (embedInfo) {
                return (
                  <div className="space-y-3">
                    {embedInfo.type === "video" && videoPlayError ? (
                      <div className="relative w-full min-h-[260px] rounded-2xl bg-slate-950 flex flex-col items-center justify-center p-5 sm:p-6 text-center border border-slate-800 shadow-xl gap-2.5">
                        <div className="p-3 bg-amber-500/10 rounded-full text-amber-500 shrink-0">
                          <Film size={26} />
                        </div>
                        <h4 className="text-sm font-semibold text-slate-200">
                          ⚠️ Browser Codec Limitation (वीडियो प्लेयर अनुकूलता समस्या)
                        </h4>
                        <p className="text-[11px] text-slate-400 max-w-lg leading-relaxed font-sans">
                          यह वीडियो फ़ाइल आपके सर्वर पर सुरक्षित है। लेकिन आपका वर्तमान ब्राउज़र इस फ़ाइल फ़ॉर्मेट (जैसे .mov या HEVC) को सीधे इस पेज में सपोर्ट नहीं कर पा रहा है।
                        </p>
                        <p className="text-[11px] text-sky-400 max-w-lg leading-relaxed font-sans font-medium">
                          Your current browser cannot natively decode this format inline. Open or download it below:
                        </p>
                        <div className="flex flex-wrap gap-2 mt-1.5 justify-center">
                          <a
                            href={embedInfo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3.5 py-2 bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors shadow-lg shadow-sky-400/10 cursor-pointer"
                          >
                            <ExternalLink size={12} />
                            <span>नए टैब में चलाएं (Open in New Tab)</span>
                          </a>
                          <a
                            href={embedInfo.url}
                            download
                            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all"
                          >
                            <Download size={12} />
                            <span>डाउनलोड करें (Download File)</span>
                          </a>
                        </div>
                        <p className="text-[9px] text-slate-500 font-mono">
                          Error: {videoPlayError}
                        </p>
                      </div>
                    ) : (
                      <div className="relative aspect-video w-full min-h-[200px] overflow-hidden rounded-2xl bg-black border border-slate-800 shadow-2xl ring-1 ring-white/5">
                        {embedInfo.type === "video" ? (
                          <video
                            src={embedInfo.url}
                            poster={usableThumbnail || undefined}
                            controls
                            autoPlay
                            playsInline
                            loop
                            preload="metadata"
                            onError={(e) => {
                              console.error("Video element playback failed:", e);
                              const target = e.currentTarget;
                              let errorMsg = "MIME type/codec or load failure";
                              if (target.error) {
                                switch (target.error.code) {
                                  case 1: errorMsg = "Aborted loading process"; break;
                                  case 2: errorMsg = "Network connection issue"; break;
                                  case 3: errorMsg = "Decoding error (unsupported codec like H.265/ProRes)"; break;
                                  case 4: errorMsg = "Format or codec not supported by browser"; break;
                                }
                              }
                              setVideoPlayError(errorMsg);
                            }}
                            className="w-full h-full object-contain block bg-black"
                          />
                        ) : embedInfo.type === "link-only" ? (
                          <a
                            href={embedInfo.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="relative block w-full h-full cursor-pointer group overflow-hidden bg-slate-950"
                          >
                            <img 
                              src={usableThumbnail || fallbackThumb} 
                              alt={selectedProject.title}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = fallbackThumb;
                              }}
                              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/40 to-slate-950/30 group-hover:from-slate-950/70 transition-all flex flex-col items-center justify-center p-4">
                              <div className="w-16 h-16 rounded-full bg-slate-900/85 backdrop-blur-md border border-white/20 flex items-center justify-center text-sky-400 shadow-2xl transition-all duration-300 group-hover:scale-110 group-hover:border-sky-400/50 group-hover:text-white">
                                <ExternalLink size={24} />
                              </div>
                              <span className="mt-3.5 px-3.5 py-1.5 rounded-full bg-slate-950/85 backdrop-blur-md border border-slate-700/80 text-[11px] font-medium text-slate-100 tracking-wide font-sans shadow-lg">
                                नए टैब में देखें • Open Video Link
                              </span>
                            </div>
                          </a>
                        ) : (!isIframePlaying && usableThumbnail) ? (
                          <button
                            type="button"
                            onClick={() => setIsIframePlaying(true)}
                            aria-label={`Play ${selectedProject.title}`}
                            className="relative block w-full h-full cursor-pointer group overflow-hidden bg-slate-950 text-left"
                          >
                            <img 
                              src={usableThumbnail} 
                              alt={selectedProject.title}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = fallbackThumb;
                              }}
                              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-slate-950/20 group-hover:via-slate-950/25 transition-all flex flex-col items-center justify-center p-4">
                              <div className="relative flex items-center justify-center">
                                <div className="absolute inset-0 bg-sky-400/25 rounded-full blur-xl scale-125 opacity-0 group-hover:opacity-100 transition-opacity duration-500 animate-pulse" />
                                <div className="w-16 h-16 rounded-full bg-slate-900/85 backdrop-blur-md border border-white/25 flex items-center justify-center text-sky-400 shadow-2xl transition-all duration-300 group-hover:scale-110 group-hover:border-sky-400/60 group-hover:text-white group-active:scale-95">
                                  <svg 
                                    xmlns="http://www.w3.org/2000/svg" 
                                    viewBox="0 0 24 24" 
                                    fill="currentColor" 
                                    className="w-7 h-7 ml-1"
                                  >
                                    <path fillRule="evenodd" d="M4.5 5.653c0-1.427 1.529-2.33 2.779-1.643l11.54 6.347c1.295.712 1.295 2.573 0 3.286L7.28 19.99c-1.25.687-2.779-.217-2.779-1.643V5.653Z" clipRule="evenodd" />
                                  </svg>
                                </div>
                              </div>
                              <span className="mt-3.5 px-3.5 py-1.5 rounded-full bg-slate-950/85 backdrop-blur-md border border-slate-700/80 text-[11px] font-medium text-slate-100 tracking-wide font-sans shadow-lg">
                                वीडियो देखें • Watch Video
                              </span>
                            </div>
                          </button>
                        ) : (
                          <iframe
                            src={embedInfo.url.includes("autoplay=") ? embedInfo.url : embedInfo.url + (embedInfo.url.includes("?") ? "&autoplay=1" : "?autoplay=1")}
                            title={selectedProject.title}
                            className="w-full h-full border-0 block bg-black"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                          />
                        )}
                      </div>
                    )}

                    {/* Shared Direct Video Resource helper bar - Only shown for external URLs and non-native players */}
                    {!localVideo && embedInfo.type !== "video" && (
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-950/90 p-3.5 sm:p-4 rounded-xl border border-slate-800 text-xs text-slate-300">
                        <div className="flex items-start gap-2 max-w-md">
                          <Video size={14} className="text-sky-400 mt-0.5 shrink-0" />
                          <div>
                            <span className="font-semibold block text-white text-xs">Direct Project Link Connected</span>
                            <span className="text-[11px] text-slate-400">
                              {embedInfo.type === "link-only" 
                                ? "This external resource plays on its parent platform. Click to stream in a new tab." 
                                : "If the embed player is blocked or doesn't support inline iframe playback, open the direct link."}
                            </span>
                          </div>
                        </div>
                        <a
                          href={directOpenUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-sky-400 hover:bg-sky-300 text-slate-950 font-semibold text-[11px] rounded-lg transition-all shadow-md active:scale-95 cursor-pointer"
                        >
                          <span>Open Video URL</span>
                          <ExternalLink size={10} />
                        </a>
                      </div>
                    )}
                  </div>
                );
              } else {
                // If there's no URL in embedHint, render the beautiful cover image still format
                return (
                  <div className="relative aspect-video w-full min-h-[200px] overflow-hidden rounded-2xl bg-slate-950 border border-slate-800 shadow-xl">
                    {isPdfLink(selectedProject.thumbnail) && selectedProject.thumbnail.startsWith("data:application/pdf") ? (
                      <iframe 
                        src={`${selectedProject.thumbnail}#toolbar=0&navpanes=0&scrollbar=0`}
                        title={selectedProject.title}
                        className="w-full h-full border-0 block"
                      />
                    ) : (
                      <img 
                        referrerPolicy="no-referrer"
                        src={usableThumbnail || fallbackThumb}
                        alt={selectedProject.title}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = fallbackThumb;
                        }}
                        className="w-full h-full object-cover block"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 to-transparent" />
                  </div>
                );
              }
            })()}

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-950 p-4 rounded-2xl border border-slate-800 font-mono text-xs">
              <div className="space-y-1">
                <span className="text-slate-500 block text-[10px] uppercase">Retained Views</span>
                <span className="text-sky-300 font-bold block text-sm">{selectedProject.views}</span>
              </div>
              <div className="space-y-1">
                <span className="text-slate-500 block text-[10px] uppercase">Total Film Duration</span>
                <span className="text-slate-300 font-semibold block text-sm">{selectedProject.duration} min</span>
              </div>
              <div className="space-y-1 col-span-2 sm:col-span-1">
                <span className="text-slate-500 block text-[10px] uppercase">Client Retention Boost</span>
                {isAuthorized ? (
                  <input
                    type="text"
                    value={retentionDraft}
                    onChange={(e) => setRetentionDraft(e.target.value)}
                    onBlur={async () => {
                      const trimmed = retentionDraft.trim();
                      if (trimmed === (selectedProject.retention || "+85%")) return;
                      const updated = { ...selectedProject, retention: trimmed || "+85%" };
                      try {
                        await setDoc(doc(db, "projects", selectedProject.id), {
                          ...updated,
                          updatedAt: new Date().toISOString()
                        });
                        setSelectedProject(updated);
                        setModalNotice({ message: "Retention stat updated.", type: "success" });
                      } catch (err) {
                        console.error("Failed updating retention stat:", err);
                        setModalNotice({ message: "Could not save retention update.", type: "error" });
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    className="w-full bg-slate-900 border border-slate-800 rounded px-2 py-0.5 text-xs text-emerald-400 font-bold focus:outline-none focus:border-emerald-500 font-mono"
                    placeholder="e.g. +85%"
                  />
                ) : (
                  <span className="text-emerald-400 font-bold block text-sm">
                    {selectedProject.retention || "+85% (Average)"}
                  </span>
                )}
              </div>
            </div>

            {/* Editing software used */}
            <div className="space-y-3">
              <h4 className="text-xs text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Wrench size={13} className="text-sky-400" />
                Workspace Suite & plugins Used:
              </h4>
              <div className="flex flex-wrap gap-2">
                {selectedProject.tools.map((tool, i) => (
                  <span key={i} className="text-xs bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-slate-300 font-mono">
                    🎛️ {tool}
                  </span>
                ))}
              </div>
            </div>

            {/* Composition Breakdown highlights */}
            <div className="space-y-3">
              <h4 className="text-xs text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Layers size={13} className="text-sky-400" />
                Ankit's Key Timeline Composition Layers:
              </h4>
              <ul className="text-sm text-slate-300 space-y-2 border-l-2 border-sky-400/30 pl-4">
                {selectedProject.highlights.map((item, idx) => (
                  <li key={idx} className="relative">
                    <span className="absolute -left-5 text-[10px] font-mono text-sky-400">0{idx + 1}</span>
                    <strong className="text-white text-xs block font-display">{item}</strong>
                    <span className="text-xs text-slate-400">Custom tailored frame-by-frame spacing, fine-tuned velocity curves, and Foley sound effect synchronization.</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Custom Link if exists */}
            {selectedProject.embedHint && selectedProject.embedHint.startsWith("http") && (
              <div className="space-y-2">
                <h4 className="text-xs text-slate-400 font-bold uppercase tracking-wider">
                  🔗 Direct Playable Hub Link:
                </h4>
                <a 
                  href={selectedProject.embedHint}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-sky-400 font-mono hover:underline bg-slate-950 px-3 py-2 rounded-lg border border-slate-800"
                >
                  <span>Open Video in New Tab</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            )}

            {/* Retentive note */}
            <div className="bg-sky-950/20 border border-sky-500/20 p-4 rounded-xl space-y-2">
              <h5 className="text-xs font-bold text-sky-300 flex items-center gap-1">
                <Sparkles size={13} className="animate-spin-slow" />
                ANKIT'S PACING & RETENTION STRATEGY:
              </h5>
              <p className="text-xs text-slate-300 leading-relaxed font-mono">
                {selectedProject.embedHint &&
                !selectedProject.embedHint.startsWith("http") &&
                !selectedProject.embedHint.startsWith("/uploads/") &&
                !selectedProject.embedHint.startsWith("data:") &&
                selectedProject.embedHint !== "local-video-cache" &&
                selectedProject.embedHint !== "[No external URL link provided]"
                  ? selectedProject.embedHint
                  : "High dynamic editing synchronizations tailored specifically to modern video consumption loops."}
              </p>
            </div>
            </div>

            {/* Pinned Footer */}
            <div className="shrink-0 flex flex-wrap justify-end gap-3 px-5 py-4 sm:px-7 bg-slate-900/95 border-t border-slate-800">
              <button 
                id="btn-close-modal-footer"
                type="button"
                onClick={() => setSelectedProject(null)}
                className="text-xs px-4 py-2 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-600 transition cursor-pointer"
              >
                Close Breakdown
              </button>
              <button 
                type="button"
                onClick={() => {
                  setSelectedProject(null);
                  if (onSwitchToContact) {
                    onSwitchToContact();
                  }
                }}
                className="text-xs px-5 py-2 rounded-xl bg-sky-400 text-slate-950 hover:bg-sky-300 font-display font-semibold transition cursor-pointer shadow-md shadow-sky-500/10"
              >
                Ask for a similar editing style
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATOR ACCESS GATEWAY MODAL */}
      {showAuthModal && (
        <div
          onClick={() => {
            setShowAuthModal(false);
            setAuthError("");
            setPasscode("");
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-5 text-left shadow-2xl"
          >
            <button 
              type="button"
              onClick={() => {
                setShowAuthModal(false);
                setAuthError("");
                setPasscode("");
              }}
              className="absolute top-4 right-4 p-1.5 bg-slate-950 border border-slate-800 rounded-full text-slate-400 hover:text-white transition cursor-pointer"
              title="Close Dialog"
            >
              <X size={13} />
            </button>

            <div className="space-y-2">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center">
                <Lock className="text-amber-400" size={18} />
              </div>
              <h3 className="text-base font-display font-bold text-white tracking-tight flex items-center justify-between">
                <span>🔏 Creator Access Gateway</span>
                <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                  SHA-256 Encrypted
                </span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Access is restricted to the workspace owner (<strong>Ankit</strong>). Verifies via SHA-256 cryptographic digest and stays unlocked until you manually lock it.
              </p>
            </div>

            <form onSubmit={handleVerifyPasscode} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] text-slate-400 font-mono block uppercase">Creator Passcode:</label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-slate-500">
                    <Key size={13} />
                  </span>
                  <input 
                    type="password"
                    required
                    autoFocus
                    autoComplete="off"
                    placeholder="Enter owner passcode"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500 transition-all font-mono tracking-widest"
                  />
                </div>
                <p className="text-[10px] text-slate-500 font-mono flex items-center gap-1 mt-1">
                  <span>🔓 Stays unlocked until manually locked</span>
                </p>
              </div>

              {authError && (
                <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg text-[11px] font-mono flex items-start gap-1.5 leading-snug">
                  <ShieldAlert size={14} className="shrink-0 mt-0.5 animate-bounce" />
                  <span>{authError}</span>
                </div>
              )}

              <button 
                type="submit"
                className="w-full bg-sky-400 hover:bg-sky-300 text-slate-950 font-display font-semibold py-2 rounded-xl text-xs flex items-center justify-center gap-1.5 transition active:scale-[0.98] cursor-pointer"
              >
                <Unlock size={12} />
                Verify Identity & Unlock Tools
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
