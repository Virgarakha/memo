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

export const FREE_AI_DAILY_PROMPT_LIMIT = 5;
export const STARTER_AI_DAILY_PROMPT_LIMIT = 100;
export const FREE_AI_MAX_STICKIES = 4;
export const FREE_AI_MAX_CONTEXT_CHARS = 3_500;
export const FREE_AI_MAX_HISTORY_MESSAGES = 4;

export const FREE_ALLOWED_AI_DROP_KINDS = [
  "update_selected",
  "text",
  "shape",
  "stickies",
] as const;

export function getAiDailyPromptLimit(plan: PlanTier): number | null {
  if (plan === "business") return null;
  if (plan === "starter") return STARTER_AI_DAILY_PROMPT_LIMIT;
  return FREE_AI_DAILY_PROMPT_LIMIT;
}

export function isAiCanvasDropAllowedForPlan(
  plan: PlanTier,
  dropKind: string
): boolean {
  if (plan === "starter" || plan === "business") return true;
  return (FREE_ALLOWED_AI_DROP_KINDS as readonly string[]).includes(dropKind);
}

export type PlanFeatureKey =
  | "prototype"
  | "flows"
  | "matrix"
  | "journey"
  | "engage"
  | "talktrack"
  | "private_mode"
  | "timer"
  | "voice_huddle"
  | "team_screen_share"
  | "version_restore"
  | "export_pro"
  | "sell_paid_template"
  | "unlimited_spaces"
  | "app_connectors"
  | "ai_structured_generation"
  | "ai_personas"
  | "ai_voice_input"
  | "ai_multi_thread"
  | "ai_daily_quota";

const FEATURE_MIN_PLAN: Record<PlanFeatureKey, "starter" | "business"> = {
  prototype: "starter",
  flows: "starter",
  matrix: "starter",
  journey: "starter",
  engage: "starter",
  talktrack: "starter",
  private_mode: "starter",
  timer: "starter",
  voice_huddle: "starter",
  team_screen_share: "starter",
  version_restore: "starter",
  export_pro: "starter",
  sell_paid_template: "starter",
  unlimited_spaces: "starter",
  app_connectors: "starter",
  ai_structured_generation: "starter",
  ai_personas: "starter",
  ai_voice_input: "starter",
  ai_multi_thread: "starter",
  ai_daily_quota: "starter",
};

export function canUsePlanFeature(
  plan: PlanTier,
  feature: PlanFeatureKey
): boolean {
  const minPlan = FEATURE_MIN_PLAN[feature];
  if (minPlan === "business") {
    return plan === "business";
  }
  return plan === "starter" || plan === "business";
}

export function formatCategoryToPlanFeature(
  category: string
): PlanFeatureKey | null {
  switch (category) {
    case "prototype":
      return "prototype";
    case "flows":
      return "flows";
    case "matrix":
      return "matrix";
    case "journey":
      return "journey";
    case "engage":
      return "engage";
    case "talktrack":
      return "talktrack";
    default:
      return null;
  }
}

