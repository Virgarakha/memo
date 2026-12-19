"use client";

import { useMemo, useState } from "react";
import { copyTextSafe } from "@/lib/id";
import { looksLikeSqlOrPrismaSchema } from "@/lib/sql-to-diagram";
import type {
  CanvasWidget,
  CodeLanguageId,
  CodeWidgetData,
  WidgetStyle,
} from "@/types/memo";
import {
  Check,
  Code2,
  Copy,
  GitFork,
  GripHorizontal,
  Hash,
  Moon,
  Sun,
} from "lucide-react";

const LANGUAGE_OPTIONS: Array<{ id: CodeLanguageId; label: string }> = [
  { id: "typescript", label: "TypeScript" },
  { id: "javascript", label: "JavaScript" },
  { id: "sql", label: "SQL / Postgres" },
  { id: "python", label: "Python" },
  { id: "json", label: "JSON" },
  { id: "go", label: "Go" },
  { id: "rust", label: "Rust" },
  { id: "bash", label: "Bash / CLI" },
  { id: "html", label: "HTML / JSX" },
];

export const DEFAULT_CODE_SNIPPET = `-- SQL schema (click "SQL → ERD" in the header)
CREATE TABLE users (
  id uuid PRIMARY KEY,
  email text NOT NULL,
  full_name text
);

CREATE TABLE boards (
  id uuid PRIMARY KEY,
  owner_id uuid REFERENCES users(id),
  title text NOT NULL,
  public_access text
);

CREATE TABLE board_widgets (
  id uuid PRIMARY KEY,
  board_id uuid REFERENCES boards(id),
  type text NOT NULL,
  content text
);`;

interface TokenSpan {
  text: string;
  kind: "plain" | "keyword" | "string" | "comment" | "number" | "type";
}

const KEYWORDS_REGEX =
  /\b(create|table|primary|key|references|not|null|select|from|where|insert|into|values|update|set|delete|join|on|and|or|as|alter|add|constraint|foreign|default|check|function|export|import|const|let|var|return|async|await|interface|type|class|extends|if|else|for|while|switch|case|def|fn|pub|struct|impl|package|func|model)\b/gi;

function tokenizeCodeLine(line: string): TokenSpan[] {
  const commentIdx =
    line.indexOf("--") !== -1
      ? line.indexOf("--")
      : line.indexOf("//") !== -1
        ? line.indexOf("//")
        : line.trimStart().startsWith("#")
          ? line.indexOf("#")
          : -1;

  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : "";

  const spans: TokenSpan[] = [];
  const tokenPattern =
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b(?:uuid|text|integer|int|bigint|boolean|jsonb|timestamptz|varchar|string|number|void|Promise|Record|Array)\b)/gi;

  let lastIdx = 0;
  let m: RegExpExecArray | null;

  const pushWithKeywords = (chunk: string) => {
    if (!chunk) return;
    let kwLast = 0;
    let km: RegExpExecArray | null;
    KEYWORDS_REGEX.lastIndex = 0;
    while ((km = KEYWORDS_REGEX.exec(chunk)) !== null) {
      if (km.index > kwLast) {
        spans.push({ text: chunk.slice(kwLast, km.index), kind: "plain" });
      }
      spans.push({ text: km[0], kind: "keyword" });
      kwLast = km.index + km[0].length;
    }
    if (kwLast < chunk.length) {
      spans.push({ text: chunk.slice(kwLast), kind: "plain" });
    }
  };

  while ((m = tokenPattern.exec(codePart)) !== null) {
    if (m.index > lastIdx) {
      pushWithKeywords(codePart.slice(lastIdx, m.index));
    }
    const tok = m[0];
    if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith("`")) {
      spans.push({ text: tok, kind: "string" });
    } else if (/^\d/.test(tok)) {
      spans.push({ text: tok, kind: "number" });
    } else {
      spans.push({ text: tok, kind: "type" });
    }
    lastIdx = m.index + tok.length;
  }

  if (lastIdx < codePart.length) {
    pushWithKeywords(codePart.slice(lastIdx));
  }

  if (commentPart) {
    spans.push({ text: commentPart, kind: "comment" });
  }

  return spans.length > 0 ? spans : [{ text: line, kind: "plain" }];
}

interface CodeBlockWidgetProps {
  widget: CanvasWidget;
  editable: boolean;
  isSelected: boolean;
  outlineStyle: string;
  onPointerDownHeader: (e: React.PointerEvent, widget: CanvasWidget) => void;
  onUpdateWidget: (
    widgetId: string,
    patch: {
      content?: string;
      style?: WidgetStyle;
      width?: number;
      height?: number;
    }
  ) => void;
  onGenerateErdFromCode?: (widget: CanvasWidget, code: string) => void;
  renderAnchors: () => React.ReactNode;
  renderResizeHandle: () => React.ReactNode;
}

