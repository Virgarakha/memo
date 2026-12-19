"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { FormatCategoryKey } from "@/lib/miro-formats";
import {
  Activity,
  BarChart3,
  Blocks,
  CalendarRange,
  ChevronRight,
  ClipboardList,
  Code2,
  Columns3,
  Cpu,
  Database,
  Dices,
  Download,
  FileText,
  Film,
  GitCompareArrows,
  GitFork,
  Grid2x2,
  LayoutTemplate,
  Map as MapIcon,
  Mic,
  Network,
  Play,
  Presentation,
  Puzzle,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stamp,
  Table2,
  Video,
  Vote,
  Wand2,
  Webhook,
  Workflow,
  X,
} from "lucide-react";

interface SubmenuPreset {
  key: string;
  label: string;
}

interface FormatMenuEntry {
  key: FormatCategoryKey;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  simplePreset?: SubmenuPreset;
  templates?: SubmenuPreset[];
  supportsSidekicks?: boolean;
  dividerBefore?: boolean;
}

const FORMAT_MENU_ENTRIES: FormatMenuEntry[] = [
  {
    key: "diagram",
    label: "Diagram",
    Icon: GitFork,
  },
  {
    key: "code",
    label: "Code & SQL → ERD",
    Icon: Code2,
    simplePreset: { key: "sql", label: "SQL schema" },
    templates: [
      { key: "typescript", label: "TypeScript snippet" },
      { key: "python", label: "Python script" },
    ],
  },
  {
    key: "artifact",
    label: "Live UI Sandbox",
    Icon: Play,
    simplePreset: { key: "dashboard", label: "KPI Dashboard" },
    templates: [
      { key: "calculator", label: "ROI Calculator" },
      { key: "landing", label: "Interactive Concept" },
    ],
  },
  {
    key: "chart",
    label: "Live Chart",
    Icon: BarChart3,
    simplePreset: { key: "linked_bundle", label: "Formula Table + Live Chart" },
    templates: [
      { key: "bar", label: "Bar Chart" },
      { key: "line", label: "Line Trend Chart" },
      { key: "donut", label: "Donut Breakdown" },
      { key: "funnel", label: "Conversion Funnel" },
    ],
  },
  {
    key: "gantt",
    label: "Gantt Roadmap",
    Icon: CalendarRange,
    simplePreset: { key: "sprint", label: "Engineering Sprint Gantt" },
    templates: [{ key: "launch", label: "Product Launch Timeline" }],
  },
  {
    key: "db_table",
    label: "DB Schema Table",
    Icon: Database,
    simplePreset: { key: "users_projects", label: "Users + Projects (1:N ERD)" },
    templates: [{ key: "single", label: "Single DB Table Node" }],
  },
  {
    key: "table",
    label: "Table",
    Icon: Table2,
    simplePreset: { key: "simple", label: "Blank table" },
    templates: [
      { key: "project_tracker", label: "Project tracker" },
      { key: "product_backlog", label: "Product backlog" },
      { key: "dependency_tracker", label: "Dependency tracker" },
    ],
    supportsSidekicks: true,
  },
  {
    key: "kanban",
    label: "Kanban",
    Icon: Columns3,
    simplePreset: { key: "simple", label: "Blank Kanban" },
    templates: [
      { key: "sprint_board", label: "Sprint board" },
      { key: "bug_triage", label: "Bug triage" },
    ],
    supportsSidekicks: true,
  },
  {
    key: "doc",
    label: "Document",
    Icon: FileText,
  },
  {
    key: "slides",
    label: "Slides",
    Icon: Presentation,
  },
  {
    key: "prototype",
    label: "Prototype",
    Icon: Smartphone,
    simplePreset: { key: "mobile_app", label: "Mobile screen" },
    templates: [{ key: "web_dashboard", label: "Web dashboard" }],
    supportsSidekicks: true,
  },
  {
    key: "timeline",
    label: "Timeline",
    Icon: GitCompareArrows,
    simplePreset: { key: "simple", label: "Simple timeline" },
    templates: [
      { key: "quarterly_roadmap", label: "Quarterly roadmap" },
      { key: "release_schedule", label: "Release schedule" },
    ],
    supportsSidekicks: true,
  },
  {
    key: "matrix",
    label: "Matrix",
    Icon: Grid2x2,
    simplePreset: { key: "impact_effort", label: "Impact vs. Effort" },
    templates: [
      { key: "swot", label: "SWOT analysis" },
      { key: "eisenhower", label: "Urgency matrix" },
    ],
    supportsSidekicks: true,
  },
  {
    key: "journey",
    label: "Journey map",
    Icon: MapIcon,
  },
  {
    key: "kpi_card",
    label: "Live KPI & API Card",
    Icon: Activity,
    simplePreset: { key: "manual", label: "Executive KPI Card" },
    templates: [
      { key: "github_repo", label: "GitHub Repo Live Stars" },
      { key: "json_api", label: "HTTPS JSON API Metric" },
      { key: "csv", label: "CSV Data Aggregation" },
    ],
  },
  {
    key: "engage",
    label: "Live Poll & Word Cloud",
    Icon: Vote,
    simplePreset: { key: "poll", label: "Multiple Choice Poll" },
    templates: [
      { key: "scale", label: "1–5 Sentiment Pulse" },
      { key: "wordcloud", label: "Live Word Cloud" },
    ],
    dividerBefore: true,
  },
  {
    key: "talktrack",
    label: "Talktrack",
    Icon: Video,
  },
  {
    key: "flows",
    label: "AI flow",
    Icon: Workflow,
  },
];