export function getPlanUpgradeReason(feature: PlanFeatureKey): string {
  switch (feature) {
    case "prototype":
      return "Fitur Interactive UI Prototype (Mobile & Web Wireframe) terkunci di Paket Free. Aktifkan Paket Starter atau Business untuk membuat & mengedit Prototype.";
    case "flows":
      return "Fitur AI Multi-Step Synthesis Flows terkunci di Paket Free. Aktifkan Paket Starter atau Business untuk menjalankan otomatisasi AI Flows.";
    case "matrix":
      return "Format 2x2 Matrix, SWOT & Eisenhower tersedia mulai Paket Starter.";
    case "journey":
      return "Format Customer Journey Map tersedia mulai Paket Starter.";
    case "engage":
      return "Fitur Live Voting Poll & Dot Voting Sticky tersedia mulai Paket Starter.";
    case "talktrack":
      return "Fitur rekaman video/audio walkthrough Talktrack tersedia mulai Paket Starter.";
    case "private_mode":
      return "Private Brainstorming Mode (sembunyikan sticky note kolaborator) tersedia mulai Paket Starter.";
    case "timer":
      return "Fitur Live Facilitation Timer tersedia mulai Paket Starter.";
    case "voice_huddle":
      return "Fitur Live Voice Huddle (panggilan suara WebRTC di board) tersedia mulai Paket Starter.";
    case "team_screen_share":
      return "Fitur Live Team Presentation & Share Screen ke rekan tim tersedia mulai Paket Starter.";
    case "version_restore":
      return "Pemulihan snapshot Version History tersedia mulai Paket Starter.";
    case "export_pro":
      return "Paket Free hanya mendukung Export gambar PNG. Aktifkan Paket Starter atau Business untuk Export dokumen PDF, Vector SVG, & Backup JSON.";
    case "sell_paid_template":
      return "Penjualan Template Berbayar di Marketplace tersedia mulai Paket Starter (komisi kreator 100%). Di Paket Free Anda tetap dapat mempublikasikan Template Gratis.";
    case "unlimited_spaces":
      return "Paket Free dibatasi maksimal 1 Project Space & 3 Editable Boards. Aktifkan Paket Starter atau Business untuk Unlimited Spaces & Boards.";
    case "app_connectors":
      return "Integrasi plugin AI Sidekick (/drive, /notion, /slack, /gmail) tersedia mulai Paket Starter.";
    case "ai_structured_generation":
      return "AI Sidekick di Paket Free hanya mendukung tanya-jawab, edit teks dasar, & maks. 4 sticky notes. Pembuatan otomatis Flowchart, Slide Deck, PRD/Doc, Table, Kanban, Timeline, Matrix & Prototype tersedia mulai Paket Starter.";
    case "ai_personas":
      return "Mode Persona Spesialis AI (Product Leader, UX Researcher, System Architect) tersedia mulai Paket Starter. Paket Free menggunakan General Sidekick.";
    case "ai_voice_input":
      return "Fitur dikte suara (Voice-to-Prompt) pada AI Sidekick tersedia mulai Paket Starter.";
    case "ai_multi_thread":
      return "Paket Free dibatasi 1 thread percakapan AI aktif. Multi-thread riwayat chat AI tersedia mulai Paket Starter.";
    case "ai_daily_quota":
      return `Kuota AI Sidekick Paket Free (${FREE_AI_DAILY_PROMPT_LIMIT} prompt/hari) telah habis untuk hari ini. Paket Starter menyediakan ${STARTER_AI_DAILY_PROMPT_LIMIT} prompt/hari & Business Unlimited.`;
  }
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
      "3 Active Editable Boards & 1 Project Space",
      "Kanvas dasar: Sticky, Shape, Frame/Slide, Diagram, Table, Kanban, Doc",
      `AI Sidekick Dasar (${FREE_AI_DAILY_PROMPT_LIMIT} prompt/hari, Q&A, edit teks & maks. ${FREE_AI_MAX_STICKIES} sticky)`,
      "Akses Template Gratis, Import .json & Publikasi Template Gratis",
      "Export gambar PNG (Prototype, AI Diagram/Slide, Voice & PDF terkunci)",
    ],
  },
  {
    id: "starter",
    name: "Starter",
    badge: "Populer",
    tagline: "Board tanpa batas, AI Sidekick Pro, UI Prototype & fasilitasi lengkap.",
    monthlyPriceIdr: 129_000,
    yearlyMonthlyPriceIdr: 103_000,
    editableBoardsLimit: "unlimited",
    unlocksAllPaidTemplates: false,
    accentColor: "#4262ff",
    features: [
      "Unlimited Active Editable Boards & Unlimited Project Spaces",
      `AI Sidekick Pro (${STARTER_AI_DAILY_PROMPT_LIMIT} prompt/hari, Flowchart, Slide, Doc, Table, Voice & Persona)`,
      "UI Prototype Interaktif (Mobile & Web), AI Flows, Matrix & Journey Map",
      "App Connectors (/drive, /notion, /slack), Share Screen Tim, Voting, Timer & Huddle",
      "Export PDF, Vector SVG, Backup JSON & Jual Template Berbayar (100%)",
    ],
  },
  {
    id: "business",
    name: "Business",
    badge: "All-Access",
    tagline: "Skala organisasi dengan Unlimited AI & akses penuh template berbayar.",
    monthlyPriceIdr: 259_000,
    yearlyMonthlyPriceIdr: 207_000,
    editableBoardsLimit: "unlimited",
    unlocksAllPaidTemplates: true,
    accentColor: "#050038",
    features: [
      "Unlimited AI Sidekick Pro + Semua fitur Starter & UI Prototype",
      "GRATIS All-Access ke seluruh Template Berbayar di Marketplace",
      "Unlimited Guest Editors & kolaborasi lintas tim prioritas",
      "Badge Verified Business Creator resmi di setiap template Anda",
      "Kontrol izin publik & keamanan workspace tingkat lanjut",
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
    if (nextStyle.nextFrameId) {
      nextStyle.nextFrameId = idMap.get(nextStyle.nextFrameId) ?? null;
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
