export type ConnectorId =
  | "gdrive"
  | "github"
  | "notion"
  | "slack"
  | "gmail";

export interface DriveSyncedFile {
  id: string;
  name: string;
  mimeType: "gdoc" | "gsheet" | "gslide" | "pdf" | "note";
  updatedAt: string;
  url?: string;
  content: string;
  source: "google_api" | "shared_link" | "workspace";
}

export interface InstalledConnectorState {
  installed: boolean;
  installedAt?: string;
  /** Optional real Google OAuth2 Bearer access token (drive.readonly) */
  accessToken?: string;
  accountEmail?: string;
  /** Live synced files (from Google Drive API, pasted Google Docs/Sheets links, or custom notes) */
  files: DriveSyncedFile[];
}

export type ConnectorsRegistryState = Record<
  ConnectorId,
  InstalledConnectorState
>;

export interface ConnectorCatalogItem {
  id: ConnectorId;
  name: string;
  author: string;
  slashCommand: string;
  shortLabel: string;
  tagline: string;
  heroPromptBefore: string;
  heroPromptAfter: string;
  accentBg: string;
}

export const CONNECTOR_CATALOG: ConnectorCatalogItem[] = [
  {
    id: "gdrive",
    name: "Google Drive Connector",
    author: "Memo",
    slashCommand: "/drive",
    shortLabel: "Google Drive",
    tagline:
      "Pull Google Docs, Sheets, Slides, and project briefs directly onto the canvas with /drive.",
    heroPromptBefore: "Pull the Q3 planning files from",
    heroPromptAfter: "into a one-page brief.",
    accentBg: "from-[#4385ff] via-[#74a9ff] to-[#bad5ff]",
  },
  {
    id: "github",
    name: "GitHub Issues & PRs",
    author: "Memo",
    slashCommand: "/github",
    shortLabel: "GitHub",
    tagline:
      "Sync live GitHub Issues and Pull Requests into Kanban boards, Tables, or AI Sidekick prompts with /github.",
    heroPromptBefore: "Turn open issues and PRs from",
    heroPromptAfter: "into a prioritized sprint Kanban board.",
    accentBg: "from-[#0f172a] via-[#334155] to-[#64748b]",
  },
  {
    id: "notion",
    name: "Notion Connector",
    author: "Memo",
    slashCommand: "/notion",
    shortLabel: "Notion",
    tagline:
      "Sinkronkan wiki produk, catatan meeting, dan database Notion ke dalam board menggunakan /notion.",
    heroPromptBefore: "Turn our product spec from",
    heroPromptAfter: "into a visual flowchart.",
    accentBg: "from-[#1e293b] via-[#475569] to-[#94a3b8]",
  },
  {
    id: "slack",
    name: "Slack Connector",
    author: "Memo",
    slashCommand: "/slack",
    shortLabel: "Slack",
    tagline:
      "Rangkum diskusi channel tim & feedback pelanggan dari Slack menjadi Sticky Notes dengan /slack.",
    heroPromptBefore: "Cluster customer feedback from",
    heroPromptAfter: "into affinity sticky notes.",
    accentBg: "from-[#4A154B] via-[#7c3aed] to-[#c4b5fd]",
  },
  {
    id: "gmail",
    name: "Gmail Connector",
    author: "Memo",
    slashCommand: "/gmail",
    shortLabel: "Gmail",
    tagline:
      "Ubah thread email klien dan action items dari Gmail menjadi Tabel Tracker dengan /gmail.",
    heroPromptBefore: "Extract client requirements from",
    heroPromptAfter: "into an action plan table.",
    accentBg: "from-[#ea4335] via-[#f87171] to-[#fecaca]",
  },
];

export const DEFAULT_GDRIVE_STARTER_FILES: DriveSyncedFile[] = [
  {
    id: "gdrive-q3-planning-brief",
    name: "Q3 Planning Brief & OKRs.gdoc",
    mimeType: "gdoc",
    updatedAt: "Hari ini, 14:20",
    source: "workspace",
    content: `Judul Dokumen: Q3 Planning Brief & Company OKRs
Tema Utama (Key Themes):
1. Peluncuran fitur kolaborasi AI real-time di seluruh workspace pelanggan.
2. Optimasi performa mobile & akses lintas perangkat dengan latensi < 100ms.
3. Ekspansi paket Enterprise & integrasi ekosistem Google Workspace.

Keputusan Penting (Decisions):
- Budget engineering Q3 dipertahankan stabil setara kuartal Q2 ($120,000/bulan).
- Rekrutmen 2 Senior Product Engineer sebelum akhir Agustus.
- Prioritas rilis pertama: modul Billing & Self-Serve Upgrade sebelum minggu ke-4 Juli.`,
  },
  {
    id: "gdrive-product-backlog-sheet",
    name: "Product Backlog & Sprint Roadmap.gsheet",
    mimeType: "gsheet",
    updatedAt: "Kemarin, 18:05",
    source: "workspace",
    content: `Spreadsheet: Product Backlog & Sprint Roadmap
Kolom: Feature | Owner | Priority | Status | Target Sprint
- Google Drive /drive Slash Integration | Virga | High | In Progress | Sprint 14
- Dedicated Slide Presentation Player | Frontend Team | High | Done | Sprint 13
- Mobile WiFi Collaboration & Image Paste | Platform Team | High | Done | Sprint 13
- Automated Weekly Executive Report | AI Team | Medium | Todo | Sprint 15
- SSO SAML Enterprise Login | Security Team | Medium | Todo | Sprint 16`,
  },
  {
    id: "gdrive-ux-research-notes",
    name: "User Research Synthesis — 15 Customer Interviews.gdoc",
    mimeType: "gdoc",
    updatedAt: "2 hari lalu",
    source: "workspace",
    content: `Temuan Riset Pengguna (15 Wawancara Tim Produk):
- Pain Point 1: Tim menghabiskan 45 menit menyalin isi Google Docs ke whiteboard secara manual setiap awal sprint.
- Pain Point 2: Diagram flowchart sering terpisah dari dokumen PRD sehingga developer kehilangan konteks.
- Opportunity 1: Perintah cepat /drive di dalam chat AI kanvas untuk menarik isi dokumen langsung menjadi Flowchart, Tabel, atau Ringkasan 1 halaman.
- Opportunity 2: Mode presentasi langsung dari Frame tanpa harus ekspor ke PowerPoint.`,
  },
];

