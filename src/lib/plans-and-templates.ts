import type { SupabaseClient } from "@supabase/supabase-js";
import { serializeBoardToSvg } from "@/lib/canvas-geometry";
import { generateUuid } from "@/lib/id";
import type { Database, Json } from "@/types/database";
import type { CanvasWidget, PlanTier } from "@/types/memo";

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  badge?: string;
  tagline: string;
  monthlyPriceIdr: number;
  yearlyMonthlyPriceIdr: number;
  editableBoardsLimit: number | "unlimited";
  unlocksAllPaidTemplates: boolean;
  features: string[];
  accentColor: string;
}

export const PLAN_CATALOG: PlanDefinition[] = [
  {
    id: "free",
    name: "Free",
    tagline: "Untuk individu & tim kecil yang baru memulai kolaborasi visual.",
    monthlyPriceIdr: 0,
    yearlyMonthlyPriceIdr: 0,
    editableBoardsLimit: 3,
    unlocksAllPaidTemplates: false,
    accentColor: "#656b81",
    features: [
      "3 Active Editable Boards (board lama otomatis View-Only)",
      "Akses seluruh Template Gratis & Import file .json",
      "Publikasi & bagikan Template ke komunitas Memoverse",
      "Kolaborasi real-time & AI Sidekick dasar",
      "Export board ke gambar PNG",
    ],
  },
  {
    id: "starter",
    name: "Starter",
    badge: "Populer",
    tagline: "Board tanpa batas & fitur fasilitasi tim lengkap seperti Miro.",
    monthlyPriceIdr: 129_000,
    yearlyMonthlyPriceIdr: 103_000,
    editableBoardsLimit: "unlimited",
    unlocksAllPaidTemplates: false,
    accentColor: "#4262ff",
    features: [
      "Unlimited Active Editable Boards (bebas kunci View-Only)",
      "Private Mode (brainstorming anonim), Voting & Timer",
      "Talktrack rekaman presentasi interaktif & Mode Slide",
      "Jual Template Berbayar dengan komisi kreator 100%",
      "Export resolusi tinggi PNG, Vector SVG & Backup JSON",
    ],
  },
  {
    id: "business",
    name: "Business",
    badge: "All-Access",
    tagline: "Skala organisasi dengan akses penuh ke seluruh template berbayar.",
    monthlyPriceIdr: 259_000,
    yearlyMonthlyPriceIdr: 207_000,
    editableBoardsLimit: "unlimited",
    unlocksAllPaidTemplates: true,
    accentColor: "#050038",
    features: [
      "Semua fitur Starter + Unlimited Spaces & Guest Editors",
      "GRATIS akses ke seluruh Template Berbayar di Marketplace",
      "AI Sidekick Pro + Semua App Connectors (/drive, /notion, /slack)",
      "Badge Verified Business Creator di setiap template Anda",
      "Kontrol izin publik & kolaborasi lintas tim prioritas",
    ],
  },
];

export const TEMPLATE_CATEGORIES = [
  "Workflow",
  "Ideation",
  "Agile & PM",
  "Engineering & Diagram",
  "Strategy & Doc",
  "Design & UX",
  "Presentation",
] as const;

export const TEMPLATE_PRICE_PRESETS = [25_000, 49_000, 99_000, 149_000];

