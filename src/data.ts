import { TimelineClip, PortfolioProject } from "./types";

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    id: "video-proj-1",
    title: "Chasing Light - Iceland Cinematic",
    category: "Cinematic",
    views: "24.5K",
    duration: "2:45",
    tools: ["DaVinci Resolve", "After Effects", "Dehancer LUTs"],
    thumbnail: "https://images.unsplash.com/photo-1504893524553-ac55fce698be?w=600&q=80&fit=crop",
    embedHint: "https://www.youtube.com/watch?v=K6XvR7S-cM4",
    highlights: ["S-Curve Speed Ramps", "Multi-layered Foleys", "Match Cut Transitions"]
  },
  {
    id: "video-proj-2",
    title: "Urban Hyperlapse - Tokyo at Night",
    category: "Cinematic",
    views: "43.2K",
    duration: "1:30",
    tools: ["Premiere Pro", "After Effects", "Boris FX"],
    thumbnail: "https://images.unsplash.com/photo-1540959733332-eab4deceeaf7?w=600&q=80&fit=crop",
    embedHint: "https://www.youtube.com/watch?v=F3G8D2u8m1s",
    highlights: ["Motion Blur Tracking", "Whip Pan Edits", "Dynamic Audio Ducking"]
  },
  {
    id: "video-proj-3",
    title: "9:16 Viral Speed-Ramp Workout Reel",
    category: "Reels/Shorts",
    views: "1.2M",
    duration: "0:45",
    tools: ["Premiere Pro", "CapCut Pro", "Sound SFX Pack"],
    thumbnail: "https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=600&q=80&fit=crop",
    embedHint: "https://www.youtube.com/watch?v=K6XvR7S-cM4",
    highlights: ["Frame-Accurate Beat Sync", "Custom Motion Captions", "Impact Zoom Effects"]
  },
  {
    id: "video-proj-4",
    title: "Cyberpunk Tech Unboxing Reel",
    category: "Reels/Shorts",
    views: "850K",
    duration: "0:59",
    tools: ["After Effects", "DaVinci Resolve", "Soundly"],
    thumbnail: "https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=600&q=80&fit=crop",
    embedHint: "https://www.youtube.com/watch?v=F3G8D2u8m1s",
    highlights: ["3D Camera Tracking", "Glitch Audio Transitions", "Color Pop Masking"]
  },
  {
    id: "video-proj-5",
    title: "Ultimate Desk Setup & Tech Workflow 2026",
    category: "YouTube",
    views: "320K",
    duration: "12:15",
    tools: ["Premiere Pro", "Auditon", "Photoshop"],
    thumbnail: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&q=80&fit=crop",
    embedHint: "https://www.youtube.com/watch?v=K6XvR7S-cM4",
    highlights: ["Hook Retention Edits", "Custom Lower Thirds", "L-Cut Dialogue Pacing"]
  },
  {
    id: "video-proj-6",
    title: "48 Hours in Tokyo - Cinematic Travel Vlog",
    category: "YouTube",
    views: "185K",
    duration: "08:40",
    tools: ["DaVinci Resolve", "FilmConvert", "Logic Pro"],
    thumbnail: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=600&q=80&fit=crop",
    embedHint: "https://www.youtube.com/watch?v=F3G8D2u8m1s",
    highlights: ["Teal & Orange Grade", "Ambient Foley Design", "Smooth Whip Transitions"]
  },
  {
    id: "video-proj-7",
    title: "Apex Wireless Earbuds Spec Commercial",
    category: "YouTube",
    views: "95K",
    duration: "0:30",
    tools: ["Blender", "After Effects", "DaVinci Studio"],
    thumbnail: "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&q=80&fit=crop",
    embedHint: "https://www.youtube.com/watch?v=K6XvR7S-cM4",
    highlights: ["3D Product Rendering", "Sub-bass Drop FX", "High-Contrast Lighting"]
  },
  {
    id: "video-proj-8",
    title: "Porsche 911 GT3 RS Track Day Spec",
    category: "Cinematic",
    views: "510K",
    duration: "1:15",
    tools: ["Premiere Pro", "DaVinci Resolve", "Red Giant"],
    thumbnail: "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?w=600&q=80&fit=crop",
    embedHint: "https://www.youtube.com/watch?v=F3G8D2u8m1s",
    highlights: ["Exhaust Audio Design", "Speed-Ramping Rollers", "Anamorphic Lens Flare"]
  }
];