export default function CodeBlockWidget({
  widget,
  editable,
  isSelected,
  outlineStyle,
  onPointerDownHeader,
  onUpdateWidget,
  onGenerateErdFromCode,
  renderAnchors,
  renderResizeHandle,
}: CodeBlockWidgetProps) {
  const [isEditingCode, setIsEditingCode] = useState(false);
  const [copied, setCopied] = useState(false);

  const data: CodeWidgetData = widget.style.codeData ?? {
    language: "sql",
    theme: "dark",
    showLineNumbers: true,
    code: DEFAULT_CODE_SNIPPET,
  };

  const isDark = data.theme !== "light";
  const lines = useMemo(() => data.code.split("\n"), [data.code]);
  const canGenerateErd = useMemo(
    () =>
      Boolean(onGenerateErdFromCode) && looksLikeSqlOrPrismaSchema(data.code),
    [data.code, onGenerateErdFromCode]
  );

  function patchCodeData(partial: Partial<CodeWidgetData>) {
    onUpdateWidget(widget.id, {
      style: {
        ...widget.style,
        codeData: {
          ...data,
          ...partial,
        },
      },
    });
  }

  return (
    <div
      onPointerDown={(e) => onPointerDownHeader(e, widget)}
      style={{
        left: widget.x,
        top: widget.y,
        width: widget.width,
        height: widget.height,
        outline: outlineStyle,
      }}
      className={`absolute rounded-[10px] shadow-[0_6px_20px_rgba(15,23,42,0.12)] flex flex-col overflow-hidden border ${
        isDark
          ? "bg-[#111318] border-[#2a2d36] text-slate-100"
          : "bg-white border-[#e4e4e0] text-[#1c1c1e]"
      }`}
    >
      {/* Code Header Bar */}
      <div
        className={`px-3 h-9 border-b flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing shrink-0 ${
          isDark
            ? "bg-[#171a21] border-[#262932]"
            : "bg-[#fafaf9] border-[#ecece9]"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Code2
            className={`w-3.5 h-3.5 shrink-0 ${
              isDark ? "text-[#9ca3af]" : "text-[#656871]"
            }`}
          />
          {editable ? (
            <input
              type="text"
              value={widget.content}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              onChange={(e) =>
                onUpdateWidget(widget.id, { content: e.target.value })
              }
              placeholder="schema.sql"
              className={`text-xs font-mono font-medium bg-transparent focus:outline-none min-w-0 flex-1 select-text ${
                isDark ? "text-slate-200" : "text-[#1c1c1e]"
              }`}
            />
          ) : (
            <span className="text-xs font-mono font-medium truncate">
              {widget.content || "snippet"}
            </span>
          )}
        </div>

        {/* Right Controls */}
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="flex items-center gap-1 shrink-0"
        >
          {editable && canGenerateErd && (
            <button
              type="button"
              onClick={() => onGenerateErdFromCode?.(widget, data.code)}
              title="Generate interactive ERD diagram from SQL or Prisma schema"
              className="h-6.5 px-2 rounded-[5px] bg-[#4262ff] hover:bg-[#3353ef] text-white text-[10.5px] font-medium inline-flex items-center gap-1 transition cursor-pointer"
            >
              <GitFork className="w-3 h-3" />
              <span>SQL → ERD</span>
            </button>
          )}

          <select
            disabled={!editable}
            value={data.language}
            onChange={(e) =>
              patchCodeData({ language: e.target.value as CodeLanguageId })
            }
            className={`h-6.5 px-1.5 rounded-[5px] text-[11px] font-mono border cursor-pointer focus:outline-none ${
              isDark
                ? "bg-[#111318] border-[#2a2d36] text-slate-300"
                : "bg-white border-[#e4e4e0] text-[#555861]"
            }`}
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          {editable && (
            <>
              <button
                type="button"
                onClick={() =>
                  patchCodeData({ showLineNumbers: !data.showLineNumbers })
                }
                title="Toggle line numbers"
                className={`w-6.5 h-6.5 rounded-[5px] flex items-center justify-center transition cursor-pointer ${
                  data.showLineNumbers
                    ? isDark
                      ? "bg-white/10 text-white"
                      : "bg-[#eef2ff] text-[#4262ff]"
                    : isDark
                      ? "text-slate-400 hover:bg-white/8"
                      : "text-[#656871] hover:bg-[#f2f2f0]"
                }`}
              >
                <Hash className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() =>
                  patchCodeData({ theme: isDark ? "light" : "dark" })
                }
                title={isDark ? "Light theme" : "Dark theme"}
                className={`w-6.5 h-6.5 rounded-[5px] flex items-center justify-center transition cursor-pointer ${
                  isDark
                    ? "text-slate-300 hover:bg-white/8"
                    : "text-[#656871] hover:bg-[#f2f2f0]"
                }`}
              >
                {isDark ? (
                  <Sun className="w-3 h-3" />
                ) : (
                  <Moon className="w-3 h-3" />
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              void copyTextSafe(data.code);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            }}
            title="Copy code"
            className={`w-6.5 h-6.5 rounded-[5px] flex items-center justify-center transition cursor-pointer ${
              isDark
                ? "text-slate-300 hover:bg-white/8"
                : "text-[#656871] hover:bg-[#f2f2f0]"
            }`}
          >
            {copied ? (
              <Check className="w-3 h-3 text-emerald-400" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
          </button>

          <GripHorizontal className="w-3.5 h-3.5 opacity-35 ml-0.5 pointer-events-none" />
        </div>
      </div>

      {/* Body: Interactive Code Editor or Syntax-Highlighted Viewer */}
      <div
        onPointerDown={(e) => {
          if (!isSelected) {
            e.preventDefault();
            onPointerDownHeader(e, widget);
            return;
          }
          e.stopPropagation();
        }}
        onWheel={(e) => {
          if (isSelected) e.stopPropagation();
        }}
        onClick={() => {
          if (editable && isSelected && !isEditingCode) {
            setIsEditingCode(true);
          }
        }}
        className={`flex-1 min-h-0 overflow-auto font-mono text-[12.5px] leading-[1.6] relative ${
          isSelected
            ? "select-text"
            : "select-none cursor-grab active:cursor-grabbing [&_*]:pointer-events-none"
        }`}
      >
        {editable && isEditingCode ? (
          <textarea
            autoFocus
            spellCheck={false}
            value={data.code}
            onBlur={() => setIsEditingCode(false)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Tab") {
                e.preventDefault();
                const el = e.currentTarget;
                const start = el.selectionStart;
                const end = el.selectionEnd;
                const next = `${data.code.slice(0, start)}  ${data.code.slice(end)}`;
                patchCodeData({ code: next });
                window.requestAnimationFrame(() => {
                  el.selectionStart = start + 2;
                  el.selectionEnd = start + 2;
                });
              } else if (e.key === "Escape") {
                setIsEditingCode(false);
              }
            }}
            onChange={(e) => patchCodeData({ code: e.target.value })}
            className={`w-full h-full min-h-[180px] p-3.5 resize-none bg-transparent focus:outline-none font-mono text-[12.5px] leading-[1.6] ${
              isDark ? "text-slate-100" : "text-slate-900"
            }`}
          />
        ) : (
          <div
            className={`p-3.5 min-h-full ${editable && isSelected ? "cursor-text" : ""}`}
            title={editable ? (isSelected ? "Click to edit code" : "Click to select or drag card") : undefined}
          >
            {lines.map((ln, idx) => {
              const tokens = tokenizeCodeLine(ln);
              return (
                <div key={idx} className="flex items-start">
                  {data.showLineNumbers && (
                    <span
                      className={`w-8 pr-3 text-right select-none shrink-0 text-[11px] leading-[1.75] ${
                        isDark ? "text-slate-500" : "text-slate-400"
                      }`}
                    >
                      {idx + 1}
                    </span>
                  )}
                  <pre className="whitespace-pre-wrap break-words flex-1 font-mono m-0">
                    {tokens.map((tok, tIdx) => {
                      let cls = "";
                      if (tok.kind === "keyword") {
                        cls = isDark
                          ? "text-[#ff7b72] font-semibold"
                          : "text-[#cf222e] font-semibold";
                      } else if (tok.kind === "string") {
                        cls = isDark ? "text-[#a5d6ff]" : "text-[#0a3069]";
                      } else if (tok.kind === "comment") {
                        cls = isDark
                          ? "text-[#8b949e] italic"
                          : "text-[#6e7781] italic";
                      } else if (tok.kind === "number") {
                        cls = isDark ? "text-[#79c0ff]" : "text-[#0550ae]";
                      } else if (tok.kind === "type") {
                        cls = isDark ? "text-[#d2a8ff]" : "text-[#8250df]";
                      }
                      return (
                        <span key={tIdx} className={cls}>
                          {tok.text || " "}
                        </span>
                      );
                    })}
                  </pre>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {renderAnchors()}
      {renderResizeHandle()}
    </div>
  );
}
