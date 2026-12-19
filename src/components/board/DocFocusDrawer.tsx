"use client";

import React, { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckSquare,
  Code2,
  Copy,
  Download,
  FileText,
  Heading2,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Quote,
  Square,
  Trash2,
  Type,
  Upload,
  X,
} from "lucide-react";
import type {
  CanvasWidget,
  DocBlockItem,
  DocBlockKind,
  DocWidgetData,
  WidgetStyle,
} from "@/types/memo";
import { generateUuid, copyTextSafe } from "@/lib/id";
import {
  parseMarkdownToDoc,
  serializeDocToMarkdown,
} from "@/lib/doc-markdown";

interface DocFocusDrawerProps {
  widget: CanvasWidget;
  canEdit: boolean;
  onUpdateWidget: (
    widgetId: string,
    patch: { content?: string; style?: WidgetStyle; height?: number }
  ) => void;
  onClose: () => void;
}

interface SlashCommandOption {
  kind: DocBlockKind;
  label: string;
  hint: string;
  slash: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const SLASH_OPTIONS: SlashCommandOption[] = [
  {
    kind: "heading",
    label: "Heading",
    hint: "Section title",
    slash: "/heading",
    Icon: Heading2,
  },
  {
    kind: "paragraph",
    label: "Text",
    hint: "Plain paragraph",
    slash: "/text",
    Icon: Type,
  },
  {
    kind: "todo",
    label: "Checklist",
    hint: "Trackable task item",
    slash: "/todo",
    Icon: CheckSquare,
  },
  {
    kind: "callout",
    label: "Callout Box",
    hint: "Highlight a key note or warning",
    slash: "/callout",
    Icon: AlertCircle,
  },
  {
    kind: "code",
    label: "Code Block",
    hint: "Monospace snippet",
    slash: "/code",
    Icon: Code2,
  },
  {
    kind: "quote",
    label: "Quote",
    hint: "Styled blockquote",
    slash: "/quote",
    Icon: Quote,
  },
  {
    kind: "divider",
    label: "Divider",
    hint: "Horizontal section separator",
    slash: "/divider",
    Icon: Minus,
  },
];

export default function DocFocusDrawer({
  widget,
  canEdit,
  onUpdateWidget,
  onClose,
}: DocFocusDrawerProps) {
  const editable = canEdit && !widget.is_locked;
  const [fullWidth, setFullWidth] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [slashBlockId, setSlashBlockId] = useState<string | null>(null);
  const [slashQuery, setSlashQuery] = useState("");
  const [slashActiveIdx, setSlashActiveIdx] = useState(0);
  const mdInputRef = useRef<HTMLInputElement | null>(null);

  const data: DocWidgetData = useMemo(
    () =>
      widget.style.docData ?? {
        subtitle: "",
        blocks: [],
      },
    [widget.style.docData]
  );

  const filteredSlash = useMemo(() => {
    const q = slashQuery.trim().toLowerCase();
    if (!q) return SLASH_OPTIONS;
    return SLASH_OPTIONS.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.slash.toLowerCase().includes(q) ||
        o.kind.includes(q)
    );
  }, [slashQuery]);

  const stats = useMemo(() => {
    let words = 0;
    let todosTotal = 0;
    let todosDone = 0;
    for (const blk of data.blocks) {
      if (blk.text.trim()) {
        words += blk.text.trim().split(/\s+/).length;
      }
      if (blk.kind === "todo") {
        todosTotal++;
        if (blk.checked) todosDone++;
      }
    }
    return { words, todosTotal, todosDone };
  }, [data.blocks]);

  function commitDocData(
    nextDoc: DocWidgetData,
    nextTitle?: string
  ) {
    const estimatedHeight = Math.max(
      widget.height,
      160 + nextDoc.blocks.length * 48
    );
    onUpdateWidget(widget.id, {
      ...(nextTitle !== undefined ? { content: nextTitle } : {}),
      height: Math.min(1200, estimatedHeight),
      style: {
        ...widget.style,
        docData: nextDoc,
      },
    });
  }

  function updateBlock(blockId: string, patch: Partial<DocBlockItem>) {
    const nextBlocks = data.blocks.map((b) =>
      b.id === blockId ? { ...b, ...patch } : b
    );
    commitDocData({ ...data, blocks: nextBlocks });
  }

