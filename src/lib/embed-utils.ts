import type { SupabaseClient } from "@supabase/supabase-js";
import { generateUuid } from "@/lib/id";
import type { Database } from "@/types/database";
import type { EmbedWidgetData } from "@/types/memo";

export interface ParsedRichEmbed extends EmbedWidgetData {
  title: string;
  defaultWidth: number;
  defaultHeight: number;
}

export function parseRichEmbedUrl(rawInput: string): ParsedRichEmbed | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const normalized = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^www\./i.test(trimmed)
      ? `https://${trimmed}`
      : trimmed;

  let urlObj: URL;
  try {
    urlObj = new URL(normalized);
  } catch {
    return null;
  }

  if (urlObj.protocol !== "http:" && urlObj.protocol !== "https:") {
    return null;
  }

  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname;

  // 1. YouTube (watch, youtu.be, shorts, embed)
  if (host.includes("youtube.com") || host === "youtu.be") {
    let videoId: string | null = null;
    if (host === "youtu.be") {
      videoId = path.split("/").filter(Boolean)[0] ?? null;
    } else if (path.startsWith("/watch")) {
      videoId = urlObj.searchParams.get("v");
    } else if (path.startsWith("/shorts/") || path.startsWith("/embed/")) {
      videoId = path.split("/")[2] ?? null;
    }
    if (videoId) {
      return {
        rawUrl: normalized,
        embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?rel=0`,
        provider: "youtube",
        title: "YouTube Video",
        defaultWidth: 560,
        defaultHeight: 356,
      };
    }
  }

  // 2. Figma (file, design, proto, board)
  if (host.includes("figma.com")) {
    return {
      rawUrl: normalized,
      embedUrl: `https://www.figma.com/embed?embed_host=memo&url=${encodeURIComponent(normalized)}`,
      provider: "figma",
      title: "Figma Interactive Preview",
      defaultWidth: 640,
      defaultHeight: 430,
    };
  }

  // 3. Loom
  if (host.includes("loom.com")) {
    const shareMatch = path.match(/\/(?:share|embed)\/([a-zA-Z0-9]+)/);
    if (shareMatch?.[1]) {
      return {
        rawUrl: normalized,
        embedUrl: `https://www.loom.com/embed/${shareMatch[1]}`,
        provider: "loom",
        title: "Loom Video Walkthrough",
        defaultWidth: 560,
        defaultHeight: 360,
      };
    }
  }

  // 4. Vimeo
  if (host.includes("vimeo.com")) {
    const vimeoMatch = path.match(/\/(\d+)/);
    if (vimeoMatch?.[1]) {
      return {
        rawUrl: normalized,
        embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
        provider: "vimeo",
        title: "Vimeo Video",
        defaultWidth: 560,
        defaultHeight: 356,
      };
    }
  }

  // 5. Google Docs / Sheets / Slides Preview
  if (host === "docs.google.com") {
    const gMatch = path.match(
      /\/(document|spreadsheets|presentation)\/d\/([a-zA-Z0-9_-]+)/
    );
    if (gMatch?.[1] && gMatch?.[2]) {
      return {
        rawUrl: normalized,
        embedUrl: `https://docs.google.com/${gMatch[1]}/d/${gMatch[2]}/preview`,
        provider: "gdocs",
        title:
          gMatch[1] === "spreadsheets"
            ? "Google Sheets Embed"
            : gMatch[1] === "presentation"
              ? "Google Slides Embed"
              : "Google Docs Embed",
        defaultWidth: 620,
        defaultHeight: 460,
      };
    }
  }

  // 6. Google Maps
  if (
    (host.includes("google.") && path.startsWith("/maps")) ||
    host === "maps.google.com"
  ) {
    const q =
      urlObj.searchParams.get("q") ||
      decodeURIComponent(path.replace(/^\/maps\/(?:place\/|search\/)?/, "").split("/")[0] || "Jakarta");
    const embedUrl = normalized.includes("/maps/embed")
      ? normalized
      : `https://maps.google.com/maps?q=${encodeURIComponent(q)}&output=embed`;
    return {
      rawUrl: normalized,
      embedUrl,
      provider: "gmaps",
      title: `Google Maps — ${q.slice(0, 32)}`,
      defaultWidth: 540,
      defaultHeight: 380,
    };
  }

  // 7. PDF Document Viewer
  if (/\.pdf(?:$|[?#])/i.test(normalized)) {
    const fileName =
      decodeURIComponent(path.split("/").pop() || "Document.pdf") ||
      "Document.pdf";
    return {
      rawUrl: normalized,
      embedUrl: normalized,
      provider: "pdf",
      title: fileName,
      defaultWidth: 580,
      defaultHeight: 680,
    };
  }

  // 8. Generic Web / App Embed
  return {
    rawUrl: normalized,
    embedUrl: normalized,
    provider: "web",
    title: host.replace(/^www\./, ""),
    defaultWidth: 580,
    defaultHeight: 420,
  };
}

/**
 * Returns true if pasted plain text is a standalone rich media URL (YouTube, Figma, Loom, Vimeo, Google Maps, or PDF)
 * that should automatically spawn an interactive Embed card when pasted onto the canvas!
 */
export function isRichMediaPasteUrl(text: string): boolean {
  const trimmed = text.trim();
  if (!/^https?:\/\/\S+$/i.test(trimmed)) return false;
  const parsed = parseRichEmbedUrl(trimmed);
  if (!parsed) return false;
  return (
    parsed.provider === "youtube" ||
    parsed.provider === "figma" ||
    parsed.provider === "loom" ||
    parsed.provider === "vimeo" ||
    parsed.provider === "gmaps" ||
    parsed.provider === "pdf"
  );
}

/**
 * Uploads a local PDF file to Supabase Storage `board-assets/<boardId>/<uuid>.pdf`
 * so collaborators can view & scroll pages directly inside the board's PDF Embed Viewer.
 */
export async function uploadPdfForBoardEmbed(
  supabase: SupabaseClient<Database>,
  boardId: string,
  file: File
): Promise<ParsedRichEmbed> {
  const path = `${boardId}/${generateUuid()}.pdf`;
  const { error } = await supabase.storage
    .from("board-assets")
    .upload(path, file, {
      contentType: "application/pdf",
      upsert: false,
    });

  if (error) {
    throw new Error(`Gagal mengunggah PDF: ${error.message}`);
  }

  const { data } = supabase.storage.from("board-assets").getPublicUrl(path);
  return {
    rawUrl: data.publicUrl,
    embedUrl: data.publicUrl,
    provider: "pdf",
    title: file.name || "Dokumen.pdf",
    defaultWidth: 580,
    defaultHeight: 680,
  };
}
