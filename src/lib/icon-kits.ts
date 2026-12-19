import type { CanvasWidget } from "@/types/memo";
import { generateUuid } from "@/lib/id";

export interface KitPresetItem {
  id: string;
  label: string;
  subtitle: string;
  category: "cloud" | "wireframe";
  badge: string;
  accentBg: string;
  accentStroke: string;
  build: (ctx: {
    boardId: string;
    pageId: string;
    x: number;
    y: number;
    baseZ: number;
    userId: string | null;
    authorName: string;
  }) => CanvasWidget[];
}

function makeShapeNode(
  ctx: {
    boardId: string;
    pageId: string;
    baseZ: number;
    userId: string | null;
    authorName: string;
  },
  opts: {
    id?: string;
    parentFrameId?: string | null;
    type?: CanvasWidget["type"];
    x: number;
    y: number;
    width: number;
    height: number;
    zOffset: number;
    content: string;
    style: CanvasWidget["style"];
  }
): CanvasWidget {
  return {
    id: opts.id ?? generateUuid(),
    board_id: ctx.boardId,
    page_id: ctx.pageId,
    parent_frame_id: opts.parentFrameId ?? null,
    type: opts.type ?? "shape",
    x: Math.round(opts.x),
    y: Math.round(opts.y),
    width: Math.round(opts.width),
    height: Math.round(opts.height),
    rotation: 0,
    z_index: ctx.baseZ + opts.zOffset,
    content: opts.content,
    style: opts.style,
    is_locked: false,
    created_by: ctx.userId,
    author_name: ctx.authorName,
  };
}

function makeCloudItem(
  id: string,
  label: string,
  subtitle: string,
  badge: string,
  accentBg: string,
  accentStroke: string
): KitPresetItem {
  return {
    id,
    label,
    subtitle,
    category: "cloud",
    badge,
    accentBg,
    accentStroke,
    build: (ctx) => [
      makeShapeNode(ctx, {
        x: ctx.x,
        y: ctx.y,
        width: 190,
        height: 82,
        zOffset: 1,
        content: `${badge}  ${label}\n${subtitle}`,
        style: {
          variant: "rounded",
          fill: accentBg,
          stroke: accentStroke,
          strokeWidth: 2,
          textColor: "#1c1c1e",
          fontSize: 13,
          iconKey: id,
        },
      }),
    ],
  };
}

export const CLOUD_ARCHITECTURE_KIT: KitPresetItem[] = [
  makeCloudItem("aws_ec2", "AWS EC2", "Compute Instance", "☁️", "#fff7ed", "#ea580c"),
  makeCloudItem("aws_s3", "AWS S3", "Object Storage", "🪣", "#fef2f2", "#dc2626"),
  makeCloudItem("aws_lambda", "AWS Lambda", "Serverless Function", "λ", "#fffbeb", "#d97706"),
  makeCloudItem("gcp_run", "Cloud Run", "Managed Container", "🚀", "#eff6ff", "#2563eb"),
  makeCloudItem("k8s_pod", "Kubernetes", "Cluster / Pod", "☸️", "#eef2ff", "#4f46e5"),
  makeCloudItem("postgres", "PostgreSQL", "Primary Relational DB", "🐘", "#f0f9ff", "#0284c7"),
  makeCloudItem("supabase", "Supabase", "Auth + DB + Realtime", "⚡", "#ecfdf5", "#059669"),
  makeCloudItem("redis", "Redis Cache", "In-Memory Store", "🧱", "#fff1f2", "#e11d48"),
  makeCloudItem("vercel", "Vercel Edge", "Next.js & CDN", "▲", "#f8fafc", "#1c1c1e"),
  makeCloudItem("lb", "Load Balancer", "Traffic Distribution", "⚖️", "#f5f3ff", "#7c3aed"),
  makeCloudItem("api_gw", "API Gateway", "REST / GraphQL / MCP", "🔌", "#ecfeff", "#0891b2"),
  makeCloudItem("queue", "Message Queue", "Async Worker Bus", "📬", "#fdf4ff", "#c026d3"),
];

