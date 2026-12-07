export type VideoSourceKind =
  | "direct"
  | "youtube"
  | "vimeo"
  | "instagram"
  | "tiktok"
  | "external";

export interface ParsedVideoSource {
  kind: VideoSourceKind;
  originalUrl: string;
  embedUrl?: string;
}

export function isValidVideoUrl(rawUrl?: string): boolean {
  if (!rawUrl) return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const u = new URL(trimmed);
    return (u.protocol === "http:" || u.protocol === "https:") && Boolean(u.hostname);
  } catch {
    return false;
  }
}

export function parseVideoUrl(rawUrl?: string): ParsedVideoSource | null {
  if (!isValidVideoUrl(rawUrl)) return null;
  const trimmed = rawUrl!.trim();

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
  const path = parsed.pathname;

  // YouTube
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be") {
    let videoId = "";
    if (host === "youtu.be") {
      videoId = path.split("/").filter(Boolean)[0] || "";
    } else if (path.startsWith("/shorts/")) {
      videoId = path.split("/")[2] || "";
    } else if (path.startsWith("/embed/")) {
      videoId = path.split("/")[2] || "";
    } else {
      videoId = parsed.searchParams.get("v") || "";
    }

    if (videoId) {
      return {
        kind: "youtube",
        originalUrl: trimmed,
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&autoplay=1&mute=1`,
      };
    }
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const match = path.match(/\/(?:video\/)?(\d+)/);
    if (match?.[1]) {
      return {
        kind: "vimeo",
        originalUrl: trimmed,
        embedUrl: `https://player.vimeo.com/video/${match[1]}?autoplay=1&muted=1`,
      };
    }
  }

  // Instagram (Reels, Posts, TV)
  if (host === "instagram.com") {
    const match = path.match(/^\/(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/);
    if (match?.[2]) {
      const segment = match[1] === "reels" ? "reel" : match[1];
      return {
        kind: "instagram",
        originalUrl: trimmed,
        embedUrl: `https://www.instagram.com/${segment}/${match[2]}/embed/`,
      };
    }
    return { kind: "instagram", originalUrl: trimmed };
  }

  // TikTok
  if (host === "tiktok.com" || host === "m.tiktok.com" || host === "vm.tiktok.com") {
    const match = path.match(/\/video\/(\d+)/);
    if (match?.[1]) {
      return {
        kind: "tiktok",
        originalUrl: trimmed,
        embedUrl: `https://www.tiktok.com/embed/v2/${match[1]}`,
      };
    }
    return { kind: "tiktok", originalUrl: trimmed };
  }

  // Direct video files (R2, CDN, MP4/WebM/MOV)
  if (/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(trimmed)) {
    return { kind: "direct", originalUrl: trimmed };
  }

  return { kind: "external", originalUrl: trimmed };
}
