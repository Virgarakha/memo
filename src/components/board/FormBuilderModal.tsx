"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { copyTextSafe, generateUuid } from "@/lib/id";
import type { Json } from "@/types/database";
import type {
  BoardForm,
  CanvasWidget,
  FormFieldDef,
  FormFieldType,
} from "@/types/memo";
import {
  Check,
  ClipboardList,
  Copy,
  ExternalLink,
  Loader2,
  Plus,
  QrCode,
  Trash2,
  X,
} from "lucide-react";

interface FormBuilderModalProps {
  boardId: string;
  boardTitle: string;
  userId: string | null;
  canEdit: boolean;
  widgets: CanvasWidget[];
  onClose: () => void;
}

const STICKY_SWATCHES = [
  "#fff394",
  "#c6f6d5",
  "#dbeafe",
  "#fce7f3",
  "#ede9fe",
  "#ffedd5",
];

const FORM_PRESETS: Array<{
  key: string;
  label: string;
  title: string;
  description: string;
  targetKind: "sticky" | "kanban" | "table";
  stickyColor: string;
  fields: FormFieldDef[];
}> = [
  {
    key: "feedback",
    label: "User Feedback",
    title: "Product Feedback & Ideas",
    description:
      "Share suggestions, pain points, or feature requests. Every submission lands live on our board.",
    targetKind: "sticky",
    stickyColor: "#fff394",
    fields: [
      {
        id: "summary",
        label: "What is your idea or feedback?",
        type: "long_text",
        required: true,
        placeholder: "Describe what would make your workflow faster...",
      },
      {
        id: "area",
        label: "Product Area",
        type: "select",
        required: true,
        options: ["Canvas", "Collaboration", "AI Sidekick", "Mobile", "Other"],
      },
      {
        id: "impact",
        label: "Impact Rating",
        type: "rating",
        required: false,
      },
    ],
  },
  {
    key: "bug",
    label: "Bug Report",
    title: "Bug & Issue Triage",
    description:
      "Report bugs directly into our sprint Kanban or board inbox.",
    targetKind: "kanban",
    stickyColor: "#fce7f3",
    fields: [
      {
        id: "title",
        label: "Bug Summary",
        type: "short_text",
        required: true,
        placeholder: "Short title describing the issue",
      },
      {
        id: "severity",
        label: "Severity",
        type: "select",
        required: true,
        options: ["Critical", "High", "Medium", "Low"],
      },
      {
        id: "steps",
        label: "Steps to Reproduce",
        type: "long_text",
        required: false,
        placeholder: "1. Go to...\n2. Click...",
      },
    ],
  },
  {
    key: "brainstorm",
    label: "Anonymous Brainstorm",
    title: "Quick Brainstorm Drop",
    description:
      "Submit your ideas anonymously — they appear immediately as sticky notes.",
    targetKind: "sticky",
    stickyColor: "#c6f6d5",
    fields: [
      {
        id: "idea",
        label: "Your Idea",
        type: "long_text",
        required: true,
        placeholder: "One concise thought per submission...",
      },
      {
        id: "theme",
        label: "Theme",
        type: "select",
        required: false,
        options: ["Quick Win", "Big Bet", "Question", "Risk"],
      },
    ],
  },
];

function parseFields(raw: Json): FormFieldDef[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item): FormFieldDef | null => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const obj = item as Record<string, unknown>;
      return {
        id: typeof obj.id === "string" ? obj.id : generateUuid(),
        label: typeof obj.label === "string" ? obj.label : "Question",
        type: (typeof obj.type === "string"
          ? obj.type
          : "short_text") as FormFieldType,
        required: Boolean(obj.required),
        placeholder:
          typeof obj.placeholder === "string" ? obj.placeholder : "",
        options: Array.isArray(obj.options)
          ? obj.options.map((o) => String(o))
          : undefined,
      };
    })
    .filter((f): f is FormFieldDef => f !== null);
}

