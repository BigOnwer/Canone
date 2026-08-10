"use client";
import { useState, useEffect } from "react";

export default function StructuralScroll() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY;
      const total = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(total > 0 ? (scrolled / total) * 100 : 0);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const meters = progress.toFixed(1);

  return (
    <div className="fixed right-6 top-1/2 -translate-y-1/2 z-40 hidden lg:flex flex-col items-center gap-3">
      <div
        className="font-mono-tech text-[9px] uppercase tracking-widest text-secondary"
        style={{ writingMode: "vertical-rl" }}
      >
        {meters}m / 100m
      </div>
      <div className="relative w-px h-48 bg-foreground/10">
        <div
          className="absolute top-0 left-0 w-px bg-accent transition-all duration-150"
          style={{ height: `${progress}%` }}
        />
        {[0, 25, 50, 75, 100].map((tick) => (
          <div
            key={tick}
            className="absolute -left-1.5 w-3 h-px bg-foreground/20"
            style={{ top: `${tick}%` }}
          />
        ))}
      </div>
      <div className="w-2 h-2 border border-accent rotate-45" />
    </div>
  );
}