export function formatRupiah(amount: number): string {
  if (amount <= 0) return "Gratis";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export interface PortableTemplateWidget {
  id: string;
  parent_frame_id: string | null;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  z_index: number;
  content: string;
  style: CanvasWidget["style"];
  is_locked: boolean;
}

export interface PortableTemplatePackage {
  format: "memo-template-v1";
  exportedAt: string;
  title: string;
  description: string;
  category: string;
  isPaid: boolean;
  priceIdr: number;
  creatorName: string;
  backgroundStyle: "grid" | "dots" | "blank";
  thumbnailAccent: string;
  thumbnailDataUrl?: string | null;
  widgets: PortableTemplateWidget[];
}

/**
 * Normalizes board widgets into a clean template snapshot starting near (80, 80)
 * while keeping all relative positions, parent frames, and smart connectors intact.
 */
export function serializeWidgetsForTemplate(
  widgets: Array<{
    id: string;
    parent_frame_id: string | null;
    type: string;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    z_index: number;
    content: string;
    style: unknown;
    is_locked: boolean;
  }>
): PortableTemplateWidget[] {
  if (widgets.length === 0) return [];

  const nonConnectors = widgets.filter((w) => w.type !== "connector");
  let offsetX = 0;
  let offsetY = 0;

  if (nonConnectors.length > 0) {
    const minX = Math.min(...nonConnectors.map((w) => w.x));
    const minY = Math.min(...nonConnectors.map((w) => w.y));
    offsetX = 100 - minX;
    offsetY = 100 - minY;
  }

  return [...widgets]
    .sort((a, b) => a.z_index - b.z_index)
    .map((w) => {
      const rawStyle = ((w.style ?? {}) as CanvasWidget["style"]) || {};
      const clonedStyle: CanvasWidget["style"] = { ...rawStyle };

      if (w.type === "connector") {
        if (typeof clonedStyle.endX === "number") {
          clonedStyle.endX = Math.round(clonedStyle.endX + offsetX);
        }
        if (typeof clonedStyle.endY === "number") {
          clonedStyle.endY = Math.round(clonedStyle.endY + offsetY);
        }
      }

      return {
        id: w.id,
        parent_frame_id: w.parent_frame_id,
        type: w.type,
        x: Math.round(w.x + offsetX),
        y: Math.round(w.y + offsetY),
        width: w.width,
        height: w.height,
        rotation: w.rotation || 0,
        z_index: w.z_index,
        content: w.content || "",
        style: clonedStyle,
        is_locked: Boolean(w.is_locked),
      };
    });
}

/**
 * Clones template widgets with brand-new UUIDs for a target board, returning TWO ordered batches:
 * 1) framesInsert (inserted first so parent_frame_id FKs exist in Postgres)
 * 2) restInsert (all children, stickies, tables, docs, shapes, and remapped smart connectors)
 */
export function cloneTemplateWidgetsForBoard(
  rawPayload: unknown,
  targetBoardId: string,
  userId: string | null,
  authorName: string,
  spawnOffset: { x: number; y: number } = { x: 0, y: 0 }
): {
  framesInsert: Database["public"]["Tables"]["board_widgets"]["Insert"][];
  restInsert: Database["public"]["Tables"]["board_widgets"]["Insert"][];
} {
  const list = Array.isArray(rawPayload)
    ? (rawPayload as PortableTemplateWidget[])
    : [];
  if (list.length === 0) {
    return { framesInsert: [], restInsert: [] };
  }

  const idMap = new Map<string, string>();
  for (const w of list) {
    if (w && typeof w.id === "string") {
      idMap.set(w.id, generateUuid());
    }
  }

  const framesInsert: Database["public"]["Tables"]["board_widgets"]["Insert"][] =
    [];
  const restInsert: Database["public"]["Tables"]["board_widgets"]["Insert"][] =
    [];

  list.forEach((w, idx) => {
    const newId = idMap.get(w.id) ?? generateUuid();
    const nextStyle: CanvasWidget["style"] = { ...(w.style ?? {}) };

    if (nextStyle.fromId && idMap.has(nextStyle.fromId)) {
      nextStyle.fromId = idMap.get(nextStyle.fromId)!;
    }
    if (nextStyle.toId && idMap.has(nextStyle.toId)) {
      nextStyle.toId = idMap.get(nextStyle.toId)!;
    }
    if (w.type === "connector") {
      if (typeof nextStyle.endX === "number") {
        nextStyle.endX = Math.round(nextStyle.endX + spawnOffset.x);
      }
      if (typeof nextStyle.endY === "number") {
        nextStyle.endY = Math.round(nextStyle.endY + spawnOffset.y);
      }
    }

    const row: Database["public"]["Tables"]["board_widgets"]["Insert"] = {
      id: newId,
      board_id: targetBoardId,
      parent_frame_id:
        w.parent_frame_id && idMap.has(w.parent_frame_id)
          ? idMap.get(w.parent_frame_id)!
          : null,
      type: w.type || "sticky",
      x: Math.round((w.x ?? 0) + spawnOffset.x),
      y: Math.round((w.y ?? 0) + spawnOffset.y),
      width: w.width ?? 200,
      height: w.height ?? 180,
      rotation: w.rotation ?? 0,
      z_index: typeof w.z_index === "number" ? w.z_index : idx + 1,
      content: w.content ?? "",
      style: nextStyle as unknown as NonNullable<Json>,
      is_locked: Boolean(w.is_locked),
      created_by: userId,
      author_name: authorName,
    };

    if (row.type === "frame") {
      framesInsert.push(row);
    } else {
      restInsert.push(row);
    }
  });

  return { framesInsert, restInsert };
}

/**
 * Auto-renders a board's widgets into a crisp 800x480 16:10 thumbnail PNG Blob & Data URL.
 */
export async function generateBoardThumbnailSnapshot(
  boardTitle: string,
  widgets: CanvasWidget[],
  accentBg = "#f4f5f8"
): Promise<{ blob: Blob; dataUrl: string } | null> {
  if (typeof document === "undefined") return null;

  const targetW = 800;
  const targetH = 480;
  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = accentBg || "#f4f5f8";
  ctx.fillRect(0, 0, targetW, targetH);

  // Subtle dot grid on cover
  ctx.fillStyle = "rgba(5, 0, 56, 0.10)";
  for (let gx = 16; gx < targetW; gx += 20) {
    for (let gy = 16; gy < targetH; gy += 20) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (widgets.length > 0) {
    try {
      const { svg, width, height } = serializeBoardToSvg(boardTitle, widgets);
      const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);

      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const pad = 28;
          const availW = targetW - pad * 2;
          const availH = targetH - pad * 2;
          const scale = Math.min(availW / Math.max(1, width), availH / Math.max(1, height));
          const drawW = width * scale;
          const drawH = height * scale;
          const dx = (targetW - drawW) / 2;
          const dy = (targetH - drawH) / 2;
          ctx.drawImage(img, dx, dy, drawW, drawH);
          URL.revokeObjectURL(url);
          resolve();
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve();
        };
        img.src = url;
      });
    } catch {
      // Fallback to stylized accent cover
    }
  }

  const dataUrl = canvas.toDataURL("image/webp", 0.88);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/webp", 0.88)
  );
  if (!blob) return null;
  return { blob, dataUrl };
}