export default function FormBuilderModal({
  boardId,
  boardTitle,
  userId,
  canEdit,
  widgets,
  onClose,
}: FormBuilderModalProps) {
  const supabase = useMemo(() => createClient(), []);
  const [forms, setForms] = useState<BoardForm[]>([]);
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Editable draft of selected form
  const [title, setTitle] = useState("Product Feedback & Ideas");
  const [description, setDescription] = useState("");
  const [targetKind, setTargetKind] = useState<"sticky" | "kanban" | "table">(
    "sticky"
  );
  const [targetWidgetId, setTargetWidgetId] = useState<string>("");
  const [stickyColor, setStickyColor] = useState("#fff394");
  const [isActive, setIsActive] = useState(true);
  const [fields, setFields] = useState<FormFieldDef[]>(FORM_PRESETS[0].fields);

  const targetCandidates = useMemo(() => {
    if (targetKind === "sticky") {
      return widgets.filter((w) => w.type === "frame");
    }
    if (targetKind === "kanban") {
      return widgets.filter((w) => w.type === "kanban");
    }
    return widgets.filter((w) => w.type === "table");
  }, [targetKind, widgets]);

  function hydrateEditor(form: BoardForm) {
    setSelectedFormId(form.id);
    setTitle(form.title);
    setDescription(form.description);
    setTargetKind(form.target_kind as "sticky" | "kanban" | "table");
    setTargetWidgetId(form.target_widget_id ?? "");
    setStickyColor(form.sticky_color || "#fff394");
    setIsActive(form.is_active);
    setFields(parseFields(form.fields));
    setShowQr(false);
    setStatusMsg(null);
  }

  useEffect(() => {
    let cancelled = false;
    async function loadForms() {
      const { data } = await supabase
        .from("board_forms")
        .select("*")
        .eq("board_id", boardId)
        .order("created_at", { ascending: false });

      if (!cancelled) {
        if (data && data.length > 0) {
          setForms(data);
          hydrateEditor(data[0]);
        }
        setLoading(false);
      }
    }
    void loadForms();
    return () => {
      cancelled = true;
    };
  }, [boardId, supabase]);

  async function handleCreatePreset(preset = FORM_PRESETS[0]) {
    if (!canEdit || saving) return;
    setSaving(true);
    setStatusMsg(null);
    const autoTarget =
      preset.targetKind === "kanban"
        ? widgets.find((w) => w.type === "kanban")?.id ?? null
        : preset.targetKind === "table"
          ? widgets.find((w) => w.type === "table")?.id ?? null
          : widgets.find((w) => w.type === "frame")?.id ?? null;

    const { data, error } = await supabase
      .from("board_forms")
      .insert({
        board_id: boardId,
        created_by: userId,
        title: preset.title,
        description: preset.description,
        target_kind: preset.targetKind,
        target_widget_id: autoTarget,
        sticky_color: preset.stickyColor,
        fields: preset.fields as unknown as NonNullable<Json>,
        is_active: true,
      })
      .select("*")
      .single();

    setSaving(false);
    if (!error && data) {
      setForms((prev) => [data, ...prev]);
      hydrateEditor(data);
      setStatusMsg("Public form created.");
    } else {
      setStatusMsg(error?.message || "Failed to create form.");
    }
  }

  async function handleSaveForm() {
    if (!selectedFormId || !canEdit || saving) return;
    setSaving(true);
    setStatusMsg(null);
    const { data, error } = await supabase
      .from("board_forms")
      .update({
        title: title.trim() || `${boardTitle} Form`,
        description: description.trim(),
        target_kind: targetKind,
        target_widget_id: targetWidgetId || null,
        sticky_color: stickyColor,
        fields: fields as unknown as NonNullable<Json>,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      })
      .eq("id", selectedFormId)
      .select("*")
      .single();

    setSaving(false);
    if (!error && data) {
      setForms((prev) => prev.map((f) => (f.id === data.id ? data : f)));
      setStatusMsg("Saved changes.");
    } else {
      setStatusMsg(error?.message || "Failed to save form.");
    }
  }

  async function handleDeleteForm(formId: string) {
    if (!canEdit) return;
    await supabase.from("board_forms").delete().eq("id", formId);
    const remaining = forms.filter((f) => f.id !== formId);
    setForms(remaining);
    if (selectedFormId === formId) {
      if (remaining.length > 0) {
        hydrateEditor(remaining[0]);
      } else {
        setSelectedFormId(null);
      }
    }
  }

  const activeForm = forms.find((f) => f.id === selectedFormId) ?? null;
  const publicUrl =
    activeForm && typeof window !== "undefined"
      ? `${window.location.origin}/form/${activeForm.id}`
      : activeForm
        ? `/form/${activeForm.id}`
        : "";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget) onClose();
      }}
      onWheel={(e) => e.stopPropagation()}
      className="fixed inset-0 z-[95] bg-black/35 flex items-center justify-center p-3 sm:p-4 select-text"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 6 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] max-h-[90dvh] flex flex-col rounded-[14px] bg-white border border-[#e4e4e0] shadow-[0_18px_54px_rgba(15,23,42,0.18)] overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#ecece9] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-[8px] bg-[#eef2ff] text-[#4262ff] flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-semibold text-[#1c1c1e] truncate">
                Public Form-to-Board Collector
              </h3>
              <p className="text-[11.5px] text-[#6e6e73] truncate">
                Share a public link — responses land live on this canvas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form builder"
            className="w-7 h-7 rounded-[6px] hover:bg-[#f3f3f1] flex items-center justify-center text-[#656871] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          {/* Left Sidebar: Existing Forms + Quick Presets */}
          <div className="sm:w-56 border-b sm:border-b-0 sm:border-r border-[#ecece9] bg-[#fafaf9] p-3 flex flex-col gap-2.5 overflow-y-auto shrink-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6e6e73]">
                Board Forms ({forms.length})
              </span>
            </div>

            {loading ? (
              <div className="py-6 flex items-center justify-center text-xs text-[#6e6e73] gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#4262ff]" />
                <span>Loading...</span>
              </div>
            ) : forms.length === 0 ? (
              <p className="text-[11.5px] text-[#6e6e73] leading-relaxed">
                No intake forms yet. Start from a template below.
              </p>
            ) : (
              <div className="space-y-1">
                {forms.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => hydrateEditor(f)}
                    className={`w-full text-left px-2.5 py-2 rounded-[8px] border text-xs transition cursor-pointer ${
                      f.id === selectedFormId
                        ? "bg-white border-[#4262ff] shadow-xs"
                        : "bg-transparent border-transparent hover:bg-white/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-medium text-[#1c1c1e] truncate">
                        {f.title}
                      </span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          f.is_active ? "bg-emerald-500" : "bg-[#c7c7cc]"
                        }`}
                      />
                    </div>
                    <p className="text-[10.5px] text-[#6e6e73] mt-0.5">
                      → {f.target_kind} · {f.submissions_count} responses
                    </p>
                  </button>
                ))}
              </div>
            )}

            {canEdit && (
              <div className="pt-2 border-t border-[#ecece9] space-y-1.5">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                  New from template
                </span>
                {FORM_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleCreatePreset(preset)}
                    className="w-full h-8 px-2.5 rounded-[7px] bg-white hover:bg-[#eef2ff] border border-[#e4e4e0] hover:border-[#4262ff]/40 text-[#1c1c1e] text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#4262ff] shrink-0" />
                    <span className="truncate">{preset.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Editor */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {!activeForm ? (
              <div className="py-12 text-center space-y-3">
                <ClipboardList className="w-8 h-8 text-[#c7c7cc] mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#1c1c1e]">
                    Collect responses directly onto your board
                  </p>
                  <p className="text-xs text-[#6e6e73] max-w-sm mx-auto">
                    Create a public intake form for bug reports, feedback, or
                    brainstorming. Anyone with the link can submit without signing in.
                  </p>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleCreatePreset(FORM_PRESETS[0])}
                    className="h-9 px-4 rounded-[8px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Feedback Form</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Shareable Public Link Bar */}
                <div className="p-3 rounded-[10px] bg-[#fafaf9] border border-[#e4e4e0] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1c1c1e]">
                      Public Form Link · {activeForm.submissions_count} submissions
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#555861] cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canEdit}
                        checked={isActive}
                        onChange={(e) => setIsActive(e.target.checked)}
                        className="accent-[#4262ff]"
                      />
                      <span>Accepting responses</span>
                    </label>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5">
                    <input
                      type="text"
                      readOnly
                      value={publicUrl}
                      className="flex-1 min-w-0 h-8 px-2.5 rounded-[7px] bg-white border border-[#dcdcd8] text-[11.5px] font-mono text-[#555861]"
                    />
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          void copyTextSafe(publicUrl);
                          setCopiedId(activeForm.id);
                          setTimeout(() => setCopiedId(null), 1800);
                        }}
                        className="flex-1 sm:flex-none h-8 px-2.5 rounded-[7px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        {copiedId === activeForm.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowQr((v) => !v)}
                        title="Show QR Code"
                        className={`h-8 px-2.5 rounded-[7px] border text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                          showQr
                            ? "border-[#4262ff] bg-[#eef2ff] text-[#4262ff]"
                            : "border-[#dcdcd8] bg-white hover:bg-[#f3f3f1] text-[#1c1c1e]"
                        }`}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>QR</span>
                      </button>
                      <a
                        href={publicUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="Open public form"
                        className="h-8 w-8 rounded-[7px] border border-[#dcdcd8] bg-white hover:bg-[#f3f3f1] text-[#1c1c1e] inline-flex items-center justify-center"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>

                  {showQr && publicUrl && (
                    <div className="pt-2 flex flex-col items-center gap-1.5 border-t border-[#ecece9]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=8&data=${encodeURIComponent(publicUrl)}`}
                        alt="Form QR Code"
                        className="w-36 h-36 rounded-[8px] border border-[#e4e4e0] bg-white"
                      />
                      <span className="text-[11px] text-[#6e6e73]">
                        Scan from any phone to submit straight to this board
                      </span>
                    </div>
                  )}
                </div>

                {/* Title & Description */}
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#555861] mb-1">
                      Form Title
                    </label>
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={title}
                      onKeyDown={(e) => e.stopPropagation()}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full h-9 px-3 rounded-[8px] border border-[#dcdcd8] text-xs font-medium text-[#1c1c1e] focus:outline-none focus:border-[#4262ff]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#555861] mb-1">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      disabled={!canEdit}
                      value={description}
                      onKeyDown={(e) => e.stopPropagation()}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Explain what respondents should submit..."
                      className="w-full p-2.5 rounded-[8px] border border-[#dcdcd8] text-xs text-[#1c1c1e] resize-none focus:outline-none focus:border-[#4262ff]"
                    />
                  </div>
                </div>

                {/* Destination Config */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11.5px] font-medium text-[#555861] mb-1">
                      Canvas Destination
                    </label>
                    <select
                      disabled={!canEdit}
                      value={targetKind}
                      onChange={(e) => {
                        setTargetKind(
                          e.target.value as "sticky" | "kanban" | "table"
                        );
                        setTargetWidgetId("");
                      }}
                      className="w-full h-9 px-2.5 rounded-[8px] border border-[#dcdcd8] bg-white text-xs font-medium text-[#1c1c1e]"
                    >
                      <option value="sticky">New Sticky Note</option>
                      <option value="kanban">Append to Kanban Card</option>
                      <option value="table">Append to Table Row</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11.5px] font-medium text-[#555861] mb-1">
                      {targetKind === "sticky"
                        ? "Target Frame (optional)"
                        : targetKind === "kanban"
                          ? "Target Kanban Board"
                          : "Target Table Widget"}
                    </label>
                    <select
                      disabled={!canEdit}
                      value={targetWidgetId}
                      onChange={(e) => setTargetWidgetId(e.target.value)}
                      className="w-full h-9 px-2.5 rounded-[8px] border border-[#dcdcd8] bg-white text-xs text-[#1c1c1e]"
                    >
                      <option value="">
                        {targetKind === "sticky"
                          ? "Place directly on canvas"
                          : targetCandidates.length === 0
                            ? "None on board (falls back to sticky)"
                            : "Select target widget..."}
                      </option>
                      {targetCandidates.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.content || `${w.type} (${w.id.slice(0, 6)})`}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {targetKind === "sticky" && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] font-medium text-[#555861]">
                      Default Sticky Color:
                    </span>
                    <div className="flex items-center gap-1.5">
                      {STICKY_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => setStickyColor(hex)}
                          style={{ backgroundColor: hex }}
                          className={`w-6 h-6 rounded-full border cursor-pointer transition ${
                            stickyColor === hex
                              ? "ring-2 ring-[#4262ff] ring-offset-1 border-[#4262ff]"
                              : "border-black/15"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Form Fields Editor */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1c1c1e]">
                      Form Fields ({fields.length})
                    </span>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() =>
                          setFields((prev) => [
                            ...prev,
                            {
                              id: `f_${generateUuid().slice(0, 6)}`,
                              label: `Question ${prev.length + 1}`,
                              type: "short_text",
                              required: false,
                              placeholder: "",
                            },
                          ])
                        }
                        className="text-xs font-semibold text-[#4262ff] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Field</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {fields.map((field, idx) => (
                      <div
                        key={field.id}
                        className="p-2.5 rounded-[9px] border border-[#e4e4e0] bg-[#fafaf9] space-y-2"
                      >
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={field.label}
                            onKeyDown={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              setFields((prev) =>
                                prev.map((f, i) =>
                                  i === idx ? { ...f, label: e.target.value } : f
                                )
                              )
                            }
                            placeholder="Field label"
                            className="flex-1 min-w-0 h-8 px-2.5 rounded-[6px] border border-[#dcdcd8] bg-white text-xs font-medium text-[#1c1c1e]"
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            <select
                              disabled={!canEdit}
                              value={field.type}
                              onChange={(e) => {
                                const nextType = e.target.value as FormFieldType;
                                setFields((prev) =>
                                  prev.map((f, i) =>
                                    i === idx
                                      ? {
                                          ...f,
                                          type: nextType,
                                          options:
                                            nextType === "select" &&
                                            (!f.options || f.options.length === 0)
                                              ? ["Option A", "Option B", "Option C"]
                                              : f.options,
                                        }
                                      : f
                                  )
                                );
                              }}
                              className="h-8 px-2 rounded-[6px] border border-[#dcdcd8] bg-white text-xs text-[#1c1c1e]"
                            >
                              <option value="short_text">Short Text</option>
                              <option value="long_text">Long Text</option>
                              <option value="select">Select Pills</option>
                              <option value="rating">1-5 Rating</option>
                              <option value="email">Email</option>
                            </select>
                            <label className="inline-flex items-center gap-1 text-[11px] text-[#555861] px-1">
                              <input
                                type="checkbox"
                                disabled={!canEdit}
                                checked={Boolean(field.required)}
                                onChange={(e) =>
                                  setFields((prev) =>
                                    prev.map((f, i) =>
                                      i === idx
                                        ? { ...f, required: e.target.checked }
                                        : f
                                    )
                                  )
                                }
                                className="accent-[#4262ff]"
                              />
                              <span>Req</span>
                            </label>
                            {canEdit && fields.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setFields((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[#8e8e93] hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {field.type === "select" && (
                          <input
                            type="text"
                            disabled={!canEdit}
                            value={(field.options ?? []).join(", ")}
                            onKeyDown={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              setFields((prev) =>
                                prev.map((f, i) =>
                                  i === idx
                                    ? {
                                        ...f,
                                        options: e.target.value
                                          .split(",")
                                          .map((s) => s.trim())
                                          .filter(Boolean),
                                      }
                                    : f
                                )
                              )
                            }
                            placeholder="Comma-separated options (e.g. High, Medium, Low)"
                            className="w-full h-7.5 px-2.5 rounded-[6px] border border-[#dcdcd8] bg-white text-[11.5px] text-[#555861]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="pt-3 border-t border-[#ecece9] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteForm(activeForm.id)}
                        className="h-8 px-2.5 rounded-[7px] text-xs font-medium text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                    {statusMsg && (
                      <span className="text-xs text-emerald-700 font-medium">
                        {statusMsg}
                      </span>
                    )}
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveForm()}
                      className="h-9 px-4 rounded-[8px] bg-[#1c1c1e] hover:bg-black disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Save Form</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