  function insertBlock(kind: DocBlockKind, afterIndex?: number) {
    const newBlock: DocBlockItem = {
      id: generateUuid(),
      kind,
      text: "",
      ...(kind === "todo" ? { checked: false } : {}),
      ...(kind === "callout" ? { calloutTone: "info" } : {}),
      ...(kind === "code" ? { codeLanguage: "typescript" } : {}),
    };
    const nextBlocks = [...data.blocks];
    if (afterIndex !== undefined && afterIndex >= 0 && afterIndex < nextBlocks.length) {
      nextBlocks.splice(afterIndex + 1, 0, newBlock);
    } else {
      nextBlocks.push(newBlock);
    }
    commitDocData({ ...data, blocks: nextBlocks });
  }

  function transformBlockKind(blockId: string, kind: DocBlockKind) {
    const nextBlocks = data.blocks.map((b) =>
      b.id === blockId
        ? {
            ...b,
            kind,
            text: b.text.startsWith("/") ? "" : b.text,
            ...(kind === "todo" ? { checked: b.checked ?? false } : {}),
            ...(kind === "callout"
              ? { calloutTone: b.calloutTone ?? "info" }
              : {}),
            ...(kind === "code"
              ? { codeLanguage: b.codeLanguage ?? "typescript" }
              : {}),
          }
        : b
    );
    commitDocData({ ...data, blocks: nextBlocks });
    setSlashBlockId(null);
    setSlashQuery("");
    setSlashActiveIdx(0);
  }

