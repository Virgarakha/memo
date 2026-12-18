"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { FormatCategoryKey } from "@/lib/miro-formats";
import {
  canUsePlanFeature,
  formatCategoryToPlanFeature,
  type PlanFeatureKey,
} from "@/lib/plans-and-templates";
import type { PlanTier } from "@/types/memo";
import {
  ChevronRight,
  Code2,
  Columns3,
  Crown,
  FileText,
  GitCompareArrows,
  GitFork,
  Grid2x2,
  Map as MapIcon,
  Network,
  Presentation,
  Smartphone,
  Sparkles,
  Table2,
  Video,
  Vote,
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
  iconColorClass: string;
  Icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  upgradeHint?: boolean;
  simplePreset?: SubmenuPreset;
  templates?: SubmenuPreset[];
  supportsSidekicks?: boolean;
  dividerBefore?: boolean;
}

const FORMAT_MENU_ENTRIES: FormatMenuEntry[] = [
  {
    key: "prototype",
    label: "Prototype",
    iconColorClass: "text-violet-600",
    Icon: Smartphone,
    upgradeHint: true,
    simplePreset: { key: "mobile_app", label: "Mobile app screen" },
    templates: [
      { key: "web_dashboard", label: "Web dashboard prototype" },
    ],
    supportsSidekicks: true,
  },
  {
    key: "diagram",
    label: "Diagram",
    iconColorClass: "text-orange-500",
    Icon: GitFork,
  },
  {
    key: "table",
    label: "Table",
    iconColorClass: "text-emerald-600",
    Icon: Table2,
    simplePreset: { key: "simple", label: "Simple table" },
    templates: [
      { key: "project_tracker", label: "Project tracker" },
      { key: "product_backlog", label: "Product backlog" },
      { key: "dependency_tracker", label: "Dependency tracker" },
    ],
    supportsSidekicks: true,
  },
  {
    key: "timeline",
    label: "Timeline",
    iconColorClass: "text-emerald-600",
    Icon: GitCompareArrows,
    simplePreset: { key: "simple", label: "Simple timeline" },
    templates: [
      { key: "quarterly_roadmap", label: "Quarterly product roadmap" },
      { key: "release_schedule", label: "Sprint release schedule" },
    ],
    supportsSidekicks: true,
  },
  {
    key: "kanban",
    label: "Kanban",
    iconColorClass: "text-emerald-600",
    Icon: Columns3,
    simplePreset: { key: "simple", label: "Simple Kanban" },
    templates: [
      { key: "sprint_board", label: "Agile sprint board" },
      { key: "bug_triage", label: "Bug triage workflow" },
    ],
    supportsSidekicks: true,
  },
  {
    key: "matrix",
    label: "Matrix",
    iconColorClass: "text-emerald-600",
    Icon: Grid2x2,
    upgradeHint: true,
    simplePreset: { key: "impact_effort", label: "Impact vs. Effort matrix" },
    templates: [
      { key: "swot", label: "SWOT analysis" },
      { key: "eisenhower", label: "Eisenhower urgency matrix" },
    ],
    supportsSidekicks: true,
  },
  {
    key: "journey",
    label: "Journey Map",
    iconColorClass: "text-emerald-600",
    Icon: MapIcon,
    upgradeHint: true,
  },
  {
    key: "doc",
    label: "Doc",
    iconColorClass: "text-sky-600",
    Icon: FileText,
  },
  {
    key: "slides",
    label: "Slides",
    iconColorClass: "text-rose-500",
    Icon: Presentation,
  },
  {
    key: "engage",
    label: "Engage activities",
    iconColorClass: "text-rose-500",
    Icon: Vote,
  },
  {
    key: "talktrack",
    label: "Talktrack",
    iconColorClass: "text-teal-600",
    Icon: Video,
  },
  {
    key: "flows",
    label: "Flows",
    iconColorClass: "text-violet-600",
    Icon: Workflow,
    badge: "New",
    dividerBefore: true,
  },
];

interface FormatsMenuProps {
  leftOffsetClass?: string;
  teamPlan?: PlanTier;
  onRequireUpgrade?: (feature: PlanFeatureKey) => void;
  onSelectPreset: (category: FormatCategoryKey, presetKey: string) => void;
  onGenerateWithSidekicks: (
    category: FormatCategoryKey,
    prompt: string
  ) => void;
  onStartTalktrack: () => void;
  onCreateMindMap?: () => void;
  onOpenEmbedModal?: () => void;
  onClose: () => void;
}