/**
 * Resizes/compresses an uploaded custom thumbnail File/Blob to 800x480 cover & uploads to Supabase Storage.
 */
export async function processCustomThumbnailFile(
  file: File
): Promise<{ blob: Blob; dataUrl: string }> {
  const targetW = 800;
  const targetH = 480;

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas 2D tidak tersedia."));
        return;
      }

      // Cover crop (center-aligned)
      const scale = Math.max(targetW / img.width, targetH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;
      ctx.fillStyle = "#f4f5f8";
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, dx, dy, drawW, drawH);

      const dataUrl = canvas.toDataURL("image/webp", 0.88);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Gagal mengonversi gambar thumbnail."));
            return;
          }
          resolve({ blob, dataUrl });
        },
        "image/webp",
        0.88
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("File gambar tidak valid."));
    };
    img.src = url;
  });
}

export async function uploadTemplateThumbnailToStorage(
  supabase: SupabaseClient<Database>,
  userId: string,
  blob: Blob
): Promise<string> {
  const path = `${userId}/${generateUuid()}.webp`;
  const { error } = await supabase.storage
    .from("template-thumbnails")
    .upload(path, blob, {
      contentType: "image/webp",
      upsert: true,
    });

  if (error) {
    throw new Error(`Gagal mengunggah thumbnail: ${error.message}`);
  }

  const { data } = supabase.storage
    .from("template-thumbnails")
    .getPublicUrl(path);
  return data.publicUrl;
}

export function downloadPortableTemplateJson(
  pkg: PortableTemplatePackage
): void {
  const slug =
    pkg.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "memo-template";
  const blob = new Blob([JSON.stringify(pkg, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug}.memo-template.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 600);
}

export function parsePortableTemplateJson(
  rawText: string
): PortableTemplatePackage {
  const parsed = JSON.parse(rawText) as Partial<PortableTemplatePackage> & {
    widgets?: unknown[];
    version?: number;
  };

  if (!Array.isArray(parsed.widgets)) {
    throw new Error(
      "File JSON tidak memiliki daftar widgets template yang valid."
    );
  }

  return {
    format: "memo-template-v1",
    exportedAt: parsed.exportedAt || new Date().toISOString(),
    title:
      typeof parsed.title === "string" && parsed.title.trim()
        ? parsed.title.trim()
        : "Imported Template",
    description:
      typeof parsed.description === "string" ? parsed.description : "",
    category:
      typeof parsed.category === "string" && parsed.category.trim()
        ? parsed.category
        : "Workflow",
    isPaid: Boolean(parsed.isPaid),
    priceIdr: typeof parsed.priceIdr === "number" ? parsed.priceIdr : 0,
    creatorName:
      typeof parsed.creatorName === "string" && parsed.creatorName.trim()
        ? parsed.creatorName
        : "Community Creator",
    backgroundStyle:
      parsed.backgroundStyle === "dots" || parsed.backgroundStyle === "blank"
        ? parsed.backgroundStyle
        : "grid",
    thumbnailAccent:
      typeof parsed.thumbnailAccent === "string"
        ? parsed.thumbnailAccent
        : "#fde047",
    thumbnailDataUrl:
      typeof parsed.thumbnailDataUrl === "string"
        ? parsed.thumbnailDataUrl
        : null,
    widgets: serializeWidgetsForTemplate(
      parsed.widgets as Parameters<typeof serializeWidgetsForTemplate>[0]
    ),
  };
}
