import React, { useState, useEffect, useRef, useMemo } from "react";
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Sliders, 
  Sparkles, 
  Grid, 
  Monitor, 
  Smartphone, 
  Film, 
  Volume2, 
  Scissors
} from "lucide-react";
import { TIMELINE_CLIPS } from "../data";
import { TimelineClip } from "../types";

export function TimelineWorkspace() {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0); // in seconds, total 18 seconds
  const [activeLut, setActiveLut] = useState<"raw" | "teal" | "cyber" | "retro">("teal");
  const [showGrid, setShowGrid] = useState<boolean>(false);
  const [aspectRatio, setAspectRatio] = useState<"16-9" | "9-16" | "239-1">("16-9");
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [activeClipIndex, setActiveClipIndex] = useState<number>(0);
  const [hoveredTimelineTime, setHoveredTimelineTime] = useState<number | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Total duration of all clips combined: 3 + 4 + 5 + 3 + 3 = 18 seconds
  const { cumulativeDurations, totalDuration } = useMemo(() => {
    const starts = [0];
    let total = 0;
    TIMELINE_CLIPS.forEach((clip) => {
      total += clip.duration;
      starts.push(total);
    });
    return { cumulativeDurations: starts, totalDuration: total };
  }, []);

  const formatTimecode = (seconds: number) => {
    const whole = Math.floor(seconds).toString().padStart(2, "0");
    const tenths = Math.floor((seconds % 1) * 10);
    return `00:00:${whole}.${tenths}`;
  };

  // Determine active clip based on current timestamp
  useEffect(() => {
    const index = TIMELINE_CLIPS.findIndex((_, idx) => {
      const start = cumulativeDurations[idx];
      const end = cumulativeDurations[idx + 1];
      return currentTime >= start && currentTime < end;
    });
    if (index !== -1 && index !== activeClipIndex) {
      setActiveClipIndex(index);
    }
  }, [currentTime, activeClipIndex, cumulativeDurations]);

  // Handle playing simulation
  useEffect(() => {
    if (isPlaying) {
      timerRef.current = setInterval(() => {
        setCurrentTime((prev) => {
          const next = Math.round((prev + 0.1) * 10) / 10;
          if (next >= totalDuration) {
            setIsPlaying(false);
            return 0; // reset
          }
          return next;
        });
      }, 100);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [isPlaying, totalDuration]);

  const activeClip: TimelineClip = TIMELINE_CLIPS[activeClipIndex] || TIMELINE_CLIPS[0];

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = clickX / rect.width;
    const newTime = Math.max(0, Math.min(percentage * totalDuration, totalDuration));
    setCurrentTime(newTime);
  };

  const handleClipSelect = (index: number) => {
    // Jump playhead to start of that clip
    setCurrentTime(cumulativeDurations[index]);
  };

  // Get current LUT filter styles
  const getFilterStyle = () => {
    if (activeLut === "raw") return "saturate-[25%] contrast-[75%] brightness-[105%]";
    if (activeLut === "cyber") return "saturate-[160%] contrast-[130%] hue-rotate-[240deg] sepia-[20%] brightness-[90%]";
    if (activeLut === "retro") return "sepia-[45%] saturate-[105%] contrast-[110%] brightness-[100%]";
    // default premium Teal & Orange grade
    return "saturate-[140%] contrast-[120%] brightness-[102%] hue-rotate-5";
  };

  return (
    <div className="w-full flex flex-col gap-5" id="timeline-workspace-container">
      {/* PREVIEW DISPLAY PANEL */}
      <div className="relative bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex items-center justify-center aspect-[16/10] group">
        
        {/* Source Video Canvas (Simulated via image filters based on states) */}
        <div className={`relative w-full h-full overflow-hidden flex items-center justify-center transition-all duration-300`}>
          {/* Sizing container for Aspect Ratios */}
          <div 
            className={`relative transition-all duration-500 overflow-hidden shadow-inner ${
              aspectRatio === "16-9" 
                ? "w-full h-full" 
                : aspectRatio === "9-16"
                  ? "w-[48%] h-full border-x border-slate-700/60"
                  : "w-full h-[70%] border-y border-slate-700/60"
            }`}
          >
            {/* The Image Asset */}
            <img 
              referrerPolicy="no-referrer"
              src={activeLut === "raw" ? activeClip.rawUrl : activeClip.gradedUrl} 
              alt={activeClip.title}
              onError={(e) => {
                e.currentTarget.onerror = null;
                e.currentTarget.src = activeClip.thumbnailUrl;
              }}
              className={`w-full h-full object-cover transition-all duration-500 transform scale-102 ${getFilterStyle()}`}
            />

            {/* Letterbox Overlays */}
            {aspectRatio === "239-1" && (
              <>
                <div className="absolute top-0 left-0 right-0 h-[6%] bg-black/90 pointer-events-none border-b border-white/5" />
                <div className="absolute bottom-0 left-0 right-0 h-[6%] bg-black/90 pointer-events-none border-t border-white/5" />
              </>
            )}

            {/* Rule of Thirds Guide Lines */}
            {showGrid && (
              <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                <div className="border-r border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-b border-white/20" />
                <div className="border-r border-white/20" />
                <div className="border-r border-white/20" />
                <div className="bg-transparent" />
              </div>
            )}

            {/* Editing software specific HUD information */}
            <div className="absolute top-4 left-4 font-mono text-[10px] space-y-1 text-white bg-slate-900/80 px-2 py-1 rounded backdrop-blur border border-white/10 pointer-events-none">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                <span>REC LIVE</span>
              </div>
              <div>60.00 FPS</div>
              <div>LOG DCI</div>
            </div>

            <div className="absolute top-4 right-4 font-mono text-[10px] text-sky-400 bg-slate-900/80 px-2 py-1 rounded backdrop-blur border border-white/10 pointer-events-none">
              LUT: <span className="uppercase text-white font-semibold">{activeLut}</span>
            </div>

            {/* Subtitles / Edit type tags overlay */}
            <div className="absolute bottom-16 left-1/2 -translate-x-1/2 max-w-[92%] truncate font-display text-[10px] sm:text-sm tracking-wide text-white bg-black/70 px-3 sm:px-4 py-1.5 rounded-full backdrop-blur-md border border-white/10 text-center uppercase">
              📂 {activeClip.title} ({activeClip.category})
            </div>
          </div>
        </div>

        {/* Playback Control Bar Overlay */}
        <div className="absolute bottom-0 inset-x-0 bg-slate-900/95 border-t border-slate-800 p-3 flex items-center justify-between gap-4 font-mono">
          <div className="flex items-center gap-3">
            <button 
              id="btn-play-pause"
              onClick={() => setIsPlaying(!isPlaying)}
              className="w-10 h-10 flex items-center justify-center rounded-xl bg-sky-500 text-slate-950 hover:bg-sky-400 hover:scale-105 active:scale-95 transition-all text-xs"
              title={isPlaying ? "Pause Timeline" : "Play Timeline"}
            >
              {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
            </button>
            <button 
              id="btn-restart-timeline"
              onClick={() => { setIsPlaying(false); setCurrentTime(0); }}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
              title="Reset Timeline To Start"
            >
              <RotateCcw size={16} />
            </button>
          </div>

          {/* Time Counter Codes */}
          <div className="text-xs tracking-wider flex items-center gap-2">
            <span className="text-sky-400">
              {formatTimecode(currentTime)}
            </span>
            <span className="text-slate-600">/</span>
            <span className="text-slate-400">
              {formatTimecode(totalDuration)}
            </span>
          </div>

          {/* Quick HUD details */}
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-[10px] bg-sky-500/10 text-sky-400 border border-sky-400/20 px-2 py-0.5 rounded uppercase font-semibold">
              Retimed
            </span>
            <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-400/20 px-2 py-0.5 rounded font-semibold">
              Render Cache OK
            </span>
          </div>
        </div>
      </div>

      {/* QUICK FX WORKSPACE CONTROLS */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          {/* LUT grading selector */}
          <div className="space-y-1.5">
            <label className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
              <Sliders size={13} className="text-sky-400" />
              Primary Color Space LUT (Color Grading):
            </label>
            <div className="flex gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
              {(["raw", "teal", "cyber", "retro"] as const).map((lut) => (
                <button
                  key={lut}
                  id={`lut-select-${lut}`}
                  onClick={() => setActiveLut(lut)}
                  className={`text-[10px] sm:text-xs font-mono px-3 py-1.5 rounded-md transition-all font-medium ${
                    activeLut === lut
                      ? "bg-slate-800 text-sky-400 shadow-sm border border-slate-700"
                      : "text-slate-400 hover:text-white hover:bg-slate-900/50"
                  }`}
                >
                  {lut === "raw" ? "RAW LOG Log-C" : lut === "teal" ? "Teal & Orange" : lut === "cyber" ? "Cyber Neon" : "Retro VHS"}
                </button>
              ))}
            </div>
          </div>

          {/* Aspect ratios & Overlays */}
          <div className="flex gap-4">
            {/* Aspect Selector */}
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                <Film size={13} className="text-sky-400" />
                Aspect Ratio:
              </label>
              <div className="flex gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
                <button
                  id="aspect-16-9"
                  onClick={() => setAspectRatio("16-9")}
                  title="YouTube (16:9)"
                  className={`p-1.5 rounded ${aspectRatio === "16-9" ? "bg-slate-800 text-sky-400" : "text-slate-500 hover:text-white"}`}
                >
                  <Monitor size={15} />
                </button>
                <button
                  id="aspect-9-16"
                  onClick={() => setAspectRatio("9-16")}
                  title="Shorts & Reels (9:16)"
                  className={`p-1.5 rounded ${aspectRatio === "9-16" ? "bg-slate-800 text-sky-400" : "text-slate-500 hover:text-white"}`}
                >
                  <Smartphone size={15} />
                </button>
                <button
                  id="aspect-239-1"
                  onClick={() => setAspectRatio("239-1")}
                  title="Cinematic (2.39:1)"
                  className={`p-1.5 rounded ${aspectRatio === "239-1" ? "bg-slate-800 text-sky-400 text-[10px] font-mono leading-none flex items-center px-1.5" : "text-slate-500 hover:text-white text-[10px] font-mono leading-none flex items-center px-1.5"}`}
                >
                  CINE
                </button>
              </div>
            </div>

            {/* Overlays */}
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                <Grid size={13} className="text-sky-400" />
                Guideline Overlays:
              </label>
              <button
                id="toggle-grid"
                onClick={() => setShowGrid(!showGrid)}
                className={`w-full text-xs font-mono px-3 py-1.5 rounded-lg border transition-all ${
                  showGrid 
                    ? "bg-slate-950 text-sky-400 border-sky-500/30 font-medium" 
                    : "bg-slate-950 text-slate-500 border-slate-800 hover:text-slate-300"
                }`}
              >
                Rule of Thirds Grid: {showGrid ? "ON" : "OFF"}
              </button>
            </div>
          </div>
        </div>

        {/* Dynamic Waveform Simulation */}
        <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-800 flex items-center justify-between gap-3 font-mono text-[10px] text-slate-500">
          <div className="flex items-center gap-2">
            <Volume2 size={13} className={audioEnabled ? "text-emerald-400" : "text-slate-600"} />
            <span>Stereo Mix [-12dB RMS]</span>
          </div>
          {/* Waveform indicator */}
          <div className="flex-1 h-5 flex items-end gap-[2px] px-4 overflow-hidden relative">
            <div className="absolute inset-0 bg-transparent flex items-center justify-center opacity-10 font-mono text-[8px] tracking-widest text-slate-400 select-none">
              AUDIO SPECTRUM FREQUENCY DB_METER
            </div>
            {Array.from({ length: 48 }).map((_, i) => {
              // Generate semi-random heights that fluctuate if playing, else static
              let heightValue = 15;
              if (isPlaying) {
                const waveMath = Math.sin((currentTime * 5) + i * 0.4) * 1 + Math.cos((currentTime * 3) - i * 0.7);
                heightValue = Math.max(5, 12 + Math.abs(waveMath) * 15);
              } else {
                // simple static wave
                heightValue = 6 + (Math.sin(i * 0.3) * 6 + 4);
              }
              const isHighlight = i === Math.floor((currentTime / totalDuration) * 48);
              return (
                <div 
                  key={i} 
                  className={`flex-1 transition-all duration-150 ${
                    isHighlight 
                      ? "bg-sky-400" 
                      : isPlaying 
                        ? "bg-emerald-500/80 hover:bg-emerald-400" 
                        : "bg-slate-800"
                  }`} 
                  style={{ height: `${heightValue}%`, minHeight: "2px" }}
                />
              );
            })}
          </div>
          <button 
            id="audio-level-toggle"
            onClick={() => setAudioEnabled(!audioEnabled)}
            className={`px-2 py-0.5 rounded border text-[9px] ${
              audioEnabled 
                ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/5" 
                : "text-slate-500 border-slate-800"
            }`}
          >
            {audioEnabled ? "LIVE AUDIO" : "MUTED"}
          </button>
        </div>
      </div>

      {/* TRACK VIEW & TIMELINE TIMECODES */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 select-none relative">
        <div className="flex items-center justify-between mb-2 pb-2 border-b border-slate-800 text-[10px] font-mono text-slate-500">
          <div className="flex items-center gap-1.5">
            <Scissors size={11} className="text-sky-500" />
            <span>VIDEO TRACK 1 (V1)</span>
          </div>
          <div>EST TOTAL: {totalDuration}s</div>
        </div>

        {/* TIME STICK TICKERS */}
        <div className="relative h-4 mb-2">
          {Array.from({ length: totalDuration + 1 }).map((_, idx) => {
            const leftPercent = (idx / totalDuration) * 100;
            return (
              <div 
                key={idx} 
                className="absolute text-[8px] font-mono text-slate-600 flex flex-col items-center -translate-x-1/2"
                style={{ left: `${leftPercent}%` }}
              >
                <span>{idx}s</span>
                <span className="w-[1px] h-1 bg-slate-800 mt-0.5" />
              </div>
            );
          })}
        </div>

        {/* TIMELINE CLIIP BOXES */}
        <div 
          onClick={handleTimelineClick}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            setHoveredTimelineTime((mouseX / rect.width) * totalDuration);
          }}
          onMouseLeave={() => setHoveredTimelineTime(null)}
          className="relative h-14 bg-slate-950 rounded-lg p-1.5 flex gap-[3px] items-center cursor-ew-resize border border-slate-800"
        >
          {TIMELINE_CLIPS.map((clip, idx) => {
            const clipWidthPercent = (clip.duration / totalDuration) * 100;
            const isClipActive = activeClipIndex === idx;

            return (
              <div
                key={clip.id}
                onClick={(e) => {
                  e.stopPropagation(); // don't trigger timeline scrub
                  handleClipSelect(idx);
                }}
                className={`relative h-full rounded border font-mono text-[9px] flex flex-col justify-between p-1.5 transition-all overflow-hidden group/clip ${
                  isClipActive 
                    ? "bg-sky-500/20 border-sky-400/90 text-sky-200 ring-1 ring-sky-500/20 shadow-lg" 
                    : "bg-slate-900/80 border-slate-700/60 text-slate-400 hover:border-slate-500 hover:bg-slate-800"
                }`}
                style={{ width: `${clipWidthPercent}%` }}
              >
                {/* Thumb preview overlay on hover */}
                <div className="absolute inset-0 bg-cover bg-center opacity-10 group-hover/clip:opacity-20 pointer-events-none transition-opacity" style={{ backgroundImage: `url(${clip.thumbnailUrl})` }} />
                
                <span className="font-semibold truncate z-10">{clip.title}</span>
                <div className="flex justify-between items-end z-10 mt-1">
                  <span className="text-[10px] opacity-70">
                    {clip.duration}s
                  </span>
                  <span className="text-[8px] tracking-tighter bg-slate-950/40 px-1 rounded uppercase">
                    {clip.category}
                  </span>
                </div>
              </div>
            );
          })}

          {/* Interactive Scrub Hover Bar */}
          {hoveredTimelineTime !== null && (
            <div 
              className="absolute top-0 bottom-0 w-[1px] bg-slate-400/30 border-l border-dashed border-white/20 pointer-events-none"
              style={{ left: `${(hoveredTimelineTime / totalDuration) * 100}%` }}
            />
          )}

          {/* Real Playhead line indicator */}
          <div 
            className="absolute top-0 bottom-0 w-[2px] bg-sky-400 pointer-events-none shadow-[0_0_8px_rgba(56,189,248,0.7)] transition-all ease-out z-20"
            style={{ left: `${(currentTime / totalDuration) * 100}%` }}
          >
            {/* Playhead Handle representation */}
            <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-sky-400 rotate-45 border border-slate-950" />
          </div>
        </div>

        {/* Keyboard shortcut guide */}
        <p className="mt-2.5 text-[10px] text-slate-500 font-mono text-center flex items-center justify-center gap-1.5">
          <Sparkles size={11} className="text-sky-500 animate-pulse" />
          <span>Click individual blocks to preview clips. Drag inside timeline to scrub frames!</span>
        </p>
      </div>
    </div>
  );
}