export default function FormatsMenu({
  leftOffsetClass = "left-17",
  teamPlan = "free",
  onRequireUpgrade,
  onSelectPreset,
  onGenerateWithSidekicks,
  onStartTalktrack,
  onCreateMindMap,
  onOpenEmbedModal,
  onClose,
}: FormatsMenuProps) {
  const [hoveredKey, setHoveredKey] = useState<FormatCategoryKey>("table");
  const [sidekicksTarget, setSidekicksTarget] =
    useState<FormatCategoryKey | null>(null);
  const [sidekicksPrompt, setSidekicksPrompt] = useState("");

  const activeSubmenuEntry = FORMAT_MENU_ENTRIES.find(
    (e) => e.key === hoveredKey && (e.simplePreset || e.templates)
  );

  function checkAndBlockIfLocked(category: FormatCategoryKey): boolean {
    const gated = formatCategoryToPlanFeature(category);
    if (gated && !canUsePlanFeature(teamPlan, gated)) {
      onRequireUpgrade?.(gated);
      onClose();
      return true;
    }
    return false;
  }

  function handlePrimaryClick(entry: FormatMenuEntry) {
    if (checkAndBlockIfLocked(entry.key)) return;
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
      {/* Click-outside backdrop */}
      <div
        onPointerDown={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="fixed inset-0 z-30"
      />

      {/* Miro-Style Cascading Formats Popover */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
        className={`absolute top-1/2 -translate-y-1/2 ${leftOffsetClass} z-40 flex items-center gap-3`}
      >
        {/* Column 1: Main Formats & Activities Card */}
        <motion.div
          initial={{ opacity: 0, x: -12, scale: 0.96 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -8, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 480, damping: 32 }}
          className="w-62 rounded-[20px] miro-popover py-2.5 px-2 space-y-0.5"
        >
          {FORMAT_MENU_ENTRIES.map((entry) => {
            const hasSubmenu = Boolean(entry.simplePreset || entry.templates);
            const isHovered = hoveredKey === entry.key;
            const IconComp = entry.Icon;
            const gatedFeature = formatCategoryToPlanFeature(entry.key);
            const isLocked =
              gatedFeature !== null && !canUsePlanFeature(teamPlan, gatedFeature);

            return (
              <div key={entry.key}>
                {entry.dividerBefore && (
                  <div className="my-1.5 border-t border-[#ececec] mx-2" />
                )}
                <button
                  type="button"
                  onMouseEnter={() => setHoveredKey(entry.key)}
                  onClick={() => handlePrimaryClick(entry)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-[11px] text-[13.5px] font-normal transition cursor-pointer ${
                    isHovered
                      ? "bg-[#f1f1ee] text-[#1c1c1e]"
                      : "text-[#1c1c1e] hover:bg-[#f1f1ee]"
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <IconComp
                      className={`w-4 h-4 shrink-0 ${entry.iconColorClass}`}
                    />
                    <span className="truncate">{entry.label}</span>
                    {isLocked ? (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                        <Crown className="w-2.5 h-2.5" />
                        <span>PRO</span>
                      </span>
                    ) : (
                      entry.badge && (
                        <span className="px-2 py-0.5 rounded-[6px] bg-[#f2f2f3] text-[11px] font-semibold text-[#1c1c1e] shrink-0">
                          {entry.badge}
                        </span>
                      )
                    )}
                  </span>

                  {hasSubmenu && (
                    <ChevronRight className="w-3.5 h-3.5 text-[#222428] shrink-0" />
                  )}
                </button>
              </div>
            );
          })}

          {(onCreateMindMap || onOpenEmbedModal) && (
            <>
              <div className="my-1.5 border-t border-[#ececec] mx-2" />
              {onCreateMindMap && (
                <button
                  type="button"
                  onClick={() => {
                    onCreateMindMap();
                    onClose();
                  }}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-[11px] text-[13.5px] font-normal text-[#1c1c1e] hover:bg-[#f1f1ee] transition cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Network className="w-4 h-4 shrink-0 text-[#4262ff]" />
                    <span>Mind Map</span>
                    <span className="px-1.5 py-0.5 rounded-[6px] bg-[#eef2ff] text-[10px] font-semibold text-[#4262ff]">
                      Tab/Enter
                    </span>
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
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-[11px] text-[13.5px] font-normal text-[#1c1c1e] hover:bg-[#f1f1ee] transition cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Code2 className="w-4 h-4 shrink-0 text-rose-500" />
                    <span>Embed (YouTube, Figma, PDF)</span>
                  </span>
                </button>
              )}
            </>
          )}
        </motion.div>

        {/* Column 2: Right Cascading Submenu Card (Simple + Templates + Create with Sidekicks) */}
        <AnimatePresence mode="wait">
          {activeSubmenuEntry && (
            <motion.div
              key={activeSubmenuEntry.key}
              initial={{ opacity: 0, x: -8, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -6, scale: 0.98 }}
              transition={{ type: "spring", stiffness: 500, damping: 32 }}
              className="w-60 rounded-[20px] miro-popover py-3 px-2.5 space-y-0.5"
            >
            {activeSubmenuEntry.simplePreset && (
              <button
                type="button"
                onClick={() => {
                  if (checkAndBlockIfLocked(activeSubmenuEntry.key)) return;
                  onSelectPreset(
                    activeSubmenuEntry.key,
                    activeSubmenuEntry.simplePreset!.key
                  );
                  onClose();
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[11px] text-[13.5px] font-normal text-[#1c1c1e] hover:bg-[#f1f1ee] transition cursor-pointer"
              >
                <activeSubmenuEntry.Icon className="w-4 h-4 text-[#222428] shrink-0" />
                <span>{activeSubmenuEntry.simplePreset.label}</span>
              </button>
            )}

            {activeSubmenuEntry.templates &&
              activeSubmenuEntry.templates.length > 0 && (
                <>
                  <div className="my-1.5 border-t border-[#ececec] mx-2" />
                  <p className="px-3 py-1.5 text-[12px] font-normal text-[#656b81]">
                    Templates
                  </p>
                  {activeSubmenuEntry.templates.map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => {
                        if (checkAndBlockIfLocked(activeSubmenuEntry.key)) return;
                        onSelectPreset(activeSubmenuEntry.key, tpl.key);
                        onClose();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[11px] text-[13.5px] font-normal text-[#1c1c1e] hover:bg-[#f1f1ee] transition cursor-pointer text-left"
                    >
                      <activeSubmenuEntry.Icon className="w-4 h-4 text-[#222428] shrink-0" />
                      <span className="truncate">{tpl.label}</span>
                    </button>
                  ))}
                </>
              )}

            {activeSubmenuEntry.supportsSidekicks && (
              <>
                <div className="my-1.5 border-t border-[#ececec] mx-2" />
                <button
                  type="button"
                  onClick={() => {
                    if (checkAndBlockIfLocked(activeSubmenuEntry.key)) return;
                    if (!canUsePlanFeature(teamPlan, "ai_structured_generation")) {
                      onRequireUpgrade?.("ai_structured_generation");
                      onClose();
                      return;
                    }
                    setSidekicksTarget(activeSubmenuEntry.key);
                  }}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[11px] text-[13.5px] font-normal text-[#1c1c1e] hover:bg-[#f1f1ee] transition cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Sparkles className="w-4 h-4 text-[#222428] shrink-0" />
                    <span>Create with Sidekicks</span>
                  </span>
                  {!canUsePlanFeature(teamPlan, "ai_structured_generation") && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[5px] bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                      <Crown className="w-2.5 h-2.5" />
                      <span>PRO</span>
                    </span>
                  )}
                </button>
              </>
            )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Sidekicks AI / Smart Prompt Modal */}
      <AnimatePresence>
        {sidekicksTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onPointerDown={(e) => e.stopPropagation()}
            className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ type: "spring", stiffness: 460, damping: 30 }}
              className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4"
            >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 capitalize">
                    Create {sidekicksTarget} with Sidekicks
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Deskripsikan proyek atau poin utama Anda
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSidekicksTarget(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitSidekicks} className="space-y-3">
              <textarea
                autoFocus
                rows={3}
                required
                value={sidekicksPrompt}
                onChange={(e) => setSidekicksPrompt(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Contoh: Peluncuran aplikasi kopi langganan bulanan, fitur loyalty poin, pembayaran QRIS otomatis, integrasi kurir..."
                className="w-full px-3.5 py-2.5 text-xs rounded-2xl border border-slate-200 focus:outline-none focus:border-violet-500 select-text"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSidekicksTarget(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate ke Kanvas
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