export const WIREFRAME_UI_KIT: KitPresetItem[] = [
  {
    id: "wf_browser",
    label: "Browser Window",
    subtitle: "Desktop web app wireframe",
    category: "wireframe",
    badge: "🖥️",
    accentBg: "#ffffff",
    accentStroke: "#64748b",
    build: (ctx) => {
      const frameId = generateUuid();
      return [
        makeShapeNode(ctx, {
          id: frameId,
          type: "frame",
          x: ctx.x,
          y: ctx.y,
          width: 640,
          height: 420,
          zOffset: 1,
          content: "Web Screen Wireframe",
          style: { fill: "#ffffff", stroke: "#cbd5e1", borderRadius: 12 },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 20,
          y: ctx.y + 20,
          width: 600,
          height: 44,
          zOffset: 2,
          content: "Brand Logo          Product   Pricing   Docs          [ Sign in ]",
          style: { variant: "rounded", fill: "#f8fafc", stroke: "#cbd5e1", fontSize: 12, textColor: "#334155" },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 20,
          y: ctx.y + 84,
          width: 360,
          height: 150,
          zOffset: 3,
          content: "Hero Headline Goes Here\nClear subheadline explaining product value.",
          style: { variant: "rounded", fill: "#eef2ff", stroke: "#818cf8", fontSize: 14, textColor: "#1e293b" },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 400,
          y: ctx.y + 84,
          width: 220,
          height: 150,
          zOffset: 4,
          content: "[ Hero Visual / Chart ]",
          style: { variant: "rounded", fill: "#f1f5f9", stroke: "#94a3b8", fontSize: 12, textColor: "#475569" },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 20,
          y: ctx.y + 254,
          width: 188,
          height: 136,
          zOffset: 5,
          content: "Feature Card 1\nShort benefit copy",
          style: { variant: "rounded", fill: "#ffffff", stroke: "#cbd5e1", fontSize: 12, textColor: "#334155" },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 226,
          y: ctx.y + 254,
          width: 188,
          height: 136,
          zOffset: 6,
          content: "Feature Card 2\nShort benefit copy",
          style: { variant: "rounded", fill: "#ffffff", stroke: "#cbd5e1", fontSize: 12, textColor: "#334155" },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 432,
          y: ctx.y + 254,
          width: 188,
          height: 136,
          zOffset: 7,
          content: "Feature Card 3\nShort benefit copy",
          style: { variant: "rounded", fill: "#ffffff", stroke: "#cbd5e1", fontSize: 12, textColor: "#334155" },
        }),
      ];
    },
  },
  {
    id: "wf_mobile",
    label: "Mobile App Screen",
    subtitle: "iOS / Android wireframe frame",
    category: "wireframe",
    badge: "📱",
    accentBg: "#ffffff",
    accentStroke: "#4f46e5",
    build: (ctx) => {
      const frameId = generateUuid();
      return [
        makeShapeNode(ctx, {
          id: frameId,
          type: "frame",
          x: ctx.x,
          y: ctx.y,
          width: 300,
          height: 540,
          zOffset: 1,
          content: "Mobile Screen",
          style: { fill: "#ffffff", stroke: "#94a3b8", borderRadius: 28 },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 20,
          y: ctx.y + 24,
          width: 260,
          height: 44,
          zOffset: 2,
          content: "←   Screen Title   ⋯",
          style: { variant: "rounded", fill: "#f8fafc", stroke: "#cbd5e1", fontSize: 13, textColor: "#1e293b" },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 20,
          y: ctx.y + 84,
          width: 260,
          height: 130,
          zOffset: 3,
          content: "[ Banner / Primary Card ]",
          style: { variant: "rounded", fill: "#eef2ff", stroke: "#6366f1", fontSize: 13, textColor: "#312e81" },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 20,
          y: ctx.y + 230,
          width: 260,
          height: 64,
          zOffset: 4,
          content: "List Item #1  ·  Detail text",
          style: { variant: "rounded", fill: "#ffffff", stroke: "#cbd5e1", fontSize: 12, textColor: "#334155" },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 20,
          y: ctx.y + 306,
          width: 260,
          height: 64,
          zOffset: 5,
          content: "List Item #2  ·  Detail text",
          style: { variant: "rounded", fill: "#ffffff", stroke: "#cbd5e1", fontSize: 12, textColor: "#334155" },
        }),
        makeShapeNode(ctx, {
          parentFrameId: frameId,
          x: ctx.x + 20,
          y: ctx.y + 458,
          width: 260,
          height: 50,
          zOffset: 6,
          content: "Primary Action CTA",
          style: { variant: "pill", fill: "#3859ff", stroke: "#3859ff", fontSize: 13, textColor: "#ffffff" },
        }),
      ];
    },
  },
  {
    id: "wf_login",
    label: "Login Form Card",
    subtitle: "Email + Password + SSO form",
    category: "wireframe",
    badge: "🔐",
    accentBg: "#f8fafc",
    accentStroke: "#475569",
    build: (ctx) => {
      const groupId = generateUuid();
      return [
        makeShapeNode(ctx, {
          x: ctx.x,
          y: ctx.y,
          width: 300,
          height: 280,
          zOffset: 1,
          content: "",
          style: { variant: "rounded", fill: "#ffffff", stroke: "#cbd5e1", groupId, groupName: "Login Form" },
        }),
        makeShapeNode(ctx, {
          x: ctx.x + 22,
          y: ctx.y + 20,
          width: 256,
          height: 36,
          zOffset: 2,
          type: "text",
          content: "Sign in to your account",
          style: { fontSize: 16, textColor: "#1c1c1e", groupId, groupName: "Login Form" },
        }),
        makeShapeNode(ctx, {
          x: ctx.x + 22,
          y: ctx.y + 72,
          width: 256,
          height: 40,
          zOffset: 3,
          content: "Email address",
          style: { variant: "rounded", fill: "#f8fafc", stroke: "#cbd5e1", fontSize: 12, textColor: "#64748b", groupId, groupName: "Login Form" },
        }),
        makeShapeNode(ctx, {
          x: ctx.x + 22,
          y: ctx.y + 124,
          width: 256,
          height: 40,
          zOffset: 4,
          content: "Password ••••••••",
          style: { variant: "rounded", fill: "#f8fafc", stroke: "#cbd5e1", fontSize: 12, textColor: "#64748b", groupId, groupName: "Login Form" },
        }),
        makeShapeNode(ctx, {
          x: ctx.x + 22,
          y: ctx.y + 184,
          width: 256,
          height: 42,
          zOffset: 5,
          content: "Continue →",
          style: { variant: "rounded", fill: "#1c1c1e", stroke: "#1c1c1e", fontSize: 13, textColor: "#ffffff", groupId, groupName: "Login Form" },
        }),
      ];
    },
  },
  {
    id: "wf_pricing",
    label: "Pricing Tier Card",
    subtitle: "Plan card with features & CTA",
    category: "wireframe",
    badge: "💳",
    accentBg: "#eef2ff",
    accentStroke: "#4262ff",
    build: (ctx) => [
      makeShapeNode(ctx, {
        x: ctx.x,
        y: ctx.y,
        width: 240,
        height: 290,
        zOffset: 1,
        content: "PRO PLAN\n$29 / mo\n\n✓ Unlimited boards\n✓ AI Sidekick & Flows\n✓ Real-time Huddles\n\n[ Start Free Trial ]",
        style: {
          variant: "rounded",
          fill: "#ffffff",
          stroke: "#4262ff",
          strokeWidth: 2,
          fontSize: 13,
          textColor: "#1c1c1e",
        },
      }),
    ],
  },
  {
    id: "wf_modal",
    label: "Dialog Modal",
    subtitle: "Confirmation or settings dialog",
    category: "wireframe",
    badge: "🪟",
    accentBg: "#ffffff",
    accentStroke: "#64748b",
    build: (ctx) => [
      makeShapeNode(ctx, {
        x: ctx.x,
        y: ctx.y,
        width: 340,
        height: 200,
        zOffset: 1,
        content: "Modal Title\n\nExplain the action or confirmation details here.\n\n[ Cancel ]     [ Confirm Action ]",
        style: {
          variant: "rounded",
          fill: "#ffffff",
          stroke: "#94a3b8",
          strokeWidth: 1.5,
          fontSize: 13,
          textColor: "#1e293b",
        },
      }),
    ],
  },
  {
    id: "wf_navbar",
    label: "Top Navigation Bar",
    subtitle: "Header bar with logo & actions",
    category: "wireframe",
    badge: "🧭",
    accentBg: "#f8fafc",
    accentStroke: "#94a3b8",
    build: (ctx) => [
      makeShapeNode(ctx, {
        x: ctx.x,
        y: ctx.y,
        width: 620,
        height: 54,
        zOffset: 1,
        content: "● Logo       Overview    Features    Explore    Docs       [ Get Started ]",
        style: {
          variant: "rounded",
          fill: "#f8fafc",
          stroke: "#cbd5e1",
          fontSize: 13,
          textColor: "#1e293b",
        },
      }),
    ],
  },
];