  function moveBlock(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= data.blocks.length) return;
    const nextBlocks = [...data.blocks];
    const [item] = nextBlocks.splice(idx, 1);
    nextBlocks.splice(target, 0, item);
    commitDocData({ ...data, blocks: nextBlocks });
  }

  function removeBlock(blockId: string) {
    const nextBlocks = data.blocks.filter((b) => b.id !== blockId);
    commitDocData({ ...data, blocks: nextBlocks });
  }

  function handleBlockTextChange(blk: DocBlockItem, value: string) {
    updateBlock(blk.id, { text: value });
    if (value.startsWith("/")) {
      setSlashBlockId(blk.id);
      setSlashQuery(value.slice(1));
      setSlashActiveIdx(0);
    } else if (slashBlockId === blk.id) {
      setSlashBlockId(null);
      setSlashQuery("");
    }
  }

  function handleBlockKeyDown(
    e: React.KeyboardEvent,
    blk: DocBlockItem,
    idx: number
  ) {
    if (slashBlockId === blk.id && filteredSlash.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSlashActiveIdx((cur) => (cur + 1) % filteredSlash.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSlashActiveIdx(
          (cur) => (cur - 1 + filteredSlash.length) % filteredSlash.length
        );
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const picked = filteredSlash[slashActiveIdx] ?? filteredSlash[0];
        if (picked) transformBlockKind(blk.id, picked.kind);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setSlashBlockId(null);
        return;
      }
    }

    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      blk.kind !== "code" &&
      blk.kind !== "callout" &&
      blk.kind !== "quote"
    ) {
      e.preventDefault();
      insertBlock(blk.kind === "todo" ? "todo" : "paragraph", idx);
    }
  }

  function handleExportMarkdown() {
    const md = serializeDocToMarkdown(widget.content || "Memo Document", data);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(widget.content || "memo-doc")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "memo-doc"}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function handleCopyMarkdown() {
    const md = serializeDocToMarkdown(widget.content || "Memo Document", data);
    void copyTextSafe(md);
    setCopiedMd(true);
    window.setTimeout(() => setCopiedMd(false), 1800);
  }

  async function handleImportMarkdownFile(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !editable) return;
    const text = await file.text();
    const parsed = parseMarkdownToDoc(text);
    if (parsed.blocks.length === 0) return;
    commitDocData(
      {
        subtitle: parsed.subtitle ?? data.subtitle,
        blocks: parsed.blocks,
      },
      parsed.title ?? widget.content
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[1px] flex justify-end"
    >
      <input
        ref={mdInputRef}
        type="file"
        accept=".md,.markdown,.txt,text/markdown"
        className="hidden"
        onChange={(e) => void handleImportMarkdownFile(e)}
      />

      <motion.aside
        initial={{ x: 40, opacity: 0.85 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 40, opacity: 0 }}
        transition={{ type: "spring", stiffness: 440, damping: 34 }}
        onClick={(e) => e.stopPropagation()}
        className={`h-full bg-white border-l border-[#e4e4e0] shadow-[-16px_0_48px_rgba(15,23,42,0.16)] flex flex-col transition-all ${
          fullWidth ? "w-full max-w-[920px]" : "w-full max-w-[580px]"
        }`}
      >
        {/* Top Focus Bar */}
        <header className="h-13 px-4 sm:px-5 border-b border-[#ecece9] flex items-center justify-between gap-2 shrink-0 bg-[#fafaf9]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </span>
            <span className="text-xs font-semibold text-[#1c1c1e] truncate">
              Doc Focus Editor
            </span>
            <span className="hidden sm:inline text-[11px] text-[#8e8e93]">
              · {stats.words} words
              {stats.todosTotal > 0
                ? ` · ${stats.todosDone}/${stats.todosTotal} tasks`
                : ""}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              title="Copy as Markdown"
              className="h-7.5 px-2.5 rounded-lg border border-[#e4e4e0] bg-white hover:bg-[#f4f4f2] text-[11.5px] font-medium text-[#1c1c1e] inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedMd ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#656871]" />
                  <span className="hidden sm:inline">Copy MD</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportMarkdown}
              title="Export .md file"
              className="h-7.5 px-2.5 rounded-lg border border-[#e4e4e0] bg-white hover:bg-[#f4f4f2] text-[11.5px] font-medium text-[#1c1c1e] inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#656871]" />
              <span className="hidden sm:inline">Export .md</span>
            </button>

            {editable && (
              <button
                type="button"
                onClick={() => mdInputRef.current?.click()}
                title="Import Markdown (.md)"
                className="h-7.5 px-2.5 rounded-lg border border-[#e4e4e0] bg-white hover:bg-[#f4f4f2] text-[11.5px] font-medium text-[#1c1c1e] inline-flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#656871]" />
                <span className="hidden sm:inline">Import</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setFullWidth((v) => !v)}
              title={fullWidth ? "Side drawer width" : "Expand focus width"}
              className="hidden sm:flex w-7.5 h-7.5 rounded-lg hover:bg-[#eeeeeb] text-[#555861] items-center justify-center cursor-pointer"
            >
              {fullWidth ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close doc editor"
              className="w-7.5 h-7.5 rounded-lg hover:bg-[#eeeeeb] text-[#555861] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Document Paper */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-10 py-7">
          <div className="max-w-[680px] mx-auto space-y-5">
            {/* Title & Subtitle */}
            <div className="space-y-1.5 border-b border-[#ecece9] pb-4">
              {editable ? (
                <input
                  type="text"
                  value={widget.content}
                  onChange={(e) =>
                    onUpdateWidget(widget.id, { content: e.target.value })
                  }
                  placeholder="Untitled Document"
                  className="w-full text-[26px] sm:text-[30px] font-bold tracking-tight text-[#1c1c1e] bg-transparent focus:outline-none placeholder:text-[#c7c7cc]"
                />
              ) : (
                <h1 className="text-[28px] font-bold tracking-tight text-[#1c1c1e]">
                  {widget.content || "Untitled Document"}
                </h1>
              )}

              {editable ? (
                <input
                  type="text"
                  value={data.subtitle || ""}
                  onChange={(e) =>
                    commitDocData({ ...data, subtitle: e.target.value })
                  }
                  placeholder="Add a subtitle or summary..."
                  className="w-full text-[13.5px] text-[#656871] bg-transparent focus:outline-none placeholder:text-[#aeaeb2]"
                />
              ) : (
                data.subtitle && (
                  <p className="text-[13.5px] text-[#656871]">{data.subtitle}</p>
                )
              )}
            </div>

            {/* Blocks */}
            <div className="space-y-3">
              {data.blocks.map((blk, idx) => (
                <div
                  key={blk.id}
                  className="group relative flex items-start gap-2"
                >
                  {/* Reorder / Delete Gutter */}
                  {editable && (
                    <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 pt-1.5 shrink-0 transition">
                      <button
                        type="button"
                        onClick={() => moveBlock(idx, -1)}
                        disabled={idx === 0}
                        title="Move up"
                        className="w-5 h-5 rounded hover:bg-[#f2f2ef] disabled:opacity-30 text-[#8e8e93] flex items-center justify-center cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBlock(idx, 1)}
                        disabled={idx === data.blocks.length - 1}
                        title="Move down"
                        className="w-5 h-5 rounded hover:bg-[#f2f2ef] disabled:opacity-30 text-[#8e8e93] flex items-center justify-center cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* Block Content */}
                  <div className="flex-1 min-w-0 relative">
                    {blk.kind === "heading" && (
                      <input
                        type="text"
                        readOnly={!editable}
                        value={blk.text}
                        onChange={(e) =>
                          handleBlockTextChange(blk, e.target.value)
                        }
                        onKeyDown={(e) => handleBlockKeyDown(e, blk, idx)}
                        placeholder="Heading — or type / for commands"
                        className="w-full text-[19px] font-bold text-[#1c1c1e] bg-transparent focus:outline-none py-0.5 placeholder:text-[#c7c7cc]"
                      />
                    )}

                    {blk.kind === "paragraph" && (
                      <textarea
                        rows={Math.max(1, blk.text.split("\n").length)}
                        readOnly={!editable}
                        value={blk.text}
                        onChange={(e) =>
                          handleBlockTextChange(blk, e.target.value)
                        }
                        onKeyDown={(e) => handleBlockKeyDown(e, blk, idx)}
                        placeholder="Write something, or type '/' for commands..."
                        className="w-full text-[14.5px] leading-relaxed text-[#2c2c2e] bg-transparent resize-none focus:outline-none py-0.5 placeholder:text-[#b4b4ba]"
                      />
                    )}

                    {blk.kind === "todo" && (
                      <div className="flex items-start gap-2.5 py-0.5">
                        <button
                          type="button"
                          disabled={!editable}
                          onClick={() =>
                            updateBlock(blk.id, { checked: !blk.checked })
                          }
                          className="mt-1 text-[#3859ff] cursor-pointer shrink-0"
                        >
                          {blk.checked ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4 text-[#aeaeb2]" />
                          )}
                        </button>
                        <input
                          type="text"
                          readOnly={!editable}
                          value={blk.text}
                          onChange={(e) =>
                            handleBlockTextChange(blk, e.target.value)
                          }
                          onKeyDown={(e) => handleBlockKeyDown(e, blk, idx)}
                          placeholder="To-do item..."
                          className={`w-full text-[14.5px] bg-transparent focus:outline-none ${
                            blk.checked
                              ? "line-through text-[#8e8e93]"
                              : "text-[#1c1c1e]"
                          }`}
                        />
                      </div>
                    )}

                    {blk.kind === "callout" && (
                      <div
                        className={`rounded-xl border p-3.5 flex items-start gap-2.5 ${
                          blk.calloutTone === "warn"
                            ? "bg-amber-50/80 border-amber-200 text-amber-950"
                            : blk.calloutTone === "success"
                              ? "bg-emerald-50/80 border-emerald-200 text-emerald-950"
                              : "bg-[#f3f6ff] border-[#d6e0ff] text-[#1c2a5e]"
                        }`}
                      >
                        <button
                          type="button"
                          disabled={!editable}
                          title="Cycle callout tone"
                          onClick={() => {
                            const nextTone =
                              blk.calloutTone === "info" || !blk.calloutTone
                                ? "warn"
                                : blk.calloutTone === "warn"
                                  ? "success"
                                  : "info";
                            updateBlock(blk.id, { calloutTone: nextTone });
                          }}
                          className="mt-0.5 shrink-0 cursor-pointer"
                        >
                          <AlertCircle className="w-4 h-4" />
                        </button>
                        <textarea
                          rows={Math.max(2, blk.text.split("\n").length)}
                          readOnly={!editable}
                          value={blk.text}
                          onChange={(e) =>
                            handleBlockTextChange(blk, e.target.value)
                          }
                          placeholder="Callout note..."
                          className="w-full text-[13.5px] leading-relaxed bg-transparent resize-none focus:outline-none"
                        />
                      </div>
                    )}

                    {blk.kind === "code" && (
                      <div className="rounded-xl bg-[#16171a] text-slate-100 border border-slate-800 overflow-hidden">
                        <div className="px-3 py-1.5 bg-[#1f2024] border-b border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                          <input
                            type="text"
                            readOnly={!editable}
                            value={blk.codeLanguage || "typescript"}
                            onChange={(e) =>
                              updateBlock(blk.id, {
                                codeLanguage: e.target.value,
                              })
                            }
                            className="bg-transparent font-mono text-slate-300 focus:outline-none w-28"
                          />
                          <span>Code</span>
                        </div>
                        <textarea
                          rows={Math.max(3, blk.text.split("\n").length)}
                          readOnly={!editable}
                          value={blk.text}
                          onChange={(e) =>
                            updateBlock(blk.id, { text: e.target.value })
                          }
                          placeholder="// Paste or write code..."
                          className="w-full p-3 font-mono text-[12.5px] leading-relaxed text-slate-100 bg-transparent resize-y focus:outline-none"
                        />
                      </div>
                    )}

                    {blk.kind === "quote" && (
                      <div className="border-l-3 border-[#3859ff] pl-3.5 py-1 bg-[#fafaf9] rounded-r-lg">
                        <textarea
                          rows={Math.max(1, blk.text.split("\n").length)}
                          readOnly={!editable}
                          value={blk.text}
                          onChange={(e) =>
                            handleBlockTextChange(blk, e.target.value)
                          }
                          placeholder="Quote or customer insight..."
                          className="w-full text-[14px] italic text-[#424247] bg-transparent resize-none focus:outline-none"
                        />
                      </div>
                    )}

                    {blk.kind === "divider" && (
                      <div className="py-3">
                        <hr className="border-t border-[#e4e4e0]" />
                      </div>
                    )}

                    {/* Inline Slash Command Menu */}
                    {editable &&
                      slashBlockId === blk.id &&
                      filteredSlash.length > 0 && (
                        <div className="absolute left-0 top-full mt-1 z-30 w-64 rounded-xl bg-white border border-[#e4e4e0] shadow-[0_14px_36px_rgba(15,23,42,0.16)] p-1.5 space-y-0.5">
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8e8e93]">
                            Turn into block
                          </p>
                          {filteredSlash.map((opt, optIdx) => {
                            const Icon = opt.Icon;
                            return (
                              <button
                                key={opt.kind}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  transformBlockKind(blk.id, opt.kind);
                                }}
                                className={`w-full px-2 py-1.5 rounded-lg text-left flex items-center gap-2.5 text-xs transition cursor-pointer ${
                                  optIdx === slashActiveIdx
                                    ? "bg-[#eef2ff] text-[#3859ff]"
                                    : "text-[#1c1c1e] hover:bg-[#f5f5f3]"
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <p className="font-medium leading-tight">
                                    {opt.label}
                                  </p>
                                  <p className="text-[10.5px] text-[#6e6e73] truncate">
                                    {opt.hint}
                                  </p>
                                </div>
                                <span className="text-[10px] font-mono text-[#8e8e93]">
                                  {opt.slash}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                  </div>

                  {/* Delete Block Button */}
                  {editable && (
                    <button
                      type="button"
                      onClick={() => removeBlock(blk.id)}
                      title="Delete block"
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 w-6 h-6 mt-1 rounded-md hover:bg-rose-50 text-[#8e8e93] hover:text-rose-600 flex items-center justify-center shrink-0 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Quick Insert Bar */}
            {editable && (
              <div className="pt-4 border-t border-[#ecece9] space-y-2">
                <p className="text-[11px] text-[#8e8e93]">
                  Tip: Type <code className="px-1 py-0.5 rounded bg-[#f2f2ef] text-[#1c1c1e] font-mono">/</code> in any block for slash commands, or click below:
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SLASH_OPTIONS.map((opt) => {
                    const Icon = opt.Icon;
                    return (
                      <button
                        key={opt.kind}
                        type="button"
                        onClick={() => insertBlock(opt.kind)}
                        className="h-7.5 px-2.5 rounded-lg border border-[#e4e4e0] bg-[#fafaf9] hover:bg-[#f2f2ef] text-[11.5px] font-medium text-[#1c1c1e] inline-flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Plus className="w-3 h-3 text-[#656871]" />
                        <Icon className="w-3.5 h-3.5 text-[#3859ff]" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.aside>
    </motion.div>
  );
}