export const TIMELINE_CLIPS: TimelineClip[] = [
  {
    id: "clip1",
    title: "01_Establishing_Drone.mp4",
    duration: 3,
    thumbnailUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80&fit=crop",
    rawUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80&fit=crop&sat=20&contrast=70", // log look
    gradedUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80&fit=crop&sat=130&contrast=110", // graded
    category: "Intro",
    colorOverlayClass: "saturate-125 contrast-110 sepia-[15%] hue-rotate-15"
  },
  {
    id: "clip2",
    title: "02_Speed_Ramp_Surfer.mov",
    duration: 4,
    thumbnailUrl: "https://images.unsplash.com/photo-1502680390469-be75c86b636f?w=800&q=80&fit=crop",
    rawUrl: "https://images.unsplash.com/photo-1502680390469-be75c86b636f?w=800&q=80&fit=crop&sat=10&contrast=60",
    gradedUrl: "https://images.unsplash.com/photo-1502680390469-be75c86b636f?w=800&q=80&fit=crop&sat=150&contrast=120",
    category: "Reels/Shorts",
    colorOverlayClass: "brightness-110 saturate-140 contrast-115 hue-rotate-5"
  },
  {
    id: "clip3",
    title: "03_Teal_Moody_Mountain.mp4",
    duration: 5,
    thumbnailUrl: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&q=80&fit=crop",
    rawUrl: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&q=80&fit=crop&sat=15&contrast=60",
    gradedUrl: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&q=80&fit=crop&sat=110&contrast=115",
    category: "Cinematic",
    colorOverlayClass: "saturate-[105%] contrast-[120%] brightness-[95%] shadow-teal-orange"
  },
  {
    id: "clip4",
    title: "04_Sound_FX_BassSync.wav",
    duration: 3,
    thumbnailUrl: "https://images.unsplash.com/photo-1487058792275-0ad4aaf24ca7?w=800&q=80&fit=crop",
    rawUrl: "https://images.unsplash.com/photo-1487058792275-0ad4aaf24ca7?w=800&q=80&fit=crop&sat=10&contrast=70",
    gradedUrl: "https://images.unsplash.com/photo-1487058792275-0ad4aaf24ca7?w=800&q=80&fit=crop&sat=130&contrast=120",
    category: "YouTube",
    colorOverlayClass: "brightness-90 contrast-125 saturate-110 backdrop-hue-rotate-180"
  },
  {
    id: "clip5",
    title: "05_Outro_Neon_CTA.mov",
    duration: 3,
    thumbnailUrl: "https://images.unsplash.com/photo-1542204172-e7052809a86e?w=800&q=80&fit=crop",
    rawUrl: "https://images.unsplash.com/photo-1542204172-e7052809a86e?w=800&q=80&fit=crop&sat=20&contrast=80",
    gradedUrl: "https://images.unsplash.com/photo-1542204172-e7052809a86e?w=800&q=80&fit=crop&sat=160&contrast=130",
    category: "YouTube",
    colorOverlayClass: "sepia-0 saturate-200 contrast-130 brightness-110"
  }
];

export const STATS = [
  { value: "50+", label: "Projects Completed", description: "From cinematic reels to long-form YouTube tutorials and reviews." },
  { value: "3+", label: "Years Experience", description: "Dedicated visual crafting, frame-perfect syncing, and sound engineering." },
  { value: "100K+", label: "Views Generated", description: "Highly engaging retention pacing that keeps viewers glued to the screen." }
];
