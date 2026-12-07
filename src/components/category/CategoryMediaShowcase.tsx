"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Film,
  ExternalLink,
} from "lucide-react";
import { parseVideoUrl, ParsedVideoSource } from "@/lib/videoEmbed";

interface CategoryMediaShowcaseProps {
  title: string;
  image?: string;
  gallery?: string[];
  videoUrl?: string;
  primaryMedia?: "image" | "video";
}

type MediaSlide =
  | { type: "image"; url: string }
  | { type: "video"; source: ParsedVideoSource };

export function CategoryMediaShowcase({
  title,
  image,
  gallery,
  videoUrl,
  primaryMedia = "image",
}: CategoryMediaShowcaseProps) {
  const slides: MediaSlide[] = useMemo(() => {
    const rawImages =
      Array.isArray(gallery) && gallery.length > 0
        ? gallery.filter(Boolean).slice(0, 4)
        : image
          ? [image]
          : [];

    const imageSlides: MediaSlide[] = rawImages.map((url) => ({
      type: "image",
      url,
    }));

    const parsedVideo = parseVideoUrl(videoUrl);
    const videoSlide: MediaSlide | null = parsedVideo
      ? { type: "video", source: parsedVideo }
      : null;

    if (videoSlide && primaryMedia === "video") {
      return [videoSlide, ...imageSlides];
    }
    return videoSlide ? [...imageSlides, videoSlide] : imageSlides;
  }, [gallery, image, videoUrl, primaryMedia]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const [isMuted, setIsMuted] = useState(true);
  const [isPlaying, setIsPlaying] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    setActiveIndex(0);
    setFailedImages({});
    setIsPlaying(true);
  }, [slides.length, videoUrl, primaryMedia]);

  useEffect(() => {
    const activeSlide = slides[activeIndex];
    const videoEl = videoRef.current;
    if (!videoEl) return;

    videoEl.defaultMuted = true;
    videoEl.muted = isMuted;

    if (activeSlide?.type === "video" && activeSlide.source.kind === "direct") {
      if (isPlaying) {
        videoEl.play().catch(() => {
          setIsPlaying(false);
        });
      } else {
        videoEl.pause();
      }
    } else {
      videoEl.pause();
    }
  }, [activeIndex, slides, isPlaying, isMuted]);

  if (slides.length === 0) return null;

  const handlePrev = () => {
    setActiveIndex((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev === slides.length - 1 ? 0 : prev + 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(deltaX) > 40 && slides.length > 1) {
      if (deltaX < 0) handleNext();
      else handlePrev();
    }
    touchStartX.current = null;
  };

  const togglePlay = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (videoEl.paused) {
      videoEl.play().catch(() => {});
      setIsPlaying(true);
    } else {
      videoEl.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    videoEl.muted = !videoEl.muted;
    setIsMuted(videoEl.muted);
  };

  const markImageFailed = (idx: number) => {
    setFailedImages((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
  };

  const activeSlide = slides[activeIndex] || slides[0];

  return (
    <section
      aria-label={`${title} showcase`}
      className="bg-card rounded-card border border-border/80 p-3 sm:p-4 shadow-soft mb-10 space-y-3"
    >
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative w-full h-72 sm:h-96 md:h-[440px] rounded-theme overflow-hidden bg-canvas-soft select-none"
      >
        {slides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          if (slide.type === "image") {
            return (
              <Image
                key={`img-${slide.url}-${idx}`}
                src={failedImages[idx] ? "/logo-icon.jpg" : slide.url}
                alt={`${title} showcase ${idx + 1}`}
                fill
                loading="eager"
                sizes="(max-width: 768px) 100vw, 1200px"
                onError={() => markImageFailed(idx)}
                aria-hidden={!isActive}
                className={`object-cover transition-opacity duration-300 motion-reduce:transition-none ${
                  isActive ? "opacity-100 z-0" : "opacity-0 pointer-events-none z-0"
                }`}
              />
            );
          }

          if (slide.source.kind === "direct") {
            return (
              <div
                key={`vid-${slide.source.originalUrl}`}
                aria-hidden={!isActive}
                className={`absolute inset-0 bg-black transition-opacity duration-300 motion-reduce:transition-none ${
                  isActive ? "opacity-100 z-0" : "opacity-0 pointer-events-none z-0"
                }`}
              >
                <video
                  ref={videoRef}
                  src={slide.source.originalUrl}
                  autoPlay={isActive}
                  muted={isMuted}
                  loop
                  playsInline
                  onClick={togglePlay}
                  className="w-full h-full object-contain cursor-pointer"
                />
                {isActive && !isPlaying && (
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label="Play video"
                    className="absolute inset-0 m-auto z-20 w-16 h-16 rounded-full bg-ink/80 hover:bg-primary text-white border border-white/25 backdrop-blur-md shadow-elevation flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Play className="w-7 h-7 translate-x-0.5" />
                  </button>
                )}
                {isActive && (
                  <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={isPlaying ? "Pause video" : "Play video"}
                      className="min-w-[44px] min-h-[44px] rounded-button bg-ink/80 hover:bg-ink text-white border border-white/15 backdrop-blur-sm flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {isPlaying ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={isMuted ? "Unmute video" : "Mute video"}
                      className="min-w-[44px] min-h-[44px] rounded-button bg-ink/80 hover:bg-ink text-white border border-white/15 backdrop-blur-sm flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {isMuted ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          }

          if (slide.source.embedUrl) {
            const isVerticalSocial =
              slide.source.kind === "instagram" || slide.source.kind === "tiktok";
            return (
              <div
                key={`embed-${slide.source.originalUrl}`}
                aria-hidden={!isActive}
                className={`absolute inset-0 bg-black flex items-center justify-center transition-opacity duration-300 motion-reduce:transition-none ${
                  isActive ? "opacity-100 z-0" : "opacity-0 pointer-events-none z-0"
                }`}
              >
                {isActive && (
                  <div
                    className={
                      isVerticalSocial
                        ? "relative w-full max-w-[360px] h-full mx-auto overflow-hidden"
                        : "relative w-full h-full"
                    }
                  >
                    <iframe
                      src={slide.source.embedUrl}
                      title={`${title} video`}
                      className="w-full h-full border-0"
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}
              </div>
            );
          }

          return (
            <div
              key={`ext-${slide.source.originalUrl}`}
              aria-hidden={!isActive}
              className={`absolute inset-0 bg-canvas-soft flex flex-col items-center justify-center gap-3 p-6 text-center transition-opacity duration-300 motion-reduce:transition-none ${
                isActive ? "opacity-100 z-0" : "opacity-0 pointer-events-none z-0"
              }`}
            >
              <Film className="w-10 h-10 text-primary" />
              <p className="text-sm font-semibold text-ink">
                Watch {title} video showcase
              </p>
              <a
                href={slide.source.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-button bg-primary text-primary-foreground font-bold text-xs"
              >
                <span>Open Video</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          );
        })}

        {activeSlide.type === "video" && activeSlide.source.kind !== "direct" && (
          <a
            href={activeSlide.source.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Open original video"
            aria-label="Open original video"
            className="absolute top-3 right-3 z-20 min-w-[44px] min-h-[44px] rounded-button bg-ink/75 hover:bg-ink text-white backdrop-blur-sm flex items-center justify-center transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}

        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous showcase item"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 min-w-[44px] min-h-[44px] rounded-button bg-card/90 hover:bg-card text-ink border border-border/70 shadow-soft flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next showcase item"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 min-w-[44px] min-h-[44px] rounded-button bg-card/90 hover:bg-card text-ink border border-border/70 shadow-soft flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div className="absolute bottom-3 right-3 z-20 px-2.5 py-1 rounded-theme bg-ink/80 text-white text-[11px] font-mono font-semibold backdrop-blur-sm tabular-nums">
              {activeIndex + 1} / {slides.length}
            </div>
          </>
        )}
      </div>

      {slides.length > 1 && (
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
          {slides.map((slide, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <button
                key={`thumb-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={
                  slide.type === "video"
                    ? `Show ${title} video`
                    : `Show ${title} image ${idx + 1}`
                }
                aria-pressed={isSelected}
                className={`relative w-16 h-14 sm:w-24 sm:h-16 rounded-theme overflow-hidden border-2 shrink-0 transition-all motion-reduce:transition-none cursor-pointer bg-canvas-soft flex items-center justify-center ${
                  isSelected
                    ? "border-primary shadow-soft opacity-100"
                    : "border-border/70 opacity-70 hover:opacity-100"
                }`}
              >
                {slide.type === "image" ? (
                  <Image
                    src={failedImages[idx] ? "/logo-icon.jpg" : slide.url}
                    alt={`${title} thumbnail ${idx + 1}`}
                    fill
                    loading="eager"
                    sizes="96px"
                    onError={() => markImageFailed(idx)}
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-ink text-white">
                    <Play className="w-4 h-4" />
                    <span className="text-[10px] font-semibold">Video</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
