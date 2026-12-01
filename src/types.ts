export interface TimelineClip {
  id: string;
  title: string;
  duration: number; // in seconds
  thumbnailUrl: string;
  gradedUrl: string; // graded screenshot url
  rawUrl: string; // desaturated raw format url
  category: "Cinematic" | "Reels/Shorts" | "YouTube" | "Intro";
  colorOverlayClass: string; // CSS filters configuration
}

export interface PortfolioProject {
  id: string;
  title: string;
  category: "Cinematic" | "Reels/Shorts" | "YouTube";
  views: string;
  duration: string;
  tools: string[];
  thumbnail: string;
  embedHint: string; // mock action details
  highlights: string[];
  retention?: string;
}

export interface ContactMessage {
  id: string;
  senderName: string;
  senderEmail: string;
  projectType: string;
  budget: string;
  brief: string;
  timestamp: string;
  phoneNumber?: string;
  instagram?: string;
  youtube?: string;
  tiktok?: string;
}