export const CONNECTORS_STORAGE_KEY = "memo:installed-connectors-v1";

export function getInitialConnectorsState(): ConnectorsRegistryState {
  return {
    gdrive: {
      installed: false,
      files: DEFAULT_GDRIVE_STARTER_FILES,
    },
    github: {
      installed: true,
      files: [
        {
          id: "gh-virgarakha-memo",
          name: "Virgarakha/memo (Issues & PRs)",
          mimeType: "note",
          updatedAt: "Ready to sync",
          url: "https://github.com/Virgarakha/memo",
          source: "shared_link",
          content:
            "GitHub Repository: Virgarakha/memo\n- #1 [PR · OPEN] Add Antigravity MCP Streamable HTTP server (@Virgarakha) [enhancement, mcp]\n- #2 [Issue · OPEN] Multi-step AI Flow DAG execution (@Virgarakha) [ai, canvas]\n- #3 [Issue · OPEN] Mobile pinch-to-zoom & PWA offline board cache (@Virgarakha) [mobile, pwa]",
        },
      ],
    },
    notion: {
      installed: false,
      files: [
        {
          id: "notion-prd-v2",
          name: "Product Wiki & Engineering Standards",
          mimeType: "note",
          updatedAt: "Hari ini",
          source: "workspace",
          content:
            "Standar Arsitektur: Next.js App Router + Supabase PostgreSQL RLS + Realtime WebSocket Broadcast. Target SLA 99.9%.",
        },
      ],
    },
    slack: {
      installed: false,
      files: [
        {
          id: "slack-product-feedback",
          name: "#product-feedback (12 pesan terbaru)",
          mimeType: "note",
          updatedAt: "1 jam lalu",
          source: "workspace",
          content:
            "Feedback user di #product-feedback: 1) Sangat suka fitur paste screenshot Ctrl+V! 2) Minta integrasi /drive ke Google Docs. 3) Minta template flowchart otomatis dari dokumen.",
        },
      ],
    },
    gmail: {
      installed: false,
      files: [
        {
          id: "gmail-client-kickoff",
          name: "Re: Kickoff Proyek & Deliverables Q3",
          mimeType: "note",
          updatedAt: "Pagi ini",
          source: "workspace",
          content:
            "Email Klien: Mohon siapkan diagram alur sistem, timeline implementasi 4 fase, dan tabel pembagian PIC sebelum rapat Jumat pukul 10.00 WIB.",
        },
      ],
    },
  };
}

export function loadConnectorsState(): ConnectorsRegistryState {
  const base = getInitialConnectorsState();
  if (typeof window === "undefined") return base;
  try {
    const raw = window.localStorage.getItem(CONNECTORS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<ConnectorsRegistryState>;
    return {
      gdrive: {
        ...base.gdrive,
        ...(parsed.gdrive ?? {}),
        files:
          parsed.gdrive?.files && parsed.gdrive.files.length > 0
            ? parsed.gdrive.files
            : base.gdrive.files,
      },
      notion: { ...base.notion, ...(parsed.notion ?? {}) },
      github: {
        ...base.github,
        ...(parsed.github ?? {}),
        files:
          parsed.github?.files && parsed.github.files.length > 0
            ? parsed.github.files
            : base.github.files,
      },
      slack: { ...base.slack, ...(parsed.slack ?? {}) },
      gmail: { ...base.gmail, ...(parsed.gmail ?? {}) },
    };
  } catch {
    return base;
  }
}

export function saveConnectorsState(state: ConnectorsRegistryState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONNECTORS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Parses a Google Docs / Sheets / Slides / Drive URL to extract its file type and document ID.
 */
export function parseGoogleDriveUrl(
  rawUrl: string
): { id: string; kind: "gdoc" | "gsheet" | "gslide" | "gdrive" } | null {
  const trimmed = rawUrl.trim();
  const docMatch = trimmed.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/);
  if (docMatch?.[1]) return { id: docMatch[1], kind: "gdoc" };

  const sheetMatch = trimmed.match(
    /docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/
  );
  if (sheetMatch?.[1]) return { id: sheetMatch[1], kind: "gsheet" };

  const slideMatch = trimmed.match(
    /docs\.google\.com\/presentation\/d\/([a-zA-Z0-9_-]+)/
  );
  if (slideMatch?.[1]) return { id: slideMatch[1], kind: "gslide" };

  const fileMatch = trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) return { id: fileMatch[1], kind: "gdrive" };

  const openIdMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (openIdMatch?.[1] && trimmed.includes("google.com")) {
    return { id: openIdMatch[1], kind: "gdrive" };
  }

  return null;
}
