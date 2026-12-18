import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export type ExtractedClipboardImage =
  | { kind: "blob"; blob: Blob }
  | { kind: "url"; url: string };

const IMAGE_URL_REGEX =
  /^(https?:\/\/[^\s"'<>]+\.(?:png|jpe?g|webp|gif|svg)(?:\?[^\s"'<>]*)?|data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+)$/i;

/**
 * Extracts one or more image Blobs or direct image URLs from a browser ClipboardEvent DataTransfer.
 */
export function extractAllImagesFromClipboard(
  clipboardData: DataTransfer | null
): ExtractedClipboardImage[] {
  if (!clipboardData) return [];

  const blobs: ExtractedClipboardImage[] = [];

  // 1. Direct binary image items (Screenshots, "Copy Image" from browser, OS multi-file copy)
  if (clipboardData.items && clipboardData.items.length > 0) {
    for (let i = 0; i < clipboardData.items.length; i++) {
      const item = clipboardData.items[i];
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) blobs.push({ kind: "blob", blob: file });
      }
    }
    if (blobs.length > 0) return blobs;
  }

  // 2. Files fallback
  if (clipboardData.files && clipboardData.files.length > 0) {
    for (let i = 0; i < clipboardData.files.length; i++) {
      const file = clipboardData.files[i];
      if (file.type.startsWith("image/")) {
        blobs.push({ kind: "blob", blob: file });
      }
    }
    if (blobs.length > 0) return blobs;
  }

  // 3. HTML `<img src="...">` copied from a webpage
  const html = clipboardData.getData("text/html");
  if (html) {
    const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
    if (match?.[1] && !match[1].startsWith("memo-internal://")) {
      return [{ kind: "url", url: match[1] }];
    }
  }

  // 4. Plain-text direct image URL or data:image URI
  const plain = clipboardData.getData("text/plain")?.trim();
  if (plain && IMAGE_URL_REGEX.test(plain)) {
    return [{ kind: "url", url: plain }];
  }

  return [];
}

export function extractImageFromClipboard(
  clipboardData: DataTransfer | null
): ExtractedClipboardImage | null {
  return extractAllImagesFromClipboard(clipboardData)[0] ?? null;
}

export function fitImageDisplaySize(
  naturalWidth: number,
  naturalHeight: number,
  maxSide = 440
): { width: number; height: number } {
  const nw = Math.max(40, naturalWidth || 360);
  const nh = Math.max(40, naturalHeight || 260);
  const scale = Math.min(1, maxSide / Math.max(nw, nh));
  return {
    width: Math.max(96, Math.round(nw * scale)),
    height: Math.max(72, Math.round(nh * scale)),
  };
}

export function probeImageUrlDimensions(
  url: string
): Promise<{ naturalWidth: number; naturalHeight: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      resolve({
        naturalWidth: img.naturalWidth || 400,
        naturalHeight: img.naturalHeight || 300,
      });
    };
    img.onerror = () => {
      resolve({ naturalWidth: 400, naturalHeight: 300 });
    };
    img.src = url;
  });
}

/**
 * Loads a Blob, downscales if larger than 1600px, uploads to Supabase Storage `board-assets`,
 * and returns the permanent public CDN URL (with compressed Data-URL fallback if offline).
 */
export async function processAndUploadImageBlob(params: {
  blob: Blob;
  boardId: string;
  widgetId: string;
  supabase: SupabaseClient<Database>;
  onPreviewReady: (preview: {
    previewUrl: string;
    naturalWidth: number;
    naturalHeight: number;
    displayWidth: number;
    displayHeight: number;
  }) => void;
}): Promise<{ finalUrl: string; naturalWidth: number; naturalHeight: number }> {
  const { blob, boardId, widgetId, supabase, onPreviewReady } = params;
  const objectUrl = URL.createObjectURL(blob);

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = (err) => reject(err);
    el.src = objectUrl;
  });

  const naturalWidth = img.naturalWidth || 420;
  const naturalHeight = img.naturalHeight || 300;
  const { width: displayWidth, height: displayHeight } = fitImageDisplaySize(
    naturalWidth,
    naturalHeight
  );

  // Fire 0ms optimistic render on the canvas immediately!
  onPreviewReady({
    previewUrl: objectUrl,
    naturalWidth,
    naturalHeight,
    displayWidth,
    displayHeight,
  });

  // Keep animated GIFs or SVGs as-is; downscale/compress raster images to max 1600px WebP
  const isAnimatedOrVector =
    blob.type === "image/gif" || blob.type === "image/svg+xml";

  let uploadBlob: Blob = blob;
  let ext =
    blob.type === "image/gif"
      ? "gif"
      : blob.type === "image/svg+xml"
        ? "svg"
        : blob.type === "image/jpeg"
          ? "jpg"
          : "png";
  let fallbackDataUrl: string | null = null;

  if (!isAnimatedOrVector) {
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(naturalWidth, naturalHeight));
    const targetW = Math.max(1, Math.round(naturalWidth * scale));
    const targetH = Math.max(1, Math.round(naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(img, 0, 0, targetW, targetH);
      fallbackDataUrl = canvas.toDataURL("image/webp", 0.86);
      const webpBlob = await new Promise<Blob | null>((res) =>
        canvas.toBlob((b) => res(b), "image/webp", 0.88)
      );
      if (webpBlob) {
        uploadBlob = webpBlob;
        ext = "webp";
      }
    }
  }

  const storagePath = `${boardId}/${widgetId}.${ext}`;
  const { error: uploadErr } = await supabase.storage
    .from("board-assets")
    .upload(storagePath, uploadBlob, {
      contentType: uploadBlob.type || "image/webp",
      upsert: true,
    });

  if (!uploadErr) {
    const { data: pubData } = supabase.storage
      .from("board-assets")
      .getPublicUrl(storagePath);
    if (pubData?.publicUrl) {
      setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
      return {
        finalUrl: pubData.publicUrl,
        naturalWidth,
        naturalHeight,
      };
    }
  }

  // Graceful fallback to compressed inline data URL if Storage bucket upload fails
  if (fallbackDataUrl) {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
    return {
      finalUrl: fallbackDataUrl,
      naturalWidth,
      naturalHeight,
    };
  }

  return {
    finalUrl: objectUrl,
    naturalWidth,
    naturalHeight,
  };
}