interface FormatsMenuProps {
  leftOffsetClass?: string;
  onSelectPreset: (category: FormatCategoryKey, presetKey: string) => void;
  onGenerateWithSidekicks: (
    category: FormatCategoryKey,
    prompt: string
  ) => void;
  onStartTalktrack: () => void;
  onCreateMindMap?: () => void;
  onOpenEmbedModal?: () => void;
  onOpenAiIllustration?: () => void;
  onOpenGitHubSync?: () => void;
  onOpenPrototypePlayer?: () => void;
  onOpenMcpModal?: () => void;
  onOpenInsightsDrawer?: () => void;
  onOpenTemplates?: () => void;
  onOpenStamps?: () => void;
  onOpenWorkshop?: () => void;
  onOpenComponentLibrary?: () => void;
  onOpenMeetingSynthesizer?: () => void;
  onOpenWebhooks?: () => void;
  onOpenGlobalSearch?: () => void;
  onOpenTimelapse?: () => void;
  onOpenPluginSdk?: () => void;
  onOpenExportStudio?: () => void;
  onOpenSchemaExport?: () => void;
  onOpenFacilitatorKit?: () => void;
  onOpenAuditLog?: () => void;
  onOpenFormBuilder?: () => void;
  onClose: () => void;
}

export default function FormatsMenu({
  leftOffsetClass = "sm:left-17",
  onSelectPreset,
  onGenerateWithSidekicks,
  onStartTalktrack,
  onCreateMindMap,
  onOpenEmbedModal,
  onOpenAiIllustration,
  onOpenGitHubSync,
  onOpenPrototypePlayer,
  onOpenMcpModal,
  onOpenInsightsDrawer,
  onOpenTemplates,
  onOpenStamps,
  onOpenWorkshop,
  onOpenComponentLibrary,
  onOpenMeetingSynthesizer,
  onOpenWebhooks,
  onOpenGlobalSearch,
  onOpenTimelapse,
  onOpenPluginSdk,
  onOpenExportStudio,
  onOpenSchemaExport,
  onOpenFacilitatorKit,
  onOpenAuditLog,
  onOpenFormBuilder,
  onClose,
}: FormatsMenuProps) {
  const [hoveredKey, setHoveredKey] = useState<FormatCategoryKey>("table");
  const [sidekicksTarget, setSidekicksTarget] =
    useState<FormatCategoryKey | null>(null);
  const [sidekicksPrompt, setSidekicksPrompt] = useState("");

  const activeSubmenuEntry = FORMAT_MENU_ENTRIES.find(
    (e) => e.key === hoveredKey && (e.simplePreset || e.templates)
  );

  function handlePrimaryClick(entry: FormatMenuEntry) {
    if (entry.key === "talktrack") {
      onStartTalktrack();
      onClose();
      return;
    }
    if (entry.simplePreset) {
      onSelectPreset(entry.key, entry.simplePreset.key);
      onClose();
      return;
    }
    onSelectPreset(entry.key, "default");
    onClose();
  }

  function handleSubmitSidekicks(e: React.FormEvent) {
    e.preventDefault();
    if (!sidekicksTarget || !sidekicksPrompt.trim()) return;
    onGenerateWithSidekicks(sidekicksTarget, sidekicksPrompt.trim());
    setSidekicksPrompt("");
    setSidekicksTarget(null);
    onClose();
  }

  return (
    <>
      <div
        onPointerDown={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="fixed inset-0 z-30"
      />

      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className={`absolute left-12 right-2 sm:right-auto top-[54px] sm:top-1/2 sm:-translate-y-1/2 ${leftOffsetClass} z-40 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-h-[calc(100dvh-112px)] pointer-events-none`}
      >
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -6 }}
          transition={{ duration: 0.14 }}
          className="pointer-events-auto w-full sm:w-56 max-h-[54dvh] sm:max-h-[calc(100dvh-124px)] overflow-y-auto rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_12px_32px_rgba(15,23,42,0.12)] p-1.5 space-y-0.5"
        >
          {FORMAT_MENU_ENTRIES.map((entry) => {
            const hasSubmenu = Boolean(entry.simplePreset || entry.templates);
            const isHovered = hoveredKey === entry.key;
            const IconComp = entry.Icon;

            return (
              <div key={entry.key}>
                {entry.dividerBefore && (
                  <div className="my-1 border-t border-[#ecece9] mx-1.5" />
                )}
                <button
                  type="button"
                  onMouseEnter={() => setHoveredKey(entry.key)}
                  onClick={() => handlePrimaryClick(entry)}
                  className={`w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] transition cursor-pointer ${
                    isHovered
                      ? "bg-[#f3f3f1] text-[#1c1c1e]"
                      : "text-[#1c1c1e] hover:bg-[#f3f3f1]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <IconComp className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">{entry.label}</span>
                  </span>

                  {hasSubmenu && (
                    <ChevronRight className="w-3.5 h-3.5 text-[#8e8e93] shrink-0" />
                  )}
                </button>
              </div>
            );
          })}

          {(onCreateMindMap || onOpenEmbedModal || onOpenAiIllustration) && (
            <>
              <div className="my-1 border-t border-[#ecece9] mx-1.5" />
              {onCreateMindMap && (
                <button
                  type="button"
                  onClick={() => {
                    onCreateMindMap();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Network className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span>Mind map</span>
                  </span>
                </button>
              )}
              {onOpenAiIllustration && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenAiIllustration();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#eef2ff] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Wand2 className="w-4 h-4 shrink-0 text-[#3859ff]" />
                    <span>AI illustration &amp; sticker</span>
                  </span>
                </button>
              )}
              {onOpenEmbedModal && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenEmbedModal();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Code2 className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span>Embed URL or PDF</span>
                  </span>
                </button>
              )}
            </>
          )}

          {(onOpenWorkshop ||
            onOpenComponentLibrary ||
            onOpenMeetingSynthesizer ||
            onOpenWebhooks ||
            onOpenGitHubSync ||
            onOpenPrototypePlayer ||
            onOpenMcpModal ||
            onOpenInsightsDrawer) && (
            <>
              <div className="my-1 border-t border-[#ecece9] mx-1.5" />
              <p className="px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                Apps &amp; Integrations
              </p>
              {onOpenWorkshop && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenWorkshop();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#eef2ff] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Vote className="w-4 h-4 shrink-0 text-[#3859ff]" />
                    <span className="truncate">Workshop: Voting &amp; Poker</span>
                  </span>
                </button>
              )}
              {onOpenComponentLibrary && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenComponentLibrary();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Blocks className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Components &amp; Icon Kits</span>
                  </span>
                </button>
              )}
              {onOpenMeetingSynthesizer && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenMeetingSynthesizer();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#eef2ff] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Mic className="w-4 h-4 shrink-0 text-[#3859ff]" />
                    <span className="truncate">AI Meeting-to-Board</span>
                  </span>
                </button>
              )}
              {onOpenWebhooks && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenWebhooks();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Webhook className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Webhooks &amp; GitHub Push</span>
                  </span>
                </button>
              )}
              {onOpenGlobalSearch && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenGlobalSearch();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Search className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Global Search &amp; Backlinks</span>
                  </span>
                </button>
              )}
              {onOpenTimelapse && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenTimelapse();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Film className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Board Timelapse Replay</span>
                  </span>
                </button>
              )}
              {onOpenPluginSdk && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenPluginSdk();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#eef2ff] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Puzzle className="w-4 h-4 shrink-0 text-[#3859ff]" />
                    <span className="truncate">Canvas Plugins (SDK)</span>
                  </span>
                </button>
              )}
              {onOpenFormBuilder && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenFormBuilder();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#eef2ff] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <ClipboardList className="w-4 h-4 shrink-0 text-[#4262ff]" />
                    <span className="truncate">Public Form-to-Board</span>
                  </span>
                </button>
              )}
              {onOpenExportStudio && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenExportStudio();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Download className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Export Studio (.PPTX/TSX/PRD)</span>
                  </span>
                </button>
              )}
              {onOpenSchemaExport && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenSchemaExport();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Database className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">DB Designer (SQL/Prisma/Drizzle)</span>
                  </span>
                </button>
              )}
              {onOpenFacilitatorKit && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenFacilitatorKit();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#eef2ff] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Dices className="w-4 h-4 shrink-0 text-[#3859ff]" />
                    <span className="truncate">Wheel, Team Split &amp; Audio</span>
                  </span>
                </button>
              )}
              {onOpenAuditLog && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenAuditLog();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <ShieldCheck className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Board Audit Log</span>
                  </span>
                </button>
              )}
              {onOpenGitHubSync && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenGitHubSync();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <GitFork className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Sync GitHub Issues &amp; PRs</span>
                  </span>
                </button>
              )}
              {onOpenPrototypePlayer && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenPrototypePlayer();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Smartphone className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Prototype device player</span>
                  </span>
                </button>
              )}
              {onOpenMcpModal && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenMcpModal();
                    onClose();
                  }}
                  className="w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#eef2ff] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Cpu className="w-4 h-4 shrink-0 text-[#3859ff]" />
                    <span className="truncate">Connect MCP agents</span>
                  </span>
                </button>
              )}
              {onOpenTemplates && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenTemplates();
                    onClose();
                  }}
                  className="sm:hidden w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <LayoutTemplate className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Templates</span>
                  </span>
                </button>
              )}
              {onOpenStamps && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenStamps();
                    onClose();
                  }}
                  className="sm:hidden w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Stamp className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Stamp stickers</span>
                  </span>
                </button>
              )}
              {onOpenInsightsDrawer && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenInsightsDrawer();
                    onClose();
                  }}
                  className="sm:hidden w-full h-8 flex items-center justify-between px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <BarChart3 className="w-4 h-4 shrink-0 text-[#555861]" />
                    <span className="truncate">Board insights &amp; embed</span>
                  </span>
                </button>
              )}
            </>
          )}
        </motion.div>

        <AnimatePresence mode="wait">
          {activeSubmenuEntry && (
            <motion.div
              key={activeSubmenuEntry.key}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -4 }}
              transition={{ duration: 0.12 }}
              className="pointer-events-auto w-full sm:w-54 max-h-[34dvh] sm:max-h-[calc(100dvh-124px)] overflow-y-auto rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_12px_32px_rgba(15,23,42,0.12)] p-1.5 space-y-0.5"
            >
              {activeSubmenuEntry.simplePreset && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectPreset(
                      activeSubmenuEntry.key,
                      activeSubmenuEntry.simplePreset!.key
                    );
                    onClose();
                  }}
                  className="w-full h-8 flex items-center gap-2.5 px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer"
                >
                  <activeSubmenuEntry.Icon className="w-4 h-4 text-[#555861] shrink-0" />
                  <span>{activeSubmenuEntry.simplePreset.label}</span>
                </button>
              )}

              {activeSubmenuEntry.templates &&
                activeSubmenuEntry.templates.length > 0 && (
                  <>
                    <div className="my-1 border-t border-[#ecece9] mx-1.5" />
                    <p className="px-2.5 py-1 text-[11px] text-[#8e8e93]">
                      Presets
                    </p>
                    {activeSubmenuEntry.templates.map((tpl) => (
                      <button
                        key={tpl.key}
                        type="button"
                        onClick={() => {
                          onSelectPreset(activeSubmenuEntry.key, tpl.key);
                          onClose();
                        }}
                        className="w-full h-8 flex items-center gap-2.5 px-2.5 rounded-[7px] text-[13px] text-[#1c1c1e] hover:bg-[#f3f3f1] transition cursor-pointer text-left"
                      >
                        <activeSubmenuEntry.Icon className="w-4 h-4 text-[#555861] shrink-0" />
                        <span className="truncate">{tpl.label}</span>
                      </button>
                    ))}
                  </>
                )}

              {activeSubmenuEntry.supportsSidekicks && (
                <>
                  <div className="my-1 border-t border-[#ecece9] mx-1.5" />
                  <button
                    type="button"
                    onClick={() => setSidekicksTarget(activeSubmenuEntry.key)}
                    className="w-full h-8 flex items-center gap-2.5 px-2.5 rounded-[7px] text-[13px] text-[#4262ff] hover:bg-[#eef2ff] transition cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Generate with AI...</span>
                  </button>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {sidekicksTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) setSidekicksTarget(null);
            }}
            className="fixed inset-0 z-50 bg-black/35 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 6 }}
              className="w-full max-w-[420px] rounded-[12px] bg-white border border-[#e4e4e0] shadow-[0_16px_48px_rgba(15,23,42,0.16)] overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between">
                <h3 className="text-[15px] font-semibold text-[#1c1c1e] capitalize">
                  Generate {sidekicksTarget}
                </h3>
                <button
                  type="button"
                  onClick={() => setSidekicksTarget(null)}
                  className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitSidekicks} className="p-5 space-y-3.5">
                <textarea
                  autoFocus
                  rows={3}
                  required
                  value={sidekicksPrompt}
                  onChange={(e) => setSidekicksPrompt(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Describe what to include..."
                  className="w-full px-3 py-2 text-[13px] rounded-[7px] border border-[#dcdcd8] focus:outline-none focus:border-[#4262ff] select-text"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSidekicksTarget(null)}
                    className="h-8 px-3 rounded-[7px] text-xs font-medium text-[#555861] hover:bg-[#f3f3f1] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-8 px-3.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-medium cursor-pointer"
                  >
                    Generate
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
