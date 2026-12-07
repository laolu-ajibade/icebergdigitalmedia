"use client";

import React, { useState, useRef } from "react";
import { UploadCloud, Trash2, AlertCircle, Loader2, Film, Star } from "lucide-react";
import { isValidVideoUrl, parseVideoUrl } from "@/lib/videoEmbed";

const MAX_VIDEO_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_VIDEO_SECONDS = 60;

interface R2VideoUploadProps {
  value: string;
  onChange: (url: string) => void;
  folder?: string;
  isPrimary?: boolean;
  onSetPrimary?: () => void;
}

function getVideoDurationSeconds(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const videoEl = document.createElement("video");
    videoEl.preload = "metadata";

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    videoEl.onloadedmetadata = () => {
      const duration = videoEl.duration;
      cleanup();
      resolve(Number.isFinite(duration) ? duration : 0);
    };

    videoEl.onerror = () => {
      cleanup();
      reject(new Error("Unable to read video metadata."));
    };

    videoEl.src = objectUrl;
  });
}

export function R2VideoUpload({
  value,
  onChange,
  folder = "categories-video",
  isPrimary = false,
  onSetPrimary,
}: R2VideoUploadProps) {
  const [linkInput, setLinkInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);

    if (file.size > MAX_VIDEO_BYTES) {
      setUploadError("Video exceeds the 15 MB upload limit. Compress it or paste a YouTube, Instagram, TikTok, or Vimeo link.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      const duration = await getVideoDurationSeconds(file);
      if (duration > MAX_VIDEO_SECONDS) {
        setUploadError(`Video is ${Math.round(duration)}s long. Direct uploads are limited to ${MAX_VIDEO_SECONDS}s (use a YouTube, Instagram, or TikTok link for longer clips).`);
        if (fileInputRef.current) fileInputRef.current.value = "";
        return;
      }
    } catch {
      // If browser cannot probe codec metadata, server still enforces 15 MB & MIME type
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Video upload failed");
      }

      onChange(data.url);
    } catch (err: any) {
      setUploadError(err.message || "Failed to upload video");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleApplyLink = () => {
    const trimmed = linkInput.trim();
    if (!trimmed) return;
    if (!isValidVideoUrl(trimmed)) {
      setUploadError("Please enter a valid http:// or https:// video URL.");
      return;
    }
    setUploadError(null);
    onChange(trimmed);
    setLinkInput("");
  };

  const parsed = parseVideoUrl(value);

  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <label className="block font-bold text-ink">
          Category Video (Optional)
        </label>
        <span className="text-[11px] text-ink-muted">
          Max 15 MB / 60s upload, or paste YouTube / Instagram / TikTok / Vimeo link
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="flex flex-1 gap-2">
          <input
            type="text"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="Paste YouTube, Instagram, TikTok, Vimeo, or MP4 URL..."
            className="flex-1 px-3.5 py-2.5 min-h-[42px] rounded-button bg-canvas-soft border border-border text-ink text-xs focus:outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={handleApplyLink}
            className="px-4 py-2.5 min-h-[42px] rounded-button bg-card border border-border hover:border-primary text-ink font-bold cursor-pointer shrink-0"
          >
            Set Link
          </button>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            onChange={handleFileChange}
            className="hidden"
            disabled={isUploading}
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-button bg-card border border-border hover:border-primary text-ink font-bold text-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            {isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
            ) : (
              <UploadCloud className="w-3.5 h-3.5 text-primary" />
            )}
            <span>{isUploading ? "Uploading..." : "Upload Video"}</span>
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="flex items-start gap-1.5 text-[11px] text-red-600">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{uploadError}</span>
        </div>
      )}

      {parsed && (
        <div className="p-3 rounded-theme border border-border bg-canvas-soft space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Film className="w-4 h-4 text-primary shrink-0" />
              <span className="font-semibold text-ink truncate max-w-[260px]">
                {parsed.originalUrl}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {onSetPrimary && (
                <button
                  type="button"
                  onClick={onSetPrimary}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-button text-[11px] font-bold cursor-pointer transition-colors ${
                    isPrimary
                      ? "bg-primary text-primary-foreground"
                      : "bg-card border border-border text-ink hover:border-primary"
                  }`}
                >
                  <Star className="w-3 h-3" />
                  <span>{isPrimary ? "Primary Media" : "Set Primary"}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onChange("")}
                className="p-1.5 rounded-button bg-red-600 hover:bg-red-700 text-white shadow-soft transition-colors cursor-pointer"
                title="Remove Video"
                aria-label="Remove Video"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {parsed.kind === "direct" ? (
            <video
              src={parsed.originalUrl}
              controls
              muted
              playsInline
              className="w-full max-h-48 rounded-theme bg-black object-contain"
            />
          ) : parsed.embedUrl ? (
            <div className="relative w-full aspect-video rounded-theme overflow-hidden bg-black">
              <iframe
                src={parsed.embedUrl}
                title="Category Video Preview"
                className="w-full h-full border-0"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <p className="text-[11px] text-ink-muted">
              External {parsed.kind} link saved. Storefront visitors will see a direct link to view this clip.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
